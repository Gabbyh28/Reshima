import { useCallback, useEffect, useRef, useState } from 'react';
import {
  speech,
  type SpeechErrorCode,
  type SpeechRecognizer,
  type SpeechSession,
  type Transcript,
} from '../../lib/platform/speech';

export type VoicePhase = 'idle' | 'listening' | 'processing' | 'error';

export interface VoiceState {
  phase: VoicePhase;
  transcript: Transcript;
  error: SpeechErrorCode | undefined;
}

const EMPTY: Transcript = { final: '', interim: '' };
const IDLE: VoiceState = { phase: 'idle', transcript: EMPTY, error: undefined };

const joined = ({ final, interim }: Transcript) =>
  [final, interim].filter(Boolean).join(' ').trim();

/**
 * One listening session at a time: start → live transcript → stop → `onResult(text)`.
 * `onResult` may be async (parsing, the AI layer); the phase stays "processing" until it settles.
 */
export function useVoiceCapture(
  onResult: (text: string) => Promise<void> | void,
  recognizer: SpeechRecognizer = speech,
) {
  const [state, setState] = useState<VoiceState>(IDLE);
  const session = useRef<SpeechSession | null>(null);
  // Event handlers read these, so they are refs rather than state.
  const latest = useRef<Transcript>(EMPTY);
  const failed = useRef<SpeechErrorCode | undefined>(undefined);
  const cancelled = useRef(false);
  const resultHandler = useRef(onResult);

  useEffect(() => {
    resultHandler.current = onResult;
  }, [onResult]);

  useEffect(() => () => session.current?.abort(), []);

  const finish = useCallback(async () => {
    session.current = null;
    if (cancelled.current) return;
    if (failed.current) {
      setState({ phase: 'error', transcript: latest.current, error: failed.current });
      return;
    }
    const text = joined(latest.current);
    if (!text) {
      setState({ phase: 'error', transcript: EMPTY, error: 'no-speech' });
      return;
    }
    setState({ phase: 'processing', transcript: latest.current, error: undefined });
    try {
      await resultHandler.current(text);
    } finally {
      setState(IDLE);
    }
  }, []);

  const start = useCallback(() => {
    if (session.current) return;
    latest.current = EMPTY;
    failed.current = undefined;
    cancelled.current = false;
    if (!recognizer.isSupported()) {
      setState({ phase: 'error', transcript: EMPTY, error: 'unsupported' });
      return;
    }
    setState({ phase: 'listening', transcript: EMPTY, error: undefined });
    session.current = recognizer.start({
      onTranscript: (transcript) => {
        latest.current = transcript;
        setState((s) => (s.phase === 'listening' ? { ...s, transcript } : s));
      },
      onError: (code) => {
        failed.current = code;
      },
      onEnd: () => void finish(),
    });
  }, [recognizer, finish]);

  /** Done talking: keep what was heard. */
  const stop = useCallback(() => session.current?.stop(), []);

  /** Close without adding anything. */
  const cancel = useCallback(() => {
    cancelled.current = true;
    session.current?.abort();
    session.current = null;
    setState(IDLE);
  }, []);

  return { ...state, start, stop, cancel };
}
