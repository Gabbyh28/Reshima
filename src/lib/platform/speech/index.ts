import { createWebSpeechRecognizer } from './web';

export type {
  SpeechErrorCode,
  SpeechHandlers,
  SpeechRecognizer,
  SpeechSession,
  Transcript,
} from './types';

/** The app's recognizer. Stage 8 picks the native plugin here when running inside Capacitor. */
export const speech = createWebSpeechRecognizer();
