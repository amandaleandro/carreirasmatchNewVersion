import { prisma } from "@/lib/prisma";
import { fetchArbeitnowJobs } from "./arbeitnow";
import { fetchRemoteOkJobs } from "./remoteok";
import { fetchAdzunaJobs, isAdzunaConfigured } from "./adzuna";
import { fetchLinkedInJobs } from "./linkedin";
import { fetchGupyJobs } from "./gupy";
import { fetchInhireJobs } from "./inhire";
import { fetchTheMuseJobs } from "./themuse";
import { fetchJoobleJobs, isJoobleConfigured } from "./jooble";
import { fetchGlassdoorJobs, isGlassdoorConfigured } from "./glassdoor";
import { fetchHimalayasJobs } from "./himalayas";
import { fetchRemoteJobsOrgJobs } from "./remotejobsorg";
import { fetchSolidesJobs, isSolidesConfigured } from "./solides";
import { fetchJobicyJobs } from "./jobicy";
import { fetchRemotiveJobs } from "./remotive";
import { fetchGreenhouseJobs, isGreenhouseConfigured } from "./greenhouse";
import { fetchLeverJobs, isLeverConfigured } from "./lever";
import { fetchAshbyJobs, isAshbyConfigured } from "./ashby";
import { fetchSmartRecruitersJobs, isSmartRecruitersConfigured } from "./smartrecruiters";
import { fetchWebSearchJobs } from "./websearch";
import { FetchedJob, JobSearchTerms } from "./types";
import { classifyJobForStorage } from "@/lib/feed-tags";

export type RequestContext = {
  userIp: string;
  userAgent: string;
};

function toSourceError(sourceName: string, reason: unknown): string {
  const message = reason instanceof Error ? reason.message : "erro desconhecido";

  if (message.includes("403")) {
    return `${sourceName}: fonte externa bloqueou a consulta`;
  }

  return `${sourceName}: ${message}`;
}

// A Gupy tem uma API pública, sem chave e paginada (sem rate-limit próprio conhecido), diferente
// das outras fontes que dependem do termo único que gira no scheduler (1 termo a cada execução,
// ~1 semana pra cobrir os 20 termos). Aqui buscamos várias categorias amplas em paralelo a cada
// execução, então a Gupy não fica presa ao mesmo rodízio lento das fontes mais restritas.
// Lista bem menor que a da Gupy: a busca "guest" do LinkedIn não é uma API pública documentada,
// então cada termo extra é uma sequência de até 6 chamadas de página + até 40 de detalhe (ver
// linkedin.ts, que já roda os termos em série com pausa, nunca em paralelo). Mais que uns poucos
// termos por execução aumentaria o risco de bloqueio sem necessidade.
const LINKEDIN_EXTRA_QUERIES = ["Estágio", "Atendimento ao Cliente"];

const GUPY_QUERIES = [
  "Assistente Administrativo",
  "Atendimento ao Cliente",
  "Vendedor",
  "Estágio",
  "Jovem Aprendiz",
  "Auxiliar Administrativo",
  "Analista",
  "Desenvolvedor",
  "Recepcionista",
  "Assistente Financeiro",
  "Auxiliar de Logística",
  "Recursos Humanos",
  "Marketing",
  "Operador de Caixa",
  "Motorista",
];

export async function fetchNewJobsFromAllSources(
  searchTerms?: JobSearchTerms,
  requestContext?: RequestContext,
  location?: string
): Promise<{ added: number; refreshed?: number; errors: string[]; sourceCounts: Record<string, number> }> {
  const errors: string[] = [];
  const sourceCounts: Record<string, number> = {};
  const filterKeywords = searchTerms
    ? [searchTerms.titleEn, ...searchTerms.keywords]
    : undefined;
  const sources: { name: string; fetch: () => Promise<FetchedJob[]> }[] = [
    { name: "arbeitnow", fetch: () => fetchArbeitnowJobs(filterKeywords) },
    { name: "remoteok", fetch: () => fetchRemoteOkJobs(filterKeywords) },
    {
      name: "linkedin",
      fetch: () => {
        const primary = searchTerms?.titlePt || searchTerms?.titleEn || "";
        const terms = primary ? [primary, ...LINKEDIN_EXTRA_QUERIES] : LINKEDIN_EXTRA_QUERIES;
        return fetchLinkedInJobs(terms, location);
      },
    },
    { name: "themuse", fetch: () => fetchTheMuseJobs(filterKeywords) },
    { name: "himalayas", fetch: () => fetchHimalayasJobs(filterKeywords) },
    { name: "remotejobsorg", fetch: () => fetchRemoteJobsOrgJobs(filterKeywords) },
    { name: "jobicy", fetch: () => fetchJobicyJobs(filterKeywords) },
    { name: "remotive", fetch: () => fetchRemotiveJobs(filterKeywords) },
    { name: "websearch", fetch: () => fetchWebSearchJobs(filterKeywords) },
  ];
  if (isAdzunaConfigured()) {
    sources.push({ name: "adzuna", fetch: () => fetchAdzunaJobs(searchTerms?.titlePt, location) });
  }
  sources.push({
    name: "gupy",
    fetch: () =>
      fetchGupyJobs(
        searchTerms?.titlePt ? [searchTerms.titlePt, ...GUPY_QUERIES] : GUPY_QUERIES,
      ),
  });
  sources.push({
    name: "inhire",
    fetch: () => fetchInhireJobs(filterKeywords),
  });
  if (isSolidesConfigured()) {
    sources.push({ name: "solides", fetch: () => fetchSolidesJobs() });
  }
  if (isGreenhouseConfigured()) {
    sources.push({ name: "greenhouse", fetch: () => fetchGreenhouseJobs(undefined, filterKeywords) });
  }
  if (isLeverConfigured()) {
    sources.push({ name: "lever", fetch: () => fetchLeverJobs(undefined, filterKeywords) });
  }
  if (isAshbyConfigured()) {
    sources.push({ name: "ashby", fetch: () => fetchAshbyJobs(undefined, filterKeywords) });
  }
  if (isSmartRecruitersConfigured()) {
    sources.push({ name: "smartrecruiters", fetch: () => fetchSmartRecruitersJobs(undefined, filterKeywords) });
  }
  if (isJoobleConfigured()) {
    sources.push({ name: "jooble", fetch: () => fetchJoobleJobs(searchTerms?.titlePt) });
  }
  if (isGlassdoorConfigured() && requestContext) {
    sources.push({
      name: "glassdoor",
      fetch: () =>
        fetchGlassdoorJobs(searchTerms?.titlePt, requestContext.userIp, requestContext.userAgent),
    });
  }

  let added = 0;
  let refreshed = 0;
  for (const source of sources) {
    try {
      const candidates = await source.fetch();
      sourceCounts[source.name] = candidates.length;
      const unique = [...new Map(candidates.map((job) => [job.url, job])).values()];
      if (unique.length === 0) continue;
      const existing = await prisma.job.findMany({ where: { url: { in: unique.map((job) => job.url) } }, select: { url: true } });
      const existingUrls = new Set(existing.map((job) => job.url));
      const expiresAt = new Date(Date.now() + jobRetentionDays() * 24 * 60 * 60 * 1000);
      const refreshedJobs = unique.filter((job) => existingUrls.has(job.url));
      await Promise.all(refreshedJobs.map((job) => prisma.job.update({ where: { url: job.url }, data: { ...job, ...classifyJobForStorage(job), active: true, expiresAt } })));
      const newJobs = unique.filter((job) => !existingUrls.has(job.url));
      if (newJobs.length) await prisma.job.createMany({ data: newJobs.map((job) => ({ ...job, ...classifyJobForStorage(job), expiresAt })) });
      added += newJobs.length;
      refreshed += refreshedJobs.length;
    } catch (reason) {
      errors.push(toSourceError(source.name, reason));
    }
  }
  return { added, refreshed, errors, sourceCounts };
}

function jobRetentionDays(): number {
  const raw = Number(process.env.JOB_RETENTION_DAYS);
  return Number.isFinite(raw) && raw > 0 ? Math.min(7, raw) : 7;
}
