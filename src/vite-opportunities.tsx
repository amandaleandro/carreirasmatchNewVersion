import { useEffect, useRef, useState } from 'react';
import {
  FiArrowUpRight,
  FiBookmark,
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
const OPPORTUNITIES_CACHE_KEY = 'carreirasmatch:opportunities:last-page';

function readCachedJobs(): Job[] {
  try {
    const value = sessionStorage.getItem(OPPORTUNITIES_CACHE_KEY);
    const parsed = value ? JSON.parse(value) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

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
  // Algumas fontes retornam a descrição com tags HTML (ex.: <p> e <span>).
  // O card deve exibir somente o conteúdo legível, nunca o markup recebido.
  const clean = new DOMParser()
    .parseFromString(text, 'text/html')
    .body.textContent?.replace(/\s+/g, ' ')
    .trim() || 'Descrição não informada pela fonte.';
  return clean.length > 190 ? `${clean.slice(0, 187)}...` : clean;
}

export function Opportunities() {
  const [jobs, setJobs] = useState<Job[]>(readCachedJobs);
  const [query, setQuery] = useState('');
  const [sourceQuery, setSourceQuery] = useState('');
  const [modeFilter, setModeFilter] = useState('ALL');
  const [matchFilter, setMatchFilter] = useState('ALL');
  const [sourceFilter, setSourceFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(() => readCachedJobs().length === 0);
  const [syncing, setSyncing] = useState(false);
  const [message, setMessage] = useState('');
  const [total, setTotal] = useState(() => readCachedJobs().length);
  const [totalPages, setTotalPages] = useState(() => readCachedJobs().length ? 1 : 1);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [sources, setSources] = useState<string[]>([]);
  const [savedUrls, setSavedUrls] = useState<Set<string>>(new Set());
  const requestVersion = useRef(0);
  const requestInFlight = useRef(false);
  const genericSearchAttempted = useRef(false);

  async function load(showLoading = true, requestedPage = page) {
    if (requestInFlight.current) return;
    requestInFlight.current = true;
    const version = ++requestVersion.current;
    if (showLoading && jobs.length === 0) setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(requestedPage), pageSize: String(PAGE_SIZE) });
      if (query.trim()) params.set('q', query.trim());
      if (modeFilter !== 'ALL') params.set('workMode', modeFilter);
      if (matchFilter !== 'ALL') params.set('match', matchFilter);
      if (sourceFilter !== 'ALL') params.set('source', sourceFilter);
      const [rankedResponse, savedResponse] = await Promise.all([
        fetch(`/api/opportunities/ranked?${params}`, { credentials: 'include' }),
        fetch('/api/saved-opportunities', { credentials: 'include' }),
      ]);
      const data = await readJson(rankedResponse);
      const savedData = await readJson(savedResponse);
      if (version !== requestVersion.current) return;
      if (showLoading && requestedPage === 1 && data.total === 0 && !data.hasGoal && !genericSearchAttempted.current) {
        genericSearchAttempted.current = true;
        setLoading(false);
        requestInFlight.current = false;
        void sync();
        return;
      }
      setJobs(data.jobs || []);
      try { sessionStorage.setItem(OPPORTUNITIES_CACHE_KEY, JSON.stringify(data.jobs || [])); } catch { /* cache opcional */ }
      setTotal(data.total ?? 0);
      setTotalPages(data.totalPages ?? 1);
      setSources(data.sources || []);
      setSavedUrls(new Set((savedData.opportunities || []).map((item: { sourceUrl?: string }) => item.sourceUrl).filter(Boolean)));
      setLastUpdated(new Date());
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível carregar as oportunidades.');
    } finally {
      if (showLoading && version === requestVersion.current) setLoading(false);
      requestInFlight.current = false;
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

  async function toggleSaved(job: Job) {
    const isSaved = savedUrls.has(job.url);
    try {
      await readJson(await fetch(`/api/saved-opportunities${isSaved ? `/${job.id}` : ''}`, { method: isSaved ? 'DELETE' : 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: isSaved ? undefined : JSON.stringify({ jobId: job.id }) }));
      setSavedUrls(current => { const next = new Set(current); if (isSaved) next.delete(job.url); else next.add(job.url); return next; });
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Não foi possível atualizar a vaga salva.'); }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => { setPage(1); void load(true, 1); }, 350);
    return () => window.clearTimeout(timer);
  }, [query, modeFilter, matchFilter, sourceFilter]);

  // Durante a busca, consulta o backend em silêncio. Os cards atuais permanecem na tela.
  useEffect(() => {
    if (!syncing) return;
    const timer = window.setInterval(() => { void load(false); }, 3000);
    return () => window.clearInterval(timer);
  }, [syncing]);

  const currentPage = Math.min(page, totalPages);
  const visible = jobs;
  const hasActiveFilters = Boolean(query.trim()) || modeFilter !== 'ALL' || matchFilter !== 'ALL' || sourceFilter !== 'ALL';
  function clearFilters() {
    setQuery('');
    setModeFilter('ALL');
    setMatchFilter('ALL');
    setSourceFilter('ALL');
  }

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
          <div data-tour="opportunity-search" className="vite-search-panel">
          <small>VAGAS JÁ ENCONTRADAS</small>
          <div className="vite-job-search"><FiSearch /><input placeholder="Filtrar cargo, empresa ou tecnologia" value={query} onChange={event => setQuery(event.target.value)} /></div>
        </div>
        <div className="vite-search-panel source">
          <small>BUSCAR NOVAS VAGAS NAS FONTES</small>
          <div className="vite-source-search"><FiRefreshCw /><input placeholder="Ex.: DevOps, Analista de Dados, SRE" value={sourceQuery} onChange={event => setSourceQuery(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') void sync(); }} /><button onClick={sync} disabled={syncing}>{syncing ? 'Buscando...' : 'Buscar vagas'}</button></div>
        </div>
      </div>
      <div data-tour="opportunity-filters" className="vite-opportunity-filters" aria-label="Filtros de oportunidades">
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
      <div className="vite-opportunity-status" aria-live="polite"><span className={syncing ? 'active' : ''} /> {syncing ? 'Buscando novas oportunidades...' : lastUpdated ? `Atualizado às ${lastUpdated.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : 'Aguardando atualização'}{total > 0 && <><i /> {total} {total === 1 ? 'oportunidade encontrada' : 'oportunidades encontradas'}</>}</div>
      {message && <p className="vite-job-message">{message}</p>}
      {loading && jobs.length === 0 ? <div className="vite-job-empty">Carregando oportunidades...</div> : total === 0 ? <div className="vite-job-empty"><strong>{hasActiveFilters ? 'Nenhuma vaga corresponde aos filtros.' : 'Nenhuma oportunidade disponível ainda.'}</strong><span>{hasActiveFilters ? 'Tente remover um filtro ou buscar por outro termo.' : 'Use a busca de novas vagas acima para consultar as fontes conectadas.'}</span>{hasActiveFilters ? <button className="vite-primary" onClick={clearFilters}>Limpar filtros</button> : <button className="vite-primary" onClick={sync}>Buscar oportunidades</button>}</div> : <>
        <div data-tour="job-list" className="vite-job-list">{visible.map(job => <article className="vite-job-card" key={job.id}>
          <Link className="vite-job-main" to={`/oportunidades/${job.id}`}><div className="vite-company-mark">{job.company?.[0] || '?'}</div><div><h2>{job.role}</h2><strong>{job.company}</strong><div className="vite-job-meta"><span className={`vite-work-mode ${job.workMode === 'REMOTE' ? 'remote' : ''}`}>{modeLabel(job.workMode)}</span>{job.matchLabel && <span className={`vite-match-label ${matchClass(job.matchLabel)}`}>{job.matchLabel}{job.matchScore !== null && job.matchScore !== undefined ? ` · ${job.matchScore}%` : ''}</span>}</div><p className="vite-job-description">{summary(job.description)}</p><p><FiMapPin /> {job.location} <span>·</span> <FiClock /> {formatDate(job.publishedAt)}</p></div></Link>
          <div className="vite-job-side"><small>Fonte: {job.source}</small><button type="button" className={`vite-save-job ${savedUrls.has(job.url) ? 'saved' : ''}`} onClick={() => void toggleSaved(job)} aria-label={savedUrls.has(job.url) ? 'Remover vaga salva' : 'Salvar vaga'} title={savedUrls.has(job.url) ? 'Vaga salva' : 'Salvar vaga'}><FiBookmark /></button><Link to={`/oportunidades/${job.id}`} aria-label={`Abrir ${job.role}`}><FiArrowUpRight /></Link></div>
        </article>)}</div>
        <div className="vite-pagination"><button onClick={() => { const next = Math.max(1, currentPage - 1); setPage(next); void load(false, next); }} disabled={currentPage === 1}><FiChevronLeft /> Anterior</button><span>Página <strong>{currentPage}</strong> de <strong>{totalPages}</strong> · {total} oportunidades</span><button onClick={() => { const next = Math.min(totalPages, currentPage + 1); setPage(next); void load(false, next); }} disabled={currentPage === totalPages}>Próxima <FiChevronRight /></button></div>
      </>}
    </div>
  </DashboardShell>;
}
