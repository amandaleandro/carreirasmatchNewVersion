import { describe, expect, it } from 'vitest';
import { buildAdjustedResume, buildRecommendations, checkAtsParsing, checkKnockout, deriveRequirements, estimateCandidateYears, extractRequiredYears, matchRequirements, parseJobRequirements, rankSimilarOpportunities, screenResume } from './resume-screening';

describe('checkAtsParsing', () => {
  it('identifica currículo bem estruturado', () => {
    const resume = 'Amanda Silva\namanda@email.com\n(11) 91234-5678\n\nExperiência Profissional\nBRQ - DevOps Engineer\n\nFormação\nCiência da Computação\n\nCompetências\nTerraform, Kubernetes';
    const result = checkAtsParsing(resume);
    expect(result.rating).toBe('boa');
    expect(result.missing).toHaveLength(0);
  });

  it('sinaliza currículo sem contato nem seções', () => {
    const result = checkAtsParsing('Amanda\nDevOps engineer com experiência em cloud.');
    expect(result.rating).not.toBe('boa');
    expect(result.missing.some((m) => m.label === 'e-mail')).toBe(true);
    expect(result.missing.find((m) => m.label === 'e-mail')?.tip).toContain('e-mail');
  });
});

describe('deriveRequirements - filtro de ruído', () => {
  it('não extrai palavras genéricas de descrição de vaga como requisitos', () => {
    const jobText = 'Buscamos engenheiros com sólida experiência para atuar na equipe responsável pelo produto, com bons conhecimentos em Terraform obrigatório.';
    const requirements = deriveRequirements(jobText);
    const labels = requirements.map((r) => r.label.toLowerCase());
    expect(labels).not.toContain('buscamos');
    expect(labels).not.toContain('engenheiros');
    expect(labels).not.toContain('solida');
    expect(labels).not.toContain('equipe');
    expect(labels).not.toContain('responsavel');
    expect(labels).not.toContain('produto');
    expect(labels).not.toContain('bons');
  });

  it('ignora artefatos de interface como "show more"', () => {
    const jobText = 'Kubernetes obrigatório. Show more Less';
    const requirements = deriveRequirements(jobText);
    const labels = requirements.map((r) => r.label.toLowerCase());
    expect(labels).not.toContain('show');
    expect(labels).not.toContain('more');
    expect(labels).not.toContain('less');
  });
});

describe('deriveRequirements - agrupamento de sinônimos', () => {
  it('agrupa aws/azure sob o mesmo rótulo de Cloud', () => {
    const requirements = deriveRequirements('Experiência com AWS obrigatório. Conhecimento em Azure é desejável.');
    const cloud = requirements.find((r) => r.label.includes('Cloud'));
    expect(cloud).toBeDefined();
    expect(cloud?.type).toBe('obrigatorio');
    expect(cloud?.keywords).toEqual(expect.arrayContaining(['aws', 'azure']));
  });

  it('agrupa docker/kubernetes sob Containers', () => {
    const requirements = deriveRequirements('Kubernetes obrigatório. Docker obrigatório.');
    const containers = requirements.filter((r) => r.label.includes('Containers'));
    expect(containers).toHaveLength(1);
  });
});

describe('deriveRequirements - categoria de idioma', () => {
  it('classifica requisito de idioma separadamente de skills técnicas', () => {
    const requirements = deriveRequirements('Inglês avançado obrigatório. Kubernetes obrigatório.');
    const language = requirements.find((r) => r.label === 'Inglês');
    expect(language).toBeDefined();
    expect(language?.category).toBe('idioma');
    const kubernetes = requirements.find((r) => r.label.includes('Containers'));
    expect(kubernetes?.category).toBe('skill');
  });
});

describe('extractRequiredYears + estimateCandidateYears', () => {
  it('extrai anos obrigatórios da vaga', () => {
    expect(extractRequiredYears('Exigimos 5 anos de experiência obrigatório em backend.')).toBe(5);
  });

  it('retorna null quando a vaga não menciona anos', () => {
    expect(extractRequiredYears('Kubernetes obrigatório.')).toBeNull();
  });

  it('estima anos do candidato pela data mais antiga no currículo', () => {
    const currentYear = new Date().getFullYear();
    const resume = `Experiência\nEmpresa X — DevOps Engineer\n2018 - atual`;
    expect(estimateCandidateYears(resume)).toBe(currentYear - 2018);
  });
});

describe('checkKnockout - anos de experiência', () => {
  it('marca risco quando candidato tem menos anos do que o exigido', () => {
    const jobText = 'Exigimos 8 anos de experiência obrigatório. Kubernetes obrigatório.';
    const requirements = deriveRequirements(jobText);
    const resume = 'Experiência\nEmpresa X — DevOps\n2022 - atual\nKubernetes em produção.';
    const knockout = checkKnockout(requirements, resume, jobText);
    expect(knockout.unmet.some((r) => r.label.includes('anos'))).toBe(true);
  });

  it('não marca risco de anos quando candidato atende', () => {
    const jobText = 'Exigimos 3 anos de experiência obrigatório. Kubernetes obrigatório.';
    const requirements = deriveRequirements(jobText);
    const resume = 'Experiência\nEmpresa X — DevOps\n2015 - atual\nKubernetes em produção.';
    const knockout = checkKnockout(requirements, resume, jobText);
    expect(knockout.unmet.some((r) => r.label.includes('anos'))).toBe(false);
  });
});

describe('deriveRequirements + checkKnockout', () => {
  it('marca requisito obrigatório ausente como risco alto', () => {
    const jobText = 'Kubernetes é obrigatório para a vaga. Terraform obrigatório. Desejável conhecimento em Python.';
    const requirements = deriveRequirements(jobText);
    const knockout = checkKnockout(requirements, 'Tenho experiência com Terraform e Azure.');
    expect(knockout.risk).toBe('alto');
    expect(knockout.unmet.some((r) => r.keywords.includes('kubernetes'))).toBe(true);
  });

  it('risco baixo quando todos os obrigatórios estão no currículo', () => {
    const jobText = 'Kubernetes obrigatório. Terraform obrigatório.';
    const requirements = deriveRequirements(jobText);
    const knockout = checkKnockout(requirements, 'Experiência com Kubernetes e Terraform em produção.');
    expect(knockout.risk).toBe('baixo');
    expect(knockout.unmet).toHaveLength(0);
  });
});

describe('matchRequirements', () => {
  it('classifica evidência 0 quando termo está ausente', () => {
    const matches = matchRequirements([{ label: 'Python', type: 'desejavel', keywords: ['python'], category: 'skill' }], 'Experiência com Java e Terraform.');
    expect(matches[0].evidence).toBe(0);
  });

  it('classifica evidência 3 quando há contexto com resultado', () => {
    const resume = 'Implementei infraestrutura Kubernetes utilizando Terraform, reduzindo o tempo de provisionamento em 60%.';
    const matches = matchRequirements([{ label: 'Kubernetes', type: 'obrigatorio', keywords: ['kubernetes'], category: 'skill' }], resume);
    expect(matches[0].evidence).toBe(3);
  });

  it('classifica evidência 1 quando termo aparece apenas em lista de skills', () => {
    const matches = matchRequirements([{ label: 'Python', type: 'desejavel', keywords: ['python'], category: 'skill' }], 'Skills: Python, Terraform, Azure');
    expect(matches[0].evidence).toBe(1);
  });

  it('retorna o trecho do currículo que gerou a evidência', () => {
    const resume = 'Implementei infraestrutura Kubernetes utilizando Terraform, reduzindo o tempo de provisionamento em 60%';
    const matches = matchRequirements([{ label: 'Kubernetes', type: 'obrigatorio', keywords: ['kubernetes'], category: 'skill' }], resume);
    expect(matches[0].evidenceSnippet).toContain('Kubernetes');
    expect(matches[0].evidenceSnippet).toContain('60%');
  });

  it('retorna snippet nulo quando não há evidência', () => {
    const matches = matchRequirements([{ label: 'Python', type: 'desejavel', keywords: ['python'], category: 'skill' }], 'Experiência com Java.');
    expect(matches[0].evidenceSnippet).toBeNull();
  });

  it('considera evidência positiva se qualquer sinônimo do grupo aparecer', () => {
    const matches = matchRequirements([{ label: 'Cloud (AWS/Azure/GCP)', type: 'obrigatorio', keywords: ['aws', 'azure', 'gcp'], category: 'skill' }], 'Experiência com Azure em produção.');
    expect(matches[0].evidence).toBeGreaterThan(0);
  });
});

describe('buildRecommendations', () => {
  it('prioriza requisito obrigatório ausente como alta prioridade', () => {
    const matches = matchRequirements(
      [{ label: 'Kubernetes', type: 'obrigatorio', keywords: ['kubernetes'], category: 'skill' }, { label: 'Python', type: 'desejavel', keywords: ['python'], category: 'skill' }],
      'Experiência com Java.'
    );
    const recommendations = buildRecommendations(matches);
    expect(recommendations[0].label).toBe('Kubernetes');
    expect(recommendations[0].priority).toBe('alta');
  });

  it('não gera recomendação para requisito com evidência comprovada', () => {
    const matches = matchRequirements(
      [{ label: 'Kubernetes', type: 'obrigatorio', keywords: ['kubernetes'], category: 'skill' }],
      'Implementei Kubernetes reduzindo custos em 30%.'
    );
    expect(buildRecommendations(matches)).toHaveLength(0);
  });

  it('sugere adicionar resultado quando há contexto mas falta impacto', () => {
    const matches = matchRequirements(
      [{ label: 'Kubernetes', type: 'obrigatorio', keywords: ['kubernetes'], category: 'skill' }],
      'Fui responsável pela infraestrutura Kubernetes da squad de plataforma.'
    );
    const recommendations = buildRecommendations(matches);
    expect(recommendations[0].action).toContain('resultado');
  });
});

describe('buildAdjustedResume', () => {
  it('só adiciona experiência confirmada explicitamente pelo usuário', () => {
    const matches = matchRequirements(
      [{ label: 'Kubernetes', type: 'obrigatorio', keywords: ['kubernetes'], category: 'skill' }],
      'Experiência com Java.'
    );
    const recommendations = buildRecommendations(matches);
    const notConfirmed = buildAdjustedResume({ resumeText: 'Experiência com Java.', jobTitle: 'DevOps', recommendations, confirmedLabels: [] });
    expect(notConfirmed.adjustedText).toBe('Experiência com Java.');
    expect(notConfirmed.changes).toHaveLength(0);

    const confirmed = buildAdjustedResume({ resumeText: 'Experiência com Java.', jobTitle: 'DevOps', recommendations, confirmedLabels: ['Kubernetes'] });
    expect(confirmed.adjustedText).toContain('Experiência com Kubernetes.');
    expect(confirmed.adjustedText).not.toContain('[COMPLETE');
    expect(confirmed.changes).toHaveLength(1);
    expect(confirmed.changes[0].kind).toBe('adicionado');
  });

  it('sinaliza com [COMPLETE] quando falta só o resultado, sem inventar números', () => {
    const matches = matchRequirements(
      [{ label: 'Kubernetes', type: 'obrigatorio', keywords: ['kubernetes'], category: 'skill' }],
      'Fui responsável pela infraestrutura Kubernetes da squad de plataforma.'
    );
    const recommendations = buildRecommendations(matches);
    const result = buildAdjustedResume({ resumeText: 'Fui responsável pela infraestrutura Kubernetes da squad de plataforma.', jobTitle: 'DevOps', recommendations, confirmedLabels: [] });
    expect(result.adjustedText).toContain('[COMPLETE');
    expect(result.adjustedText).not.toMatch(/\d+%/);
    expect(result.changes[0].kind).toBe('sinalizado');
  });
});

describe('screenResume', () => {
  it('recomenda "baixa-aderencia" quando faltam requisitos obrigatórios', () => {
    const result = screenResume({
      jobTitle: 'DevOps Engineer Sênior',
      jobText: 'Kubernetes obrigatório. Terraform obrigatório. Inglês avançado obrigatório.',
      resumeText: 'Experiência com Azure e Docker.',
    });
    expect(result.recruiterScan.decision).toBe('baixa-aderencia');
  });

  it('recomenda "candidate-se" quando requisitos obrigatórios têm evidência forte', () => {
    const result = screenResume({
      jobTitle: 'DevOps Engineer',
      jobText: 'Kubernetes obrigatório. Terraform obrigatório.',
      resumeText: 'Implementei Kubernetes e Terraform em produção, reduzindo custos em 30%. Também atuo com Azure e CI/CD.',
    });
    expect(result.recruiterScan.decision).toBe('candidate-se');
  });

  it('retorna "sem-dados" (não 0%) quando a vaga não tem termos técnicos reconhecíveis', () => {
    const result = screenResume({
      jobTitle: 'Vaga interna',
      jobText: 'Buscamos um profissional dedicado para atuar em nossa equipe, com boa comunicação.',
      resumeText: 'Experiência com Kubernetes e Terraform.',
    });
    expect(result.recruiterScan.decision).toBe('sem-dados');
    expect(result.recruiterScan.technicalScore).toBeNull();
    expect(result.recruiterScan.evidenceScore).toBeNull();
  });
});

describe('Motor de primeira triagem v2', () => {
  it('organiza a vaga por categoria e separa ruído', () => {
    const parsed = parseJobRequirements('Buscamos uma pessoa com sólida experiência.\nTerraform obrigatório.\nInglês avançado desejável.\nShow more');
    expect(parsed.sections.obrigatorios.some((item) => item.keywords.includes('terraform'))).toBe(true);
    expect(parsed.sections.idioma.some((item) => item.label === 'Inglês')).toBe(true);
    expect(parsed.sections.ruido.some((item) => item.reason === 'interface')).toBe(true);
    expect(parsed.sections.ruido.some((item) => item.text.includes('sólida'))).toBe(true);
  });

  it('ranqueia alternativas pela aderência comprovada do currículo', () => {
    const alternatives = rankSimilarOpportunities({
      target: { id: 'target', title: 'DevOps Engineer', text: 'Kubernetes obrigatório.' },
      candidates: [
        { id: 'a', title: 'Platform Engineer', text: 'Kubernetes obrigatório. Terraform desejável.' },
        { id: 'b', title: 'Data Analyst', text: 'SQL obrigatório.' },
      ],
      resumeText: 'Implementei Kubernetes em produção, reduzindo falhas em 30%.',
      limit: 2,
    });
    expect(alternatives[0].id).toBe('a');
    expect(alternatives[0].reason).toContain('Kubernetes');
  });
});
