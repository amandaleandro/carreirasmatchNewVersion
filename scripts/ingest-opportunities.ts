import { PrismaClient } from '@prisma/client';
import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';

const prisma = new PrismaClient();

type ScrapedJob = {
  title: string;
  company?: string | null;
  description?: string | null;
  location?: string | null;
  url: string;
  source: string;
};

function parseArgs() {
  const args = process.argv.slice(2);
  const get = (flag: string) => {
    const i = args.indexOf(flag);
    return i === -1 ? undefined : args[i + 1];
  };
  return { email: get('--user'), file: get('--file'), dir: get('--dir') || 'data' };
}

function loadJobs(dir: string, file?: string): ScrapedJob[] {
  const files = file ? [file] : readdirSync(dir).filter((f) => f.endsWith('-opportunities.json')).map((f) => join(dir, f));
  return files.flatMap((f) => JSON.parse(readFileSync(f, 'utf-8')) as ScrapedJob[]);
}

async function main() {
  const { email, file, dir } = parseArgs();
  if (!email) throw new Error('Uso: tsx scripts/ingest-opportunities.ts --user email@exemplo.com [--file data/gupy-opportunities.json | --dir data]');

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) throw new Error(`Usuário não encontrado: ${email}`);

  const jobs = loadJobs(dir, file).filter((job) => job.url && job.title);
  let created = 0;
  let updated = 0;

  for (const job of jobs) {
    const existing = await prisma.opportunity.findUnique({ where: { userId_sourceUrl: { userId: user.id, sourceUrl: job.url } } });
    await prisma.opportunity.upsert({
      where: { userId_sourceUrl: { userId: user.id, sourceUrl: job.url } },
      update: { role: job.title, company: job.company ?? undefined, description: job.description ?? undefined, location: job.location ?? undefined, sourceSite: job.source },
      create: { userId: user.id, role: job.title, company: job.company ?? undefined, description: job.description ?? undefined, location: job.location ?? undefined, sourceUrl: job.url, sourceSite: job.source },
    });
    existing ? updated++ : created++;
  }

  console.log(`${created} oportunidades criadas, ${updated} atualizadas (usuário: ${email}).`);
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; }).finally(() => prisma.$disconnect());
