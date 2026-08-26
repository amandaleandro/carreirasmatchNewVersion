import * as cheerio from "cheerio";

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";
const MAX_JOB_TEXT_LENGTH = 12000;

export type ScrapedJobPage =
  | { jobTitle: string; jobText: string; location?: string }
  | { error: string };

function firstMeta($: cheerio.CheerioAPI, ...selectors: string[]): string | undefined {
  for (const selector of selectors) {
    const content = $(selector).attr("content")?.trim();
    if (content) return content;
  }
  return undefined;
}

/** Busca uma página de vaga por URL e extrai título/descrição/localização a partir de meta tags OpenGraph, com fallback pro texto visível do body. */
export async function fetchJobFromUrl(url: string): Promise<ScrapedJobPage> {
  let html: string;
  try {
    const response = await fetch(url, {
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) return { error: `HTTP ${response.status}` };
    html = await response.text();
  } catch (error) {
    return { error: error instanceof Error ? error.message : "falha ao buscar a página" };
  }

  const $ = cheerio.load(html);
  const jobTitle = firstMeta($, 'meta[property="og:title"]', 'meta[name="twitter:title"]') || $("title").text().trim();
  if (!jobTitle) return { error: "não foi possível identificar o título da vaga" };

  const description =
    firstMeta($, 'meta[property="og:description"]', 'meta[name="description"]') ||
    $("body").text().replace(/\s+/g, " ").trim().slice(0, MAX_JOB_TEXT_LENGTH);

  const location = firstMeta($, 'meta[name="job:location"]', 'meta[property="og:region"]');

  return {
    jobTitle,
    jobText: description.slice(0, MAX_JOB_TEXT_LENGTH),
    location,
  };
}
