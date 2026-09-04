import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { FiArrowLeft, FiArrowRight, FiCheckCircle, FiX } from 'react-icons/fi';

type TourStep = { route?: string; target?: string; eyebrow: string; title: string; text: string };

const steps: TourStep[] = [
  { eyebrow: 'BEM-VINDA AO CARREIRASMATCH', title: 'Vamos conhecer seu espaço', text: 'Em poucos passos, você vai entender onde encontrar vagas, acompanhar candidaturas e descobrir qual é o próximo melhor foco para sua busca.' },
  { route: '/hoje', target: '[data-tour="today"]', eyebrow: '1 · NAVEGAÇÃO', title: 'Este é o seu ponto de partida', text: 'O menu lateral conecta todas as partes da sua jornada. Vamos percorrer cada uma delas com calma.' },
  { route: '/hoje', target: '[data-tour="today-focus"]', eyebrow: '2 · HOJE', title: 'Seu próximo melhor passo', text: 'A tela Hoje resume o que merece sua atenção agora e evita que você se perca em muitas tarefas ao mesmo tempo.' },
  { route: '/hoje', target: '[data-tour="today-checkin"]', eyebrow: '3 · HOJE', title: 'Atualize seu momento', text: 'Use este atalho para registrar o que aconteceu desde o último check-in e manter suas recomendações atualizadas.' },
  { route: '/oportunidades', target: '[data-tour="opportunity-search"]', eyebrow: '4 · OPORTUNIDADES', title: 'Filtre as vagas encontradas', text: 'Pesquise por cargo, empresa ou tecnologia entre as oportunidades que já foram coletadas.' },
  { route: '/oportunidades', target: '[data-tour="opportunity-filters"]', eyebrow: '5 · OPORTUNIDADES', title: 'Refine sua busca', text: 'Combine modalidade, aderência e fonte para encontrar as vagas que fazem sentido para o seu momento.' },
  { route: '/oportunidades', target: '[data-tour="job-list"]', eyebrow: '6 · OPORTUNIDADES', title: 'Leia a recomendação', text: 'Cada card mostra a vaga, a fonte e a aderência estimada. Abra uma vaga para entender os requisitos e decidir onde investir energia.' },
  { route: '/curriculo', target: '.vite-upload-button', eyebrow: '7 · CURRÍCULO', title: 'Prepare seu posicionamento', text: 'Envie seu currículo aqui. O sistema procura evidências, gaps e pontos que podem ser melhorados antes da candidatura.' },
  { route: '/candidaturas', target: '.vite-dashboard-header .vite-primary', eyebrow: '8 · CANDIDATURAS', title: 'Registre uma candidatura', text: 'Depois de se candidatar, registre empresa, cargo, canal e observações para não perder o histórico.' },
  { route: '/candidaturas', target: '.vite-application-list', eyebrow: '9 · CANDIDATURAS', title: 'Acompanhe seu funil', text: 'A lista mostra onde cada candidatura está. Atualize o status quando receber resposta ou avançar de etapa.' },
  { route: '/diagnostico', target: '.vite-diagnosis-layout', eyebrow: '10 · DIAGNÓSTICO', title: 'Descubra onde está o gargalo', text: 'O diagnóstico separa o que está acontecendo da causa provável e mostra onde concentrar sua energia.' },
  { route: '/diagnostico', target: '.vite-dashboard-header .vite-outline-action', eyebrow: '11 · DIAGNÓSTICO', title: 'Atualize quando tiver novos dados', text: 'Depois de registrar candidaturas ou um check-in, rode uma nova leitura para comparar sua evolução.' },
  { route: '/plano', target: '.vite-action-plan-row', eyebrow: '12 · PLANO', title: 'Converta clareza em ação', text: 'Seu plano organiza até três ações conectadas ao diagnóstico. Marque cada uma quando concluir.' },
  { route: '/check-in', target: '.vite-form-card', eyebrow: '13 · CHECK-IN', title: 'Registre os resultados', text: 'Informe candidaturas, respostas, entrevistas e aprendizados da semana. Esses dados alimentam o próximo diagnóstico.' },
  { route: '/perfil', target: '.vite-form-card', eyebrow: '14 · PERFIL', title: 'Mantenha seu objetivo atualizado', text: 'Cargo-alvo, senioridade, localização e modelo de trabalho orientam o ranking e as recomendações.' },
];

const STORAGE_KEY = 'carreirasmatch:guided-tour:completed';

function findTarget(selector?: string) { return selector ? document.querySelector<HTMLElement>(selector) : null; }

export function GuidedTour() {
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [authenticated, setAuthenticated] = useState(false);
  const step = steps[index];

  const isAppRoute = useMemo(() => !['/', '/login', '/cadastro', '/esqueci-senha', '/como-funciona', '/para-quem', '/recursos', '/depoimentos', '/onboarding'].includes(location.pathname), [location.pathname]);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/me', { credentials: 'include' }).then(response => { if (active) setAuthenticated(response.ok); }).catch(() => { if (active) setAuthenticated(false); });
    return () => { active = false; };
  }, [location.pathname]);

  useEffect(() => {
    const start = () => { setIndex(0); setOpen(true); };
    window.addEventListener('cm:start-tour', start);
    if (authenticated && isAppRoute && !localStorage.getItem(STORAGE_KEY)) {
      const timer = window.setTimeout(() => setOpen(true), 650);
      return () => { window.clearTimeout(timer); window.removeEventListener('cm:start-tour', start); };
    }
    return () => window.removeEventListener('cm:start-tour', start);
  }, [authenticated, isAppRoute]);

  useEffect(() => {
    if (!open) return;
    if (step.route && location.pathname !== step.route) { navigate(step.route); return; }
    let timer: number | undefined;
    const update = () => {
      const target = findTarget(step.target);
      if (target) { setRect(target.getBoundingClientRect()); return true; }
      return false;
    };
    if (!update()) timer = window.setTimeout(update, 180);
    const onViewportChange = () => update();
    window.addEventListener('resize', onViewportChange);
    window.addEventListener('scroll', onViewportChange, true);
    return () => { if (timer) window.clearTimeout(timer); window.removeEventListener('resize', onViewportChange); window.removeEventListener('scroll', onViewportChange, true); };
  }, [open, index, location.pathname, navigate, step]);

  function close() { setOpen(false); localStorage.setItem(STORAGE_KEY, 'true'); }
  function next() { if (index === steps.length - 1) close(); else setIndex(current => current + 1); }
  function back() { if (index > 0) setIndex(current => current - 1); }
  if (!open) return null;

  const panelStyle = rect ? { top: Math.min(Math.max(18, rect.bottom + 14), window.innerHeight - 250), left: Math.min(Math.max(18, rect.left), window.innerWidth - 378) } : undefined;
  return <div className="cm-tour-layer" role="dialog" aria-modal="true" aria-labelledby="cm-tour-title">
    {rect && <div className="cm-tour-spotlight" style={{ top: rect.top - 6, left: rect.left - 6, width: rect.width + 12, height: rect.height + 12 }} />}
    <div className={`cm-tour-panel ${rect ? '' : 'centered'}`} style={panelStyle}>
      <button type="button" className="cm-tour-close" onClick={close} aria-label="Fechar tour"><FiX /></button>
      <small>{step.eyebrow}</small><h2 id="cm-tour-title">{step.title}</h2><p>{step.text}</p>
      <div className="cm-tour-footer"><span>{index + 1} de {steps.length}</span><div><button type="button" className="cm-tour-skip" onClick={close}>Pular tour</button>{index > 0 && <button type="button" className="cm-tour-back" onClick={back} aria-label="Voltar"><FiArrowLeft /></button>}<button type="button" className="vite-primary cm-tour-next" onClick={next}>{index === steps.length - 1 ? 'Começar' : 'Próximo'}{index === steps.length - 1 ? <FiCheckCircle /> : <FiArrowRight />}</button></div></div>
      <div className="cm-tour-dots">{steps.map((item, itemIndex) => <i key={item.eyebrow} className={itemIndex <= index ? 'active' : ''} />)}</div>
    </div>
  </div>;
}
