import type { RecognitionLike } from '../lib/platform/speech/web';

interface FakeResult {
  text: string;
  isFinal: boolean;
}

/**
 * A scriptable stand-in for the browser's SpeechRecognition. The newest instance is in
 * `FakeRecognition.last`; tests drive it with `hear`, `fail` and `finish`.
 */
export class FakeRecognition implements RecognitionLike {
  static last: FakeRecognition | undefined;
  static throwOnStart = false;

  lang = '';
  continuous = false;
  interimResults = false;
  maxAlternatives = 0;
  onresult: RecognitionLike['onresult'] = null;
  onerror: RecognitionLike['onerror'] = null;
  onend: RecognitionLike['onend'] = null;
  started = false;
  stopped = false;
  aborted = false;
  private results: FakeResult[] = [];

  constructor() {
    FakeRecognition.last = this;
  }

  start() {
    if (FakeRecognition.throwOnStart) throw new Error('already started');
    this.started = true;
  }

  stop() {
    this.stopped = true;
  }

  abort() {
    this.aborted = true;
  }

  /** Appends a result (or replaces a trailing interim one) and fires `result`. */
  hear(text: string, isFinal = true) {
    const last = this.results.at(-1);
    if (last && !last.isFinal) this.results.pop();
    this.results.push({ text, isFinal });
    this.onresult?.({ results: toResultList(this.results) });
  }

  fail(error: SpeechRecognitionErrorCode) {
    this.onerror?.({ error });
  }

  finish() {
    this.onend?.();
  }

  static reset() {
    FakeRecognition.last = undefined;
    FakeRecognition.throwOnStart = false;
  }
}

export function toResultList(results: readonly FakeResult[]): SpeechRecognitionResultList {
  const list = results.map(({ text, isFinal }) =>
    Object.assign([{ transcript: text, confidence: 0.9 }], { isFinal }),
  );
  return list as unknown as SpeechRecognitionResultList;
}
