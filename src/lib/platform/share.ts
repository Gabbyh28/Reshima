export type ShareResult = 'shared' | 'copied' | 'failed';

/** The system share sheet where there is one (phones), otherwise the clipboard. */
export async function shareOrCopy(data: {
  title: string;
  text: string;
  url: string;
}): Promise<ShareResult> {
  try {
    if (typeof navigator.share === 'function') {
      await navigator.share(data);
      return 'shared';
    }
    await navigator.clipboard.writeText(`${data.text}\n${data.url}`);
    return 'copied';
  } catch (error) {
    // The user closed the share sheet: not a failure worth reporting.
    if (error instanceof DOMException && error.name === 'AbortError') return 'shared';
    return 'failed';
  }
}
