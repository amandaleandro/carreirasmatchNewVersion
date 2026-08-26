export type Bottleneck = 'direction'|'strategy'|'positioning'|'conversion'|'interview'|'insufficient';
export type Funnel = { opportunities: number|null; applications: number|null; responses: number|null; screenings: number|null; interviews: number|null; finals: number|null; offers: number|null };
export type Application = { company: string; role: string; status: string; quality: number; stage: string; feedback?: string };
export type Diagnosis = { observedBottleneck: Bottleneck; probableCause: Bottleneck; confidence: number; scores: Record<Bottleneck, number>; evidence: string[]; counterEvidence: string[]; insufficientData: boolean; recommendedFocus: string; avoidNow: string[]; suggestedExperiment: string };

const clamp = (n:number) => Math.max(0, Math.min(100, Math.round(n)));
export function calculateConfidence(funnel: Funnel, applications: Application[], hasResume: boolean, hasGoal: boolean) {
  const volume = clamp(((funnel.applications ?? 0) / 10) * 100);
  const completeness = [hasResume, hasGoal, funnel.applications !== null, funnel.responses !== null].filter(Boolean).length * 25;
  const consistency = applications.length >= 5 ? 80 : applications.length >= 3 ? 55 : 25;
  const evidence = applications.filter(a => a.feedback || a.quality > 0).length / Math.max(applications.length, 1) * 100;
  return clamp(volume*.3 + completeness*.2 + consistency*.3 + evidence*.2);
}

export function diagnose(input: { funnel: Funnel; applications: Application[]; hasResume: boolean; hasGoal: boolean; targetRoles?: string[] }): Diagnosis {
  const { funnel, applications } = input;
  const confidence = calculateConfidence(funnel, applications, input.hasResume, input.hasGoal);
  const apps = funnel.applications ?? applications.length;
  const qualified = applications.filter(a => a.quality >= 60).length;
  const scores: Record<Bottleneck, number> = { direction: 0, strategy: 0, positioning: 0, conversion: 0, interview: 0, insufficient: 0 };
  const evidence: string[] = [], counterEvidence: string[] = [];
  if (apps < 3 || !input.hasGoal) { scores.insufficient = 80; evidence.push('Ainda há poucos dados comparáveis para afirmar um padrão.'); }
  if (apps >= 10 && qualified / Math.max(applications.length, 1) < .55) { scores.direction = 78; evidence.push('A maior parte das candidaturas registradas tem qualidade abaixo do nível recomendado.'); }
  if ((funnel.opportunities ?? 0) > 0 && (funnel.applications ?? 0) < 5) { scores.strategy = 62; evidence.push('Poucas candidaturas foram registradas em relação às oportunidades consideradas.'); }
  if (qualified >= 5 && (funnel.screenings ?? 0) === 0 && (funnel.responses ?? 0) === 0) { scores.conversion = 76; evidence.push('Candidaturas qualificadas não geraram respostas ou screenings no período informado.'); }
  if ((funnel.interviews ?? 0) >= 2 && (funnel.finals ?? 0) === 0) { scores.interview = 82; evidence.push('A busca chega a entrevistas, mas não há avanço para a etapa final.'); }
  if (input.hasResume && applications.some(a => a.quality >= 60) && (funnel.screenings ?? 0) === 0) { scores.positioning = 64; evidence.push('Há aderência entre parte das oportunidades e o perfil, mas o material ainda não está convertendo em conversa.'); }
  if ((funnel.interviews ?? 0) > 0) counterEvidence.push('A existência de entrevistas indica que a busca já consegue gerar algum interesse inicial.');
  const priority: Bottleneck[] = ['direction','strategy','positioning','conversion','interview'];
  let observed = priority.sort((a,b)=>scores[b]-scores[a])[0];
  if (scores.insufficient >= 80 && confidence < 55) observed = 'insufficient';
  const labels: Record<Bottleneck,string> = { direction:'Direção', strategy:'Estratégia de busca', positioning:'Posicionamento', conversion:'Conversão inicial', interview:'Entrevista', insufficient:'Dados insuficientes' };
  const probableCause = observed === 'conversion' ? 'positioning' : observed;
  const focus = observed === 'insufficient' ? 'completar uma amostra mínima de candidaturas comparáveis' : `melhorar ${labels[observed].toLowerCase()}`;
  return { observedBottleneck: observed, probableCause, confidence, scores, evidence: evidence.slice(0,5), counterEvidence, insufficientData: confidence < 55, recommendedFocus: focus, avoidNow: observed === 'direction' ? ['aumentar volume de candidaturas sem revisar aderência'] : ['fazer outro curso ou mudar tudo ao mesmo tempo'], suggestedExperiment: observed === 'insufficient' ? 'Registrar 3 novas candidaturas qualificadas com canal, etapa e resultado.' : `Testar uma intervenção pequena em ${labels[observed]} por 5 candidaturas qualificadas e medir a próxima etapa.` };
}
