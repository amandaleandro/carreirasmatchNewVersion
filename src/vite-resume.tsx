import { ChangeEvent, useEffect, useState } from 'react';
import { FiArrowLeft, FiCheckCircle, FiDownload, FiExternalLink, FiFileText, FiInfo, FiUpload } from 'react-icons/fi';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { DashboardShell } from './vite-dashboard';
import { structureResume } from './domain/resume-format';

async function readJson(response: Response) { const body = await response.text(); if (!body) throw new Error('A API não retornou dados.'); const data = JSON.parse(body); if (!response.ok) throw new Error(data.error || 'Não foi possível concluir.'); return data; }
function fileAsBase64(file: File) { return new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(',')[1] || ''); reader.onerror = () => reject(new Error('Não foi possível ler o arquivo.')); reader.readAsDataURL(file); }); }
export function LiveCurriculo() { const [resume,setResume]=useState<any>(null);const [message,setMessage]=useState('');const [loading,setLoading]=useState(true);useEffect(()=>{fetch('/api/resume',{credentials:'include'}).then(readJson).then(data=>setResume(data.resume)).catch(e=>setMessage(e.message)).finally(()=>setLoading(false))},[]);async function upload(event:ChangeEvent<HTMLInputElement>){const file=event.target.files?.[0];if(!file)return;setMessage('Lendo e salvando currículo...');try{const data=await readJson(await fetch('/api/resume',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'include',body:JSON.stringify({fileName:file.name,mimeType:file.type,size:file.size,dataBase64:await fileAsBase64(file)})}));setResume(data.resume);setMessage(data.extractedText?'Currículo salvo e texto extraído para comparação.':'Currículo salvo, mas não foi possível extrair texto.')}catch(e){setMessage(e instanceof Error?e.message:'Não foi possível salvar o currículo.')}}return <DashboardShell><div className="vite-dashboard-header"><div><div className="vite-eyebrow"><span/> POSICIONAMENTO</div><h1>Seu currículo</h1><p>Envie seu currículo para comparar sua experiência com as oportunidades.</p></div></div><section className="vite-resume-card">{loading?<p>Carregando currículo...</p>:resume?<><div className="vite-resume-file"><FiFileText/><div><strong>{resume.fileName}</strong><small>{resume.size?`${Math.round(resume.size/1024)} KB`:'Arquivo salvo'} · currículo confirmado</small></div><FiCheckCircle className="vite-success-icon"/></div><p>Seu currículo será usado nas análises de aderência das oportunidades.</p></>:<div className="vite-resume-empty"><FiUpload/><strong>Adicione seu currículo</strong><span>PDF, DOCX e TXT são aceitos para análise.</span></div>}<label className="vite-upload-button"><FiUpload/> {resume?'Substituir currículo':'Selecionar currículo'}<input type="file" accept=".pdf,.doc,.docx,.txt" onChange={upload}/></label>{message&&<small className="vite-job-message">{message}</small>}</section></DashboardShell>}
const DECISION_LABEL: Record<string, string> = { 'candidate-se': 'Candidate-se', 'ajuste-antes': 'Ajuste antes de candidatar', 'baixa-aderencia': 'Baixa aderência', 'sem-dados': 'Revisar manualmente' };
const DECISION_EXPLANATION: Record<string, string> = {
  'candidate-se': 'Seu currículo atende aos requisitos obrigatórios e mostra evidência técnica sólida. Vale a pena enviar como está — os ajustes abaixo, se houver, são para reforçar ainda mais.',
  'ajuste-antes': 'Seu perfil parece compatível, mas alguns pontos importantes não estão claros no currículo. Fazer os ajustes abaixo antes de enviar aumenta suas chances de passar da triagem.',
  'baixa-aderencia': 'Faltam evidências de requisitos que a vaga considera eliminatórios. Isso não significa que você não sirva para a vaga — pode ser que sua experiência exista mas não esteja descrita. Revise os itens abaixo antes de decidir se candidatar.',
  'sem-dados': 'A descrição da vaga não trouxe termos técnicos específicos que conseguimos comparar com seu currículo (comum em vagas mais institucionais ou muito curtas). Isso não é um problema no seu currículo — leia a vaga original e avalie manualmente.',
};
const EVIDENCE_LABEL: Record<number, string> = { 0: 'ausente', 1: 'mencionada', 2: 'demonstrada', 3: 'comprovada' };
const EVIDENCE_EXPLANATION: Record<number, string> = {
  0: 'a palavra não aparece em nenhum lugar do currículo',
  1: 'aparece só numa lista de competências, sem contexto',
  2: 'aparece dentro de uma experiência, mas sem resultado mensurável',
  3: 'aparece com contexto e um resultado ou impacto concreto',
};
const PRIORITY_LABEL: Record<string, string> = { alta: 'Prioridade alta', media: 'Prioridade média', baixa: 'Prioridade baixa' };
const CATEGORY_LABEL: Record<string, string> = { skill: 'Competência', idioma: 'Idioma', experiencia: 'Experiência', senioridade: 'Senioridade', formacao: 'Formação', localizacao: 'Localização', regime: 'Regime' };
function sortByEvidenceAsc(matches: any[]) { return [...matches].sort((a, b) => a.evidence - b.evidence); }
function RequirementTag({ r }: { r: any }) {
  const [open, setOpen] = useState(false);
  const cls = r.evidence >= 2 ? 'good' : r.evidence === 1 ? 'gap' : 'ruim';
  return <div className="vite-evidence-item">
    <button type="button" className={`vite-tag ${cls} vite-tag-button`} onClick={() => setOpen((v) => !v)}>{r.label} · {EVIDENCE_LABEL[r.evidence]} <small className="vite-requirement-category">{CATEGORY_LABEL[r.category] || 'Requisito'}</small></button>
    {open && <p className="vite-evidence-snippet">{r.evidenceSnippet ? <>"{r.evidenceSnippet}"</> : 'Nenhum trecho do currículo menciona isso — é por isso que a evidência está ausente.'}</p>}
  </div>;
}
function RecommendationItem({ r, onConfirm }: { r: any; onConfirm: (label: string, value: 'sim' | 'nao') => void }) {
  const [confirmed, setConfirmed] = useState<'sim' | 'nao' | null>(null);
  function confirm(value: 'sim' | 'nao') { setConfirmed(value); onConfirm(r.label, value); }
  return <li className={`vite-recommendation ${r.priority}`}>
    <div className="vite-recommendation-head"><strong>{r.label}</strong><span className={`vite-priority-tag ${r.priority}`}>{PRIORITY_LABEL[r.priority]}</span></div>
    <p>{r.action}</p>
    {r.evidence === 0 && confirmed === null && <div className="vite-confirm-row"><small>Você tem essa experiência, mesmo sem estar descrita?</small><button type="button" className="vite-confirm-btn" onClick={() => confirm('sim')}>Sim</button><button type="button" className="vite-confirm-btn" onClick={() => confirm('nao')}>Não</button></div>}
    {confirmed === 'sim' && <p className="vite-confirm-note yes">Vamos incluir "{r.label}" no currículo ajustado, com um marcador para você completar os detalhes.</p>}
    {confirmed === 'nao' && <p className="vite-confirm-note no">Sem problema — mas isso pode pesar na triagem. Avalie se vale buscar essa experiência antes de se candidatar.</p>}
  </li>;
}
function ScreeningSection({ id, readable }: { id: string; readable: boolean }) {
  const navigate = useNavigate();
  const [screening, setScreening] = useState<any>(null);
  const [error, setError] = useState('');
  const [confirmedLabels, setConfirmedLabels] = useState<Record<string, 'sim' | 'nao'>>({});
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState('');
  const [similar, setSimilar] = useState<any[]>([]);
  useEffect(() => { if (!readable) return; fetch(`/api/opportunities/${id}/screen`, { credentials: 'include' }).then(readJson).then(setScreening).catch(e => setError(e.message)); }, [id, readable]);
  useEffect(() => { if (!readable) return; fetch(`/api/opportunities/${id}/similar`, { credentials: 'include' }).then(readJson).then((data) => setSimilar(data.opportunities || [])).catch(() => {}); }, [id, readable]);
  if (!readable) return null;
  if (error) return <section className="vite-dashboard-card"><p className="vite-form-error">{error}</p></section>;
  if (!screening) return <section className="vite-dashboard-card"><p>Simulando triagem...</p></section>;
  const { atsParsing = { rating: 'ruim', found: [], missing: [] }, knockout = { risk: 'alto', unmet: [], requiredYears: null, candidateYears: null }, requirementMatches = [], recruiterScan = { decision: 'ajuste-antes', technicalScore: 0, evidenceScore: 0, summary: 'Não foi possível calcular a análise completa.' }, recommendations = [], recruiterImpression = { clear: [], unclear: [] }, qualityAudit = { score: 0, strengths: [], issues: [] } } = screening;
  const mandatoryRecs = recommendations.filter((r: any) => r.type === 'obrigatorio');
  const optionalRecs = recommendations.filter((r: any) => r.type === 'desejavel');
  const knockoutStatus = knockout.risk === 'baixo' ? 'passa' : knockout.risk === 'medio' ? 'atencao' : 'nao-passa';
  const hasFixableItems = mandatoryRecs.length > 0 || optionalRecs.length > 0;
  async function generateAdjustedResume() {
    setGenerating(true);
    setGenerateError('');
    try {
      const confirmed = Object.entries(confirmedLabels).filter(([, v]) => v === 'sim').map(([label]) => label);
      await readJson(await fetch(`/api/opportunities/${id}/adjusted-resume`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify({ confirmedLabels: confirmed }) }));
      navigate(`/oportunidades/${id}/curriculo-ajustado`);
    } catch (e) {
      setGenerateError(e instanceof Error ? e.message : 'Não foi possível gerar o currículo ajustado.');
    } finally {
      setGenerating(false);
    }
  }
  return <section className="vite-dashboard-card vite-screening-section vite-screening-hero">
    <div className="vite-section-heading"><div><small>ANÁLISE DA CANDIDATURA</small><h2>Como sua candidatura provavelmente seria triada</h2></div><span className={`vite-decision-badge large ${recruiterScan.decision}`}>{DECISION_LABEL[recruiterScan.decision]}</span></div>
    <p className="vite-decision-explanation">{DECISION_EXPLANATION[recruiterScan.decision]}</p>
    <div className={`vite-decision-cause ${recruiterScan.decision}`}><small>CAUSA DA DECISÃO</small><strong>{recruiterScan.summary}</strong></div>

    <ul className="vite-stat-row">
      <li><small>ATS</small><strong className={`vite-ats-rating ${atsParsing.rating}`}>{atsParsing.rating}</strong></li>
      <li><small>Obrigatórios</small><strong>{knockout.total > 0 ? `${knockout.total - knockout.unmet.length}/${knockout.total}` : '—'}</strong></li>
      <li><small>Match técnico</small><strong>{recruiterScan.technicalScore === null ? '—' : `${recruiterScan.technicalScore}%`}</strong></li>
      <li><small>Evidência</small><strong>{recruiterScan.evidenceScore === null ? '—' : `${recruiterScan.evidenceScore}%`}</strong></li>
    </ul>

    <p className="vite-screening-explainer">A simulação segue a mesma ordem em que uma candidatura costuma ser avaliada: primeiro se o sistema (ATS) consegue <em>ler</em> as informações, depois se você atende aos requisitos que eliminam candidatos de cara, em seguida como o currículo passaria pela primeira leitura de um recrutador, e por fim o que ajustar antes de enviar.</p>

    {(recruiterScan.decision === 'baixa-aderencia' || recruiterScan.decision === 'ajuste-antes') && similar.length > 0 && <div className="vite-similar-primary"><div><small>OUTROS CAMINHOS POSSÍVEIS</small><h3>Talvez exista uma vaga mais alinhada ao seu momento</h3><p>Estas oportunidades têm responsabilidades próximas e podem oferecer uma chance melhor agora.</p></div><div className="vite-similar-list">{similar.slice(0, 3).map((item: any) => <Link to={`/oportunidades/${item.id}`} key={item.id}><span><strong>{item.title}</strong><small>{item.company} · {item.location || 'Localização não informada'}</small></span><b>{item.score}%</b></Link>)}</div></div>}

    {screening.seniority && <div className={`vite-seniority-card ${screening.seniority.status}`}><div><small>EXPERIÊNCIA E SENIORIDADE</small><h3>{screening.seniority.required ? `Nível pedido: ${screening.seniority.required}` : 'Senioridade não informada na vaga'}</h3><p>{screening.seniority.explanation}</p></div><strong>{screening.seniority.status === 'compativel' ? 'Compatível' : screening.seniority.status === 'desalinhado' ? 'Desalinhado' : 'Incerto'}</strong></div>}
    <div className="vite-quality-audit"><div className="vite-quality-audit-head"><div><small>QUALIDADE DO CURRÍCULO</small><h3>Como o material se apresenta antes do match</h3></div><strong>{qualityAudit.score}<span>/100</span></strong></div><div className="vite-quality-columns"><div><b>Pontos fortes</b>{qualityAudit.strengths.length ? qualityAudit.strengths.map((item: string) => <p key={item}>✓ {item}</p>) : <p>Nenhum ponto forte identificado ainda.</p>}</div><div><b>O que melhorar</b>{qualityAudit.issues.slice(0, 3).map((item: any) => <p key={item.title}>• {item.title}</p>)}</div></div></div>

    <div className="vite-timeline">
      <div className="vite-screening-step">
        <div className="vite-screening-step-head"><span className="vite-step-index">1</span><div><h3>O sistema consegue ler seu currículo?</h3><small>Currículos com layout confuso ou seções sem título podem ter dados perdidos na leitura automática.</small></div><strong className={`vite-ats-rating ${atsParsing.rating}`}>{atsParsing.rating}</strong></div>
        {atsParsing.missing.length > 0 ? <ul className="vite-fix-list">{atsParsing.missing.map((m: any) => <li key={m.label}><strong>{m.label}</strong> não identificado — {m.tip}</li>)}</ul> : <p className="vite-muted-copy">Todas as informações essenciais foram identificadas.</p>}
      </div>
      <div className="vite-timeline-connector" />

      <div className="vite-screening-step">
        <div className="vite-screening-step-head"><span className="vite-step-index">2</span><div><h3>Você atende aos requisitos que eliminam candidatos?</h3><small>São os itens que a vaga marca como obrigatórios — sem eles, muitas empresas nem chegam a ler o resto do currículo.</small></div><strong className={`vite-ats-rating ${knockoutStatus === 'passa' ? 'boa' : knockoutStatus === 'atencao' ? 'parcial' : 'ruim'}`}>{knockoutStatus === 'passa' ? 'passa' : knockoutStatus === 'atencao' ? 'atenção' : 'não passa'}</strong></div>
        {knockout.requiredYears !== null && <p className="vite-muted-copy">A vaga pede {knockout.requiredYears}+ anos de experiência · identificamos {knockout.candidateYears ?? '—'} anos no seu currículo.</p>}
        {knockout.unmet.length > 0 ? <div className="vite-tag-list">{knockout.unmet.map((r: any) => <span className="vite-tag ruim" key={r.label}>{r.label}</span>)}</div> : <p className="vite-muted-copy">Nenhum requisito obrigatório está sem evidência.</p>}
      </div>
      <div className="vite-timeline-connector" />

      <div className="vite-screening-step">
        <div className="vite-screening-step-head"><span className="vite-step-index">3</span><div><h3>Como um recrutador leria isso nos primeiros segundos</h3><small>É a impressão inicial, antes de uma leitura aprofundada — o que salta aos olhos, bom ou ruim.</small></div></div>
        {recruiterImpression.clear.length > 0 && <p className="vite-impression-line good"><strong>Fica claro:</strong> {recruiterImpression.clear.join(', ')}.</p>}
        {recruiterImpression.unclear.length > 0 && <p className="vite-impression-line gap"><strong>Não fica claro:</strong> {recruiterImpression.unclear.join(', ')}.</p>}
      </div>
      <div className="vite-timeline-connector" />

      <div className="vite-screening-step">
        <div className="vite-screening-step-head"><span className="vite-step-index">4</span><div><h3>O que arrumar antes de candidatar</h3><small>Só adicione o que for verdade — o objetivo é deixar visível o que você já tem, não inventar experiência.</small></div></div>
        {!hasFixableItems && requirementMatches.length === 0 && <p className="vite-muted-copy">Não identificamos requisitos técnicos na vaga para sugerir ajustes — leia a descrição original.</p>}
        {!hasFixableItems && requirementMatches.length > 0 && <p className="vite-muted-copy">Nenhum ajuste crítico identificado — seu currículo já comunica bem os requisitos da vaga.</p>}
        {mandatoryRecs.length > 0 && <><p className="vite-fix-group-label">Requisitos obrigatórios da vaga</p><ul className="vite-recommendation-list">{mandatoryRecs.map((r: any) => <RecommendationItem key={r.label} r={r} onConfirm={(label, value) => setConfirmedLabels((prev) => ({ ...prev, [label]: value }))} />)}</ul></>}
        {optionalRecs.length > 0 && <><p className="vite-fix-group-label">Para reforçar o match</p><ul className="vite-recommendation-list">{optionalRecs.map((r: any) => <RecommendationItem key={r.label} r={r} onConfirm={(label, value) => setConfirmedLabels((prev) => ({ ...prev, [label]: value }))} />)}</ul></>}
        {hasFixableItems && <div className="vite-generate-block">
          <button type="button" className="vite-primary" onClick={generateAdjustedResume} disabled={generating}>{generating ? 'Gerando...' : 'Gerar currículo ajustado para esta vaga'} <FiDownload/></button>
          <small className="vite-muted-copy">Responda "Sim" nos pontos que você confirmou acima para incorporá-los. Itens sinalizados com [COMPLETE] pedem que você preencha um resultado real — nada é inventado.</small>
          {generateError && <p className="vite-form-error">{generateError}</p>}
        </div>}
      </div>
    </div>

    {requirementMatches.length === 0 ? <>
      <div className="vite-section-heading gaps"><div><small>RESUMO TÉCNICO</small><h2>Evidência por requisito identificado na vaga</h2></div></div>
      <p className="vite-muted-copy">Não identificamos termos técnicos específicos na descrição da vaga para comparar — leia a vaga original para avaliar a aderência.</p>
    </> : <>
      <div className="vite-section-heading gaps"><div><small>RESUMO TÉCNICO</small><h2>Evidência por requisito identificado na vaga</h2></div><span className="vite-count good">{recruiterScan.technicalScore}%</span></div>
      <p className="vite-muted-copy">"Evidência" mede o quanto o currículo prova que você tem cada competência — não basta citar a palavra, o ideal é mostrar onde e com que resultado ela foi usada. Clique num item para ver o trecho do currículo usado na análise.</p>
      <ul className="vite-evidence-legend">{[0, 1, 2, 3].map((level) => <li key={level}><span className={`vite-evidence-dot level-${level}`} />{EVIDENCE_LABEL[level]}<small>{EVIDENCE_EXPLANATION[level]}</small></li>)}</ul>
      <div className="vite-evidence-list">{sortByEvidenceAsc(requirementMatches).map((r: any) => <RequirementTag key={r.label} r={r} />)}</div>
    </>}
  </section>;
}
function MaybeHighlighted({ text, highlight }: { text: string; highlight?: boolean }) {
  return highlight ? <HighlightedText text={text} /> : <>{text}</>;
}
function SectionBody({ content, highlight }: { content: ReturnType<typeof structureResume>['sections'][number]['content']; highlight?: boolean }) {
  return <>{content.map((c, i) => {
    if (c.type === 'bulletGroup') return <ul key={i}>{c.items.map((item, j) => <li key={j}><MaybeHighlighted text={item} highlight={highlight} /></li>)}</ul>;
    if (c.type === 'roleMeta') return <p key={i} className="vite-resume-role-meta">{c.items[0]}</p>;
    if (c.type === 'tags') return <p key={i} className="vite-resume-tags"><strong>{c.label}: </strong>{c.items.map((item, j) => <span key={j} className="vite-resume-chip">{item}</span>)}</p>;
    return <p key={i}><MaybeHighlighted text={c.items[0]} highlight={highlight} /></p>;
  })}</>;
}
function ResumeDocumentPreview({ text, highlightComplete }: { text: string; highlightComplete?: boolean }) {
  const { name, contacts, sections } = structureResume(text);
  return <div className="vite-resume-document">
    <header className="vite-resume-banner">
      <h1>{name}</h1>
      {contacts.length > 0 && <div className="vite-resume-contact">{contacts.map((c, i) => <span key={i}>{c}</span>)}</div>}
    </header>
    <div className="vite-resume-body">
      {sections.map((s, i) => <section key={i} className="vite-resume-section">
        {s.heading && <h2>{s.heading}</h2>}
        <SectionBody content={s.content} highlight={highlightComplete} />
      </section>)}
    </div>
  </div>;
}
const COMPLETE_MARKER_RE = /\[COMPLETE[^\]]*\]/g;
function countCompleteMarkers(text: string): number { return (text.match(COMPLETE_MARKER_RE) || []).length; }
function HighlightedText({ text }: { text: string }) {
  const parts = text.split(COMPLETE_MARKER_RE);
  const markers = text.match(COMPLETE_MARKER_RE) || [];
  return <>{parts.map((part, i) => <span key={i}>{part}{markers[i] && <mark className="vite-complete-marker">{markers[i]}</mark>}</span>)}</>;
}

export function AdjustedResumeView() {
  const { id } = useParams();
  const [result, setResult] = useState<any>(null);
  const [loadError, setLoadError] = useState('');
  const [editedText, setEditedText] = useState('');
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  useEffect(() => {
    fetch(`/api/opportunities/${id}/adjusted-resume`, { credentials: 'include' })
      .then(readJson)
      .then((data) => { setResult(data); setEditedText(data.adjustedText); })
      .catch((e) => setLoadError(e.message));
  }, [id]);
  const [downloading, setDownloading] = useState<'pdf' | 'docx' | null>(null);
  const [downloadError, setDownloadError] = useState('');
  async function saveEdits() {
    setSaving(true);
    setSaveMessage('');
    try {
      await readJson(await fetch(`/api/opportunities/${id}/adjusted-resume`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify({ adjustedText: editedText }) }));
      setSaveMessage('Alterações salvas.');
    } catch (e) {
      setSaveMessage(e instanceof Error ? e.message : 'Não foi possível salvar.');
    } finally {
      setSaving(false);
    }
  }
  async function download(format: 'pdf' | 'docx') {
    if (!result) return;
    const jobTitle = result.job?.title || 'vaga';
    setDownloading(format);
    setDownloadError('');
    try {
      const response = await fetch(`/api/resume/render-${format}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify({ jobTitle, adjustedText: editedText }) });
      if (!response.ok) { const data = await response.json().catch(() => ({})); throw new Error(data.error || `Não foi possível gerar o ${format.toUpperCase()}.`); }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `curriculo-ajustado-${jobTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      setDownloadError(e instanceof Error ? e.message : 'Não foi possível gerar o arquivo.');
    } finally {
      setDownloading(null);
    }
  }
  if (loadError) return <DashboardShell><p className="vite-form-error">Não encontramos um currículo ajustado gerado para esta vaga. Volte à análise e clique em "Gerar currículo ajustado".</p><Link className="vite-back-link" to={`/oportunidades/${id}`}><FiArrowLeft/> Voltar para a análise</Link></DashboardShell>;
  if (!result) return <DashboardShell><p>Carregando currículo ajustado...</p></DashboardShell>;
  const pendingMarkers = countCompleteMarkers(editedText);
  return <DashboardShell>
    <Link className="vite-back-link" to={`/oportunidades/${id}`}><FiArrowLeft/> Voltar para a análise</Link>
    <div className="vite-compare-header"><div><div className="vite-eyebrow"><span/> CURRÍCULO AJUSTADO</div><h1>O que foi ajustado para {result.job?.title}</h1><p>Revise cada ponto antes de enviar — nada foi inventado, apenas organizado e sinalizado.</p></div><div className="vite-download-actions"><button type="button" className="vite-primary" onClick={() => download('pdf')} disabled={downloading !== null}>{downloading === 'pdf' ? 'Gerando...' : 'Baixar PDF'} <FiDownload/></button><button type="button" className="vite-secondary-action" onClick={() => download('docx')} disabled={downloading !== null}>{downloading === 'docx' ? 'Gerando...' : 'Baixar DOCX'} <FiDownload/></button>{downloadError && <p className="vite-form-error">{downloadError}</p>}</div></div>
    {pendingMarkers > 0 && <section className="vite-dashboard-card vite-pending-alert">
      <div className="vite-section-heading"><div><small>PENDENTE</small><h2>Onde você precisa completar antes de enviar</h2></div><span className="vite-count gap">{pendingMarkers}</span></div>
      <p className="vite-muted-copy">Marcamos com <mark className="vite-complete-marker">destaque</mark> os pontos que só você sabe preencher — normalmente um resultado numérico ou um detalhe da experiência. Clique em "Editar texto" abaixo para substituir cada um pelo conteúdo real.</p>
    </section>}
    <section className="vite-dashboard-card">
      <div className="vite-section-heading"><div><small>RESUMO</small><h2>O que mudou</h2></div><span className="vite-count gap">{result.changes?.length || 0}</span></div>
      {!result.changes || result.changes.length === 0 ? <p className="vite-muted-copy">Nenhuma mudança foi aplicada — nenhum ponto foi confirmado como experiência real ainda. Volte à análise, confirme os pontos que se aplicam a você e gere novamente.</p> :
        <ul className="vite-recommendation-list">{result.changes.map((c: any) => <li key={c.label} className={`vite-recommendation ${c.kind === 'adicionado' ? 'alta' : 'media'}`}><div className="vite-recommendation-head"><strong>{c.label}</strong><span className={`vite-priority-tag ${c.kind === 'adicionado' ? 'alta' : 'media'}`}>{c.kind === 'adicionado' ? 'Adicionado' : 'Sinalizado'}</span></div><p>{c.description}</p></li>)}</ul>}
    </section>
    <section className="vite-dashboard-card">
      <div className="vite-section-heading"><div><small>{editing ? 'EDIÇÃO' : 'PRÉVIA'}</small><h2>{editing ? 'Ajuste o texto antes de baixar' : 'Como ficará o currículo enviado'}</h2></div><button type="button" className="vite-secondary-action" onClick={() => setEditing((v) => !v)}>{editing ? 'Ver prévia formatada' : 'Editar texto'}</button></div>
      {editing
        ? <>
            <p className="vite-muted-copy">Corrija o que precisar diretamente aqui — principalmente os trechos marcados <code>[COMPLETE — ...]</code>, que indicam onde falta algo só você sabe. O PDF/DOCX é gerado a partir deste texto.</p>
            <textarea className="vite-resume-edit-textarea" value={editedText} onChange={(e) => setEditedText(e.target.value)} rows={24} />
            <div className="vite-edit-save-row"><button type="button" className="vite-secondary-action" onClick={saveEdits} disabled={saving}>{saving ? 'Salvando...' : 'Salvar alterações'}</button>{saveMessage && <small className="vite-muted-copy">{saveMessage}</small>}</div>
          </>
        : <div className="vite-resume-page"><ResumeDocumentPreview text={editedText} highlightComplete /></div>}
    </section>
  </DashboardShell>;
}
function TextMatchFootnote({ id }: { id: string }) {
  const [data, setData] = useState<any>(null);
  const [similar, setSimilar] = useState<any[]>([]);
  useEffect(() => { fetch(`/api/opportunities/${id}/compare`, { credentials: 'include' }).then(readJson).then(setData).catch(() => {}); }, [id]);
  useEffect(() => { fetch(`/api/opportunities/${id}/similar`, { credentials: 'include' }).then(readJson).then((value) => setSimilar(value.opportunities || [])).catch(() => {}); }, [id]);
  if (!data) return null;
  return <details className="vite-textmatch-footnote">
    <summary>Correspondência textual: {data.score}% <FiInfo /></summary>
    <p className="vite-muted-copy">Mede apenas a presença de termos semelhantes entre currículo e vaga, sem avaliar contexto ou requisitos obrigatórios. Não é a mesma coisa que aderência — use a simulação de triagem acima como referência principal.</p>
    {data.matched?.length > 0 && <div className="vite-tag-list">{data.matched.slice(0, 12).map((item: string) => <span className="vite-tag good" key={item}>{item}</span>)}</div>}
    {similar.length > 0 && <div className="vite-similar-block"><h3>Caminhos semelhantes</h3><p className="vite-muted-copy">Se esta vaga não for o melhor encaixe agora, estas alternativas compartilham competências próximas.</p><div className="vite-similar-list">{similar.map((item) => <a href={`/oportunidades/${item.id}`} key={item.id}><span><strong>{item.title}</strong><small>{item.company} · {item.location || 'Localização não informada'}</small></span><b>{item.score}%</b></a>)}</div></div>}
  </details>;
}
export function OpportunityCompare(){const {id}=useParams();const [data,setData]=useState<any>(null);const [error,setError]=useState('');useEffect(()=>{fetch(`/api/opportunities/${id}/compare`,{credentials:'include'}).then(readJson).then(setData).catch(e=>setError(e.message))},[id]);if(error)return <DashboardShell><p className="vite-form-error">{error}</p></DashboardShell>;if(!data)return <DashboardShell><p>Carregando análise...</p></DashboardShell>;const readable=data.hasResume&&data.hasText;return <DashboardShell><Link className="vite-back-link" to="/oportunidades"><FiArrowLeft/> Voltar para oportunidades</Link><div className="vite-compare-header"><div><div className="vite-eyebrow"><span/> ANÁLISE DA CANDIDATURA</div><h1>{data.job.title}</h1><p>{data.job.company} <span>·</span> {data.job.location||'Localização não informada'}</p></div><a className="vite-primary" href={data.job.url} target="_blank" rel="noreferrer">Ver vaga <FiExternalLink/></a></div>{!readable&&<section className="vite-compare-summary"><div><small>STATUS DA ANÁLISE</small><strong>Análise incompleta</strong><p>Adicione um PDF ou DOCX com texto selecionável para simular a triagem.</p></div><Link to="/curriculo" className="vite-secondary-action">Adicionar currículo <FiUpload/></Link></section>}{readable&&<><ScreeningSection id={id as string} readable={readable}/><TextMatchFootnote id={id as string}/></>}</DashboardShell>}
