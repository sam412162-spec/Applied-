// Asks Applied's AI writer (a Supabase Edge Function) for a cover letter.
// The CV and ad text go to the function, which holds the AI key; nothing is stored.

const WRITE_LETTER_URL = 'https://uhtgrkvbksemgnxyevsz.supabase.co/functions/v1/write-cover-letter';

/** The AI writer can't be reached or isn't set up, so the app falls back to its basic letter. */
export class AiWriterOff extends Error {}

export async function writeLetterWithAi(cvText: string, adText: string, today: string, signal?: AbortSignal): Promise<string> {
  let res: Response;
  try {
    res = await fetch(WRITE_LETTER_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ cv: cvText, ad: adText, today }),
      signal,
    });
  } catch (e) {
    if (signal?.aborted) throw e;
    throw new AiWriterOff('The AI writer could not be reached.');
  }
  if (!res.ok) throw new AiWriterOff(`The AI writer is not available (${res.status}).`);
  const data = await res.json().catch(() => null);
  const letter = typeof data?.letter === 'string' ? data.letter.trim() : '';
  if (!letter) throw new AiWriterOff('The AI writer sent back nothing.');
  return letter;
}
