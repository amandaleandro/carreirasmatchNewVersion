import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import { structureResume } from '../src/domain/resume-format';

const BRAND_HEX = '5429E8';

export async function renderResumeDocx(jobTitle: string, adjustedText: string): Promise<Buffer> {
  const { name, contacts, sections } = structureResume(adjustedText.normalize('NFC'));
  const children: Paragraph[] = [
    new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun({ text: name, bold: true, color: BRAND_HEX })] }),
  ];
  if (contacts.length > 0) {
    children.push(new Paragraph({ children: [new TextRun({ text: contacts.join('  ·  '), size: 20, color: '555555' })], spacing: { after: 120 } }));
  }
  children.push(new Paragraph({ children: [new TextRun({ text: `Ajustado para: ${jobTitle}`, size: 16, italics: true, color: '888888' })], spacing: { after: 300 } }));

  for (const section of sections) {
    if (section.heading) {
      children.push(new Paragraph({ heading: HeadingLevel.HEADING_1, spacing: { before: 240, after: 120 }, children: [new TextRun({ text: section.heading, bold: true, color: BRAND_HEX })] }));
    }
    for (const content of section.content) {
      if (content.type === 'bulletGroup') {
        for (const item of content.items) {
          children.push(new Paragraph({ text: item, bullet: { level: 0 }, spacing: { after: 60 } }));
        }
      } else if (content.type === 'roleMeta') {
        children.push(new Paragraph({ spacing: { before: 160, after: 80 }, children: [new TextRun({ text: content.items[0], bold: true, color: '555555' })] }));
      } else if (content.type === 'tags') {
        children.push(new Paragraph({ spacing: { after: 100 }, children: [new TextRun({ text: `${content.label}: `, bold: true }), new TextRun({ text: content.items.join(', ') })] }));
      } else {
        children.push(new Paragraph({ text: content.items[0], spacing: { after: 100 } }));
      }
    }
  }

  const doc = new Document({ sections: [{ children }] });
  return Packer.toBuffer(doc);
}
