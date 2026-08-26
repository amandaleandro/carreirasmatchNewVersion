import { FetchedJob } from "./types";

// A Sólides (ATS brasileiro, ex-Kenoby) não expõe uma API pública e
// documentada de listagem de vagas por empresa, ao contrário de Gupy/InHire.
// As páginas de vagas por tenant (ex.: "{empresa}.kenoby.com" /
// "vagas.solides.com.br/{empresa}") são renderizadas em JS sem um endpoint
// JSON público estável e conhecido — extrair dados exigiria scraping de HTML
// ou automação de browser, o que este projeto está deliberadamente evitando
// fora do caso já sinalizado (indeed.ts). Por isso este módulo é um stub até
// que se confirme um endpoint JSON público real.
export function isSolidesConfigured(): boolean {
  return false;
}

export async function fetchSolidesJobs(): Promise<FetchedJob[]> {
  return [];
}
