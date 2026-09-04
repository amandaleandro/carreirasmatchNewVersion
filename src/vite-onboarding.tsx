import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FiArrowRight, FiBriefcase, FiCheckCircle } from 'react-icons/fi';

type FormState = {
  primaryRole: string;
  seniority: string;
  location: string;
  workMode: string;
  searchTime: string;
  applications: string;
  responses: string;
  interviews: string;
};

const initialForm: FormState = { primaryRole: '', seniority: '', location: '', workMode: '', searchTime: '', applications: '0', responses: '0', interviews: '0' };

async function save(path: string, body: unknown) {
  const response = await fetch(path, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify(body) });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Não foi possível salvar seus dados.');
}

export function Onboarding() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  function change(key: keyof FormState, value: string) { setForm(current => ({ ...current, [key]: value })); }
  function next(event: FormEvent) { event.preventDefault(); setError(''); if (step === 1 && form.primaryRole.trim().length < 2) { setError('Informe o cargo que você quer buscar.'); return; } setStep(2); }
  async function submit(event: FormEvent) {
    event.preventDefault(); setSaving(true); setError('');
    try {
      await save('/api/preferences', { primaryRole: form.primaryRole.trim(), seniority: form.seniority, location: form.location, workMode: form.workMode });
      await save('/api/journey', { searchTime: form.searchTime, applications: form.applications, responses: form.responses, interviews: form.interviews });
      navigate('/curriculo');
    } catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível concluir seu cadastro.'); } finally { setSaving(false); }
  }
  return <main className="vite-auth-page vite-onboarding-page"><div className="vite-auth-card vite-onboarding-card">
    <Link className="vite-auth-logo" to="/"><span>✦</span> Carreiras<strong>Match</strong></Link>
    <div className="vite-onboarding-progress"><span className={step >= 1 ? 'active' : ''}>1</span><i/><span className={step >= 2 ? 'active' : ''}>2</span></div>
    {step === 1 ? <><div className="vite-onboarding-icon"><FiBriefcase /></div><h1>Qual oportunidade você quer encontrar?</h1><p className="vite-auth-subtitle">Vamos usar isso para filtrar vagas e tornar seu diagnóstico mais preciso.</p><form className="vite-auth-form" onSubmit={next}><label>Cargo principal<input autoFocus required value={form.primaryRole} onChange={e => change('primaryRole', e.target.value)} placeholder="Ex.: Analista de Dados" /></label><label>Senioridade<select value={form.seniority} onChange={e => change('seniority', e.target.value)}><option value="">Selecione</option><option>Júnior</option><option>Pleno</option><option>Sênior</option><option>Especialista</option></select></label><label>Localização<input value={form.location} onChange={e => change('location', e.target.value)} placeholder="Ex.: São Paulo - SP" /></label><label>Modelo de trabalho<select value={form.workMode} onChange={e => change('workMode', e.target.value)}><option value="">Qualquer modelo</option><option value="REMOTE">Remoto</option><option value="HYBRID">Híbrido</option><option value="ONSITE">Presencial</option></select></label>{error && <p className="vite-form-error">{error}</p>}<button className="vite-primary vite-submit">Continuar <FiArrowRight /></button></form></> : <><div className="vite-onboarding-icon"><FiCheckCircle /></div><h1>Como está sua busca até aqui?</h1><p className="vite-auth-subtitle">Uma estimativa já basta. Você poderá atualizar esses números no check-in.</p><form className="vite-auth-form" onSubmit={submit}><label>Há quanto tempo você busca?<select value={form.searchTime} onChange={e => change('searchTime', e.target.value)}><option value="">Ainda não comecei</option><option>Menos de 2 semanas</option><option>2–4 semanas</option><option>1–3 meses</option><option>Mais de 3 meses</option></select></label><div className="vite-onboarding-grid"><label>Candidaturas<input type="number" min="0" value={form.applications} onChange={e => change('applications', e.target.value)} /></label><label>Respostas<input type="number" min="0" value={form.responses} onChange={e => change('responses', e.target.value)} /></label><label>Entrevistas<input type="number" min="0" value={form.interviews} onChange={e => change('interviews', e.target.value)} /></label></div>{error && <p className="vite-form-error">{error}</p>}<button className="vite-primary vite-submit" disabled={saving}>{saving ? 'Salvando...' : 'Continuar para meu currículo'} <FiArrowRight /></button><button type="button" className="vite-secondary-action vite-onboarding-back" onClick={() => setStep(1)}>Voltar</button></form></>}
  </div></main>;
}
