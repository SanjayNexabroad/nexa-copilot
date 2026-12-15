import { PDFParse } from 'pdf-parse';

/**
 * Extracts a concise plain-text excerpt from an optional uploaded Resume or Marksheet (PDF/TXT).
 * Never throws on malformed files so a student intake submission is never blocked.
 */
export async function extractDocumentExcerpt(
  file: Express.Multer.File | undefined,
): Promise<string> {
  if (!file || !file.buffer || file.buffer.length === 0) return '';

  try {
    const isPdf =
      file.mimetype === 'application/pdf' ||
      file.originalname.toLowerCase().endsWith('.pdf');

    if (isPdf) {
      const parser = new PDFParse({ data: file.buffer });
      try {
        const res = await parser.getText();
        const cleaned = (res.text || '').replace(/\s+/g, ' ').trim();
        return cleaned.slice(0, 3000);
      } finally {
        await parser.destroy().catch(() => {});
      }
    }

    if (file.mimetype.startsWith('text/') || file.originalname.toLowerCase().endsWith('.txt')) {
      return file.buffer.toString('utf8').replace(/\s+/g, ' ').trim().slice(0, 3000);
    }

    return `[Uploaded file: ${file.originalname} (${Math.round(file.size / 1024)} KB)]`;
  } catch (err) {
    console.warn('[documentParser] Could not extract PDF text:', err);
    return `[Attached file: ${file.originalname}]`;
  }
}
