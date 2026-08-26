import { chromium } from 'playwright-extra';
import { structureResume, type SectionContent } from '../src/domain/resume-format';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderOne(c: SectionContent): string {
  if (c.type === 'bulletGroup') return `<ul>${c.items.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`;
  if (c.type === 'roleMeta') return `<p class="role-meta">${escapeHtml(c.items[0])}</p>`;
  if (c.type === 'tags') return `<p class="tags"><strong>${escapeHtml(c.label || '')}: </strong>${c.items.map((item) => `<span class="chip">${escapeHtml(item)}</span>`).join('<span class="sep">, </span>')}</p>`;
  return `<p>${escapeHtml(c.items[0])}</p>`;
}

// Agrupa cada "roleMeta" (cargo/empresa/data) junto com o conteúdo que vem logo depois
// (até o próximo roleMeta) num bloco só, para o quebra-página não separar o cabeçalho
// de uma experiência dos seus próprios tópicos.
function renderContent(content: SectionContent[]): string {
  const groups: SectionContent[][] = [];
  let current: SectionContent[] | null = null;
  for (const c of content) {
    if (c.type === 'roleMeta') { current = [c]; groups.push(current); }
    else if (current) current.push(c);
    else groups.push([c]);
  }
  return groups.map((group) => group[0].type === 'roleMeta'
    ? `<div class="entry">${group.map(renderOne).join('')}</div>`
    : renderOne(group[0])
  ).join('');
}

export function renderResumeHtml(jobTitle: string, adjustedText: string): string {
  const { name, contacts, sections } = structureResume(adjustedText.normalize('NFC'));
  const sectionsHtml = sections.map((s) => `
    <section>
      ${s.heading ? `<h2>${escapeHtml(s.heading)}</h2>` : ''}
      ${renderContent(s.content)}
    </section>`).join('');
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; }
  body { margin: 0; font-family: Georgia, 'Times New Roman', serif; color: #232333; }
  .banner { background: linear-gradient(135deg, #5429e8, #7452f0); color: #fff; padding: 28px 44px 22px; }
  .banner h1 { font-family: inherit; font-size: 24px; margin: 0 0 8px; letter-spacing: -0.01em; }
  .contact { display: flex; flex-wrap: wrap; gap: 4px 16px; font-family: 'Segoe UI', system-ui, sans-serif; font-size: 11px; color: rgba(255,255,255,.88); }
  .job-tag { margin-top: 10px; font-family: 'Segoe UI', system-ui, sans-serif; font-size: 8px; letter-spacing: .04em; color: rgba(255,255,255,.7); text-transform: uppercase; }
  .body { padding: 26px 44px 36px; }
  section { margin-bottom: 20px; }
  h2 { break-after: avoid; page-break-after: avoid; }
  section:last-child { margin-bottom: 0; }
  h2 { font-family: 'Segoe UI', system-ui, sans-serif; font-size: 11px; font-weight: 700; color: #5429e8; text-transform: uppercase; letter-spacing: .06em; margin: 0 0 8px; padding-bottom: 6px; border-bottom: 1px solid #eee6fb; display: flex; align-items: center; gap: 7px; }
  h2::before { content: ''; width: 5px; height: 5px; border-radius: 50%; background: #5429e8; flex-shrink: 0; }
  p { margin: 0 0 7px; font-size: 11.5px; line-height: 1.55; }
  ul { margin: 0 0 7px; padding-left: 16px; }
  li { font-size: 11.5px; line-height: 1.55; margin-bottom: 3px; }
  .entry { break-inside: avoid; page-break-inside: avoid; margin-top: 14px; padding-top: 10px; border-top: 1px solid #f0eef8; }
  section>.entry:first-child, h2+.entry { margin-top: 0; padding-top: 0; border-top: none; }
  .role-meta { color: #6b6c7c; font-family: 'Segoe UI', system-ui, sans-serif; font-size: 10.5px; font-weight: 600; }
  .tags { line-height: 2.1; }
  .tags .chip { display: inline-block; background: #f3f1fb; color: #5429e8; border-radius: 10px; padding: 1px 8px; margin-right: 1px; font-family: 'Segoe UI', system-ui, sans-serif; font-size: 10px; }
  .tags .sep { color: transparent; font-size: 1px; }
</style>
</head>
<body>
  <div class="banner">
    <h1>${escapeHtml(name)}</h1>
    ${contacts.length > 0 ? `<div class="contact">${contacts.map((c) => `<span>${escapeHtml(c)}</span>`).join(' &nbsp;·&nbsp; ')}</div>` : ''}
    <div class="job-tag">Ajustado para: ${escapeHtml(jobTitle.toUpperCase())}</div>
  </div>
  <div class="body">${sectionsHtml}</div>
</body>
</html>`;
}

export async function renderResumePdf(jobTitle: string, adjustedText: string): Promise<Buffer> {
  const html = renderResumeHtml(jobTitle, adjustedText);
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
    args: ['--no-sandbox'],
  });
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'networkidle' });
    const pdf = await page.pdf({
      format: 'A4',
      printBackground: true,
      margin: { top: '10mm', bottom: '12mm', left: '0mm', right: '0mm' },
    });
    return Buffer.from(pdf);
  } finally {
    await browser.close();
  }
}
