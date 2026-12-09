import type { SpeechErrorCode, SpeechHandlers, SpeechRecognizer, Transcript } from './types';

/** The part of the (still prefixed in Chrome) SpeechRecognition class that we use. */
export interface RecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: Pick<SpeechRecognitionEvent, 'results'>) => void) | null;
  onerror: ((event: Pick<SpeechRecognitionErrorEvent, 'error'>) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export type RecognitionConstructor = new () => RecognitionLike;

interface SpeechGlobals {
  SpeechRecognition?: RecognitionConstructor;
  webkitSpeechRecognition?: RecognitionConstructor;
}

export function findBrowserRecognition(): RecognitionConstructor | undefined {
  if (typeof window === 'undefined') return undefined;
  const scope = window as unknown as SpeechGlobals;
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
}

const ERRORS: Partial<Record<SpeechRecognitionErrorCode, SpeechErrorCode>> = {
  'not-allowed': 'not-allowed',
  'service-not-allowed': 'not-allowed',
  'no-speech': 'no-speech',
  'audio-capture': 'audio-capture',
  network: 'network',
  'language-not-supported': 'unsupported',
};

/**
 * Builds one transcript from the recognizer's result list. Chrome on Android, in continuous
 * mode, sometimes repeats earlier words as a new final result ("חלב", "חלב ביצים"); a result
 * that starts with everything said so far replaces it instead of being appended.
 */
export function composeTranscript(results: SpeechRecognitionResultList): Transcript {
  let final = '';
  let interim = '';
  for (const result of Array.from(results)) {
    const text = result[0]?.transcript.trim() ?? '';
    if (!text) continue;
    if (!result.isFinal) {
      interim = interim ? `${interim} ${text}` : text;
    } else if (final && text.startsWith(final)) {
      final = text;
    } else if (!final.endsWith(text)) {
      final = final ? `${final} ${text}` : text;
    }
  }
  return { final, interim };
}

/** Web Speech API recognizer (Chrome, Edge, Safari). `find` is injectable for tests. */
export function createWebSpeechRecognizer(
  find: () => RecognitionConstructor | undefined = findBrowserRecognition,
): SpeechRecognizer {
  return {
    isSupported: () => find() !== undefined,
    start(handlers: SpeechHandlers) {
      const Recognition = find();
      let ended = false;
      const end = () => {
        if (ended) return;
        ended = true;
        handlers.onEnd();
      };

      if (!Recognition) {
        handlers.onError('unsupported');
        end();
        return { stop: () => undefined, abort: () => undefined };
      }

      let aborted = false;
      const recognition = new Recognition();
      recognition.lang = 'he-IL';
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognition.onresult = (event) => {
        if (!aborted) handlers.onTranscript(composeTranscript(event.results));
      };
      recognition.onerror = (event) => {
        // "aborted" is our own abort(), not a failure.
        if (aborted || event.error === 'aborted') return;
        handlers.onError(ERRORS[event.error] ?? 'unknown');
      };
      recognition.onend = end;

      try {
        recognition.start();
      } catch {
        handlers.onError('unknown');
        end();
      }

      return {
        stop: () => recognition.stop(),
        abort: () => {
          aborted = true;
          recognition.abort();
          // Some engines never fire `end` after abort(); make sure the caller is released.
          end();
        },
      };
    },
  };
}
