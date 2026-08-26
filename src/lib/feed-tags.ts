import type { FetchedJob } from "./job-sources/types";

export function formatCompanyName(raw: string): string {
  if (!raw) return raw;
  return raw.split(/[-_]+/).filter(Boolean).map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" ");
}

type JobLike = Pick<FetchedJob, "jobTitle" | "source" | "url"> & { company?: string | null; location?: string | null; jobText?: string; workMode?: string | null };

export function classifyJobForStorage(job: JobLike): { company: string; workMode: string | undefined } {
  return { company: formatCompanyName(inferCompany(job) || job.source), workMode: getWorkModeForDisplay(job) };
}

export function getCompanyForDisplay(job: JobLike): string {
  return formatCompanyName(inferCompany(job) || job.source);
}

export function getWorkModeForDisplay(job: JobLike): "REMOTE" | "HYBRID" | "ONSITE" | undefined {
  if (job.workMode === "REMOTE" || job.workMode === "HYBRID" || job.workMode === "ONSITE") return job.workMode;
  const text = `${job.location || ""} ${job.jobTitle || ""} ${job.jobText || ""}`.toLowerCase();
  if (/\b(remoto|remota|remote|home office|teletrabalho|100% home)\b/.test(text)) return "REMOTE";
  if (/\b(h[ií]brido|h[ií]brida|hybrid)\b/.test(text)) return "HYBRID";
  if (/\b(presencial|on[- ]site|onsite)\b/.test(text)) return "ONSITE";
  return undefined;
}

function inferCompany(job: JobLike): string | undefined {
  const explicit = cleanCompany(job.company);
  if (explicit) return explicit;
  return extractCompanyFromTitle(job.jobTitle) || extractCompanyFromUrl(job.url, job.source);
}

function cleanCompany(value: string | null | undefined): string | undefined {
  const candidate = value?.trim();
  if (!candidate) return undefined;
  const normalized = candidate.toLowerCase().replace(/[._-]+/g, "");
  return IGNORED_COMPANY_NAMES.has(normalized) ? undefined : candidate;
}

function extractCompanyFromTitle(jobTitle: string): string | undefined {
  const candidate = jobTitle.match(/(?:-|@)\s*([^-@|]+)\s*$/)?.[1]?.trim();
  return candidate && candidate.length <= 80 ? cleanCompany(candidate) : undefined;
}

function extractCompanyFromUrl(rawUrl: string, source: string): string | undefined {
  try {
    const url = new URL(rawUrl);
    const hostParts = url.hostname.replace(/^www\./, "").split(".");
    const sourceKey = source.toLowerCase().replace(/[._-]+/g, "");
    const pathParts = url.pathname.split("/").filter(Boolean);

    if (new Set(["greenhouse", "lever", "ashby", "smartrecruiters"]).has(sourceKey)) {
      const candidate = pathParts.find((part) => !["jobs", "postings", "job", "details"].includes(part.toLowerCase()));
      const fromPath = candidate && decodeURIComponent(candidate).replace(/[-_]+/g, " ");
      if (fromPath && cleanCompany(fromPath)) return fromPath;
    }

    const domain = hostParts.length >= 2 ? hostParts[hostParts.length - 2] : hostParts[0];
    if (domain && !IGNORED_COMPANY_NAMES.has(domain.replace(/[._-]+/g, ""))) return cleanCompany(domain.replace(/[-_]+/g, " "));
  } catch {
    // URL externa inválida: usa o nome da fonte como último fallback.
  }
  return undefined;
}

const IGNORED_COMPANY_NAMES = new Set([
  "adzuna", "arbeitnow", "glassdoor", "gupy", "himalayas", "indeed", "inhire", "jobicy",
  "jooble", "linkedin", "remotejobsorg", "remoteok", "remotive", "solides", "themuse", "websearch",
  "greenhouse", "lever", "ashby", "smartrecruiters",
]);
