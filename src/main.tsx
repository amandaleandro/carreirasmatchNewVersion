import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import { FiArrowRight, FiBarChart2, FiBriefcase, FiCalendar, FiCheckCircle, FiClock, FiCompass, FiFileText, FiLayers, FiList, FiMessageCircle, FiTarget, FiTrendingDown, FiUsers } from 'react-icons/fi';
import './vite.css';
import './vite-public.css';
import './vite-app.css';
import './vite-dashboard.css';
import './vite-live.css';
import './vite-pagination.css';
import './vite-resume.css';
import './vite-compare.css';
import './vite-compare-fix.css';
import './vite-opportunity-search.css';
import './vite-modal.css';
import './vite-similar.css';
import './vite-home.css';
import './vite-home-modern.css';
import './vite-application-detail.css';
import './vite-study.css';
import './vite-experiments.css';
import './vite-diagnosis-live.css';
import './vite-action-plan.css';
import './vite-linkedin.css';
import './vite-pdi.css';
import './design-system.css';
import './vite-tour.css';
import { AdjustedResumeView, LiveCurriculo, OpportunityCompare } from './vite-resume';
import { Cadastro, Login } from './vite-auth';
import { Recovery as ForgotPassword } from './vite-recovery';
import { Opportunities } from './vite-opportunities';
import { Candidaturas, CheckIn, Perfil, DashboardShell } from './vite-dashboard';
import { DiagnosticoLive as Diagnostico } from './vite-diagnosis-live';
import { Configuracoes as ConfiguracoesPage } from './vite-settings';
import { ActionPlan } from './vite-action-plan';
import { LinkedInReview } from './vite-linkedin';
import { Recovery } from './vite-recovery';
const GenericPage = (_props: { title?: string; description?: string }) => <ConfiguracoesPage />;
import { LiveCandidaturas, LiveCheckIn, LivePerfil } from './vite-live-dashboard';
import { Hoje as LiveHoje } from './vite-live-home';
import { ApplicationDetail } from './vite-application-detail';
import { Plano as LivePlano } from './vite-live-study';
import { Experimentos } from './vite-experiments';
import { Pdi } from './vite-pdi';
import { SavedOpportunities } from './vite-saved-opportunities';
import { Onboarding } from './vite-onboarding';
import { GuidedTour } from './vite-tour';
const Plano = ActionPlan;
const Hoje = LiveHoje;

function PublicHeader() { return <header className="vite-header"><Link className="vite-logo" to="/"><span>✣</span> Carreiras<strong>Match</strong></Link><nav><Link to="/como-funciona">Como funciona</Link><Link to="/para-quem">Para quem é</Link><Link to="/recursos">Recursos</Link><Link to="/depoimentos">Depoimentos</Link></nav><Link className="vite-login" to="/login">Entrar</Link></header>; }
const CTA = ({ children = 'Começar meu diagnóstico' }: { children?: string }) => <Link className="vite-primary" to="/cadastro">{children} <FiArrowRight/> </Link>;
function Feature({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) { return <article><i>{icon}</i><div><strong>{title}</strong><p>{text}</p></div></article>; }
function Hero() { return <main className="vite-page"><PublicHeader/><section className="vite-hero"><div className="vite-copy"><div className="vite-eyebrow"><span/> DIAGNÓSTICO CONTÍNUO DA SUA BUSCA</div><h1>Você está procurando emprego e não sabe por que <em>não avança?</em></h1><p>O CarreirasMatch analisa sua busca, identifica onde você provavelmente está travando e mostra o que priorizar agora.</p><CTA>Descobrir meu gargalo</CTA><small><FiClock/> Primeiro diagnóstico gratuito</small></div><aside className="vite-diagnosis"><div className="vite-diagnosis-head"><strong>Seu diagnóstico</strong><div className="vite-score"><b>72</b><small>Confiança<br/>moderada</small></div></div><div className="vite-diagnosis-row"><i><FiTarget/></i><div><small>Gargalo principal</small><strong>Conversão inicial</strong></div></div><div className="vite-diagnosis-row"><i><FiBriefcase/></i><div><small>Causa provável</small><strong>Posicionamento</strong></div></div><div className="vite-next"><small>Próxima ação</small><strong>Melhorar como você apresenta sua experiência</strong></div></aside></section><section className="vite-features"><Feature icon={<FiBarChart2/>} title="Diagnóstico claro" text="Entenda onde sua busca está perdendo força."/><Feature icon={<FiCheckCircle/>} title="Plano prático" text="Saiba exatamente o que fazer agora."/><Feature icon={<FiTarget/>} title="Acompanhamento" text="Meça resultados e avance com consistência."/></section><footer>Mais clareza. Mais foco. Mais resultados.</footer></main>; }
const pageData = { '/como-funciona': { eyebrow: 'Método MATCH', title: <>Menos tentativa e erro.<br/><em>Mais clareza para avançar.</em></>, text: 'O CarreirasMatch transforma sua busca em um ciclo contínuo de diagnóstico, ação e aprendizado.' }, '/para-quem': { eyebrow: 'Para quem é', title: <>Para quem está buscando uma nova oportunidade e <em>não está satisfeito com os resultados.</em></>, text: 'O CarreirasMatch foi pensado para profissionais com experiência que querem entender o que mudar agora.' }, '/recursos': { eyebrow: 'Recursos', title: <>Tudo para entender sua busca.<br/><em>Nada para distraí-la.</em></>, text: 'O produto acompanha o ciclo que realmente importa: diagnosticar, priorizar, agir, medir e aprender.' }, '/depoimentos': { eyebrow: 'Depoimentos', title: <>Clareza para sair do automático.</>, text: 'O valor do CarreirasMatch está em transformar uma busca confusa em uma próxima ação que faça sentido.' } };
function PublicLayout({ path, children }: { path: keyof typeof pageData; children: React.ReactNode }) { const data = pageData[path]; return <main className="vite-page vite-public"><PublicHeader/><section className="vite-public-head"><div className="vite-eyebrow"><span/> {data.eyebrow}</div><h1>{data.title}</h1><p>{data.text}</p></section>{children}</main>; }
function ComoFunciona() { const steps = [['01','Mapear','Entendemos seu objetivo, momento, currículo e histórico.'],['02','Analisar','Identificamos padrões e pontos de perda no seu funil.'],['03','Priorizar','Separamos o gargalo observado da causa provável.'],['04','Testar','Criamos uma intervenção pequena e mensurável.'],['05','Checar','No check-in, medimos o que mudou e aprendemos.']]; return <PublicLayout path="/como-funciona"><section className="vite-step-grid">{steps.map(([n,title,text]) => <article key={n}><b>{n}</b><strong>{title}</strong><p>{text}</p></article>)}</section><Callout title="Descubra onde sua busca está travando." text="O primeiro diagnóstico é gratuito."/></PublicLayout>; }
function ParaQuem() { const items = [[FiBriefcase,'Profissional em recolocação','Você já tem experiência, mas a busca está levando mais tempo do que esperava.'],[FiTrendingDown,'Poucas respostas','Você se candidata há semanas e quase não recebe retorno das empresas.'],[FiCompass,'Objetivo pouco claro','Você está olhando para oportunidades muito diferentes e não sabe onde concentrar energia.'],[FiUsers,'Entrevistas sem avanço','Você chega aos processos, mas não consegue identificar por que não passa das etapas.']]; return <PublicLayout path="/para-quem"><section className="vite-card-grid">{items.map(([Icon,title,text]) => <article key={title as string}><i><Icon/></i><div><h3>{title as string}</h3><p>{text as string}</p></div></article>)}</section><Callout title="Não é sobre fazer mais coisas." text="É sobre descobrir qual mudança merece sua atenção primeiro." button="Encontrar meu foco"/></PublicLayout>; }
function Recursos() { const items = [[FiBarChart2,'Diagnóstico da busca','Entenda seu principal ponto de perda com confiança e evidências.'],[FiFileText,'Leitura do currículo','Organize sua experiência sem inventar resultados ou competências.'],[FiList,'Plano semanal','Receba até três ações conectadas ao seu diagnóstico.'],[FiLayers,'Candidaturas','Registre oportunidades e acompanhe qualidade, etapa e resultado.'],[FiCalendar,'Check-in','Atualize o que aconteceu e compare sua evolução ao longo do tempo.'],[FiMessageCircle,'Experimentos','Teste uma hipótese por vez e aprenda com dados reais.']]; return <PublicLayout path="/recursos"><section className="vite-card-grid vite-resource-grid">{items.map(([Icon,title,text]) => <article key={title as string}><i><Icon/></i><h2>{title as string}</h2><p>{text as string}</p></article>)}</section><Callout title="Comece com o que você já sabe." text="Dados incompletos reduzem a confiança, mas não bloqueiam o primeiro diagnóstico." button="Criar minha conta"/></PublicLayout>; }
function Depoimentos() { const quotes = [['Eu estava aumentando o volume de candidaturas sem entender que a maior parte nem tinha aderência ao meu objetivo.','Marina','Product Manager'],['O mais útil foi separar o ponto em que eu perdia força da hipótese sobre a causa. Ficou muito mais fácil decidir o que testar.','Rafael','Analista de Dados'],['Pela primeira vez eu consegui voltar na semana seguinte e comparar se a mudança realmente tinha feito diferença.','Camila','Coordenadora de Marketing']]; return <PublicLayout path="/depoimentos"><section className="vite-quote-grid">{quotes.map(([quote,name,role]) => <article key={name}><span>“</span><p>{quote}</p><strong>{name}</strong><small>{role}</small></article>)}</section><Callout title="Sua busca também pode ter um próximo foco." text="Faça o primeiro diagnóstico gratuitamente." button="Descobrir meu gargalo"/></PublicLayout>; }
function Callout({ title, text, button = 'Começar meu diagnóstico' }: { title: string; text: string; button?: string }) { return <section className="vite-callout"><h2>{title}</h2><p>{text}</p><CTA>{button}</CTA></section>; }
function Placeholder({ title }: { title: string }) { const location = useLocation(); if (location.pathname === '/candidaturas/nova') return <LiveCandidaturas startOpen />; if (location.pathname.startsWith('/candidaturas/')) return <ApplicationDetail />; return <main className="vite-page vite-placeholder"><PublicHeader/><h1>{title}</h1><p>Esta tela será migrada na próxima etapa.</p><Link className="vite-primary" to="/">Voltar para o início</Link></main>; }
function App() { return <Routes><Route path="/" element={<Hero/>}/><Route path="/como-funciona" element={<ComoFunciona/>}/><Route path="/para-quem" element={<ParaQuem/>}/><Route path="/recursos" element={<Recursos/>}/><Route path="/depoimentos" element={<Depoimentos/>}/><Route path="/login" element={<Login/>}/><Route path="/cadastro" element={<Cadastro/>}/><Route path="/esqueci-senha" element={<ForgotPassword/>}/><Route path="/oportunidades" element={<Opportunities/>}/><Route path="/oportunidades/:id" element={<OpportunityCompare/>}/><Route path="/oportunidades/:id/curriculo-ajustado" element={<AdjustedResumeView/>}/><Route path="/hoje" element={<Hoje/>}/><Route path="/candidaturas" element={<LiveCandidaturas/>}/><Route path="/diagnostico" element={<Diagnostico/>}/><Route path="/plano" element={<Plano/>}/><Route path="/check-in" element={<LiveCheckIn/>}/><Route path="/perfil" element={<LivePerfil/>}/><Route path="/experimentos" element={<Experimentos/>}/><Route path="/curriculo" element={<LiveCurriculo/>}/><Route path="/configuracoes" element={<GenericPage title="Configurações" description="Gerencie sua conta e suas preferências."/>}/><Route path="*" element={<Placeholder title="CarreirasMatch"/>}/></Routes>; }
function AppWithLinkedIn() { const location = useLocation(); const path = location.pathname.replace(/\/+$/, '') || '/'; return path === '/onboarding' ? <Onboarding /> : path === '/pdi' ? <Pdi /> : path === '/salvas' ? <SavedOpportunities /> : path === '/linkedin' ? <LinkedInReview /> : <App />; }
createRoot(document.getElementById('root')!).render(<StrictMode><BrowserRouter><AppWithLinkedIn/><GuidedTour /></BrowserRouter></StrictMode>);
