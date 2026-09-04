import { useEffect, useState } from 'react';
import { FiArrowRight, FiBookmark, FiExternalLink, FiMapPin, FiTrash2 } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import { DashboardShell } from './vite-dashboard';

type SavedOpportunity = { id: string; company?: string; role: string; description?: string; location?: string; workMode?: string; sourceUrl: string; sourceSite?: string };

async function readJson(response: Response) {
  const body = await response.text();
  const data = body ? JSON.parse(body) : {};
  if (!response.ok) throw new Error(data.error || 'Não foi possível concluir.');
  return data;
}

export function SavedOpportunities() {
  const [items, setItems] = useState<SavedOpportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    try { const data = await readJson(await fetch('/api/saved-opportunities', { credentials: 'include' })); setItems(data.opportunities || []); }
    catch (err) { setError(err instanceof Error ? err.message : 'Não foi possível carregar suas vagas salvas.'); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);

  async function remove(item: SavedOpportunity) {
    try { await readJson(await fetch(`/api/saved-opportunities/${item.id}`, { method: 'DELETE', credentials: 'include' })); setItems(current => current.filter(saved => saved.id !== item.id)); }
    catch (err) { setError(err instanceof Error ? err.message : 'Não foi possível remover a vaga.'); }
  }

  return <DashboardShell><div className="vite-saved-page"><header className="vite-dashboard-header"><div><div className="vite-eyebrow"><span /> SUA CURADORIA</div><h1>Vagas salvas</h1><p>Guarde oportunidades para analisar com calma e decidir onde vale investir energia.</p></div><Link className="vite-primary" to="/oportunidades">Encontrar vagas <FiArrowRight /></Link></header>{error && <p className="vite-form-error">{error}</p>}{loading ? <div className="vite-job-empty">Carregando suas vagas salvas...</div> : items.length === 0 ? <div className="vite-job-empty"><FiBookmark /><strong>Você ainda não salvou nenhuma vaga.</strong><span>Ao encontrar uma oportunidade interessante, clique no marcador para guardá-la aqui.</span><Link className="vite-primary" to="/oportunidades">Explorar oportunidades <FiArrowRight /></Link></div> : <section className="vite-saved-list">{items.map(item => <article className="vite-saved-card" key={item.id}><div className="vite-company-mark">{item.company?.[0] || '?'}</div><div className="vite-saved-content"><h2>{item.role}</h2><strong>{item.company || 'Empresa não informada'}</strong><p><FiMapPin /> {item.location || 'Localização não informada'} <span>·</span> {item.workMode || 'Modalidade não informada'} <span>·</span> {item.sourceSite || 'Fonte conectada'}</p><div><Link className="vite-secondary-action" to={`/oportunidades/${item.id}`}>Analisar vaga <FiArrowRight /></Link><a className="vite-saved-external" href={item.sourceUrl} target="_blank" rel="noreferrer">Abrir fonte <FiExternalLink /></a></div></div><button className="vite-delete-saved" onClick={() => void remove(item)} title="Remover vaga salva" aria-label={`Remover ${item.role}`}><FiTrash2 /></button></article>)}</section>}</div></DashboardShell>;
}
