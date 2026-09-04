import { buildEvidenceLedger, guardClaims, type ClaimValidation } from './truth-guard';

const STOPWORDS = new Set(['para', 'com', 'que', 'uma', 'dos', 'das', 'the', 'and', 'por']);

function extractKeywords(text: string): string[] {
  const normalized = text.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
  const words = [...new Set(normalized.match(/[a-z][a-z+#.-]{2,}/g) || [])];
  return words.filter((word) => !STOPWORDS.has(word));
}

export type TailoredResume = {
  score: number;
  matchedKeywords: string[];
  missingKeywords: string[];
  prioritizedBullets: string[];
  suggestedSummary: string;
  truthGuard: ClaimValidation[];
};

export function tailorResume(input: { resumeText: string; jobTitle: string; jobText: string }): TailoredResume {
  const jobKeywords = extractKeywords(`${input.jobTitle} ${input.jobText}`);
  const resumeTextLower = input.resumeText.toLowerCase();
  const matchedKeywords = jobKeywords.filter((word) => resumeTextLower.includes(word)).slice(0, 12);
  const missingKeywords = jobKeywords.filter((word) => !resumeTextLower.includes(word)).slice(0, 8);
  const score = jobKeywords.length ? Math.min(Math.round((matchedKeywords.length / Math.min(jobKeywords.length, 24)) * 100), 98) : 0;

  const bullets = input.resumeText
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  const prioritizedBullets = [...bullets].sort((a, b) => {
    const aLower = a.toLowerCase();
    const bLower = b.toLowerCase();
    const aMatches = matchedKeywords.filter((word) => aLower.includes(word)).length;
    const bMatches = matchedKeywords.filter((word) => bLower.includes(word)).length;
    return bMatches - aMatches;
  });

  const suggestedSummary = matchedKeywords.length
    ? `Profissional com experiência em ${matchedKeywords.slice(0, 4).join(', ')}, alinhado(a) aos requisitos da vaga de ${input.jobTitle}.`
    : `Profissional buscando a posição de ${input.jobTitle}.`;

  const ledger = buildEvidenceLedger({ resumeText: input.resumeText });
  const truthGuard = guardClaims(matchedKeywords.slice(0, 4).map((keyword) => `Experiência com ${keyword}`), ledger, { requireDemonstrated: true });
  const approvedKeywords = truthGuard.filter((claim) => claim.allowed).map((claim) => claim.claim.replace(/^Experiência com /i, '')).slice(0, 4);
  const safeSummary = approvedKeywords.length
    ? `Profissional com experiência comprovada em ${approvedKeywords.join(', ')}, alinhado(a) aos requisitos da vaga de ${input.jobTitle}.`
    : `Profissional buscando a posição de ${input.jobTitle}.`;
  return { score, matchedKeywords, missingKeywords, prioritizedBullets, suggestedSummary: safeSummary, truthGuard };
}
