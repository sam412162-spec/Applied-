/** Said whenever the picture reader can't be used at all, so testers know what to do instead. */
export const READER_OFF =
  "Reading pictures isn't switched on in this test version yet. Upload your document as a PDF or Word file, or paste the text instead.";

/** Statuses that mean the reader itself is missing, locked or broken, rather than a problem with this picture. */
export const readerIsOff = (status: number) => status === 404 || status === 401 || status === 403 || status >= 500;

/**
 * The message to show when reading a picture fails. `status` is the server's
 * HTTP status, or null when the server couldn't be reached at all.
 */
export function photoErrorMessage(status: number | null, offline: boolean, kind: 'CV' | 'cover letter' | 'job ad' = 'CV'): string {
  if (status === null) {
    // No answer at all: either this phone is offline, or the reader isn't set up.
    return offline ? "You're offline. Connect to the internet and try again, or paste the text instead." : READER_OFF;
  }
  if (status === 422) {
    return kind === 'job ad'
      ? "That picture doesn't look like a job ad. Try a clear screenshot of the ad itself, or paste its text."
      : "That picture doesn't look like a CV or cover letter. Try a clear photo of the document itself. To save a job ad, use Add a job in the Saved tab.";
  }
  if (status === 429) return "You've read a few pictures already. Give it a little while and try again.";
  if (status === 413) return 'That picture is too large. Try a smaller one, or crop it to the document.';
  // 404: the reader isn't deployed. 401/403: it's set up but not open to the app. 5xx: it broke.
  if (readerIsOff(status)) return READER_OFF;
  return "Something went wrong reading that picture. Try again, or paste the text instead.";
}
