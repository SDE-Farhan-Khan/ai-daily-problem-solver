/**
 * Pure Solution Export & Share Formatters
 *
 * Platform-agnostic HTML (A4 PDF) and plain-text (Native Share) formatters
 * supporting English, Urdu, Arabic, Pashto, and mixed RTL/LTR content.
 * Zero React Native / Expo runtime imports so this module is directly testable in Node.
 */

import type { SolutionResponse, StepItem } from './solution-service';

// Unicode RTL script blocks: Hebrew, Arabic, Syriac, Arabic Supplement, Thaana,
// Arabic Extended-A/B, Arabic Presentation Forms A & B
const RTL_CHAR_REGEX = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/g;
const LTR_CHAR_REGEX = /[A-Za-z\u00C0-\u024F\u0400-\u04FF]/g;
const URDU_SPECIFIC_REGEX = /[\u0679\u0688\u0691\u06BA\u06BE\u06C1\u06C2\u06D2\u067E\u0686\u06AF\u06A9]/;
const PASHTO_SPECIFIC_REGEX = /[\u067C\u0681\u0685\u0689\u0693\u0696\u069A\u06AB\u06BC\u06D0\u06CD]/;

export interface TextDirectionInfo {
  dir: 'rtl' | 'ltr';
  containsRtl: boolean;
  containsLtr: boolean;
  isMixed: boolean;
  lang: 'ur' | 'ps' | 'ar' | 'en';
}

export function containsRtlScript(text: string): boolean {
  if (!text) return false;
  RTL_CHAR_REGEX.lastIndex = 0;
  return RTL_CHAR_REGEX.test(text);
}

export function analyzeTextDirection(text: string): TextDirectionInfo {
  const safe = text || '';
  const rtlMatches = safe.match(RTL_CHAR_REGEX);
  const ltrMatches = safe.match(LTR_CHAR_REGEX);
  const rtlCount = rtlMatches ? rtlMatches.length : 0;
  const ltrCount = ltrMatches ? ltrMatches.length : 0;
  const containsRtl = rtlCount > 0;
  const containsLtr = ltrCount > 0;
  const isMixed = containsRtl && containsLtr;
  const dir: 'rtl' | 'ltr' = rtlCount > 0 && rtlCount >= ltrCount * 0.45 ? 'rtl' : 'ltr';

  let lang: 'ur' | 'ps' | 'ar' | 'en' = 'en';
  if (dir === 'rtl' || rtlCount > ltrCount) {
    if (PASHTO_SPECIFIC_REGEX.test(safe)) {
      lang = 'ps';
    } else if (URDU_SPECIFIC_REGEX.test(safe)) {
      lang = 'ur';
    } else {
      lang = 'ar';
    }
  }

  return { dir, containsRtl, containsLtr, isMixed, lang };
}

export function escapeHtml(text: string): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeMultilineHtml(text: string): string {
  return escapeHtml(text.trim()).replace(/\r?\n/g, '<br />');
}

export function sanitizeHttpUrl(rawUrl?: string | null): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function formatExportDate(createdAt?: string): string {
  let date = createdAt ? new Date(createdAt) : new Date();
  if (isNaN(date.getTime())) {
    date = new Date();
  }
  const months = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];
  return `${months[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
}

export function buildExportFilename(question?: string, createdAt?: string): string {
  let date = createdAt ? new Date(createdAt) : new Date();
  if (isNaN(date.getTime())) {
    date = new Date();
  }
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const dateStamp = `${yyyy}-${mm}-${dd}`;

  const asciiSlug = String(question || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 36)
    .replace(/^-|-$/g, '');

  if (asciiSlug.length >= 3) {
    return `AI_Solution_${asciiSlug}_${dateStamp}.pdf`;
  }
  return `AI_Solution_${dateStamp}.pdf`;
}

/**
 * Produces a normalized, sanitized snapshot of the displayed solution + live steps.
 * Removes empty strings / blank entries so empty headings are never rendered.
 */
export function buildExportableSolution(
  solution: SolutionResponse | null | undefined,
  liveSteps?: StepItem[]
): SolutionResponse | null {
  if (!solution) return null;

  const cleanText = (v?: string | null) => (typeof v === 'string' ? v.trim() : '');

  const rawSteps = liveSteps !== undefined ? liveSteps : solution.steps || [];
  const cleanedSteps: StepItem[] = rawSteps
    .filter((s) => s && cleanText(s.title).length > 0)
    .map((s, idx) => ({
      id: s.id || `step-${idx + 1}`,
      title: cleanText(s.title),
      detail: cleanText(s.detail) || undefined,
      completed: Boolean(s.completed),
      expanded: Boolean(s.expanded),
    }));

  const cleanedKeyPoints = (solution.keyPoints || []).map(cleanText).filter(Boolean);
  const cleanedTools = (solution.toolsAndMaterials || [])
    .filter((t) => t && cleanText(t.name).length > 0)
    .map((t) => ({ name: cleanText(t.name), icon: t.icon }));
  const cleanedSafety = (solution.safetyWarnings || []).map(cleanText).filter(Boolean);
  const cleanedTroubleshooting = (solution.troubleshooting || [])
    .filter((item) => item && (cleanText(item.question).length > 0 || cleanText(item.answer).length > 0))
    .map((item) => ({
      question: cleanText(item.question),
      answer: cleanText(item.answer),
    }));

  const cleanedSources = (solution.webSources || [])
    .map((src) => {
      const validUrl = sanitizeHttpUrl(src?.url);
      if (!validUrl) return null;
      return {
        title: cleanText(src?.title) || validUrl,
        url: validUrl,
        content: src?.content,
        score: src?.score,
      };
    })
    .filter((s): s is NonNullable<typeof s> => Boolean(s));

  const likelyCauseTitle = cleanText(solution.likelyCause?.title);
  const likelyCauseExplanation = cleanText(solution.likelyCause?.explanation);
  const cleanedLikelyCause =
    likelyCauseTitle || likelyCauseExplanation
      ? {
          title: likelyCauseTitle,
          explanation: likelyCauseExplanation,
        }
      : undefined;

  return {
    ...solution,
    originalQuestion: cleanText(solution.originalQuestion),
    directAnswer: cleanText(solution.directAnswer),
    solutionSummary: cleanText(solution.solutionSummary) || undefined,
    likelyCause: cleanedLikelyCause,
    keyPoints: cleanedKeyPoints.length > 0 ? cleanedKeyPoints : undefined,
    toolsAndMaterials: cleanedTools.length > 0 ? cleanedTools : undefined,
    steps: cleanedSteps.length > 0 ? cleanedSteps : undefined,
    safetyWarnings: cleanedSafety.length > 0 ? cleanedSafety : undefined,
    troubleshooting: cleanedTroubleshooting.length > 0 ? cleanedTroubleshooting : undefined,
    webSources: cleanedSources.length > 0 ? cleanedSources : undefined,
  };
}

export function hasExportableSolutionContent(solution: SolutionResponse | null | undefined): boolean {
  if (!solution) return false;
  return Boolean(
    (solution.directAnswer && solution.directAnswer.trim().length > 0) ||
      (solution.solutionSummary && solution.solutionSummary.trim().length > 0) ||
      (solution.keyPoints && solution.keyPoints.length > 0) ||
      (solution.likelyCause && (solution.likelyCause.title || solution.likelyCause.explanation)) ||
      (solution.toolsAndMaterials && solution.toolsAndMaterials.length > 0) ||
      (solution.steps && solution.steps.length > 0) ||
      (solution.safetyWarnings && solution.safetyWarnings.length > 0) ||
      (solution.troubleshooting && solution.troubleshooting.length > 0) ||
      (solution.webSources && solution.webSources.length > 0)
  );
}

/**
 * Generates an A4 print-ready, Unicode & RTL-aware HTML document for PDF export.
 */
export function buildSolutionPdfHtml(rawSolution: SolutionResponse): string {
  const solution = buildExportableSolution(rawSolution);
  if (!solution || !hasExportableSolutionContent(solution)) {
    throw new Error('No solution content available to export.');
  }

  const primaryAnswer = solution.directAnswer || solution.solutionSummary || '';
  const combinedSample = [
    solution.originalQuestion,
    primaryAnswer,
    ...(solution.keyPoints || []).slice(0, 3),
    ...(solution.steps || []).slice(0, 3).map((s) => `${s.title} ${s.detail || ''}`),
  ].join(' ');

  const docDirInfo = analyzeTextDirection(combinedSample);
  const isRtlDoc = docDirInfo.dir === 'rtl';
  const isExplanation =
    solution.responseType === 'explanation' || solution.responseType === 'comparison';
  const isChecklist = solution.outputFormat === 'Checklist';
  const formattedDate = formatExportDate(solution.createdAt);
  const titleText = buildExportFilename(solution.originalQuestion, solution.createdAt).replace(
    /\.pdf$/i,
    ''
  );

  // Meta badges (only non-empty)
  const metaBadges: string[] = [];
  if (solution.category) metaBadges.push(escapeHtml(solution.category));
  if (solution.responseLevel) metaBadges.push(`Tone: ${escapeHtml(solution.responseLevel)}`);
  if (solution.outputFormat) metaBadges.push(`Format: ${escapeHtml(solution.outputFormat)}`);
  if (solution.webSources && solution.webSources.length > 0) {
    metaBadges.push('Web-Grounded Sources');
  }

  const sections: string[] = [];

  // Question
  if (solution.originalQuestion) {
    const qDir = analyzeTextDirection(solution.originalQuestion).dir;
    sections.push(`
      <section class="section question-section">
        <div class="section-label">Question</div>
        <p class="question-text" dir="${qDir}">${escapeMultilineHtml(solution.originalQuestion)}</p>
      </section>
    `);
  }

  // Direct Answer
  if (primaryAnswer) {
    const aDir = analyzeTextDirection(primaryAnswer).dir;
    const heading = isExplanation ? 'Overview &amp; Direct Answer' : 'Direct Answer';
    sections.push(`
      <section class="section">
        <h2 class="section-heading">${heading}</h2>
        <p class="body-paragraph" dir="${aDir}">${escapeMultilineHtml(primaryAnswer)}</p>
      </section>
    `);
  }

  // Key Takeaways
  if (solution.keyPoints && solution.keyPoints.length > 0) {
    const itemsHtml = solution.keyPoints
      .map((pt) => {
        const ptDir = analyzeTextDirection(pt).dir;
        return `<li class="bullet-item" dir="${ptDir}">${escapeMultilineHtml(pt)}</li>`;
      })
      .join('\n');
    sections.push(`
      <section class="section">
        <h2 class="section-heading">Key Takeaways</h2>
        <ul class="bullet-list">${itemsHtml}</ul>
      </section>
    `);
  }

  // Likely Cause
  if (solution.likelyCause && (solution.likelyCause.title || solution.likelyCause.explanation)) {
    const lcTitle = solution.likelyCause.title;
    const lcExp = solution.likelyCause.explanation;
    const titleDir = analyzeTextDirection(lcTitle).dir;
    const expDir = analyzeTextDirection(lcExp).dir;
    sections.push(`
      <section class="section avoid-break">
        <h2 class="section-heading">Likely Cause</h2>
        <div class="callout-card">
          ${lcTitle ? `<div class="callout-title" dir="${titleDir}">${escapeHtml(lcTitle)}</div>` : ''}
          ${lcExp ? `<p class="body-paragraph compact" dir="${expDir}">${escapeMultilineHtml(lcExp)}</p>` : ''}
        </div>
      </section>
    `);
  }

  // Tools & Materials
  if (solution.toolsAndMaterials && solution.toolsAndMaterials.length > 0) {
    const toolsHtml = solution.toolsAndMaterials
      .map((tool) => {
        const tDir = analyzeTextDirection(tool.name).dir;
        return `<li class="bullet-item" dir="${tDir}">${escapeHtml(tool.name)}</li>`;
      })
      .join('\n');
    sections.push(`
      <section class="section">
        <h2 class="section-heading">Tools &amp; Materials</h2>
        <ul class="bullet-list">${toolsHtml}</ul>
      </section>
    `);
  }

  // Steps or Action Checklist
  if (solution.steps && solution.steps.length > 0) {
    const stepsHeading = isChecklist ? 'Action Checklist' : 'Step-by-Step Instructions';
    const stepsHtml = solution.steps
      .map((step, idx) => {
        const sDir = analyzeTextDirection(`${step.title} ${step.detail || ''}`).dir;
        const marker = isChecklist
          ? `<span class="step-check ${step.completed ? 'checked' : ''}">${step.completed ? '&#10003;' : ''}</span>`
          : `<span class="step-number">${idx + 1}</span>`;
        return `
          <div class="step-item avoid-break" dir="${sDir}">
            <div class="step-marker">${marker}</div>
            <div class="step-body">
              <div class="step-title ${step.completed && isChecklist ? 'step-done' : ''}">${escapeHtml(step.title)}</div>
              ${step.detail ? `<p class="step-detail">${escapeMultilineHtml(step.detail)}</p>` : ''}
            </div>
          </div>
        `;
      })
      .join('\n');
    sections.push(`
      <section class="section">
        <h2 class="section-heading">${stepsHeading}</h2>
        <div class="steps-list">${stepsHtml}</div>
      </section>
    `);
  }

  // Safety Information
  if (solution.safetyWarnings && solution.safetyWarnings.length > 0) {
    const warningsHtml = solution.safetyWarnings
      .map((w) => {
        const wDir = analyzeTextDirection(w).dir;
        return `<li class="safety-item" dir="${wDir}">${escapeMultilineHtml(w)}</li>`;
      })
      .join('\n');
    sections.push(`
      <section class="section safety-box avoid-break">
        <h2 class="safety-heading">Safety Information &amp; Cautions</h2>
        <ul class="safety-list">${warningsHtml}</ul>
      </section>
    `);
  }

  // Troubleshooting
  if (solution.troubleshooting && solution.troubleshooting.length > 0) {
    const troubleHtml = solution.troubleshooting
      .map((item) => {
        const qDir = analyzeTextDirection(item.question).dir;
        const aDir = analyzeTextDirection(item.answer).dir;
        return `
          <div class="trouble-item avoid-break">
            ${item.question ? `<div class="trouble-question" dir="${qDir}">${escapeHtml(item.question)}</div>` : ''}
            ${item.answer ? `<p class="trouble-answer" dir="${aDir}">${escapeMultilineHtml(item.answer)}</p>` : ''}
          </div>
        `;
      })
      .join('\n');
    sections.push(`
      <section class="section">
        <h2 class="section-heading">Troubleshooting</h2>
        <div class="trouble-list">${troubleHtml}</div>
      </section>
    `);
  }

  // Web Sources
  if (solution.webSources && solution.webSources.length > 0) {
    const sourcesHtml = solution.webSources
      .map((src, idx) => {
        const tDir = analyzeTextDirection(src.title).dir;
        const safeHref = escapeHtml(src.url);
        return `
          <li class="source-item avoid-break">
            <div class="source-title" dir="${tDir}">${idx + 1}. ${escapeHtml(src.title)}</div>
            <div class="source-url-row" dir="ltr">
              <a class="source-link" href="${safeHref}" target="_blank" rel="noopener noreferrer">${safeHref}</a>
            </div>
          </li>
        `;
      })
      .join('\n');
    sections.push(`
      <section class="section">
        <h2 class="section-heading">Web Sources</h2>
        <ol class="sources-list">${sourcesHtml}</ol>
      </section>
    `);
  }

  const fontStack = isRtlDoc
    ? `'Noto Naskh Arabic', 'Noto Sans Arabic', 'Noto Nastaliq Urdu', 'Roboto', 'Segoe UI', system-ui, sans-serif`
    : `'Roboto', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans', 'Noto Sans Arabic', sans-serif`;

  return `<!DOCTYPE html>
<html lang="${docDirInfo.lang}" dir="${docDirInfo.dir}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(titleText)}</title>
  <style>
    @page {
      size: A4;
      margin: 16mm 14mm 18mm 14mm;
    }

    * {
      box-sizing: border-box;
    }

    html, body {
      margin: 0;
      padding: 0;
      background-color: #FFFFFF;
      color: #1B1B1B;
      font-family: ${fontStack};
      font-size: ${isRtlDoc ? '11.5pt' : '10.5pt'};
      line-height: ${isRtlDoc ? '1.9' : '1.6'};
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    .document {
      width: 100%;
      max-width: 182mm;
      margin: 0 auto;
    }

    .doc-header {
      border-bottom: 2px solid #00B1A0;
      padding-bottom: 12px;
      margin-bottom: 18px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 12px;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .brand-title {
      font-size: 17pt;
      font-weight: 800;
      color: #0F766E;
      letter-spacing: -0.2px;
      line-height: 1.25;
      margin: 0;
    }

    .brand-subtitle {
      font-size: 9.5pt;
      font-weight: 600;
      color: #585A5A;
      margin: 3px 0 0 0;
    }

    .header-meta {
      text-align: end;
      font-size: 9pt;
      color: #585A5A;
      flex-shrink: 0;
    }

    .meta-date {
      font-weight: 600;
      color: #1B1B1B;
    }

    .meta-badges {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-bottom: 14px;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .meta-badge {
      display: inline-block;
      font-size: 8.5pt;
      font-weight: 600;
      color: #0F766E;
      background-color: #E6F5F3;
      border: 1px solid #CBEAE6;
      border-radius: 999px;
      padding: 2px 10px;
    }

    .section {
      margin-bottom: 16px;
    }

    .question-section {
      background-color: #F4F9F9;
      border-inline-start: 4px solid #00B1A0;
      border-radius: 8px;
      padding: 12px 14px;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .section-label {
      font-size: 8.5pt;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      color: #0F766E;
      margin-bottom: 5px;
    }

    .question-text {
      margin: 0;
      font-size: ${isRtlDoc ? '12.5pt' : '11.5pt'};
      font-weight: 700;
      color: #1B1B1B;
      unicode-bidi: isolate;
      text-align: start;
      overflow-wrap: anywhere;
      word-break: break-word;
    }

    .section-heading {
      font-size: 12pt;
      font-weight: 700;
      color: #0F766E;
      margin: 0 0 8px 0;
      padding-bottom: 4px;
      border-bottom: 1px solid #E2ECEB;
      break-after: avoid;
      page-break-after: avoid;
    }

    .body-paragraph {
      margin: 0 0 8px 0;
      color: #24292F;
      unicode-bidi: isolate;
      text-align: start;
      overflow-wrap: anywhere;
      word-break: break-word;
      orphans: 3;
      widows: 3;
    }

    .body-paragraph.compact {
      margin-bottom: 0;
    }

    .bullet-list {
      margin: 0;
      padding-inline-start: 20px;
    }

    .bullet-item {
      margin-bottom: 6px;
      color: #24292F;
      unicode-bidi: isolate;
      text-align: start;
      overflow-wrap: anywhere;
      word-break: break-word;
    }

    .callout-card {
      background-color: #F8FBFB;
      border: 1px solid #D5E7E5;
      border-radius: 8px;
      padding: 10px 12px;
    }

    .callout-title {
      font-weight: 700;
      color: #1B1B1B;
      margin-bottom: 4px;
      unicode-bidi: isolate;
      text-align: start;
    }

    .steps-list {
      display: flex;
      flex-direction: column;
      gap: 9px;
    }

    .step-item {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: 8px 10px;
      border: 1px solid #E5EFEF;
      border-radius: 8px;
      background-color: #FFFFFF;
    }

    .step-marker {
      flex-shrink: 0;
      margin-top: 2px;
    }

    .step-number {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 22px;
      height: 22px;
      border-radius: 11px;
      background-color: #00B1A0;
      color: #FFFFFF;
      font-size: 9pt;
      font-weight: 700;
    }

    .step-check {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 18px;
      height: 18px;
      border-radius: 4px;
      border: 1.5px solid #00B1A0;
      color: #FFFFFF;
      font-size: 10pt;
      font-weight: 700;
      background-color: #FFFFFF;
    }

    .step-check.checked {
      background-color: #00B1A0;
    }

    .step-body {
      flex: 1;
      min-width: 0;
    }

    .step-title {
      font-weight: 700;
      color: #1B1B1B;
      unicode-bidi: isolate;
      text-align: start;
      overflow-wrap: anywhere;
      word-break: break-word;
    }

    .step-title.step-done {
      text-decoration: line-through;
      color: #64748B;
    }

    .step-detail {
      margin: 4px 0 0 0;
      color: #475569;
      font-size: ${isRtlDoc ? '10.8pt' : '9.8pt'};
      unicode-bidi: isolate;
      text-align: start;
      overflow-wrap: anywhere;
      word-break: break-word;
    }

    .safety-box {
      background-color: #FEFCE8;
      border: 1px solid #FDE047;
      border-inline-start: 4px solid #CA8A04;
      border-radius: 8px;
      padding: 10px 14px;
    }

    .safety-heading {
      font-size: 11pt;
      font-weight: 700;
      color: #854D0E;
      margin: 0 0 6px 0;
    }

    .safety-list {
      margin: 0;
      padding-inline-start: 18px;
    }

    .safety-item {
      color: #713F12;
      margin-bottom: 4px;
      unicode-bidi: isolate;
      text-align: start;
      overflow-wrap: anywhere;
      word-break: break-word;
    }

    .trouble-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .trouble-item {
      border: 1px solid #E2E8F0;
      border-radius: 8px;
      padding: 9px 12px;
      background-color: #FAFAFA;
    }

    .trouble-question {
      font-weight: 700;
      color: #1B1B1B;
      margin-bottom: 3px;
      unicode-bidi: isolate;
      text-align: start;
      overflow-wrap: anywhere;
    }

    .trouble-answer {
      margin: 0;
      color: #475569;
      unicode-bidi: isolate;
      text-align: start;
      overflow-wrap: anywhere;
      word-break: break-word;
    }

    .sources-list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 7px;
    }

    .source-item {
      padding: 7px 10px;
      border: 1px solid #E2ECEB;
      border-radius: 6px;
      background-color: #F9FCFC;
    }

    .source-title {
      font-weight: 600;
      color: #1B1B1B;
      font-size: 9.8pt;
      unicode-bidi: isolate;
      text-align: start;
    }

    .source-url-row {
      margin-top: 2px;
      unicode-bidi: isolate;
      text-align: left;
    }

    .source-link {
      color: #0F766E;
      font-size: 8.8pt;
      text-decoration: underline;
      overflow-wrap: anywhere;
      word-break: break-all;
    }

    .avoid-break {
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .doc-footer {
      margin-top: 22px;
      padding-top: 10px;
      border-top: 1px solid #CBD5E1;
      font-size: 8.5pt;
      color: #64748B;
      line-height: 1.5;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .footer-brand {
      font-weight: 700;
      color: #0F766E;
      margin-bottom: 2px;
    }
  </style>
</head>
<body>
  <main class="document">
    <header class="doc-header" dir="ltr">
      <div>
        <h1 class="brand-title">AI Daily Problem Solver</h1>
        <p class="brand-subtitle">AI-Generated Solution</p>
      </div>
      <div class="header-meta">
        <div>Generated</div>
        <div class="meta-date">${escapeHtml(formattedDate)}</div>
      </div>
    </header>

    ${
      metaBadges.length > 0
        ? `<div class="meta-badges" dir="ltr">${metaBadges
            .map((b) => `<span class="meta-badge">${b}</span>`)
            .join('')}</div>`
        : ''
    }

    ${sections.join('\n')}

    <footer class="doc-footer" dir="ltr">
      <div class="footer-brand">Generated with AI Daily Problem Solver</div>
      <div>Note: AI-generated information may require independent verification before acting, especially for safety, technical, financial, or medical decisions.</div>
    </footer>
  </main>
</body>
</html>`;
}

/**
 * Formats an actual SolutionResponse into clean, readable plain text for native sharing
 * (WhatsApp, Email, SMS, Messages, or browser Share / Clipboard).
 * Includes only populated sections; never requires PDF generation.
 */
export function formatSolutionShareText(rawSolution: SolutionResponse): {
  title: string;
  message: string;
} {
  const solution = buildExportableSolution(rawSolution);
  if (!solution || !hasExportableSolutionContent(solution)) {
    throw new Error('No solution content available to share.');
  }

  const lines: string[] = [];
  const isChecklist = solution.outputFormat === 'Checklist';
  const primaryAnswer = solution.directAnswer || solution.solutionSummary || '';

  lines.push('AI Daily Problem Solver — AI Solution');
  lines.push('');

  if (solution.originalQuestion) {
    lines.push(`Question:\n${solution.originalQuestion}`);
    lines.push('');
  }

  if (primaryAnswer) {
    lines.push(`Answer:\n${primaryAnswer}`);
    lines.push('');
  }

  if (solution.keyPoints && solution.keyPoints.length > 0) {
    lines.push('Key Takeaways:');
    for (const pt of solution.keyPoints) {
      lines.push(`• ${pt}`);
    }
    lines.push('');
  }

  if (solution.likelyCause && (solution.likelyCause.title || solution.likelyCause.explanation)) {
    lines.push('Likely Cause:');
    if (solution.likelyCause.title) lines.push(solution.likelyCause.title);
    if (solution.likelyCause.explanation) lines.push(solution.likelyCause.explanation);
    lines.push('');
  }

  if (solution.toolsAndMaterials && solution.toolsAndMaterials.length > 0) {
    lines.push('Tools & Materials:');
    for (const tool of solution.toolsAndMaterials) {
      lines.push(`• ${tool.name}`);
    }
    lines.push('');
  }

  if (solution.steps && solution.steps.length > 0) {
    lines.push(isChecklist ? 'Action Checklist:' : 'Step-by-Step Instructions:');
    solution.steps.forEach((step, idx) => {
      const prefix = isChecklist ? (step.completed ? '[x]' : '[ ]') : `${idx + 1}.`;
      lines.push(`${prefix} ${step.title}`);
      if (step.detail) {
        lines.push(`   ${step.detail}`);
      }
    });
    lines.push('');
  }

  if (solution.safetyWarnings && solution.safetyWarnings.length > 0) {
    lines.push('Safety Information:');
    for (const warning of solution.safetyWarnings) {
      lines.push(`• ${warning}`);
    }
    lines.push('');
  }

  if (solution.troubleshooting && solution.troubleshooting.length > 0) {
    lines.push('Troubleshooting:');
    for (const item of solution.troubleshooting) {
      if (item.question) lines.push(`Q: ${item.question}`);
      if (item.answer) lines.push(`A: ${item.answer}`);
    }
    lines.push('');
  }

  if (solution.webSources && solution.webSources.length > 0) {
    lines.push('Web Sources:');
    solution.webSources.forEach((src, idx) => {
      lines.push(`${idx + 1}. ${src.title}\n   ${src.url}`);
    });
    lines.push('');
  }

  lines.push('Generated with AI Daily Problem Solver');
  lines.push('Note: AI-generated information may require independent verification.');

  const title = solution.originalQuestion
    ? `AI Solution: ${solution.originalQuestion.slice(0, 72)}`
    : 'AI Daily Problem Solver — Solution';

  return {
    title,
    message: lines.join('\n').trim(),
  };
}
