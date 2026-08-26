import * as cheerio from "cheerio";

/** Remove tags HTML de um texto e normaliza espaços em branco. */
export function stripHtmlFromText(html: string): string {
  if (!html) return "";
  return cheerio.load(html).text().replace(/\s+/g, " ").trim();
}
