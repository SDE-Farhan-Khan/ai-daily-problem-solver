/**
 * PDF Export & Native Sharing Service
 *
 * Implements real local PDF generation (Android/iOS via expo-print + expo-sharing + expo-file-system,
 * Web via isolated A4 browser print-to-PDF frame) and native sharing (React Native Share API on
 * Android/iOS, Web Share API + clipboard fallback on Web).
 *
 * Design guarantees:
 * - Never calls Gemini or Tavily when exporting or sharing an existing answer.
 * - Validates generated PDF existence and non-empty file size on native platforms.
 * - Never falsely claims a cached PDF is permanently saved.
 * - Prevents duplicate simultaneous export/share operations via re-entrancy locks.
 */

import * as FileSystem from 'expo-file-system/legacy';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform, Share } from 'react-native';
import type { SolutionResponse, StepItem } from './solution-service';
import {
  analyzeTextDirection,
  buildExportableSolution,
  buildExportFilename,
  buildSolutionPdfHtml,
  containsRtlScript,
  escapeHtml,
  formatExportDate,
  formatSolutionShareText,
  hasExportableSolutionContent,
  sanitizeHttpUrl,
} from './solution-export-formatter';

export {
  analyzeTextDirection,
  buildExportableSolution,
  buildExportFilename,
  buildSolutionPdfHtml,
  containsRtlScript,
  escapeHtml,
  formatExportDate,
  formatSolutionShareText,
  hasExportableSolutionContent,
  sanitizeHttpUrl,
};

export interface PdfExportResult {
  status: 'shared' | 'printed' | 'opened' | 'busy';
  platform: 'android' | 'ios' | 'web' | string;
  uri?: string;
  filename?: string;
  byteSize?: number;
  message: string;
}

export interface ShareTextResult {
  status: 'shared' | 'dismissed' | 'copied' | 'busy';
  platform: 'android' | 'ios' | 'web' | string;
  message: string;
}

export interface PdfExportDependencies {
  platformOS?: string;
  printToFileAsync?: (options: {
    html: string;
    width?: number;
    height?: number;
    base64?: boolean;
  }) => Promise<{ uri: string; numberOfPages?: number; base64?: string }>;
  printAsync?: (options: { html: string }) => Promise<void>;
  getFileInfoAsync?: (uri: string) => Promise<{ exists: boolean; size?: number }>;
  writeFileBase64Async?: (uri: string, base64Data: string) => Promise<void>;
  cacheDirectory?: string | null;
  documentDirectory?: string | null;
  isSharingAvailableAsync?: () => Promise<boolean>;
  shareFileAsync?: (
    uri: string,
    options?: { mimeType?: string; dialogTitle?: string; UTI?: string }
  ) => Promise<void>;
  triggerWebPdfPrint?: (html: string, filename: string) => Promise<void>;
}

export interface ShareTextDependencies {
  platformOS?: string;
  nativeShare?: (
    content: { title?: string; message: string },
    options?: { dialogTitle?: string }
  ) => Promise<{ action: string }>;
  webShare?: (data: { title?: string; text: string }) => Promise<void>;
  webCopyToClipboard?: (text: string) => Promise<boolean>;
}

let isPdfExportInFlight = false;
let isShareTextInFlight = false;

/**
 * Isolated Web A4 print-to-PDF flow.
 * expo-print on Web ignores the passed `html` string and calls window.print() on the
 * current React app UI. Injecting our dedicated A4 HTML document into a hidden same-origin
 * iframe ensures clean A4 pagination, crisp Unicode/RTL Urdu/Arabic rendering via the
 * browser engine, clickable URLs, and zero app chrome or mobile-only file:// URIs.
 */
async function defaultWebPdfPrint(html: string, filename: string): Promise<void> {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    throw new Error('Browser environment unavailable for PDF export.');
  }

  const baseTitle = filename.replace(/\.pdf$/i, '');
  const previousTitle = document.title;

  return new Promise<void>((resolve, reject) => {
    try {
      const iframe = document.createElement('iframe');
      iframe.setAttribute('aria-hidden', 'true');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      iframe.style.visibility = 'hidden';

      let cleanedUp = false;
      const cleanup = () => {
        if (cleanedUp) return;
        cleanedUp = true;
        document.title = previousTitle;
        setTimeout(() => {
          try {
            if (iframe.parentNode) {
              iframe.parentNode.removeChild(iframe);
            }
          } catch {
            // ignore cleanup errors
          }
        }, 1000);
      };

      iframe.onload = () => {
        try {
          const frameWin = iframe.contentWindow;
          if (!frameWin || typeof frameWin.print !== 'function') {
            cleanup();
            reject(new Error('Browser printing is not supported in this environment.'));
            return;
          }

          document.title = baseTitle;
          frameWin.focus();
          frameWin.print();
          cleanup();
          resolve();
        } catch (err) {
          cleanup();
          reject(err);
        }
      };

      document.body.appendChild(iframe);
      const frameDoc = iframe.contentDocument || iframe.contentWindow?.document;
      if (!frameDoc) {
        cleanup();
        reject(new Error('Unable to prepare printable PDF frame.'));
        return;
      }

      frameDoc.open();
      frameDoc.write(html);
      frameDoc.close();
    } catch (err) {
      document.title = previousTitle;
      reject(err);
    }
  });
}

async function defaultWebCopyToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback for non-HTTPS local contexts
    }
  }

  if (typeof document !== 'undefined') {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', 'true');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      textarea.style.left = '-9999px';
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(textarea);
      return Boolean(copied);
    } catch {
      return false;
    }
  }

  return false;
}

/**
 * Checks whether a file:// URI already resides inside one of Expo's app-accessible
 * directories (cacheDirectory or documentDirectory).
 *
 * In Expo Go on Android, expo-print writes to the host app's unscoped
 * `context.cacheDir/Print/<uuid>.pdf`, which is OUTSIDE the scoped ExperienceData
 * directory returned by FileSystem.cacheDirectory, causing ExpoSharing.shareAsync
 * to reject with "Not allowed to read file under given URL."
 */
export function isUriInsideAppDirectory(
  fileUri: string,
  appDirectories: Array<string | null | undefined>
): boolean {
  if (!fileUri || !fileUri.startsWith('file://')) {
    return false;
  }
  return appDirectories.some((dir) => {
    if (!dir || typeof dir !== 'string') return false;
    const normalizedDir = dir.endsWith('/') ? dir : `${dir}/`;
    return fileUri.startsWith(normalizedDir);
  });
}

/**
 * Generates an A4 PDF from the currently displayed SolutionResponse (and optional live steps)
 * and launches the platform's native save/share/print workflow.
 */
export async function exportSolutionToPdf(
  solution: SolutionResponse | null | undefined,
  options?: {
    liveSteps?: StepItem[];
    deps?: PdfExportDependencies;
  }
): Promise<PdfExportResult> {
  const platformOS = options?.deps?.platformOS ?? Platform.OS;

  if (isPdfExportInFlight) {
    return {
      status: 'busy',
      platform: platformOS,
      message: 'PDF export is already in progress...',
    };
  }

  const normalized = buildExportableSolution(solution, options?.liveSteps);
  if (!normalized || !hasExportableSolutionContent(normalized)) {
    throw new Error('No solution content is currently loaded to export as PDF.');
  }

  isPdfExportInFlight = true;

  try {
    const html = buildSolutionPdfHtml(normalized);
    const filename = buildExportFilename(normalized.originalQuestion, normalized.createdAt);

    // Web path: isolated A4 browser print-to-PDF (no mobile file:// URIs)
    if (platformOS === 'web') {
      const webPrint = options?.deps?.triggerWebPdfPrint ?? defaultWebPdfPrint;
      await webPrint(html, filename);
      return {
        status: 'opened',
        platform: 'web',
        filename,
        message: 'PDF preview opened — choose "Save as PDF" to download',
      };
    }

    // Native Android / iOS path:
    // Request base64 alongside uri so if expo-print writes outside Expo Go's scoped
    // ExperienceData directory, we can materialize the PDF inside FileSystem.cacheDirectory
    // where ExpoSharing's FilePermissionService is guaranteed to allow reading.
    const printToFile = options?.deps?.printToFileAsync ?? Print.printToFileAsync;
    const printDirect = options?.deps?.printAsync ?? Print.printAsync;
    const getInfo = options?.deps?.getFileInfoAsync ?? FileSystem.getInfoAsync;
    const writeBase64 =
      options?.deps?.writeFileBase64Async ??
      ((uri: string, data: string) =>
        FileSystem.writeAsStringAsync(uri, data, {
          encoding: FileSystem.EncodingType.Base64,
        }));
    const cacheDir =
      options?.deps?.cacheDirectory !== undefined
        ? options.deps.cacheDirectory
        : FileSystem.cacheDirectory;
    const docDir =
      options?.deps?.documentDirectory !== undefined
        ? options.deps.documentDirectory
        : FileSystem.documentDirectory;
    const isSharingAvailable =
      options?.deps?.isSharingAvailableAsync ?? Sharing.isAvailableAsync;
    const shareFile = options?.deps?.shareFileAsync ?? Sharing.shareAsync;

    // A4 points at 72 DPI: 595 x 842
    const printResult = await printToFile({
      html,
      width: 595,
      height: 842,
      base64: true,
    });

    if (!printResult || typeof printResult.uri !== 'string' || printResult.uri.trim().length === 0) {
      throw new Error('PDF generation did not return a valid file location.');
    }

    let finalUri: string | null = null;
    let finalSize = 0;

    // 1. Prefer the original expo-print URI directly if it is already inside an app-owned
    //    directory (standalone / dev builds) and confirmed readable & non-empty.
    if (isUriInsideAppDirectory(printResult.uri, [cacheDir, docDir])) {
      try {
        const directInfo = await getInfo(printResult.uri);
        const directSize =
          directInfo?.exists && 'size' in directInfo && typeof directInfo.size === 'number'
            ? directInfo.size
            : 0;
        if (directInfo?.exists && directSize > 0) {
          finalUri = printResult.uri;
          finalSize = directSize;
        }
      } catch {
        // Fall through to scoped app cache materialization below
      }
    }

    // 2. If the original URI is outside the scoped app directory (e.g. Expo Go unscoped
    //    /cache/Print/) or could not be read directly, write the generated PDF bytes into
    //    the app-owned cache directory so ExpoSharing can read and serve it via FileProvider.
    if (!finalUri) {
      const baseDir = cacheDir || docDir;
      if (!baseDir) {
        throw new Error('App cache directory is unavailable for PDF export.');
      }
      if (!printResult.base64 || printResult.base64.trim().length === 0) {
        throw new Error('Generated PDF content is empty. Please try again.');
      }

      const normalizedBaseDir = baseDir.endsWith('/') ? baseDir : `${baseDir}/`;
      const scopedUri = `${normalizedBaseDir}${filename}`;

      await writeBase64(scopedUri, printResult.base64);

      const scopedInfo = await getInfo(scopedUri);
      const scopedSize =
        scopedInfo?.exists && 'size' in scopedInfo && typeof scopedInfo.size === 'number'
          ? scopedInfo.size
          : 0;

      if (!scopedInfo?.exists || scopedSize <= 0) {
        throw new Error('Generated PDF file is empty or unreadable in app cache. Please try again.');
      }

      finalUri = scopedUri;
      finalSize = scopedSize;
    }

    const canShare = await isSharingAvailable();
    if (canShare) {
      await shareFile(finalUri, {
        mimeType: 'application/pdf',
        dialogTitle: 'Save or Share PDF Solution',
        UTI: 'com.adobe.pdf',
      });
      return {
        status: 'shared',
        platform: platformOS,
        uri: finalUri,
        filename,
        byteSize: finalSize,
        message: 'PDF ready — choose a destination to save or share',
      };
    }

    // Fallback: open native system print preview (supports Save as PDF on Android/iOS)
    await printDirect({ html });
    return {
      status: 'printed',
      platform: platformOS,
      uri: finalUri,
      filename,
      byteSize: finalSize,
      message: 'Opened print preview — select Save as PDF to store the file',
    };
  } finally {
    isPdfExportInFlight = false;
  }
}

/**
 * Shares the actual displayed AI answer text using Android/iOS native Share sheet
 * or Web Share API with clipboard fallback on browsers without navigator.share.
 */
export async function shareSolutionText(
  solution: SolutionResponse | null | undefined,
  options?: {
    liveSteps?: StepItem[];
    deps?: ShareTextDependencies;
  }
): Promise<ShareTextResult> {
  const platformOS = options?.deps?.platformOS ?? Platform.OS;

  if (isShareTextInFlight) {
    return {
      status: 'busy',
      platform: platformOS,
      message: 'Share sheet is already open...',
    };
  }

  const normalized = buildExportableSolution(solution, options?.liveSteps);
  if (!normalized || !hasExportableSolutionContent(normalized)) {
    throw new Error('No solution content is currently loaded to share.');
  }

  isShareTextInFlight = true;

  try {
    const { title, message } = formatSolutionShareText(normalized);

    // Web path: navigator.share -> clipboard fallback
    if (platformOS === 'web') {
      const webShareFn =
        options?.deps?.webShare ??
        (typeof navigator !== 'undefined' && typeof navigator.share === 'function'
          ? (data: { title?: string; text: string }) => navigator.share(data)
          : null);

      if (webShareFn) {
        try {
          await webShareFn({ title, text: message });
          return {
            status: 'shared',
            platform: 'web',
            message: 'Shared solution',
          };
        } catch (err: any) {
          // User deliberately canceled native browser share dialog
          if (err?.name === 'AbortError') {
            return {
              status: 'dismissed',
              platform: 'web',
              message: 'Share canceled',
            };
          }
          // Fall through to clipboard fallback if Web Share rejected due to context/support
        }
      }

      const copyFn = options?.deps?.webCopyToClipboard ?? defaultWebCopyToClipboard;
      const copied = await copyFn(message);
      if (copied) {
        return {
          status: 'copied',
          platform: 'web',
          message: 'Solution copied to clipboard',
        };
      }

      throw new Error('Sharing and clipboard access are unavailable in this browser.');
    }

    // Native Android / iOS path: React Native built-in Share API
    const nativeShareFn =
      options?.deps?.nativeShare ??
      ((content: { title?: string; message: string }, opts?: { dialogTitle?: string }) =>
        Share.share(content, opts));

    const result = await nativeShareFn(
      { title, message },
      { dialogTitle: 'Share AI Solution' }
    );

    if (result?.action === Share.dismissedAction) {
      return {
        status: 'dismissed',
        platform: platformOS,
        message: 'Share dismissed',
      };
    }

    return {
      status: 'shared',
      platform: platformOS,
      message: 'Share sheet opened',
    };
  } finally {
    isShareTextInFlight = false;
  }
}
