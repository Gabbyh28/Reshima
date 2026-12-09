import { Sheet } from '../../components/common/Sheet';
import { haptic } from '../../lib/platform/haptics';
import { he } from '../../strings/he';
import { useVoiceCapture } from './useVoiceCapture';
import type { SpeechRecognizer } from '../../lib/platform/speech';
import styles from './VoiceInput.module.css';

interface VoiceInputProps {
  /** Receives everything that was said; the sheet shows "processing" until it settles. */
  onResult: (text: string) => Promise<void> | void;
  /** For tests; defaults to the platform recognizer. */
  recognizer?: SpeechRecognizer;
}

/** The microphone button and the "listening" sheet with ink waves and a live transcript. */
export function VoiceInput({ onResult, recognizer }: VoiceInputProps) {
  const voice = useVoiceCapture(onResult, recognizer);
  const open = voice.phase !== 'idle';

  return (
    <>
      <button
        type="button"
        className={styles.mic}
        aria-label={he.voiceStart}
        onClick={() => {
          haptic('light');
          voice.start();
        }}
      >
        <MicIcon />
      </button>

      <Sheet open={open} title={he.voiceTitle} onClose={voice.cancel}>
        <div className={styles.body} data-phase={voice.phase}>
          {voice.phase === 'error' ? (
            <p className={styles.error} role="alert">
              {he.voiceErrors[voice.error ?? 'unknown']}
            </p>
          ) : (
            <>
              <InkWaves active={voice.phase === 'listening'} />
              <p className={styles.status} aria-live="polite">
                {voice.phase === 'processing' ? he.voiceThinking : he.voiceListening}
              </p>
              <p className={styles.transcript} aria-live="polite">
                {voice.transcript.final || voice.transcript.interim ? (
                  <>
                    <span className={styles.final}>{voice.transcript.final}</span>{' '}
                    <span className={styles.interim}>{voice.transcript.interim}</span>
                  </>
                ) : (
                  <span className={styles.hint}>{he.voiceHint}</span>
                )}
              </p>
            </>
          )}

          <div className={styles.actions}>
            {voice.phase === 'listening' && (
              <button type="button" className="btn btn-primary" onClick={voice.stop}>
                {he.voiceDone}
              </button>
            )}
            {voice.phase === 'error' && voice.error !== 'unsupported' && (
              <button type="button" className="btn btn-primary" onClick={voice.start}>
                {he.voiceRetry}
              </button>
            )}
            {voice.phase !== 'processing' && (
              <button type="button" className="btn btn-secondary" onClick={voice.cancel}>
                {voice.phase === 'error' ? he.close : he.cancel}
              </button>
            )}
          </div>
        </div>
      </Sheet>
    </>
  );
}

function MicIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5.5 11 a6.5 6.5 0 0 0 13 0 M12 17.5 V21 M8.5 21 H15.5" />
    </svg>
  );
}

/** Three hand-drawn ink strokes that sway while the microphone is open. */
function InkWaves({ active }: { active: boolean }) {
  return (
    <svg className={styles.waves} data-active={active} viewBox="0 0 120 48" aria-hidden="true">
      <path d="M4 24 C 18 8, 30 40, 44 24 S 70 8, 84 24 S 104 40, 116 24" />
      <path d="M4 24 C 16 14, 32 34, 46 24 S 72 14, 86 24 S 106 34, 116 24" />
      <path d="M4 24 C 20 18, 28 30, 42 24 S 68 18, 82 24 S 102 30, 116 24" />
    </svg>
  );
}
