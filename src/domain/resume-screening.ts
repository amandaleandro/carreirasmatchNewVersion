const MANDATORY_MARKERS = ['obrigatorio', 'obrigatoria', 'obrigatoriamente', 'necessario', 'necessaria', 'indispensavel', 'requisito eliminatorio', 'pre-requisito'];
const NOISE_WORDS = [
  'para', 'com', 'que', 'uma', 'dos', 'das', 'the', 'and', 'por', 'ou', 'anos', 'ano',
  'empresa', 'vaga', 'vagas', 'equipe', 'time', 'atuar', 'atuacao', 'trabalhar', 'trabalho',
  'responsavel', 'responsabilidades', 'conhecimento', 'conhecimentos', 'experiencia', 'experiencias',
  'ambiente', 'processo', 'processos', 'projeto', 'projetos', 'area', 'produto', 'produtos',
  'cliente', 'clientes', 'mercado', 'oportunidade', 'oportunidades', 'buscamos', 'procuramos',
  'desenvolver', 'junto', 'forma', 'tempo', 'local', 'modelo', 'perfil', 'candidato', 'candidata',
  'diferencial', 'diferenciais', 'beneficios', 'salario', 'contratacao', 'regime', 'nivel',
  'atividades', 'atividade', 'funcao', 'funcoes', 'requisitos', 'desejavel', 'desejaveis',
  'engenheiro', 'engenheiros', 'engenheira', 'engenheiras', 'desenvolvedor', 'desenvolvedores',
  'analista', 'analistas', 'especialista', 'especialistas', 'profissional', 'profissionais',
  'pessoa', 'pessoas', 'solida', 'solido', 'solidos', 'solidas', 'bons', 'boas', 'boa', 'bom',
  'forte', 'fortes', 'ampla', 'amplo', 'robusta', 'robusto', 'excelente', 'excelentes',
  'similares', 'similar', 'avancados', 'avancadas', 'show', 'more', 'less', 'apply', 'save',
  'share', 'report', 'read',
];
const STOPWORDS = new Set([...NOISE_WORDS, ...MANDATORY_MARKERS.flatMap((marker) => marker.split(' '))]);
const YEARS_PATTERN = /(\d{1,2})\+?\s*anos?/i;

const SKILL_GROUPS: Record<string, string> = {
  aws: 'Cloud (AWS/Azure/GCP)', azure: 'Cloud (AWS/Azure/GCP)', gcp: 'Cloud (AWS/Azure/GCP)', cloud: 'Cloud (AWS/Azure/GCP)',
  docker: 'Containers (Docker/Kubernetes)', kubernetes: 'Containers (Docker/Kubernetes)', k8s: 'Containers (Docker/Kubernetes)', containers: 'Containers (Docker/Kubernetes)', container: 'Containers (Docker/Kubernetes)',
  terraform: 'Infraestrutura como código (IaC)', iac: 'Infraestrutura como código (IaC)', ansible: 'Infraestrutura como código (IaC)', puppet: 'Infraestrutura como código (IaC)', chef: 'Infraestrutura como código (IaC)',
  python: 'Scripting (Python/Bash)', bash: 'Scripting (Python/Bash)', shell: 'Scripting (Python/Bash)', scripting: 'Scripting (Python/Bash)',
  jenkins: 'CI/CD', gitlab: 'CI/CD', github: 'CI/CD', cicd: 'CI/CD',
  prometheus: 'Observabilidade', grafana: 'Observabilidade', observabilidade: 'Observabilidade', monitoring: 'Observabilidade', elk: 'Observabilidade', datadog: 'Observabilidade',
  automacao: 'Automação', automation: 'Automação',
};
const DISPLAY_OVERRIDE: Record<string, string> = { sql: 'SQL', api: 'API', css: 'CSS', html: 'HTML', http: 'HTTP', rest: 'REST', graphql: 'GraphQL', crm: 'CRM', erp: 'ERP', sre: 'SRE', devops: 'DevOps', ml: 'ML', ingles: 'Inglês', frances: 'Francês', alemao: 'Alemão' };
const KNOWN_SKILLS = new Set([
  ...Object.keys(SKILL_GROUPS),
  'java', 'javascript', 'typescript', 'sql', 'nosql', 'linux', 'git', 'react', 'node', 'nodejs',
  'vue', 'angular', 'django', 'flask', 'spring', 'microservices', 'kafka', 'rabbitmq', 'redis',
  'postgresql', 'postgres', 'mysql', 'mongodb', 'api', 'rest', 'graphql', 'scrum', 'agile', 'kanban',
  'devops', 'sre', 'ml', 'ai', 'excel', 'powerbi', 'tableau', 'sap', 'salesforce', 'ingles',
  'espanhol', 'frances', 'alemao', 'mandarim', 'html', 'css', 'php', 'ruby', 'go', 'golang', 'swift', 'kotlin',
  'junior', 'pleno', 'plena', 'senior', 'staff', 'lead', 'principal', 'lider',
]);
const LANGUAGE_WORDS = new Set(['ingles', 'espanhol', 'frances', 'alemao', 'mandarim']);
const SENIORITY_WORDS = new Set(['junior', 'pleno', 'plena', 'senior', 'staff', 'principal', 'lead', 'lider']);
const EDUCATION_WORDS = new Set(['graduacao', 'pos-graduacao', 'mba', 'bacharelado', 'licenciatura', 'tecnologo', 'tecnologia']);
const WORK_MODE_WORDS = new Set(['remoto', 'remota', 'hibrido', 'hibrida', 'presencial', 'remote', 'hybrid', 'onsite']);

function canonicalize(word: string): string {
  if (SKILL_GROUPS[word]) return SKILL_GROUPS[word];
  return DISPLAY_OVERRIDE[word] || word.charAt(0).toUpperCase() + word.slice(1);
}
function categoryForWord(word: string, line: string): RequirementCategory {
  const normalizedLine = normalize(line);
  if (LANGUAGE_WORDS.has(word)) return 'idioma';
  if (SENIORITY_WORDS.has(word)) return 'senioridade';
  if (EDUCATION_WORDS.has(word)) return 'formacao';
  if (WORK_MODE_WORDS.has(word)) return 'regime';
  if (YEARS_PATTERN.test(normalizedLine) || /experienc|historico|atuacao/.test(normalizedLine)) return 'experiencia';
  if (/localiza|cidade|estado|residir|regiao/.test(normalizedLine)) return 'localizacao';
  return 'skill';
}
const RESULT_MARKERS = /\b(\d+%|\d+x|reduz|aument|melhor|otimiz|economiz|entreg|implement|liderei|conduzi|criei|migrei)/i;
const EXPERIENCE_HEADER = /(experi[êe]ncia|hist[óo]rico profissional|work experience)/i;
const CONTACT_EMAIL = /[\w.+-]+@[\w-]+\.[a-z]{2,}/i;
const CONTACT_PHONE = /(\(?\d{2}\)?\s?)?\d{4,5}-?\d{4}/;

function normalize(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
}

function extractKeywords(text: string): string[] {
  const normalized = normalize(text);
  const words = [...new Set(normalized.match(/[a-z][a-z+#.-]{2,}/g) || [])];
  return words.filter((word) => !STOPWORDS.has(word));
}

export type AtsField = { label: string; tip: string };
export type AtsParsing = {
  rating: 'boa' | 'parcial' | 'ruim';
  found: string[];
  missing: AtsField[];
};

const ATS_TIPS: Record<string, string> = {
  'nome': 'Coloque seu nome completo na primeira linha do currículo, sem ícones ou caixas de texto.',
  'e-mail': 'Inclua um e-mail visível como texto simples (não como imagem) perto do seu nome.',
  'telefone': 'Adicione um telefone de contato em formato padrão, ex: (11) 91234-5678.',
  'experiência profissional': 'Crie uma seção com o título "Experiência Profissional" listando cargo, empresa e período.',
  'formação': 'Adicione uma seção "Formação" com curso e instituição.',
  'competências': 'Liste suas competências técnicas em uma seção separada, ex: "Competências: Terraform, Kubernetes".',
};

export function checkAtsParsing(resumeText: string): AtsParsing {
  const normalized = normalize(resumeText);
  const checks: Array<[string, boolean]> = [
    ['nome', resumeText.trim().split('\n')[0]?.trim().length > 0],
    ['e-mail', CONTACT_EMAIL.test(resumeText)],
    ['telefone', CONTACT_PHONE.test(resumeText)],
    ['experiência profissional', EXPERIENCE_HEADER.test(normalized)],
    ['formação', /(forma[çc][ãa]o|educa[çc][ãa]o|education)/i.test(normalized)],
    ['competências', /(compet[êe]ncias|habilidades|skills)/i.test(normalized)],
  ];
  const found = checks.filter(([, present]) => present).map(([label]) => label);
  const missing = checks.filter(([, present]) => !present).map(([label]) => ({ label, tip: ATS_TIPS[label] }));
  const rating = missing.length === 0 ? 'boa' : missing.length <= 2 ? 'parcial' : 'ruim';
  return { rating, found, missing };
}

export type RequirementCategory = 'skill' | 'idioma' | 'experiencia' | 'senioridade' | 'formacao' | 'localizacao' | 'regime';
export type Requirement = { label: string; type: 'obrigatorio' | 'desejavel'; keywords: string[]; category: RequirementCategory };

export function deriveRequirements(jobText: string): Requirement[] {
  const lines = jobText.split(/\n|\.(?=\s|$)/).map((line) => line.trim()).filter(Boolean);
  const rawEntries: Array<{ word: string; type: 'obrigatorio' | 'desejavel'; category: RequirementCategory }> = [];
  for (const line of lines) {
    const normalizedLine = normalize(line);
    const markerIndex = MANDATORY_MARKERS.map((marker) => normalizedLine.indexOf(marker)).find((idx) => idx >= 0);
    const isMandatory = markerIndex !== undefined;
    const relevantText = isMandatory ? line.slice(0, markerIndex) : line;
    const candidateWords = extractKeywords(relevantText).slice(isMandatory ? -2 : 0, isMandatory ? undefined : 4);
    const dictWords = candidateWords.filter((word) => KNOWN_SKILLS.has(word));
    const words = dictWords.length > 0 ? dictWords : isMandatory ? candidateWords.slice(-1) : [];
    for (const word of words) rawEntries.push({ word, type: isMandatory ? 'obrigatorio' : 'desejavel', category: categoryForWord(word, line) });
  }
  const groups = new Map<string, Requirement>();
  for (const { word, type, category } of rawEntries) {
    const label = canonicalize(word);
    const existing = groups.get(label);
    if (existing) {
      if (type === 'obrigatorio') existing.type = 'obrigatorio';
      if (!existing.keywords.includes(word)) existing.keywords.push(word);
    } else {
      groups.set(label, { label, type, keywords: [word], category });
    }
  }
  return [...groups.values()].slice(0, 16);
}

export function extractRequiredYears(jobText: string): number | null {
  const mandatoryLine = jobText
    .split(/\n|\.(?=\s|$)/)
    .find((line) => YEARS_PATTERN.test(line) && MANDATORY_MARKERS.some((marker) => normalize(line).includes(marker)));
  const match = (mandatoryLine || jobText).match(YEARS_PATTERN);
  return match ? Number(match[1]) : null;
}

export function estimateCandidateYears(resumeText: string): number | null {
  const currentYear = new Date().getFullYear();
  const years = [...resumeText.matchAll(/\b(19|20)\d{2}\b/g)].map((m) => Number(m[0])).filter((y) => y <= currentYear);
  if (years.length === 0) return null;
  return currentYear - Math.min(...years);
}

export type SeniorityAssessment = { required: string | null; candidate: string | null; status: 'compativel' | 'incerto' | 'desalinhado'; explanation: string };
export function assessSeniority(jobTitle: string, resumeText: string): SeniorityAssessment {
  const title = normalize(jobTitle);
  const required = [...SENIORITY_WORDS].find((level) => new RegExp(`\\b${level}\\b`).test(title)) || null;
  const resume = normalize(resumeText);
  const candidate = [...SENIORITY_WORDS].find((level) => new RegExp(`\\b${level}\\b`).test(resume)) || null;
  if (!required) return { required: null, candidate, status: 'incerto', explanation: 'A vaga não informa uma senioridade explícita.' };
  if (candidate === required || (required === 'senior' && /lead|staff|principal/.test(resume)) || (required === 'pleno' && /senior|lead|staff|principal/.test(resume))) return { required, candidate, status: 'compativel', explanation: `O currículo traz evidência compatível com o nível ${required}.` };
  if (!candidate) return { required, candidate, status: 'incerto', explanation: `A vaga pede nível ${required}, mas o currículo não informa claramente a senioridade.` };
  return { required, candidate, status: 'desalinhado', explanation: `A vaga pede nível ${required}, enquanto o currículo indica ${candidate}.` };
}

export type KnockoutResult = {
  risk: 'baixo' | 'medio' | 'alto';
  total: number;
  met: number;
  unmet: Requirement[];
  requiredYears: number | null;
  candidateYears: number | null;
};

export function checkKnockout(requirements: Requirement[], resumeText: string, jobText = ''): KnockoutResult {
  const resumeNormalized = normalize(resumeText);
  const mandatory = requirements.filter((r) => r.type === 'obrigatorio');
  const unmetSkills = mandatory.filter((r) => !r.keywords.some((keyword) => resumeNormalized.includes(keyword)));
  const requiredYears = extractRequiredYears(jobText);
  const candidateYears = estimateCandidateYears(resumeText);
  const yearsUnmet = requiredYears !== null && candidateYears !== null && candidateYears < requiredYears;
  const unmet = yearsUnmet ? [...unmetSkills, { label: `${requiredYears}+ anos de experiência`, type: 'obrigatorio' as const, keywords: [], category: 'skill' as const }] : unmetSkills;
  const total = mandatory.length + (requiredYears !== null ? 1 : 0);
  const met = total - unmet.length;
  const risk = total === 0 ? 'baixo' : unmet.length === 0 ? 'baixo' : unmet.length / total > 0.4 ? 'alto' : 'medio';
  return { risk, total, met, unmet, requiredYears, candidateYears };
}

export type EvidenceLevel = 0 | 1 | 2 | 3;
export type RequirementMatch = Requirement & { evidence: EvidenceLevel; evidenceSnippet: string | null };

function evidenceFor(keywords: string[], resumeText: string, resumeNormalized: string): { evidence: EvidenceLevel; evidenceSnippet: string | null } {
  const presentKeywords = keywords.filter((keyword) => resumeNormalized.includes(keyword));
  if (presentKeywords.length === 0) return { evidence: 0, evidenceSnippet: null };
  const sentences = resumeText.split(/\n|\.(?=\s|$)/).map((s) => s.trim()).filter(Boolean);
  const matchingSentences = sentences.filter((sentence) => {
    const normalizedSentence = normalize(sentence);
    return presentKeywords.some((keyword) => normalizedSentence.includes(keyword));
  });
  const resultSentence = matchingSentences.find((sentence) => RESULT_MARKERS.test(sentence));
  const contextSentence = matchingSentences.find((sentence) => sentence.length > 40);
  if (resultSentence) return { evidence: 3, evidenceSnippet: resultSentence };
  if (contextSentence) return { evidence: 2, evidenceSnippet: contextSentence };
  return { evidence: 1, evidenceSnippet: matchingSentences[0] || null };
}

export function matchRequirements(requirements: Requirement[], resumeText: string): RequirementMatch[] {
  const resumeNormalized = normalize(resumeText);
  return requirements.map((requirement) => ({
    ...requirement,
    ...evidenceFor(requirement.keywords, resumeText, resumeNormalized),
  }));
}

export type RecruiterScan = {
  decision: 'candidate-se' | 'ajuste-antes' | 'baixa-aderencia' | 'sem-dados';
  technicalScore: number | null;
  evidenceScore: number | null;
  summary: string;
};

function scoreFromMatches(matches: RequirementMatch[]): { technicalScore: number | null; evidenceScore: number | null } {
  if (matches.length === 0) return { technicalScore: null, evidenceScore: null };
  const present = matches.filter((m) => m.evidence > 0).length;
  const strongEvidence = matches.filter((m) => m.evidence >= 2).length;
  return {
    technicalScore: Math.round((present / matches.length) * 100),
    evidenceScore: Math.round((strongEvidence / matches.length) * 100),
  };
}

export function buildRecruiterScan(knockout: KnockoutResult, matches: RequirementMatch[]): RecruiterScan {
  const { technicalScore, evidenceScore } = scoreFromMatches(matches);
  if (matches.length === 0) {
    return { decision: 'sem-dados', technicalScore, evidenceScore, summary: 'Não conseguimos identificar requisitos técnicos claros no texto da vaga para comparar com seu currículo. Revise a vaga manualmente antes de decidir.' };
  }
  if (knockout.risk === 'alto') {
    const names = knockout.unmet.map((r) => r.label).join(', ');
    return { decision: 'baixa-aderencia', technicalScore, evidenceScore, summary: `${knockout.unmet.length} requisito(s) obrigatório(s) sem evidência no currículo: ${names}.` };
  }
  if (knockout.risk === 'medio' || (technicalScore ?? 0) < 60) {
    const names = knockout.unmet.map((r) => r.label).join(', ');
    return { decision: 'ajuste-antes', technicalScore, evidenceScore, summary: knockout.unmet.length ? `Perfil compatível, mas falta evidência de: ${names}.` : 'Perfil compatível, mas há requisitos importantes sem evidência clara.' };
  }
  return { decision: 'candidate-se', technicalScore, evidenceScore, summary: 'Requisitos obrigatórios atendidos e boa aderência técnica.' };
}

export type Priority = 'alta' | 'media' | 'baixa';
export type Recommendation = RequirementMatch & { priority: Priority; action: string };

const ACTION_BY_EVIDENCE: Record<EvidenceLevel, (label: string) => string> = {
  0: (label) => `Seu currículo não menciona "${label}". Só adicione se você realmente tiver essa experiência — descreva onde e como a aplicou.`,
  1: (label) => `"${label}" aparece só na lista de competências. Associe a uma experiência concreta: empresa, projeto ou atividade em que foi usada.`,
  2: (label) => `"${label}" já está descrito em uma experiência, mas falta um resultado. Adicione um número, percentual ou impacto gerado.`,
  3: () => '',
};

export function buildRecommendations(matches: RequirementMatch[]): Recommendation[] {
  return matches
    .filter((m) => m.evidence < 3)
    .map((m) => {
      const priority: Priority = m.type === 'obrigatorio' && m.evidence === 0 ? 'alta'
        : m.type === 'obrigatorio' || m.evidence === 0 ? 'media'
        : 'baixa';
      return { ...m, priority, action: ACTION_BY_EVIDENCE[m.evidence](m.label) };
    })
    .sort((a, b) => {
      const order: Record<Priority, number> = { alta: 0, media: 1, baixa: 2 };
      return order[a.priority] - order[b.priority];
    });
}

export type ResumeChange = { label: string; kind: 'adicionado' | 'sinalizado'; description: string };
export type AdjustedResume = { adjustedText: string; changes: ResumeChange[] };

export function buildAdjustedResume(input: { resumeText: string; jobTitle: string; recommendations: Recommendation[]; confirmedLabels: string[] }): AdjustedResume {
  const confirmed = new Set(input.confirmedLabels);
  const changes: ResumeChange[] = [];
  const addedLines: string[] = [];
  const flaggedLines: string[] = [];

  for (const r of input.recommendations) {
    if (r.evidence === 0 && confirmed.has(r.label)) {
      addedLines.push(`- Experiência com ${r.label}.`);
      changes.push({ label: r.label, kind: 'adicionado', description: `Adicionamos uma linha para "${r.label}" porque você confirmou ter essa experiência. Se quiser, detalhe onde e como usou no modo de edição.` });
    } else if (r.evidence === 2) {
      flaggedLines.push(`- ${r.label}: [COMPLETE — qual foi o resultado/impacto dessa experiência? ex: redução de tempo, custo ou falhas]`);
      changes.push({ label: r.label, kind: 'sinalizado', description: `"${r.label}" já tem contexto no seu currículo, mas falta um resultado. Sinalizamos com [COMPLETE] onde adicionar.` });
    }
  }

  let adjustedText = input.resumeText.trimEnd();
  if (addedLines.length > 0) {
    adjustedText += `\n\nCompetências adicionais aplicadas — ${input.jobTitle}\n${addedLines.join('\n')}`;
  }
  if (flaggedLines.length > 0) {
    adjustedText += `\n\nPontos para completar antes de enviar\n${flaggedLines.join('\n')}`;
  }
  return { adjustedText, changes };
}

export type RecruiterImpression = { clear: string[]; unclear: string[] };

export function buildRecruiterImpression(matches: RequirementMatch[]): RecruiterImpression {
  const clear = matches.filter((m) => m.evidence >= 2).map((m) => m.label);
  const unclear = matches.filter((m) => m.evidence < 2).map((m) => m.label);
  return { clear, unclear };
}

export type ScreeningResult = {
  atsParsing: AtsParsing;
  knockout: KnockoutResult;
  requirementMatches: RequirementMatch[];
  recruiterScan: RecruiterScan;
  recommendations: Recommendation[];
  recruiterImpression: RecruiterImpression;
  seniority: SeniorityAssessment;
  qualityAudit: ResumeQualityAudit;
};

export type ResumeQualityAudit = { score: number; strengths: string[]; issues: { priority: 'alta' | 'media' | 'baixa'; title: string; action: string }[] };
export function auditResumeQuality(text: string): ResumeQualityAudit { const normalized = normalize(text); const strengths: string[] = []; const issues: ResumeQualityAudit['issues'] = []; const sections = [/(experi[Ãªe]ncia|work experience)/, /(forma[Ã§c][Ã£a]o|education)/, /(compet[Ãªe]ncias|skills)/].filter(pattern => pattern.test(normalized)).length; if (CONTACT_EMAIL.test(text)) strengths.push('Contato por e-mail visível'); else issues.push({ priority: 'alta', title: 'Contato principal ausente', action: 'Inclua e-mail e telefone como texto simples no topo.' }); if (sections >= 2) strengths.push('Seções principais identificáveis'); else issues.push({ priority: 'alta', title: 'Estrutura difícil de localizar', action: 'Use títulos claros para Experiência, Formação e Competências.' }); const quantified = (text.match(/\b\d+(?:[.,]\d+)?\s*(?:%|mil|k|x| pessoas| clientes| projetos)/gi) || []).length; if (quantified) strengths.push('Há resultados ou números no texto'); else issues.push({ priority: 'alta', title: 'Poucos resultados mensuráveis', action: 'Inclua escala, tempo, volume, custo, receita ou percentual quando forem verdadeiros.' }); const actionVerbs = (normalized.match(/\b(liderei|criei|implementei|reduzi|aumentei|estruturei|automatizei|desenvolvi|conduzi|implementei)\b/g) || []).length; if (actionVerbs >= 2) strengths.push('Experiências usam verbos de ação'); else issues.push({ priority: 'media', title: 'Experiências pouco orientadas a ação', action: 'Comece os bullets com verbos de ação e descreva o resultado entregue.' }); if (/foto|idade|estado civil|cpf|rg/.test(normalized)) issues.push({ priority: 'baixa', title: 'Informações pessoais desnecessárias', action: 'Remova foto, idade, documentos e estado civil, salvo exigência explícita da vaga.' }); const score = Math.max(0, Math.min(100, 45 + strengths.length * 12 - issues.filter(issue => issue.priority === 'alta').length * 10)); return { score, strengths, issues }; }

export function screenResume(input: { resumeText: string; jobTitle: string; jobText: string }): ScreeningResult {
  const atsParsing = checkAtsParsing(input.resumeText);
  const requirements = deriveRequirements(`${input.jobTitle}\n${input.jobText || ''}`);
  const knockout = checkKnockout(requirements, input.resumeText, input.jobText);
  const requirementMatches = matchRequirements(requirements, input.resumeText);
  const recruiterScan = buildRecruiterScan(knockout, requirementMatches);
  const recommendations = buildRecommendations(requirementMatches);
  const recruiterImpression = buildRecruiterImpression(requirementMatches);
  const seniority = assessSeniority(input.jobTitle, input.resumeText);
  return { atsParsing, knockout, requirementMatches, recruiterScan, recommendations, recruiterImpression, seniority, qualityAudit: auditResumeQuality(input.resumeText) };
}
