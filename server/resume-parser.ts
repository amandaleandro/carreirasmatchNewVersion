import path from 'node:path';

function cleanExtractedText(raw: string): string {
  return raw
    .normalize('NFC')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, 100000);
}

export async function extractResumeText(fileName: string, mimeType: string | undefined, base64: string | undefined): Promise<string> {
  if (!base64) return '';
  const buffer = Buffer.from(base64, 'base64');
  const extension = path.extname(fileName).toLowerCase();
  if (mimeType === 'text/plain' || extension === '.txt') return cleanExtractedText(buffer.toString('utf8'));
  if (mimeType === 'application/pdf' || extension === '.pdf') {
    // pdf-parse is loaded only when a PDF is uploaded, keeping the API startup light.
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const pdfParse = require('pdf-parse') as (data: Buffer) => Promise<{ text?: string }>;
    const result = await pdfParse(buffer);
    return cleanExtractedText(result.text || '');
  }
  if (mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' || extension === '.docx') {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const mammoth = require('mammoth') as { extractRawText: (input: { buffer: Buffer }) => Promise<{ value?: string }> };
    const result = await mammoth.extractRawText({ buffer });
    return cleanExtractedText(result.value || '');
  }
  return '';
}
