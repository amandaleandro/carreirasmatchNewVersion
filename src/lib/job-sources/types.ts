export type FetchedJob = {
  url: string;
  jobTitle: string;
  jobText: string;
  source: string;
  company?: string;
  location?: string;
  workMode?: "REMOTE" | "HYBRID" | "ONSITE";
  /**
   * Card S5.4 — data de publicação REAL informada pela fonte (quando ela
   * fornece), distinta de quando o CarreirasMatch importou a vaga. A maioria
   * dos adapters não tem esse dado e deve deixar `undefined` — nunca inventar
   * uma data aqui.
   */
  publishedAt?: Date;
};

export type JobSearchTerms = {
  titleEn: string;
  titlePt: string;
  keywords: string[];
};
