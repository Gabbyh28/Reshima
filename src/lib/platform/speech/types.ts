/** Why listening stopped without a usable transcript. */
export type SpeechErrorCode =
  'unsupported' | 'not-allowed' | 'no-speech' | 'audio-capture' | 'network' | 'unknown';

export interface Transcript {
  /** Text the recognizer has settled on. */
  final: string;
  /** Text it is still guessing (shown greyed out while listening). */
  interim: string;
}

export interface SpeechHandlers {
  onTranscript: (transcript: Transcript) => void;
  onError: (code: SpeechErrorCode) => void;
  /** Always called exactly once, after the last transcript or error. */
  onEnd: () => void;
}

export interface SpeechSession {
  /** Stop listening and keep what was heard (a final transcript may still arrive). */
  stop: () => void;
  /** Stop listening and drop everything. `onEnd` is still called. */
  abort: () => void;
}

/**
 * Speech-to-text behind one interface: the Web Speech API in the browser, and (stage 8) a
 * native Capacitor plugin on Android. Components never touch either directly.
 */
export interface SpeechRecognizer {
  isSupported: () => boolean;
  start: (handlers: SpeechHandlers) => SpeechSession;
}
