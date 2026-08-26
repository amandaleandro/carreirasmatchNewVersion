import fs from "node:fs/promises";
import path from "node:path";

type Job = {
  externalId: string;
  title: string;
  company: string;
  location: string;
  description: string;
  source: string;
  sourceUrl: string;
  applyUrl: string;
  remote: boolean;
  publishedAt?: string;
  collectedAt: string;
};

const SERPAPI_KEY = process.env.SERPAPI_KEY;

if (!SERPAPI_KEY) {
  throw new Error("SERPAPI_KEY não configurada");
}

const SEARCHES = [
  "desenvolvedor",
  "engenheiro de software",
  "devops",
  "sre",
  "analista de dados",
  "cientista de dados",
  "product manager",
  "marketing",
  "recursos humanos",
  "financeiro",
  "vendas",
];

const LOCATIONS = [
  "Brazil",
  "São Paulo, Brazil",
  "Belo Horizonte, Brazil",
  "Uberlândia, Brazil",
];

function normalizeSource(value?: string): string {
  const source = (value || "").toLowerCase();

  if (source.includes("linkedin")) return "linkedin";
  if (source.includes("indeed")) return "indeed";
  if (source.includes("gupy")) return "gupy";
  if (source.includes("glassdoor")) return "glassdoor";
  if (source.includes("greenhouse")) return "greenhouse";
  if (source.includes("lever")) return "lever";
  if (source.includes("smartrecruiters")) return "smartrecruiters";

  return source || "google_jobs";
}

async function fetchGoogleJobs(
  query: string,
  location: string,
): Promise<Job[]> {
  const params = new URLSearchParams({
    engine: "google_jobs",
    q: query,
    location,
    hl: "pt-br",
    gl: "br",
    api_key: SERPAPI_KEY!,
  });

  const response = await fetch(
    `https://serpapi.com/search.json?${params.toString()}`,
  );

  if (!response.ok) {
    throw new Error(
      `SerpAPI HTTP ${response.status}: ${await response.text()}`,
    );
  }

  const body = await response.json();

  return (body.jobs_results || []).map((job: any): Job => {
    const applyOptions = Array.isArray(job.apply_options)
      ? job.apply_options
      : [];

    const preferred =
      applyOptions.find((option: any) =>
        /linkedin|indeed|gupy/i.test(option.title || ""),
      ) || applyOptions[0];

    const source = normalizeSource(
      preferred?.title || job.via || "google_jobs",
    );

    return {
      externalId: String(job.job_id),
      title: job.title || "",
      company: job.company_name || "",
      location: job.location || "",
      description: job.description || "",
      source,
      sourceUrl: preferred?.link || "",
      applyUrl: preferred?.link || "",
      remote:
        Boolean(job.detected_extensions?.work_from_home) ||
        /remote|remoto/i.test(
          `${job.location || ""} ${job.description || ""}`,
        ),
      publishedAt:
        job.detected_extensions?.posted_at ||
        job.extensions?.find?.((x: string) =>
          /ago|dia|hour|day|semana|week/i.test(x),
        ),
      collectedAt: new Date().toISOString(),
    };
  });
}

function deduplicate(jobs: Job[]): Job[] {
  const map = new Map<string, Job>();

  for (const job of jobs) {
    const key =
      job.applyUrl ||
      `${job.company.toLowerCase()}::${job.title.toLowerCase()}::${job.location.toLowerCase()}`;

    if (!map.has(key)) {
      map.set(key, job);
    }
  }

  return [...map.values()];
}

async function main() {
  const allJobs: Job[] = [];

  for (const query of SEARCHES) {
    for (const location of LOCATIONS) {
      console.log(`Buscando "${query}" em "${location}"...`);

      try {
        const jobs = await fetchGoogleJobs(query, location);

        allJobs.push(...jobs);

        console.log(`  ${jobs.length} vagas encontradas`);
      } catch (error) {
        console.error(
          `Erro buscando ${query}/${location}:`,
          error,
        );
      }

      // Evita disparar chamadas agressivamente.
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }

  const jobs = deduplicate(allJobs);

  const counts = jobs.reduce<Record<string, number>>((acc, job) => {
    acc[job.source] = (acc[job.source] || 0) + 1;
    return acc;
  }, {});

  console.log("\nResultado:");
  console.table(counts);

  const outputDir = path.join(process.cwd(), "data");

  await fs.mkdir(outputDir, { recursive: true });

  await fs.writeFile(
    path.join(outputDir, "jobs-latest.json"),
    JSON.stringify(jobs, null, 2),
    "utf8",
  );

  console.log(`\n${jobs.length} vagas únicas salvas.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
