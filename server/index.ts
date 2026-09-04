import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import { SignJWT, jwtVerify } from 'jose';
import { z } from 'zod';
import { PrismaClient } from '@prisma/client';
import { fetchNewJobsFromAllSources } from '../src/lib/job-sources';
import { diagnose } from '../src/domain/diagnosis';
import { tailorResume } from '../src/domain/resume-tailor';
import { buildAdjustedResume, rankSimilarOpportunities, screenResume } from '../src/domain/resume-screening';
import { extractResumeText } from './resume-parser';
import { renderResumePdf } from './resume-pdf';
import { renderResumeDocx } from './resume-docx';
import { getCompanyForDisplay, getWorkModeForDisplay } from '../src/lib/feed-tags';
import { createHash, randomBytes } from 'node:crypto';
import { Resend } from 'resend';
import { reviewLinkedIn } from '../src/domain/linkedin-review';

const app = express();
const prisma = new PrismaClient();
const port = Number(process.env.API_PORT || 4000);
const clientOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
if (process.env.NODE_ENV === 'production' && !process.env.AUTH_SECRET) {
  throw new Error('AUTH_SECRET precisa estar configurado em produção.');
}
const secret = new TextEncoder().encode(process.env.AUTH_SECRET || 'development-secret-change-me');

const authAttempts = new Map<string, { count: number; resetAt: number }>();
function authRateLimit(request: Request, response: Response, next: NextFunction) { const key = request.ip || 'unknown'; const now = Date.now(); const current = authAttempts.get(key); if (!current || current.resetAt <= now) { authAttempts.set(key, { count: 1, resetAt: now + 10 * 60 * 1000 }); return next(); } if (current.count >= 20) return response.status(429).json({ error: 'Muitas tentativas. Aguarde alguns minutos e tente novamente.' }); current.count += 1; return next(); }

app.use(cors({ origin: clientOrigin, credentials: true }));
app.use(express.json({ limit: '10mb' }));

function sessionCookie(request: Request): string | undefined {
  const cookies = request.headers.cookie?.split(';').map((item) => item.trim()) || [];
  return cookies.find((item) => item.startsWith('cm_session='))?.split('=').slice(1).join('=');
}

async function createSession(userId: string) {
  return new SignJWT({ userId }).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('30d').sign(secret);
}

async function currentUserId(request: Request) {
  const token = sessionCookie(request);
  if (!token) return null;
  try { const { payload } = await jwtVerify(token, secret); return typeof payload.userId === 'string' ? payload.userId : null; } catch { return null; }
}

function setSession(response: Response, token: string) {
  response.cookie('cm_session', token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 30 * 24 * 60 * 60 * 1000, path: '/' });
}

async function requireUser(request: Request, response: Response, next: NextFunction) {
  const userId = await currentUserId(request);
  if (!userId) return response.status(401).json({ error: 'Não autenticado.' });
  response.locals.userId = userId;
  return next();
}

const STOP_WORDS = new Set(['para', 'com', 'que', 'uma', 'dos', 'das', 'the', 'and', 'por', 'from', 'this', 'your', 'com', 'uma']);
function terms(text: string): string[] {
  return [...new Set(text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().match(/[a-z][a-z+#.-]{2,}/g) || [])].filter((word) => !STOP_WORDS.has(word));
}
function matchJob(jobText: string, resumeText: string, targetRole = '') {
  const jobTerms = terms(`${targetRole} ${jobText}`); const resumeTerms = new Set(terms(resumeText));
  const matched = jobTerms.filter((word) => resumeTerms.has(word));
  const score = jobTerms.length ? Math.min(98, Math.round((matched.length / Math.min(jobTerms.length, 24)) * 100)) : 0;
  return { score, matched: matched.slice(0, 12), gaps: jobTerms.filter((word) => !resumeTerms.has(word)).slice(0, 8) };
}
function resumeTextOf(resume: { extractedData: unknown } | null) { return String((resume?.extractedData as { text?: string } | null)?.text || ''); }
const allowedResumeExtensions = new Set(['.pdf', '.doc', '.docx', '.txt']);
function validateUpload(fileName: string, mimeType: string | undefined, size: number | undefined) {
  const extension = fileName.toLowerCase().slice(fileName.lastIndexOf('.'));
  if (!allowedResumeExtensions.has(extension)) throw new Error('Formato de arquivo não suportado.');
  if (!size || size > 8 * 1024 * 1024) throw new Error('O arquivo deve ter no máximo 8 MB.');
  if (mimeType && !['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain'].includes(mimeType)) throw new Error('Tipo de arquivo não suportado.');
}

const registerSchema = z.object({ name: z.string().min(2), email: z.string().email(), password: z.string().min(8) });
const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1) });

app.get('/api/health', (_request, response) => response.json({ ok: true, service: 'carreirasmatch-api' }));
app.post('/api/linkedin-review', requireUser, async (request, response) => { try { const input = z.object({ fileName: z.string().min(1), mimeType: z.string().optional(), size: z.coerce.number().int().nonnegative().optional(), text: z.string().optional(), dataBase64: z.string().optional() }).parse(request.body); if (!input.text) validateUpload(input.fileName, input.mimeType, input.size); const text = input.text || await extractResumeText(input.fileName, input.mimeType, input.dataBase64); if (!text.trim()) return response.status(422).json({ error: 'Não foi possível extrair texto desse PDF do LinkedIn.' }); return response.json({ review: reviewLinkedIn(text) }); } catch { return response.status(400).json({ error: 'Envie um PDF exportado do LinkedIn ou um arquivo de texto válido.' }); } });
app.post('/api/linkedin-compare', requireUser, async (request, response) => { try { const input = z.object({ linkedinText: z.string().min(20), jobId: z.string().min(1) }).parse(request.body); const [resume, job] = await Promise.all([prisma.resume.findUnique({ where: { userId: response.locals.userId } }), prisma.job.findUnique({ where: { id: input.jobId } })]); if (!job) return response.status(404).json({ error: 'Vaga não encontrada.' }); const resumeText = resumeTextOf(resume); const linkedin = input.linkedinText.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, ''); const resumeNormalized = resumeText.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, ''); const jobTerms = terms(`${job.jobTitle} ${job.jobText}`).slice(0, 30); const linkedinTerms = new Set(terms(input.linkedinText)); const resumeTerms = new Set(terms(resumeText)); const shared = jobTerms.filter(term => linkedinTerms.has(term) && resumeTerms.has(term)).slice(0, 12); const onlyResume = jobTerms.filter(term => resumeTerms.has(term) && !linkedinTerms.has(term)).slice(0, 8); const onlyLinkedIn = jobTerms.filter(term => linkedinTerms.has(term) && !resumeTerms.has(term)).slice(0, 8); const inconsistencies: string[] = []; if (resumeNormalized && linkedin && (resumeNormalized.includes('senior') !== linkedin.includes('senior'))) inconsistencies.push('A senioridade aparece de forma diferente entre currículo e LinkedIn.'); if (resumeNormalized && linkedin && (resumeNormalized.includes('pleno') !== linkedin.includes('pleno'))) inconsistencies.push('O nível pleno aparece de forma diferente entre os dois materiais.'); if (onlyResume.length) inconsistencies.push(`Competências presentes no currículo, mas pouco visíveis no LinkedIn: ${onlyResume.join(', ')}.`); if (onlyLinkedIn.length) inconsistencies.push(`Competências presentes no LinkedIn, mas não evidenciadas no currículo: ${onlyLinkedIn.join(', ')}.`); return response.json({ job: { id: job.id, title: job.jobTitle }, shared, onlyResume, onlyLinkedIn, inconsistencies, score: Math.round((shared.length / Math.max(1, jobTerms.length)) * 100) }); } catch { return response.status(400).json({ error: 'Envie o texto do LinkedIn e uma vaga válida.' }); } });
app.get('/api/linkedin-reviews', requireUser, async (_request, response) => response.json({ reviews: await prisma.linkedInReview.findMany({ where: { userId: response.locals.userId }, select: { id: true, fileName: true, review: true, edited: true, createdAt: true, updatedAt: true }, orderBy: { createdAt: 'desc' } }) }));
app.post('/api/linkedin-reviews', requireUser, async (request, response) => { try { const input = z.object({ fileName: z.string().min(1), sourceText: z.string().optional(), review: z.record(z.string(), z.any()) }).parse(request.body); const saved = await prisma.linkedInReview.create({ data: { userId: response.locals.userId, fileName: input.fileName, sourceText: input.sourceText || '', review: input.review } }); return response.status(201).json({ review: saved }); } catch { return response.status(400).json({ error: 'Não foi possível salvar a avaliação.' }); } });
app.patch('/api/linkedin-reviews/:id', requireUser, async (request, response) => { const input = z.object({ edited: z.record(z.string(), z.string()) }).safeParse(request.body); if (!input.success) return response.status(400).json({ error: 'Edições inválidas.' }); const review = await prisma.linkedInReview.findFirst({ where: { id: String(request.params.id), userId: response.locals.userId } }); if (!review) return response.status(404).json({ error: 'Avaliação não encontrada.' }); return response.json({ review: await prisma.linkedInReview.update({ where: { id: review.id }, data: { edited: input.data.edited } }) }); });

app.post('/api/auth/register', authRateLimit, async (request, response) => {
  try {
    const input = registerSchema.parse(request.body);
    const email = input.email.toLowerCase();
    if (await prisma.user.findUnique({ where: { email } })) return response.status(409).json({ error: 'Este e-mail já está cadastrado.' });
    const user = await prisma.user.create({
      data: {
        name: input.name,
        email,
        passwordHash: await bcrypt.hash(input.password, 12),
        journey: { create: {} },
      },
    });
    setSession(response, await createSession(user.id));
    return response.status(201).json({ user: { id: user.id, name: user.name, email: user.email } });
  } catch (error) { if (error instanceof z.ZodError) return response.status(400).json({ error: 'Dados inválidos.' }); return response.status(503).json({ error: 'Banco de dados indisponível.' }); }
});

app.post('/api/auth/login', authRateLimit, async (request, response) => {
  try {
    const input = loginSchema.parse(request.body);
    const user = await prisma.user.findUnique({ where: { email: input.email.toLowerCase() } });
    if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) return response.status(401).json({ error: 'E-mail ou senha inválidos.' });
    setSession(response, await createSession(user.id));
    return response.json({ user: { id: user.id, name: user.name, email: user.email } });
  } catch (error) { if (error instanceof z.ZodError) return response.status(400).json({ error: 'Dados inválidos.' }); return response.status(503).json({ error: 'Banco de dados indisponível.' }); }
});

app.get('/api/auth/me', requireUser, async (_request, response) => {
  const user = await prisma.user.findUnique({ where: { id: response.locals.userId }, select: { id: true, name: true, email: true } });
  return user ? response.json({ user }) : response.status(401).json({ error: 'Sessão inválida.' });
});

app.post('/api/auth/logout', (_request, response) => response.clearCookie('cm_session', { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/' }).json({ ok: true }));

app.post('/api/auth/forgot-password', authRateLimit, async (request, response) => { const input = z.object({ email: z.string().email() }).safeParse(request.body); if (!input.success) return response.status(400).json({ error: 'Informe um e-mail válido.' }); const generic = { message: 'Se existir uma conta com este e-mail, enviaremos as instruções de recuperação.' }; const user = await prisma.user.findUnique({ where: { email: input.data.email.toLowerCase() } }); if (!user) return response.json(generic); const rawToken = randomBytes(32).toString('hex'); const tokenHash = createHash('sha256').update(rawToken).digest('hex'); await prisma.passwordResetToken.deleteMany({ where: { userId: user.id, usedAt: null } }); await prisma.passwordResetToken.create({ data: { userId: user.id, tokenHash, expiresAt: new Date(Date.now() + 30 * 60 * 1000) } }); const resetUrl = `${clientOrigin}/esqueci-senha?token=${rawToken}`; const resendKey = process.env.RESEND_API_KEY; const from = process.env.RESEND_FROM_EMAIL; if (!resendKey || !from) return response.status(503).json({ error: 'O envio de e-mail ainda não foi configurado no servidor.' }); try { await new Resend(resendKey).emails.send({ from, to: user.email, subject: 'Redefina sua senha no CarreirasMatch', html: `<p>Olá, ${user.name}.</p><p>Clique no botão abaixo para criar uma nova senha. O link expira em 30 minutos.</p><p><a href="${resetUrl}" style="display:inline-block;padding:12px 18px;background:#5429e8;color:#fff;text-decoration:none;border-radius:6px">Redefinir senha</a></p><p>Se você não solicitou isso, ignore este e-mail.</p>` }); return response.json(generic); } catch { return response.status(502).json({ error: 'Não foi possível enviar o e-mail agora. Tente novamente.' }); } });
app.post('/api/auth/reset-password', async (request, response) => { try { const input = z.object({ token: z.string().min(20), password: z.string().min(8) }).parse(request.body); const tokenHash = createHash('sha256').update(input.token).digest('hex'); const reset = await prisma.passwordResetToken.findFirst({ where: { tokenHash, usedAt: null, expiresAt: { gt: new Date() } } }); if (!reset) return response.status(400).json({ error: 'Este link expirou ou já foi utilizado.' }); await prisma.$transaction([prisma.user.update({ where: { id: reset.userId }, data: { passwordHash: await bcrypt.hash(input.password, 12) } }), prisma.passwordResetToken.update({ where: { id: reset.id }, data: { usedAt: new Date() } })]); return response.json({ message: 'Senha redefinida com sucesso.' }); } catch { return response.status(400).json({ error: 'Não foi possível redefinir a senha.' }); } });

app.get('/api/opportunities', requireUser, async (request, response) => {
  const query = typeof request.query.q === 'string' && request.query.q.trim() ? request.query.q.trim() : undefined;
  const jobs = await prisma.job.findMany({
    where: { active: true, expiresAt: { gt: new Date() }, ...(query ? { OR: [{ jobTitle: { contains: query, mode: 'insensitive' } }, { company: { contains: query, mode: 'insensitive' } }, { jobText: { contains: query, mode: 'insensitive' } }] } : {}) },
    orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
  });
  return response.json({ jobs: jobs.map((job) => ({ id: job.id, company: getCompanyForDisplay(job), role: job.jobTitle, description: job.jobText, location: job.location || 'Localização não informada', workMode: getWorkModeForDisplay(job), publishedAt: job.publishedAt, source: job.source, url: job.url })) });
});

app.get('/api/opportunities/ranked', requireUser, async (request, response) => {
  const query = typeof request.query.q === 'string' && request.query.q.trim() ? request.query.q.trim() : undefined;
  const page = Math.max(1, Number.parseInt(String(request.query.page || '1'), 10) || 1);
  const pageSize = Math.min(24, Math.max(1, Number.parseInt(String(request.query.pageSize || '8'), 10) || 8));
  const workMode = ['REMOTE', 'HYBRID', 'ONSITE'].includes(String(request.query.workMode)) ? String(request.query.workMode) : undefined;
  const source = typeof request.query.source === 'string' && request.query.source !== 'ALL' ? request.query.source : undefined;
  const [jobs, resume, goal] = await Promise.all([prisma.job.findMany({ where: { active: true, expiresAt: { gt: new Date() }, ...(workMode ? { workMode } : {}), ...(source ? { source } : {}), ...(query ? { OR: [{ jobTitle: { contains: query, mode: 'insensitive' } }, { company: { contains: query, mode: 'insensitive' } }, { jobText: { contains: query, mode: 'insensitive' } }] } : {}) }, orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }] }), prisma.resume.findUnique({ where: { userId: response.locals.userId } }), prisma.careerGoal.findUnique({ where: { userId: response.locals.userId } })]);
  const currentResume = resumeTextOf(resume); const targetRole = goal?.primaryRole || '';
  const ranked = jobs.map((job) => { if (!currentResume) return { job, score: null, label: 'Adicione seu currículo', decision: null, risk: null }; const screening = screenResume({ resumeText: currentResume, jobTitle: job.jobTitle, jobText: job.jobText }); const score = screening.recruiterScan.technicalScore === null ? 0 : Math.round((screening.recruiterScan.technicalScore * 0.65) + ((screening.recruiterScan.evidenceScore || 0) * 0.35)); const label = screening.recruiterScan.decision === 'candidate-se' ? 'Alta aderência' : screening.recruiterScan.decision === 'ajuste-antes' ? 'Vale com ajustes' : screening.recruiterScan.decision === 'baixa-aderencia' ? 'Baixa aderência' : 'Revisar manualmente'; return { job, score, label, decision: screening.recruiterScan.decision, risk: screening.knockout.risk }; }).sort((a, b) => (b.score || 0) - (a.score || 0));
  const match = typeof request.query.match === 'string' && request.query.match !== 'ALL' ? request.query.match : undefined;
  const filteredRanked = match ? ranked.filter(item => item.label === match) : ranked;
  const total = filteredRanked.length;
  const sources = [...new Set(jobs.map(job => job.source).filter(Boolean))].sort();
  const start = (page - 1) * pageSize;
  const pageJobs = filteredRanked.slice(start, start + pageSize);
  return response.json({ page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)), hasGoal: Boolean(goal), sources, jobs: pageJobs.map(({ job, score, label, decision, risk }) => ({ id: job.id, company: getCompanyForDisplay(job), role: job.jobTitle, description: job.jobText, location: job.location || 'Localização não informada', workMode: getWorkModeForDisplay(job), matchScore: score, matchLabel: label, decision, risk, publishedAt: job.publishedAt, source: job.source, url: job.url })) });
});

app.get('/api/opportunities/:id/details', requireUser, async (request, response) => { const job = await prisma.job.findUnique({ where: { id: String(request.params.id) } }); if (!job) return response.status(404).json({ error: 'Oportunidade não encontrada.' }); return response.json({ description: job.jobText }); });
app.post('/api/opportunities/sync', requireUser, async (request, response) => {
  const goal = await prisma.careerGoal.findUnique({ where: { userId: response.locals.userId } });
  const requestedTerm = typeof request.body?.query === 'string' ? request.body.query.trim() : '';
  const alternateRoles = Array.isArray(goal?.alternateRoles) ? goal.alternateRoles.filter((item): item is string => typeof item === 'string') : [];
  const searchTerms = requestedTerm || goal?.primaryRole ? { titlePt: requestedTerm || goal?.primaryRole || '', titleEn: requestedTerm || goal?.primaryRole || '', keywords: alternateRoles } : undefined;
  const result = await fetchNewJobsFromAllSources(searchTerms, { userIp: request.ip, userAgent: request.get('user-agent') || 'CarreirasMatch/1.0' }, goal?.location || undefined);
  return response.json(result);
});

app.get('/api/saved-opportunities', requireUser, async (_request, response) => {
  const saved = await prisma.opportunity.findMany({ where: { userId: response.locals.userId }, orderBy: { importedAt: 'desc' } });
  return response.json({ opportunities: saved });
});
app.post('/api/saved-opportunities', requireUser, async (request, response) => {
  try {
    const input = z.object({ jobId: z.string().min(1) }).parse(request.body);
    const job = await prisma.job.findUnique({ where: { id: input.jobId } });
    if (!job) return response.status(404).json({ error: 'Oportunidade não encontrada.' });
    const saved = await prisma.opportunity.upsert({ where: { userId_sourceUrl: { userId: response.locals.userId, sourceUrl: job.url } }, update: { company: job.company, role: job.jobTitle, description: job.jobText, location: job.location, workMode: job.workMode, sourceSite: job.source, importedAt: new Date() }, create: { userId: response.locals.userId, company: job.company, role: job.jobTitle, description: job.jobText, location: job.location, workMode: job.workMode, sourceSite: job.source, sourceUrl: job.url } });
    return response.status(201).json({ opportunity: saved });
  } catch { return response.status(400).json({ error: 'Não foi possível salvar a oportunidade.' }); }
});
app.delete('/api/saved-opportunities/:jobId', requireUser, async (request, response) => {
  const jobId = String(request.params.jobId);
  const job = await prisma.job.findUnique({ where: { id: jobId }, select: { url: true } });
  const saved = await prisma.opportunity.findFirst({ where: { userId: response.locals.userId, OR: [{ id: jobId }, ...(job ? [{ sourceUrl: job.url }] : [])] } });
  if (!saved) return response.status(404).json({ error: 'Oportunidade salva não encontrada.' });
  await prisma.opportunity.delete({ where: { id: saved.id } });
  return response.json({ ok: true });
});

const applicationSchema = z.object({ company: z.string().min(1), role: z.string().min(1), description: z.string().optional(), channel: z.string().optional(), appliedAt: z.string().optional() });
app.get('/api/applications', requireUser, async (_request, response) => response.json({ applications: await prisma.jobApplication.findMany({ where: { userId: response.locals.userId }, orderBy: { createdAt: 'desc' } }) }));
app.post('/api/applications', requireUser, async (request, response) => { try { const input = applicationSchema.parse(request.body); const userId = response.locals.userId as string; const application = await prisma.jobApplication.create({ data: { userId, company: input.company, role: input.role, description: input.description, channel: input.channel, appliedAt: input.appliedAt ? new Date(input.appliedAt) : new Date(), status: 'SENT', stage: 'Candidatura' } }); await prisma.searchJourney.upsert({ where: { userId }, update: { applications: { increment: 1 } }, create: { userId, applications: 1 } }); return response.status(201).json({ application }); } catch { return response.status(400).json({ error: 'Dados inválidos.' }); } });
app.get('/api/applications/:id', requireUser, async (request, response) => { const application = await prisma.jobApplication.findFirst({ where: { id: String(request.params.id), userId: response.locals.userId } }); return application ? response.json({ application }) : response.status(404).json({ error: 'Candidatura não encontrada.' }); });
app.patch('/api/applications/:id', requireUser, async (request, response) => { try { const input = z.object({ status: z.enum(['SENT', 'RESPONSE', 'SCREENING', 'INTERVIEW', 'REJECTED', 'OFFER']), stage: z.string().optional(), feedback: z.string().optional(), notes: z.string().optional() }).parse(request.body); const exists = await prisma.jobApplication.findFirst({ where: { id: String(request.params.id), userId: response.locals.userId } }); if (!exists) return response.status(404).json({ error: 'Candidatura não encontrada.' }); const application = await prisma.jobApplication.update({ where: { id: exists.id }, data: { ...input, stage: input.stage || input.status } }); return response.json({ application }); } catch { return response.status(400).json({ error: 'Atualização inválida.' }); } });

const checkInSchema = z.object({ newApplications: z.coerce.number().int().min(0).default(0), responses: z.coerce.number().int().min(0).default(0), interviews: z.coerce.number().int().min(0).default(0), rejections: z.coerce.number().int().min(0).default(0), offers: z.coerce.number().int().min(0).default(0), feedback: z.string().optional(), objectiveChanged: z.boolean().default(false) });
app.get('/api/check-ins', requireUser, async (_request, response) => response.json({ checkIns: await prisma.checkIn.findMany({ where: { userId: response.locals.userId }, orderBy: { createdAt: 'desc' } }) }));
app.post('/api/check-ins', requireUser, async (request, response) => { try { const input = checkInSchema.parse(request.body); const userId = response.locals.userId as string; const checkIn = await prisma.checkIn.create({ data: { ...input, userId } }); await prisma.searchJourney.upsert({ where: { userId }, update: { applications: { increment: input.newApplications }, responses: { increment: input.responses }, interviews: { increment: input.interviews }, offers: { increment: input.offers } }, create: { userId, applications: input.newApplications, responses: input.responses, interviews: input.interviews, offers: input.offers } }); return response.status(201).json({ checkIn }); } catch { return response.status(400).json({ error: 'Dados inválidos.' }); } });

app.get('/api/experiments', requireUser, async (_request, response) => response.json({ experiments: await prisma.experiment.findMany({ where: { userId: response.locals.userId }, orderBy: { createdAt: 'desc' } }) }));
app.post('/api/experiments', requireUser, async (request, response) => { try { const input = z.object({ hypothesis: z.string().min(5), intervention: z.string().min(5), targetSample: z.coerce.number().int().min(1).max(500), primaryMetric: z.string().min(2), baseline: z.string().optional() }).parse(request.body); const experiment = await prisma.experiment.create({ data: { ...input, userId: response.locals.userId, status: 'WAITING' } }); return response.status(201).json({ experiment }); } catch { return response.status(400).json({ error: 'Preencha a hipótese, intervenção, amostra e métrica.' }); } });
app.patch('/api/experiments/:id', requireUser, async (request, response) => { try { const input = z.object({ status: z.enum(['WAITING', 'RUNNING', 'COMPLETED', 'INCONCLUSIVE']).optional(), result: z.string().optional() }).parse(request.body); const exists = await prisma.experiment.findFirst({ where: { id: String(request.params.id), userId: response.locals.userId } }); if (!exists) return response.status(404).json({ error: 'Experimento não encontrado.' }); const experiment = await prisma.experiment.update({ where: { id: exists.id }, data: { ...input, startedAt: input.status === 'RUNNING' && !exists.startedAt ? new Date() : undefined, completedAt: ['COMPLETED', 'INCONCLUSIVE'].includes(input.status || '') ? new Date() : undefined } }); return response.json({ experiment }); } catch { return response.status(400).json({ error: 'Atualização inválida.' }); } });

app.get('/api/diagnosis', requireUser, async (_request, response) => response.json({ diagnoses: await prisma.diagnosis.findMany({ where: { userId: response.locals.userId }, include: { evidences: true, plans: { include: { actions: true } } }, orderBy: { createdAt: 'desc' } }) }));
app.post('/api/diagnosis', requireUser, async (_request, response) => { const userId = response.locals.userId; const [goal, journey, resume, applications] = await Promise.all([prisma.careerGoal.findUnique({ where: { userId } }), prisma.searchJourney.findUnique({ where: { userId } }), prisma.resume.findUnique({ where: { userId } }), prisma.jobApplication.findMany({ where: { userId } })]); const result = diagnose({ hasGoal: Boolean(goal), hasResume: Boolean(resume?.confirmed || resume), funnel: { opportunities: journey?.opportunities ?? null, applications: journey?.applications ?? applications.length, responses: journey?.responses ?? null, screenings: journey?.screenings ?? null, interviews: journey?.interviews ?? null, finals: journey?.finals ?? null, offers: journey?.offers ?? null }, applications: applications.map((item) => ({ company: item.company, role: item.role, status: item.status, quality: item.qualityScore ?? 0, stage: item.stage ?? '' })), targetRoles: goal ? [goal.primaryRole] : [] }); const diagnosis = await prisma.diagnosis.create({ data: { userId, observedBottleneck: result.observedBottleneck.toUpperCase() as never, probableCause: result.probableCause.toUpperCase() as never, confidence: result.confidence, scores: result.scores, evidence: result.evidence, counterEvidence: result.counterEvidence, insufficientData: result.insufficientData, recommendedFocus: result.recommendedFocus, avoidNow: result.avoidNow, suggestedExperiment: result.suggestedExperiment } }); return response.status(201).json({ diagnosis }); });

app.get('/api/profile', requireUser, async (_request, response) => { const user = await prisma.user.findUnique({ where: { id: response.locals.userId }, include: { profile: true, goal: true } }); return response.json({ profile: user }); });
app.patch('/api/profile', requireUser, async (request, response) => { const input = z.object({ name: z.string().min(2).optional(), summary: z.string().optional(), primaryRole: z.string().optional(), location: z.string().optional() }).parse(request.body); const user = await prisma.user.update({ where: { id: response.locals.userId }, data: { ...(input.name ? { name: input.name } : {}), profile: { upsert: { create: { summary: input.summary }, update: { summary: input.summary } } }, ...(input.primaryRole ? { goal: { upsert: { create: { primaryRole: input.primaryRole, location: input.location }, update: { primaryRole: input.primaryRole, location: input.location } } } } : {}) }, include: { profile: true, goal: true } }); return response.json({ profile: user }); });

app.get('/api/resume', requireUser, async (_request, response) => response.json({ resume: await prisma.resume.findUnique({ where: { userId: response.locals.userId } }) }));
app.post('/api/resume', requireUser, async (request, response) => { try { const input = z.object({ fileName: z.string().min(1), mimeType: z.string().optional(), size: z.coerce.number().int().nonnegative().optional(), text: z.string().optional(), dataBase64: z.string().optional() }).parse(request.body); if (!input.text) validateUpload(input.fileName, input.mimeType, input.size); const extractedText = input.text || await extractResumeText(input.fileName, input.mimeType, input.dataBase64); const resume = await prisma.resume.upsert({ where: { userId: response.locals.userId }, update: { fileName: input.fileName, mimeType: input.mimeType, size: input.size, confirmed: true, extractedData: extractedText ? { text: extractedText, extractedAt: new Date().toISOString() } : undefined }, create: { userId: response.locals.userId, fileName: input.fileName, mimeType: input.mimeType, size: input.size, confirmed: true, extractedData: extractedText ? { text: extractedText, extractedAt: new Date().toISOString() } : undefined } }); return response.status(201).json({ resume, extractedText: Boolean(extractedText) }); } catch { return response.status(400).json({ error: 'Não foi possível ler ou salvar o currículo.' }); } });

app.get('/api/opportunities/:id/compare', requireUser, async (request, response) => { const job = await prisma.job.findUnique({ where: { id: String(request.params.id) } }); if (!job) return response.status(404).json({ error: 'Oportunidade não encontrada.' }); const resume = await prisma.resume.findUnique({ where: { userId: response.locals.userId } }); const resumeText = String((resume?.extractedData as { text?: string } | null)?.text || '').toLowerCase(); const jobText = `${job.jobTitle} ${job.jobText}`.toLowerCase(); const words = [...new Set(jobText.normalize('NFD').replace(/\p{Diacritic}/gu, '').match(/[a-z][a-z+#.-]{2,}/g) || [])].filter((word) => !['para', 'com', 'que', 'uma', 'dos', 'das', 'the', 'and', 'por'].includes(word)); const matched = words.filter((word) => resumeText.includes(word)).slice(0, 12); const gaps = words.filter((word) => !resumeText.includes(word)).slice(0, 8); const score = words.length ? Math.round((matched.length / Math.min(words.length, 24)) * 100) : 0; return response.json({ job: { id: job.id, title: job.jobTitle, company: job.company || job.source, location: job.location, url: job.url }, hasResume: Boolean(resume), hasText: Boolean(resumeText.trim()), score: Math.min(score, 98), matched, gaps }); });

app.get('/api/opportunities/:id/tailor-resume', requireUser, async (request, response) => { const job = await prisma.job.findUnique({ where: { id: String(request.params.id) } }); if (!job) return response.status(404).json({ error: 'Oportunidade não encontrada.' }); const resume = await prisma.resume.findUnique({ where: { userId: response.locals.userId } }); const resumeText = String((resume?.extractedData as { text?: string } | null)?.text || ''); if (!resumeText.trim()) return response.status(422).json({ error: 'Envie um currículo antes de gerar a versão direcionada.' }); const result = tailorResume({ resumeText, jobTitle: job.jobTitle, jobText: job.jobText }); return response.json({ job: { id: job.id, title: job.jobTitle, company: job.company || job.source }, ...result }); });

app.get('/api/opportunities/:id/screen', requireUser, async (request, response) => { const job = await prisma.job.findUnique({ where: { id: String(request.params.id) } }); if (!job) return response.status(404).json({ error: 'Oportunidade não encontrada.' }); const resume = await prisma.resume.findUnique({ where: { userId: response.locals.userId } }); const resumeText = String((resume?.extractedData as { text?: string } | null)?.text || ''); if (!resumeText.trim()) return response.status(422).json({ error: 'Envie um currículo antes de simular a triagem.' }); const result = screenResume({ resumeText, jobTitle: job.jobTitle, jobText: job.jobText }); return response.json({ job: { id: job.id, title: job.jobTitle, company: job.company || job.source }, ...result }); });

app.post('/api/opportunities/:id/adjusted-resume', requireUser, async (request, response) => { const jobId = String(request.params.id); const userId = response.locals.userId as string; const job = await prisma.job.findUnique({ where: { id: jobId } }); if (!job) return response.status(404).json({ error: 'Oportunidade não encontrada.' }); const resume = await prisma.resume.findUnique({ where: { userId } }); const resumeText = String((resume?.extractedData as { text?: string } | null)?.text || ''); if (!resumeText.trim()) return response.status(422).json({ error: 'Envie um currículo antes de gerar a versão ajustada.' }); const confirmedLabels = z.array(z.string()).default([]).parse(request.body?.confirmedLabels ?? []); const { recommendations } = screenResume({ resumeText, jobTitle: job.jobTitle, jobText: job.jobText }); const result = buildAdjustedResume({ resumeText, jobTitle: job.jobTitle, recommendations, confirmedLabels }); await prisma.adjustedResume.upsert({ where: { userId_jobId: { userId, jobId } }, create: { userId, jobId, adjustedText: result.adjustedText, changes: result.changes }, update: { adjustedText: result.adjustedText, changes: result.changes } }); return response.json({ job: { id: job.id, title: job.jobTitle, company: job.company || job.source }, ...result }); });

app.get('/api/opportunities/:id/adjusted-resume', requireUser, async (request, response) => { const jobId = String(request.params.id); const userId = response.locals.userId as string; const job = await prisma.job.findUnique({ where: { id: jobId } }); if (!job) return response.status(404).json({ error: 'Oportunidade não encontrada.' }); const saved = await prisma.adjustedResume.findUnique({ where: { userId_jobId: { userId, jobId } } }); if (!saved) return response.status(404).json({ error: 'Nenhum currículo ajustado salvo para esta vaga ainda.' }); return response.json({ job: { id: job.id, title: job.jobTitle, company: job.company || job.source }, adjustedText: saved.adjustedText, changes: saved.changes, updatedAt: saved.updatedAt }); });

app.put('/api/opportunities/:id/adjusted-resume', requireUser, async (request, response) => { const jobId = String(request.params.id); const userId = response.locals.userId as string; const job = await prisma.job.findUnique({ where: { id: jobId } }); if (!job) return response.status(404).json({ error: 'Oportunidade não encontrada.' }); const input = z.object({ adjustedText: z.string().min(1) }).parse(request.body); const saved = await prisma.adjustedResume.upsert({ where: { userId_jobId: { userId, jobId } }, create: { userId, jobId, adjustedText: input.adjustedText, changes: [] }, update: { adjustedText: input.adjustedText } }); return response.json({ adjustedText: saved.adjustedText, updatedAt: saved.updatedAt }); });

app.post('/api/resume/render-pdf', requireUser, async (request, response) => {
  try {
    const input = z.object({ jobTitle: z.string().min(1), adjustedText: z.string().min(1) }).parse(request.body);
    const pdf = await renderResumePdf(input.jobTitle, input.adjustedText);
    response.setHeader('Content-Type', 'application/pdf');
    response.setHeader('Content-Disposition', 'attachment; filename="curriculo-ajustado.pdf"');
    return response.send(pdf);
  } catch (error) {
    console.error(error);
    return response.status(500).json({ error: 'Não foi possível gerar o PDF.' });
  }
});

app.post('/api/resume/render-docx', requireUser, async (request, response) => {
  try {
    const input = z.object({ jobTitle: z.string().min(1), adjustedText: z.string().min(1) }).parse(request.body);
    const docx = await renderResumeDocx(input.jobTitle, input.adjustedText);
    response.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    response.setHeader('Content-Disposition', 'attachment; filename="curriculo-ajustado.docx"');
    return response.send(docx);
  } catch (error) {
    console.error(error);
    return response.status(500).json({ error: 'Não foi possível gerar o DOCX.' });
  }
});

app.get('/api/opportunities/:id/similar', requireUser, async (request, response) => { const target = await prisma.job.findUnique({ where: { id: String(request.params.id) } }); if (!target) return response.status(404).json({ error: 'Oportunidade não encontrada.' }); const [candidates, resume] = await Promise.all([prisma.job.findMany({ where: { id: { not: target.id }, active: true, expiresAt: { gt: new Date() } }, take: 100 }), prisma.resume.findUnique({ where: { userId: response.locals.userId } })]); const resumeText = resumeTextOf(resume); if (!resumeText.trim()) return response.json({ opportunities: [] }); const ranked = rankSimilarOpportunities({ target: { id: target.id, title: target.jobTitle, text: target.jobText, location: target.location, url: target.url }, candidates: candidates.map((job) => ({ id: job.id, title: job.jobTitle, text: job.jobText, location: job.location, url: job.url })), resumeText, limit: 5 }); return response.json({ opportunities: ranked.map((item) => ({ id: item.id, title: item.title, company: getCompanyForDisplay(candidates.find((job) => job.id === item.id) || target), location: item.location, score: item.score, url: item.url, reason: item.reason })) }); });

app.get('/api/insights', requireUser, async (_request, response) => { const userId = response.locals.userId; const [resume, goal, applications, checkIns] = await Promise.all([prisma.resume.findUnique({ where: { userId } }), prisma.careerGoal.findUnique({ where: { userId } }), prisma.jobApplication.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } }), prisma.checkIn.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 4 })]); const sent = applications.length || checkIns.reduce((sum, item) => sum + item.newApplications, 0); const responses = applications.filter((item) => ['RESPONSE', 'SCREENING', 'INTERVIEW', 'OFFER'].includes(item.status)).length || checkIns.reduce((sum, item) => sum + item.responses, 0); const interviews = applications.filter((item) => ['INTERVIEW', 'OFFER'].includes(item.status)).length || checkIns.reduce((sum, item) => sum + item.interviews, 0); const next = !resume ? { title: 'Adicionar seu currículo', description: 'O match e o diagnóstico precisam do seu currículo para começar.', action: '/curriculo' } : !goal ? { title: 'Definir seu objetivo profissional', description: 'Escolha um cargo-alvo para priorizar oportunidades mais relevantes.', action: '/perfil' } : sent > 5 && responses === 0 ? { title: 'Revisar seu posicionamento', description: 'Você já enviou candidaturas, mas ainda não recebeu respostas suficientes.', action: '/curriculo' } : interviews > 0 ? { title: 'Preparar suas entrevistas', description: 'Seu currículo já está gerando conversas. O próximo foco é avançar nas entrevistas.', action: '/experimentos' } : { title: 'Analisar oportunidades compatíveis', description: 'Priorize vagas com maior aderência e registre os resultados no seu funil.', action: '/oportunidades' }; return response.json({ funnel: { applications: sent, responses, interviews, offers: applications.filter((item) => item.status === 'OFFER').length }, next, confidence: applications.length + checkIns.length >= 3 ? 'Boa' : 'Dados insuficientes' }); });

app.get('/api/preferences', requireUser, async (_request, response) => { const goal = await prisma.careerGoal.findUnique({ where: { userId: response.locals.userId } }); return response.json({ preferences: goal || null }); });
app.patch('/api/preferences', requireUser, async (request, response) => { try { const input = z.object({ primaryRole: z.string().min(2), alternateRoles: z.array(z.string()).optional(), seniority: z.string().optional(), salaryRange: z.string().optional(), location: z.string().optional(), workMode: z.string().optional(), contractType: z.string().optional() }).parse(request.body); const goal = await prisma.careerGoal.upsert({ where: { userId: response.locals.userId }, update: { ...input, alternateRoles: input.alternateRoles || [] }, create: { userId: response.locals.userId, ...input, alternateRoles: input.alternateRoles || [] } }); return response.json({ preferences: goal }); } catch { return response.status(400).json({ error: 'Preferências profissionais inválidas.' }); } });
app.get('/api/journey', requireUser, async (_request, response) => { const journey = await prisma.searchJourney.findUnique({ where: { userId: response.locals.userId } }); return response.json({ journey }); });
app.patch('/api/journey', requireUser, async (request, response) => { try { const input = z.object({ searchTime: z.string().optional(), opportunities: z.coerce.number().int().min(0).optional(), applications: z.coerce.number().int().min(0).optional(), responses: z.coerce.number().int().min(0).optional(), screenings: z.coerce.number().int().min(0).optional(), interviews: z.coerce.number().int().min(0).optional(), finals: z.coerce.number().int().min(0).optional(), offers: z.coerce.number().int().min(0).optional() }).parse(request.body); const journey = await prisma.searchJourney.upsert({ where: { userId: response.locals.userId }, update: input, create: { userId: response.locals.userId, ...input } }); return response.json({ journey }); } catch { return response.status(400).json({ error: 'Dados da sua busca inválidos.' }); } });

app.get('/api/study-plan', requireUser, async (_request, response) => { const resume = await prisma.resume.findUnique({ where: { userId: response.locals.userId } }); const jobs = await prisma.job.findMany({ where: { active: true, expiresAt: { gt: new Date() } }, take: 100 }); const resumeText = resumeTextOf(resume); const frequencies = new Map<string, number>(); for (const job of jobs) { for (const word of matchJob(`${job.jobTitle} ${job.jobText}`, resumeText).gaps) frequencies.set(word, (frequencies.get(word) || 0) + 1); } const priorities = [...frequencies.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([skill, occurrences]) => ({ skill, occurrences, estimate: occurrences >= 6 ? '12–20 horas' : occurrences >= 3 ? '6–12 horas' : '2–6 horas', reason: `Aparece em ${occurrences} oportunidades compatíveis analisadas.` })); return response.json({ priorities }); });
app.get('/api/action-plan', requireUser, async (_request, response) => { const userId = response.locals.userId; let plan = await prisma.weeklyPlan.findFirst({ where: { userId, status: 'ACTIVE' }, include: { actions: { orderBy: { position: 'asc' } } }, orderBy: { createdAt: 'desc' } }); if (!plan) { const diagnosis = await prisma.diagnosis.findFirst({ where: { userId }, orderBy: { createdAt: 'desc' } }); plan = await prisma.weeklyPlan.create({ data: { userId, diagnosisId: diagnosis?.id, focus: diagnosis?.recommendedFocus || 'Construir clareza sobre sua busca', justification: diagnosis?.suggestedExperiment || 'Comece com uma ação pequena e mensurável.', startsAt: new Date(), reviewAt: new Date(Date.now() + 7 * 86400000), actions: { create: [{ title: 'Adicionar ou revisar seu currículo', position: 0 }, { title: 'Analisar uma oportunidade compatível', position: 1 }, { title: 'Registrar o resultado no check-in', position: 2 }] } }, include: { actions: { orderBy: { position: 'asc' } } } }); } return response.json({ plan }); });
app.patch('/api/action-plan/actions/:id', requireUser, async (request, response) => { try { const input = z.object({ status: z.enum(['PENDING', 'IN_PROGRESS', 'COMPLETED', 'DISMISSED']) }).parse(request.body); const action = await prisma.planAction.findFirst({ where: { id: String(request.params.id), plan: { userId: response.locals.userId } } }); if (!action) return response.status(404).json({ error: 'Ação não encontrada.' }); const updated = await prisma.planAction.update({ where: { id: action.id }, data: { status: input.status, completedAt: input.status === 'COMPLETED' ? new Date() : null } }); return response.json({ action: updated }); } catch { return response.status(400).json({ error: 'Status de ação inválido.' }); } });

app.patch('/api/action-plan', requireUser, async (request, response) => { try { const input = z.object({ focus: z.string().min(3), justification: z.string().min(3), reviewAt: z.string().optional() }).parse(request.body); const plan = await prisma.weeklyPlan.findFirst({ where: { userId: response.locals.userId, status: 'ACTIVE' }, orderBy: { createdAt: 'desc' } }); if (!plan) return response.status(404).json({ error: 'Crie seu plano antes de personalizá-lo.' }); const updated = await prisma.weeklyPlan.update({ where: { id: plan.id }, data: { focus: input.focus, justification: input.justification, reviewAt: input.reviewAt ? new Date(input.reviewAt) : undefined } }); return response.json({ plan: updated }); } catch { return response.status(400).json({ error: 'Preencha o foco e a justificativa do seu PDI.' }); } });
app.patch('/api/action-plan/actions/:id/title', requireUser, async (request, response) => { try { const input = z.object({ title: z.string().min(3).max(180) }).parse(request.body); const action = await prisma.planAction.findFirst({ where: { id: String(request.params.id), plan: { userId: response.locals.userId } } }); if (!action) return response.status(404).json({ error: 'Ação não encontrada.' }); const updated = await prisma.planAction.update({ where: { id: action.id }, data: { title: input.title } }); return response.json({ action: updated }); } catch { return response.status(400).json({ error: 'Escreva uma ação válida.' }); } });

app.use((error: unknown, _request: Request, response: Response, _next: NextFunction) => { console.error(error); response.status(500).json({ error: 'Erro interno do servidor.' }); });

app.listen(port, () => console.log(`CarreirasMatch API em http://localhost:${port}`));
process.on('SIGINT', async () => { await prisma.$disconnect(); process.exit(0); });
