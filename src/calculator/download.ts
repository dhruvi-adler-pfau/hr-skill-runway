/** Offer data as a file download. Created in the browser; nothing is uploaded. */
export function downloadBlob(data: BlobPart, fileName: string, mime: string): void {
  const url = URL.createObjectURL(new Blob([data], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** Offer text as a file download (UTF-8). */
export function downloadText(text: string, fileName: string, mime: string): void {
  downloadBlob(text, fileName, mime + ';charset=utf-8');
}
