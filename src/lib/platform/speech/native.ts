import { SpeechRecognition } from '@capacitor-community/speech-recognition';
import type { PluginListenerHandle } from '@capacitor/core';
import { quietRecognizerBeeps } from '../audio';
import type { SpeechErrorCode, SpeechHandlers, SpeechRecognizer, SpeechSession } from './types';

/**
 * After "done", how long to wait for the recognizer's last words. The plugin's stop() never
 * resolves and fires no "stopped" event (only Android's own end-of-speech does), so the session
 * is ended here rather than waiting for a signal that does not come.
 */
export const STOP_GRACE_MS = 700;

/** Maps the plugin's rejection messages onto the app's error codes. */
export function nativeErrorCode(error: unknown): SpeechErrorCode {
  const message = (error instanceof Error ? error.message : String(error)).toLowerCase();
  if (message.includes('permission')) return 'not-allowed';
  if (message.includes('no match') || message.includes('speech timeout')) return 'no-speech';
  if (message.includes('network')) return 'network';
  if (message.includes('audio')) return 'audio-capture';
  return 'unknown';
}

/**
 * Android's own speech recognizer through @capacitor-community/speech-recognition. Partial
 * results stream in while listening; the last one becomes the final transcript when the
 * recognizer stops (by itself after a pause, or because the user tapped "done").
 */
export function createNativeSpeechRecognizer(language = 'he-IL'): SpeechRecognizer {
  return {
    isSupported: () => true,
    start(handlers: SpeechHandlers): SpeechSession {
      let heard = '';
      let ended = false;
      let aborted = false;
      const listeners: Promise<PluginListenerHandle>[] = [];
      // Android's start and stop beeps are loud: soften them while listening.
      const restoreVolume = quietRecognizerBeeps();

      const end = () => {
        if (ended) return;
        ended = true;
        restoreVolume();
        if (!aborted && heard) handlers.onTranscript({ final: heard, interim: '' });
        void Promise.all(listeners).then((all) => all.forEach((l) => void l.remove()));
        handlers.onEnd();
      };
      const fail = (code: SpeechErrorCode) => {
        if (ended) return;
        handlers.onError(code);
        aborted = true;
        end();
      };

      void (async () => {
        try {
          if (!(await SpeechRecognition.available()).available) return fail('unsupported');
          let permission = await SpeechRecognition.checkPermissions();
          if (permission.speechRecognition !== 'granted') {
            permission = await SpeechRecognition.requestPermissions();
          }
          if (permission.speechRecognition !== 'granted') return fail('not-allowed');

          listeners.push(
            SpeechRecognition.addListener('partialResults', ({ matches }) => {
              if (ended) return;
              heard = matches[0]?.trim() ?? heard;
              if (!aborted) handlers.onTranscript({ final: '', interim: heard });
            }),
            SpeechRecognition.addListener('listeningState', ({ status }) => {
              if (status === 'stopped') end();
            }),
          );
          await SpeechRecognition.start({
            language,
            maxResults: 1,
            partialResults: true,
            popup: false,
          });
        } catch (error) {
          // A pause before anything was said ends the session quietly if words were heard.
          if (heard) end();
          else fail(nativeErrorCode(error));
        }
      })();

      const stopRecognizer = () => void SpeechRecognition.stop().catch(() => undefined);
      return {
        stop: () => {
          if (ended) return;
          stopRecognizer();
          window.setTimeout(end, STOP_GRACE_MS);
        },
        abort: () => {
          aborted = true;
          stopRecognizer();
          end();
        },
      };
    },
  };
}
