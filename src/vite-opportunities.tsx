import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FiArrowUpRight,
  FiChevronLeft,
  FiChevronRight,
  FiClock,
  FiMapPin,
  FiRefreshCw,
  FiSearch,
} from 'react-icons/fi';
import { Link } from 'react-router-dom';
import { DashboardShell } from './vite-dashboard';

type WorkMode = 'REMOTE' | 'HYBRID' | 'ONSITE';
type Job = {
  id: string;
  company: string;
  role: string;
  description?: string;
  location: string;
  workMode?: WorkMode;
  matchScore?: number | null;
  matchLabel?: string;
  publishedAt?: string;
  source: string;
  url: string;
};

const PAGE_SIZE = 8;

async function readJson(response: Response) {
  const body = await response.text();
  let data: any = {};
  try {
    data = body ? JSON.parse(body) : {};
  } catch {
    throw new Error(`A API retornou uma resposta inválida (${response.status}).`);
  }
  if (!response.ok) throw new Error(data.error || 'Não foi possível concluir.');
  return data;
}

function modeLabel(mode?: WorkMode) {
  return mode === 'REMOTE' ? 'Remoto' : mode === 'HYBRID' ? 'Híbrido' : mode === 'ONSITE' ? 'Presencial' : 'Modalidade não informada';
}

function formatDate(value?: string) {
  return value ? `Publicada em ${new Intl.DateTimeFormat('pt-BR').format(new Date(value))}` : 'Encontrada recentemente';
}

function matchClass(label?: string) {
  return label === 'Alta aderência' ? 'good' : label === 'Baixa aderência' ? 'low' : label === 'Vale com ajustes' ? 'warn' : 'neutral';
}

function summary(text?: string) {
  if (!text) return 'Descrição não informada pela fonte.';
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > 190 ? `${clean.slice(0, 187)}...` : clean;
}

export function Opportunities() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [query, setQuery] = useState('');
  const [sourceQuery, setSourceQuery] = useState('');
  const [modeFilter, setModeFilter] = useState('ALL');
  const [matchFilter, setMatchFilter] = useState('ALL');
  const [sourceFilter, setSourceFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [message, setMessage] = useState('');
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const requestVersion = useRef(0);

  async function load(showLoading = true, requestedPage = page) {
    const version = ++requestVersion.current;
    if (showLoading && jobs.length === 0) setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(requestedPage), pageSize: String(PAGE_SIZE) });
      if (query.trim()) params.set('q', query.trim());
      if (modeFilter !== 'ALL') params.set('workMode', modeFilter);
      if (matchFilter !== 'ALL') params.set('match', matchFilter);
      if (sourceFilter !== 'ALL') params.set('source', sourceFilter);
      const data = await readJson(await fetch(`/api/opportunities/ranked?${params}`, { credentials: 'include' }));
      if (version !== requestVersion.current) return;
      setJobs(data.jobs || []);
      setTotal(data.total ?? 0);
      setTotalPages(data.totalPages ?? 1);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível carregar as oportunidades.');
    } finally {
      if (showLoading && version === requestVersion.current) setLoading(false);
    }
  }

  async function sync() {
    setSyncing(true);
    setMessage('Buscando vagas nas fontes conectadas...');
    try {
      const data = await readJson(await fetch('/api/opportunities/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ query: sourceQuery }),
      }));
      await load(false);
      setMessage(`${data.added ?? 0} novas oportunidades encontradas${data.refreshed ? ` e ${data.refreshed} atualizadas` : ''}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível atualizar as vagas.');
    } finally {
      setSyncing(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => { setPage(1); void load(true, 1); }, 350);
    return () => window.clearTimeout(timer);
  }, [query, modeFilter, matchFilter, sourceFilter]);

  // Durante a busca, consulta o backend em silêncio. Os cards atuais permanecem na tela.
  useEffect(() => {
    if (!syncing) return;
    const timer = window.setInterval(() => { void load(false); }, 1500);
    return () => window.clearInterval(timer);
  }, [syncing]);

  useEffect(() => {
    if (!jobs.length || jobs.every(job => job.description)) return;
    void Promise.all(jobs.map(async job => {
      if (job.description) return job;
      try {
        const data = await readJson(await fetch(`/api/opportunities/${job.id}/details`, { credentials: 'include' }));
        return { ...job, description: data.description };
      } catch {
        return job;
      }
    })).then(setJobs);
  }, [jobs.length]);

  const sources = useMemo(() => [...new Set(jobs.map(job => job.source).filter(Boolean))].sort(), [jobs]);
  const currentPage = Math.min(page, totalPages);
  const visible = jobs;

  return <DashboardShell>
    <div className="vite-app-page">
      <header className="vite-app-header">
        <span />
        <button className="vite-refresh" onClick={sync} disabled={syncing}>
          <FiRefreshCw className={syncing ? 'vite-spin' : ''} /> {syncing ? 'Buscando nas fontes...' : 'Buscar nas fontes'}
        </button>
      </header>
      <section className="vite-app-head">
        <div className="vite-eyebrow"><span /> OPORTUNIDADES ALINHADAS AO SEU PLANO</div>
        <h1>Encontre onde vale investir energia</h1>
        <p>Filtre vagas já encontradas ou busque novas oportunidades nas fontes conectadas.</p>
      </section>
      <div className="vite-search-panels">
        <div className="vite-search-panel">
          <small>VAGAS JÁ ENCONTRADAS</small>
          <div className="vite-job-search"><FiSearch /><input placeholder="Filtrar cargo, empresa ou tecnologia" value={query} onChange={event => setQuery(event.target.value)} /></div>
        </div>
        <div className="vite-search-panel source">
          <small>BUSCAR NOVAS VAGAS NAS FONTES</small>
          <div className="vite-source-search"><FiRefreshCw /><input placeholder="Ex.: DevOps, Analista de Dados, SRE" value={sourceQuery} onChange={event => setSourceQuery(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') void sync(); }} /><button onClick={sync} disabled={syncing}>{syncing ? 'Buscando...' : 'Buscar vagas'}</button></div>
        </div>
      </div>
      <div className="vite-opportunity-filters" aria-label="Filtros de oportunidades">
        <select value={modeFilter} onChange={event => setModeFilter(event.target.value)} aria-label="Filtrar modalidade">
          <option value="ALL">Todas as modalidades</option><option value="REMOTE">Remoto</option><option value="HYBRID">Híbrido</option><option value="ONSITE">Presencial</option>
        </select>
        <select value={matchFilter} onChange={event => setMatchFilter(event.target.value)} aria-label="Filtrar aderência">
          <option value="ALL">Todas as aderências</option><option value="Alta aderência">Alta aderência</option><option value="Vale com ajustes">Vale com ajustes</option><option value="Baixa aderência">Baixa aderência</option>
        </select>
        <select value={sourceFilter} onChange={event => setSourceFilter(event.target.value)} aria-label="Filtrar fonte">
          <option value="ALL">Todas as fontes</option>{sources.map(source => <option value={source} key={source}>{source}</option>)}
        </select>
      </div>
      {message && <p className="vite-job-message">{message}</p>}
      {loading ? <div className="vite-job-empty">Carregando oportunidades...</div> : total === 0 ? <div className="vite-job-empty"><strong>Nenhuma oportunidade disponível ainda.</strong><span>Use a busca de novas vagas acima para consultar as fontes conectadas.</span><button className="vite-primary" onClick={sync}>Buscar oportunidades</button></div> : <>
        <div className="vite-job-list">{visible.map(job => <Link className="vite-job-card" to={`/oportunidades/${job.id}`} key={job.id}>
          <div className="vite-job-main"><div className="vite-company-mark">{job.company?.[0] || '?'}</div><div><h2>{job.role}</h2><strong>{job.company}</strong><div className="vite-job-meta"><span className={`vite-work-mode ${job.workMode === 'REMOTE' ? 'remote' : ''}`}>{modeLabel(job.workMode)}</span>{job.matchLabel && <span className={`vite-match-label ${matchClass(job.matchLabel)}`}>{job.matchLabel}{job.matchScore !== null && job.matchScore !== undefined ? ` · ${job.matchScore}%` : ''}</span>}</div><p className="vite-job-description">{summary(job.description)}</p><p><FiMapPin /> {job.location} <span>·</span> <FiClock /> {formatDate(job.publishedAt)}</p></div></div>
          <div className="vite-job-side"><small>Fonte: {job.source}</small><FiArrowUpRight /></div>
        </Link>)}</div>
        <div className="vite-pagination"><button onClick={() => { const next = Math.max(1, currentPage - 1); setPage(next); void load(false, next); }} disabled={currentPage === 1}><FiChevronLeft /> Anterior</button><span>Página <strong>{currentPage}</strong> de <strong>{totalPages}</strong> · {total} oportunidades</span><button onClick={() => { const next = Math.min(totalPages, currentPage + 1); setPage(next); void load(false, next); }} disabled={currentPage === totalPages}>Próxima <FiChevronRight /></button></div>
      </>}
    </div>
  </DashboardShell>;
}
