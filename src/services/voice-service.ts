/**
 * Voice Service — Speech-to-Text Integration
 *
 * Converts spoken user input into editable text without triggering AI solution generation.
 * - Android (Expo Go): Transcribes audio recordings using Gemini Developer API via Firebase AI Logic.
 * - Web: Uses the standard browser Web Speech API (webkitSpeechRecognition) for zero-latency on-device transcription.
 */

import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import { getAI, getGenerativeModel, GoogleAIBackend } from 'firebase/ai';
import { initializeFirebaseAppCheck } from './app-check';
import { app } from './firebase';

/**
 * Transcribe a recorded local audio file using Gemini Developer API via Firebase AI Logic.
 *
 * @param fileUri Local file URI (file://...) produced by expo-audio recorder
 * @returns Clean verbatim transcription text
 */
export async function transcribeAudioFile(fileUri: string): Promise<string> {
  // Ensure App Check is attested
  await initializeFirebaseAppCheck();

  // Read local audio recording into base64 with fallback
  let base64Audio = '';
  try {
    base64Audio = await FileSystem.readAsStringAsync(fileUri, {
      encoding: FileSystem.EncodingType.Base64,
    });
  } catch (fsErr: any) {
    console.warn('[VoiceService] FileSystem.readAsStringAsync warning, trying fetch fallback:', fsErr?.message);
    try {
      const response = await fetch(fileUri);
      const blob = await response.blob();
      base64Audio = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const result = reader.result as string;
          const commaIdx = result.indexOf(',');
          resolve(commaIdx !== -1 ? result.slice(commaIdx + 1) : result);
        };
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    } catch (fallbackErr: any) {
      console.error('[VoiceService] All file read methods failed:', fallbackErr?.message);
      throw new Error('Could not read the recorded audio file.');
    }
  }

  if (!base64Audio || base64Audio.length === 0) {
    throw new Error('The recorded audio file is empty.');
  }

  // Determine Gemini-supported audio MIME type
  // Gemini officially supports: audio/m4a, audio/aac, audio/wav, audio/mp3, audio/ogg, audio/flac, audio/webm
  // Note: audio/mp4 is rejected by Gemini as non-audio or invalid; .m4a files require audio/m4a or audio/aac.
  let mimeType = 'audio/m4a';
  const lowerUri = fileUri.toLowerCase();
  if (lowerUri.endsWith('.wav')) {
    mimeType = 'audio/wav';
  } else if (lowerUri.endsWith('.mp3')) {
    mimeType = 'audio/mp3';
  } else if (lowerUri.endsWith('.aac')) {
    mimeType = 'audio/aac';
  } else if (lowerUri.endsWith('.ogg')) {
    mimeType = 'audio/ogg';
  } else {
    // Default for .m4a and Android MediaRecorder output
    mimeType = 'audio/m4a';
  }

  const ai = getAI(app, { backend: new GoogleAIBackend() });
  const transcriptionPrompt =
    'Transcribe the spoken words from this audio file accurately into clear English text. ' +
    'Return ONLY the verbatim transcription text. Do not output any preamble, commentary, timestamps, or quotes.';

  const audioPart = {
    type: 'inlineData' as const,
    inlineData: {
      mimeType,
      data: base64Audio,
    },
  };
  const textPart = {
    type: 'text' as const,
    text: transcriptionPrompt,
  };

  const timeoutPromise = new Promise<never>((_, reject) => {
    setTimeout(() => reject(new Error('Audio transcription timed out after 25s.')), 25000);
  });

  const apiPromise = (async () => {
    try {
      const primaryModel = getGenerativeModel(ai, { model: 'gemini-3.5-flash-lite' });
      return await primaryModel.generateContent([audioPart, textPart]);
    } catch (primaryErr: any) {
      console.warn('[VoiceService] Primary model failed, trying fallback:', primaryErr?.message);
      const fallbackModel = getGenerativeModel(ai, { model: 'gemini-3.8-flash' });
      return await fallbackModel.generateContent([audioPart, textPart]);
    }
  })();

  const responseResult = await Promise.race([apiPromise, timeoutPromise]);
  const rawText = responseResult.response.text();

  if (!rawText) return '';
  return rawText.trim();
}

/**
 * Web Speech API Controller for Browser Environments
 */
export class WebSpeechRecognizer {
  private recognition: any = null;
  private isListening = false;
  private transcript = '';

  constructor(
    private onResult: (text: string) => void,
    private onError: (errorMsg: string) => void,
    private onEnd: () => void
  ) {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

      if (SpeechRecognition) {
        this.recognition = new SpeechRecognition();
        this.recognition.continuous = true;
        this.recognition.interimResults = true;
        this.recognition.lang = 'en-US';

        this.recognition.onresult = (event: any) => {
          let current = '';
          for (let i = 0; i < event.results.length; i++) {
            current += event.results[i][0].transcript;
          }
          this.transcript = current;
          this.onResult(current);
        };

        this.recognition.onerror = (event: any) => {
          console.warn('[WebSpeechRecognizer] Error:', event.error);
          this.onError(event.error);
        };

        this.recognition.onend = () => {
          this.isListening = false;
          this.onEnd();
        };
      }
    }
  }

  isSupported(): boolean {
    return !!this.recognition;
  }

  start(): boolean {
    if (!this.recognition) return false;
    if (!this.isListening) {
      this.transcript = '';
      this.isListening = true;
      try {
        this.recognition.start();
        return true;
      } catch (err) {
        console.warn('[WebSpeechRecognizer] start error:', err);
        this.isListening = false;
        return false;
      }
    }
    return true;
  }

  stop(): string {
    if (this.recognition && this.isListening) {
      this.isListening = false;
      try {
        this.recognition.stop();
      } catch (err) {
        console.warn('[WebSpeechRecognizer] stop error:', err);
      }
    }
    return this.transcript;
  }
}
