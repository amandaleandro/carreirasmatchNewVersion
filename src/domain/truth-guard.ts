export type EvidenceSourceKind = 'curriculo' | 'perfil' | 'confirmacao_usuario';
export type TruthGuardStatus = 'comprovada' | 'demonstrada' | 'mencionada' | 'ausente' | 'bloqueada' | 'requer_confirmacao';

export type EvidenceRecord = {
  id: string;
  text: string;
  source: EvidenceSourceKind;
  sourceLabel: string;
  normalizedTokens: string[];
};

export type ClaimValidation = {
  claim: string;
  status: TruthGuardStatus;
  allowed: boolean;
  requiresConfirmation: boolean;
  evidence: EvidenceRecord[];
  reason: string;
};

export type EvidenceLedger = { records: EvidenceRecord[] };

function normalize(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
}

function tokens(text: string): string[] {
  return [...new Set(normalize(text).match(/[a-z][a-z0-9+#.-]{2,}/g) || [])]
    .filter((token) => !['para', 'com', 'que', 'uma', 'dos', 'das', 'the', 'and', 'por', 'uma', 'experiencia', 'profissional', 'alinhado', 'requisito'].includes(token));
}

function recordsFromText(text: string | undefined, source: EvidenceSourceKind, prefix: string, label: string): EvidenceRecord[] {
  if (!text?.trim()) return [];
  return text.split(/\r?\n|[.!?](?=\s|$)/).map((line) => line.trim()).filter(Boolean).map((line, index) => ({
    id: `${prefix}-${index + 1}`,
    text: line,
    source,
    sourceLabel: label,
    normalizedTokens: tokens(line),
  }));
}

export function buildEvidenceLedger(input: { resumeText?: string; profileText?: string; confirmedClaims?: string[] }): EvidenceLedger {
  const records = [
    ...recordsFromText(input.resumeText, 'curriculo', 'resume', 'Currículo'),
    ...recordsFromText(input.profileText, 'perfil', 'profile', 'Perfil profissional'),
    ...(input.confirmedClaims || []).flatMap((claim, index) => recordsFromText(claim, 'confirmacao_usuario', 'confirmation', `Confirmação ${index + 1}`)),
  ];
  return { records };
}

function evidenceLevel(record: EvidenceRecord): Exclude<TruthGuardStatus, 'ausente' | 'bloqueada' | 'requer_confirmacao'> {
  if (record.source === 'confirmacao_usuario') return 'comprovada';
  if (/\b(reduz|aument|melhor|otimiz|economiz|entreg|implement|liderei|conduzi|criei|migrei|resultado|impacto)\w*/i.test(record.text) || /\d+\s*%/.test(record.text)) return 'comprovada';
  if (record.source === 'curriculo' && record.text.length > 40) return 'demonstrada';
  return 'mencionada';
}

export function validateClaim(claim: string, ledger: EvidenceLedger, options: { requireDemonstrated?: boolean; allowConfirmation?: boolean } = {}): ClaimValidation {
  const claimTokens = tokens(claim);
  if (!claim.trim() || claimTokens.length === 0) return { claim, status: 'bloqueada', allowed: false, requiresConfirmation: false, evidence: [], reason: 'A afirmação está vazia ou não contém conteúdo verificável.' };
  const evidence = ledger.records.filter((record) => {
    const overlap = claimTokens.filter((token) => record.normalizedTokens.includes(token)).length;
    return overlap >= Math.max(1, Math.ceil(claimTokens.length * 0.75));
  });
  if (evidence.length === 0) return { claim, status: options.allowConfirmation ? 'requer_confirmacao' : 'bloqueada', allowed: false, requiresConfirmation: options.allowConfirmation === true, evidence: [], reason: 'Não encontramos informação no currículo, perfil ou confirmações que sustente esta afirmação.' };
  const strongest = evidence.some((record) => evidenceLevel(record) === 'comprovada') ? 'comprovada' : evidence.some((record) => evidenceLevel(record) === 'demonstrada') ? 'demonstrada' : 'mencionada';
  const allowed = options.requireDemonstrated ? strongest === 'demonstrada' || strongest === 'comprovada' : true;
  return { claim, status: allowed ? strongest : 'requer_confirmacao', allowed, requiresConfirmation: !allowed, evidence: evidence.slice(0, 3), reason: allowed ? `Sustentada por ${evidence.length} evidência(s) rastreável(is).` : 'Há uma menção, mas falta contexto suficiente para apresentar isso como experiência comprovada.' };
}

export function guardClaims(claims: string[], ledger: EvidenceLedger, options?: { requireDemonstrated?: boolean; allowConfirmation?: boolean }): ClaimValidation[] {
  return claims.map((claim) => validateClaim(claim, ledger, options));
}
