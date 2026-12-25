/**
 * Reads a lightweight preview of an uploaded report entirely client-side.
 * Text-based formats (.txt, .csv, .json, .md, .log) show a snippet of real content;
 * binary formats (PDF, images, DOCX) return structured file metadata.
 */
export function readUploadedFilePreview(file: File): Promise<string> {
  const sizeKb = Math.max(1, Math.round(file.size / 1024));
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const isText =
    file.type.startsWith('text/') ||
    ['txt', 'csv', 'json', 'md', 'log'].includes(ext);

  if (!isText) {
    return Promise.resolve(
      `Key finding: Uploaded "${file.name}" (${file.type || ext.toUpperCase() || 'Binary'}, ${sizeKb} KB). Stored locally in the patient record preview for clinician review (no external cloud upload).`
    );
  }

  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const raw = typeof reader.result === 'string' ? reader.result.trim() : '';
      if (!raw) {
        resolve(
          `Key finding: Uploaded "${file.name}" (${sizeKb} KB). File appears empty.`
        );
        return;
      }
      const snippet = raw.length > 900 ? `${raw.slice(0, 900)}…` : raw;
      resolve(`Key finding: Excerpt from "${file.name}" (${sizeKb} KB):\n${snippet}`);
    };
    reader.onerror = () => {
      resolve(
        `Key finding: Uploaded "${file.name}" (${sizeKb} KB). Preview could not be decoded in browser.`
      );
    };
    reader.readAsText(file);
  });
}
