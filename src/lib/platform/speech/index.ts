import { isNative } from '../native';
import { createNativeSpeechRecognizer } from './native';
import { createWebSpeechRecognizer } from './web';

export type {
  SpeechErrorCode,
  SpeechHandlers,
  SpeechRecognizer,
  SpeechSession,
  Transcript,
} from './types';

/** The app's recognizer: Android's own inside the app, the Web Speech API in a browser. */
export const speech = isNative() ? createNativeSpeechRecognizer() : createWebSpeechRecognizer();
