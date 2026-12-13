import { readFile } from 'node:fs/promises';
import { getDocumentProxy, extractText } from 'unpdf';

/**
 * Extract text page-by-page from a local PDF file using bundled pdf.js (unpdf).
 * @param {string} pdfPath
 * @returns {Promise<{ totalPages: number, pages: string[] }>}
 */
export async function extractPdfPages(pdfPath) {
  const buffer = await readFile(pdfPath);
  const data = new Uint8Array(buffer);
  const pdf = await getDocumentProxy(data);
  try {
    const result = await extractText(pdf, { mergePages: false });
    const rawPages = Array.isArray(result?.text)
      ? result.text
      : typeof result?.text === 'string'
        ? [result.text]
        : [];
    const pages = rawPages.map((p) => String(p ?? '').trim());
    const totalPages = Number(result?.totalPages) || pages.length;
    return { totalPages, pages };
  } finally {
    try {
      await pdf?.destroy?.();
    } catch {}
    try {
      await pdf?.loadingTask?.destroy?.();
    } catch {}
  }
}
