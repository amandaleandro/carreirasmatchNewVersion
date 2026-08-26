function normalize(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').trim();
}

const KNOWN_SECTION_HEADERS = new Set([
  'experiencia', 'experiencia profissional', 'historico profissional', 'work experience',
  'formacao', 'formacao academica', 'educacao', 'education',
  'competencias', 'competencias tecnicas', 'habilidades', 'skills',
  'certificacoes', 'certificacoes e cursos', 'idiomas', 'languages',
  'resumo', 'resumo profissional', 'perfil', 'perfil profissional', 'objetivo',
  'contato', 'contact', 'projetos', 'cursos', 'sobre', 'summary',
]);

function looksLikeHeading(line: string): boolean {
  if (line.length === 0 || line.length > 45) return false;
  const stripped = line.replace(/:$/, '');
  if (KNOWN_SECTION_HEADERS.has(normalize(stripped))) return true;
  const letters = stripped.replace(/[^a-zà-úA-ZÀ-Ú]/g, '');
  // Siglas curtas em caixa alta (CI/CD, AWS, API) não são seções — só considera se
  // tiver 2+ palavras, já que títulos de seção reais quase sempre são compostos.
  return letters.length >= 3 && /\s/.test(stripped.trim()) && stripped === stripped.toUpperCase() && stripped !== stripped.toLowerCase();
}

const EMAIL_RE = /[\w.+-]+@[\w-]+\.[a-z]{2,}/i;
const PHONE_RE = /(\(?\d{2}\)?\s?)?\d{4,5}-?\d{4}/;
function looksLikeContact(line: string): boolean {
  return line.length <= 60 && (EMAIL_RE.test(line) || PHONE_RE.test(line));
}

const DATE_RANGE_RE = /\b(19|20)\d{2}\b.{0,20}?(-|–|a)\s*.{0,16}?((19|20)\d{2}|atual|presente|hoje)/i;
const META_PREFIX_RE = /^(conclus[ãa]o|gradua[çc][ãa]o|per[íi]odo|carga hor[áa]ria)\s*:/i;
function looksLikeRoleMeta(line: string): boolean {
  if (line.length > 140) return false;
  if (META_PREFIX_RE.test(line)) return true;
  if (line.includes('|') && DATE_RANGE_RE.test(line)) return true;
  // "Empresa (contexto) — Cargo Mês de Ano – Atual" (padrão comum sem "|").
  return /—/.test(line) && DATE_RANGE_RE.test(line);
}

const MONTHS = 'janeiro|fevereiro|março|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro';
const MONTH_GLUED_RE = new RegExp(`([^\\s])(?=(?:${MONTHS})\\s+de\\s+\\d{4})`, 'gi');
// "Informação2021" (ano colado direto numa palavra, sem mês antes) — comum em "CursoXAno – AnoFinal".
const BARE_YEAR_GLUED_RE = /([a-zà-ú])((?:19|20)\d{2}\b)/gi;
// Em PDFs onde a quebra de linha se perde, "(SRE)Fevereiro de 2026" fica sem espaço.
function fixGluedDates(text: string): string {
  return text.replace(MONTH_GLUED_RE, '$1 ').replace(BARE_YEAR_GLUED_RE, '$1 $2');
}

const TAGS_PREFIX_RE = /^(tecnologias|stack|ferramentas|competências técnicas usadas)\s*:/i;
function tagsPrefixMatch(line: string): string | null {
  const match = line.match(TAGS_PREFIX_RE);
  return match ? match[0] : null;
}

const ROLE_KEYWORDS = new Set([
  'engineer', 'engenheiro', 'engenheira', 'developer', 'desenvolvedor', 'desenvolvedora',
  'analyst', 'analista', 'manager', 'gerente', 'designer', 'architect', 'arquiteto', 'arquiteta',
  'specialist', 'especialista', 'coordinator', 'coordenador', 'coordenadora', 'consultant',
  'consultor', 'consultora', 'director', 'diretor', 'diretora', 'owner', 'scrum', 'devops', 'sre',
]);

// Quando o nome e o cargo saem colados na mesma linha (ex.: "Amanda Silva DevOps Engineer"),
// quebra no início da primeira palavra que parece ser um cargo, mantendo o nome sozinho.
function splitNameFromRole(line: string): string {
  const words = line.split(/\s+/);
  if (words.length <= 4) return line;
  for (let i = 2; i < words.length; i++) {
    const bare = normalize(words[i]).replace(/[^a-z]/g, '');
    if (ROLE_KEYWORDS.has(bare)) return `${words.slice(0, i).join(' ')}\n${words.slice(i).join(' ')}`;
  }
  return line;
}

const HEADER_KEYWORDS = [
  'RESUMO PROFISSIONAL', 'EXPERIÊNCIA PROFISSIONAL', 'EXPERIENCIA PROFISSIONAL', 'HISTÓRICO PROFISSIONAL',
  'FORMAÇÃO ACADÊMICA', 'FORMAÇÃO', 'FORMACAO ACADEMICA', 'FORMACAO', 'EDUCAÇÃO', 'EDUCACAO',
  'COMPETÊNCIAS TÉCNICAS', 'COMPETENCIAS TECNICAS', 'COMPETÊNCIAS', 'COMPETENCIAS', 'HABILIDADES',
  'CERTIFICAÇÕES', 'CERTIFICACOES', 'IDIOMAS', 'OBJETIVO', 'PROJETOS', 'CURSOS',
];

// Alguns PDFs (ex.: exportados de templates com posicionamento absoluto) perdem as quebras de
// linha na extração de texto, virando um único parágrafo corrido com marcadores "•" inline.
// Sem isso, o parser trataria o currículo inteiro como uma única linha de "título".
function insertSyntheticBreaks(text: string): string {
  const newlineDensity = (text.match(/\n/g) || []).length / Math.max(text.length, 1);
  if (newlineDensity > 0.004) return text;
  let result = text.replace(/([^\n])\s*[•●▪]\s*/g, '$1\n• ');
  const headerPattern = new RegExp(`(${HEADER_KEYWORDS.join('|')})`, 'g');
  result = result.replace(headerPattern, '\n$1\n');
  // "Empresa — Cargo Mês de Ano – Atual" costuma emendar direto no fim da última frase da
  // experiência anterior, sem nenhum marcador — quebra logo após o ponto final anterior.
  const jobHeaderInlineRe = new RegExp(`([.!?)\\]]{1,2}\\s+)([A-ZÀ-Ú][^\\n]{2,80}?—[^\\n]{2,80}?(?:${MONTHS})\\s+de\\s+\\d{4})`, 'gi');
  result = result.replace(jobHeaderInlineRe, '$1\n$2');
  // Linhas com vários "|" (nome/tagline/contato colados sem quebra de linha) viram uma linha por
  // segmento — exceto quando parecem "Empresa | Cargo | Período", que devem ficar como roleMeta.
  result = result.split('\n').map((line) => {
    const pipeCount = (line.match(/\|/g) || []).length;
    if (pipeCount >= 3 || (pipeCount >= 2 && !DATE_RANGE_RE.test(line))) {
      return line.split('|').map((s) => s.trim()).join('\n');
    }
    return line;
  }).join('\n');
  const lines = result.split('\n');
  const firstNonEmpty = lines.findIndex((l) => l.trim().length > 0);
  if (firstNonEmpty >= 0) lines[firstNonEmpty] = splitNameFromRole(lines[firstNonEmpty].trim());
  return lines.join('\n');
}

export type ResumeBlock = { type: 'title' | 'contact' | 'heading' | 'roleMeta' | 'tags' | 'bullet' | 'text'; text: string; items?: string[] };

export function parseResumeBlocks(rawText: string): ResumeBlock[] {
  const text = insertSyntheticBreaks(fixGluedDates(rawText));
  const lines = text.split('\n');
  const blocks: ResumeBlock[] = [];
  let sawTitle = false;
  let inHeaderZone = true;
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (!sawTitle) {
      blocks.push({ type: 'title', text: line });
      sawTitle = true;
      continue;
    }
    if (/^[-•*]\s+/.test(line)) {
      inHeaderZone = false;
      blocks.push({ type: 'bullet', text: line.replace(/^[-•*]\s+/, '') });
      continue;
    }
    if (looksLikeHeading(line)) {
      inHeaderZone = false;
      blocks.push({ type: 'heading', text: line.replace(/:$/, '') });
      continue;
    }
    const tagsPrefix = tagsPrefixMatch(line);
    if (tagsPrefix) {
      inHeaderZone = false;
      const items = line.slice(tagsPrefix.length).split(',').map((s) => s.trim()).filter(Boolean);
      blocks.push({ type: 'tags', text: tagsPrefix.replace(/:$/, ''), items });
      continue;
    }
    if (!inHeaderZone && looksLikeRoleMeta(line)) {
      blocks.push({ type: 'roleMeta', text: line });
      continue;
    }
    const looksLikeShortTag = line.length <= 40 && !/[.!?]$/.test(line);
    if (inHeaderZone && (looksLikeContact(line) || looksLikeShortTag)) {
      blocks.push({ type: 'contact', text: line });
      continue;
    }
    inHeaderZone = false;
    blocks.push({ type: 'text', text: line });
  }
  return blocks;
}

export type SectionContent = { type: 'text' | 'bulletGroup' | 'roleMeta' | 'tags'; items: string[]; label?: string };
export type ResumeSection = { heading: string | null; content: SectionContent[] };
export type StructuredResume = { name: string; contacts: string[]; sections: ResumeSection[] };

export function structureResume(text: string): StructuredResume {
  const blocks = parseResumeBlocks(text);
  const name = blocks.find((b) => b.type === 'title')?.text || '';
  const contacts = blocks.filter((b) => b.type === 'contact').map((b) => b.text);
  const sections: ResumeSection[] = [{ heading: null, content: [] }];
  for (const block of blocks) {
    if (block.type === 'title' || block.type === 'contact') continue;
    if (block.type === 'heading') { sections.push({ heading: block.text, content: [] }); continue; }
    const current = sections[sections.length - 1];
    const last = current.content[current.content.length - 1];
    if (block.type === 'bullet') {
      if (last?.type === 'bulletGroup') last.items.push(block.text);
      else current.content.push({ type: 'bulletGroup', items: [block.text] });
    } else if (block.type === 'roleMeta') {
      current.content.push({ type: 'roleMeta', items: [block.text] });
    } else if (block.type === 'tags') {
      current.content.push({ type: 'tags', items: block.items || [], label: block.text });
    } else {
      current.content.push({ type: 'text', items: [block.text] });
    }
  }
  return { name, contacts, sections: sections.filter((s) => s.content.length > 0) };
}
