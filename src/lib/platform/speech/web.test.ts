import { FakeRecognition, toResultList } from '../../../test/fakeSpeech';
import type { SpeechErrorCode, Transcript } from './types';
import { composeTranscript, createWebSpeechRecognizer } from './web';

function listen(recognizer = createWebSpeechRecognizer(() => FakeRecognition)) {
  const transcripts: Transcript[] = [];
  const errors: SpeechErrorCode[] = [];
  let ends = 0;
  const session = recognizer.start({
    onTranscript: (t) => transcripts.push(t),
    onError: (e) => errors.push(e),
    onEnd: () => ends++,
  });
  return { session, transcripts, errors, ends: () => ends, fake: FakeRecognition.last };
}

beforeEach(() => FakeRecognition.reset());

describe('composeTranscript', () => {
  it.each([
    [[], { final: '', interim: '' }],
    [[{ text: 'שני חלב', isFinal: false }], { final: '', interim: 'שני חלב' }],
    [
      [
        { text: 'שני חלב', isFinal: true },
        { text: 'וקילו', isFinal: false },
      ],
      { final: 'שני חלב', interim: 'וקילו' },
    ],
    [
      [
        { text: 'שני חלב', isFinal: true },
        { text: ' וקילו עגבניות ', isFinal: true },
      ],
      { final: 'שני חלב וקילו עגבניות', interim: '' },
    ],
    // Chrome on Android repeats what was already said as a longer final result.
    [
      [
        { text: 'חלב', isFinal: true },
        { text: 'חלב ביצים', isFinal: true },
      ],
      { final: 'חלב ביצים', interim: '' },
    ],
    [
      [
        { text: 'חלב ביצים', isFinal: true },
        { text: 'ביצים', isFinal: true },
      ],
      { final: 'חלב ביצים', interim: '' },
    ],
  ])('%j', (results, expected) => {
    expect(composeTranscript(toResultList(results))).toEqual(expected);
  });
});

describe('createWebSpeechRecognizer', () => {
  it('is unsupported without a SpeechRecognition class', () => {
    const recognizer = createWebSpeechRecognizer(() => undefined);
    expect(recognizer.isSupported()).toBe(false);
    const { errors, ends } = listen(recognizer);
    expect(errors).toEqual(['unsupported']);
    expect(ends()).toBe(1);
  });

  it('listens in Hebrew with interim results', () => {
    const { fake } = listen();
    expect(fake).toMatchObject({
      lang: 'he-IL',
      continuous: true,
      interimResults: true,
      started: true,
    });
  });

  it('reports transcripts as they grow', () => {
    const { fake, transcripts } = listen();
    fake?.hear('שני', false);
    fake?.hear('שני חלב');
    expect(transcripts).toEqual([
      { final: '', interim: 'שני' },
      { final: 'שני חלב', interim: '' },
    ]);
  });

  it.each([
    ['not-allowed', 'not-allowed'],
    ['service-not-allowed', 'not-allowed'],
    ['no-speech', 'no-speech'],
    ['audio-capture', 'audio-capture'],
    ['network', 'network'],
    ['language-not-supported', 'unsupported'],
    ['phrases-not-supported', 'unknown'],
  ] as const)('maps the "%s" error to %s', (browserError, code) => {
    const { fake, errors } = listen();
    fake?.fail(browserError);
    expect(errors).toEqual([code]);
  });

  it('stop() asks the engine to finish, and end is reported once', () => {
    const { session, fake, ends } = listen();
    session.stop();
    expect(fake?.stopped).toBe(true);
    fake?.finish();
    fake?.finish();
    expect(ends()).toBe(1);
  });

  it('abort() drops later results and errors but still ends', () => {
    const { session, fake, transcripts, errors, ends } = listen();
    session.abort();
    fake?.hear('חלב');
    fake?.fail('aborted');
    fake?.finish();
    expect(fake?.aborted).toBe(true);
    expect(transcripts).toEqual([]);
    expect(errors).toEqual([]);
    expect(ends()).toBe(1);
  });

  it('a start() that throws becomes an error and an end', () => {
    FakeRecognition.throwOnStart = true;
    const { errors, ends } = listen();
    expect(errors).toEqual(['unknown']);
    expect(ends()).toBe(1);
  });
});
