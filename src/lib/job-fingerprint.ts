type FingerprintInput = {
  jobTitle: string;
  company?: string | null;
  location?: string | null;
};

/** Normaliza uma string: minúsculas, sem acento, sem espaços nas pontas, espaços internos colapsados. */
function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

/**
 * Gera uma chave normalizada combinando título + empresa + localização, usada
 * para deduplicar vagas equivalentes vindas de fontes diferentes (ex.: a
 * mesma vaga publicada tanto na Gupy quanto no Greenhouse da empresa).
 */
export function jobFingerprint(job: FingerprintInput): string {
  const title = normalize(job.jobTitle ?? "");
  const company = normalize(job.company ?? "");
  const location = normalize(job.location ?? "");
  return [title, company, location].filter(Boolean).join("|");
}
