import type { Transcript } from './types';

type Listener = (data: { matches?: string[]; status?: string }) => void;
const listeners = new Map<string, Listener>();
const plugin = {
  available: vi.fn(async () => ({ available: true })),
  checkPermissions: vi.fn(async () => ({ speechRecognition: 'granted' })),
  requestPermissions: vi.fn(async () => ({ speechRecognition: 'granted' })),
  start: vi.fn(async () => ({})),
  stop: vi.fn(async () => {
    listeners.get('listeningState')?.({ status: 'stopped' });
  }),
  addListener: vi.fn(async (event: string, listener: Listener) => {
    listeners.set(event, listener);
    return { remove: vi.fn(async () => undefined) };
  }),
};
vi.mock('@capacitor-community/speech-recognition', () => ({ SpeechRecognition: plugin }));

const { createNativeSpeechRecognizer, nativeErrorCode } = await import('./native');

function listen() {
  const transcripts: Transcript[] = [];
  const errors: string[] = [];
  const ended = vi.fn();
  const session = createNativeSpeechRecognizer().start({
    onTranscript: (t) => transcripts.push(t),
    onError: (code) => errors.push(code),
    onEnd: ended,
  });
  return { session, transcripts, errors, ended };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  listeners.clear();
  vi.clearAllMocks();
});

describe('the native recognizer', () => {
  it('streams partial results in Hebrew and keeps the last one when stopped', async () => {
    const { session, transcripts, ended } = listen();
    await flush();
    expect(plugin.start).toHaveBeenCalledWith(
      expect.objectContaining({ language: 'he-IL', partialResults: true, popup: false }),
    );
    listeners.get('partialResults')?.({ matches: ['שני חלב'] });
    listeners.get('partialResults')?.({ matches: ['שני חלב ולחם'] });
    session.stop();
    await flush();
    expect(transcripts.at(-1)).toEqual({ final: 'שני חלב ולחם', interim: '' });
    expect(ended).toHaveBeenCalledOnce();
  });

  it('asks for the microphone once, and says so when refused', async () => {
    plugin.checkPermissions.mockResolvedValueOnce({ speechRecognition: 'prompt' });
    plugin.requestPermissions.mockResolvedValueOnce({ speechRecognition: 'denied' });
    const { errors, ended } = listen();
    await flush();
    await flush();
    expect(errors).toEqual(['not-allowed']);
    expect(ended).toHaveBeenCalledOnce();
    expect(plugin.start).not.toHaveBeenCalled();
  });

  it('abort drops what was heard', async () => {
    const { session, transcripts, ended } = listen();
    await flush();
    listeners.get('partialResults')?.({ matches: ['משהו'] });
    session.abort();
    await flush();
    expect(transcripts.every((t) => t.final === '')).toBe(true);
    expect(ended).toHaveBeenCalledOnce();
  });

  it('maps the plugin errors', () => {
    expect(nativeErrorCode(new Error('Missing permission'))).toBe('not-allowed');
    expect(nativeErrorCode(new Error('No match'))).toBe('no-speech');
    expect(nativeErrorCode('Network error')).toBe('network');
    expect(nativeErrorCode(new Error('weird'))).toBe('unknown');
  });
});
