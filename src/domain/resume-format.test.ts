import { describe, expect, it } from 'vitest';
import { parseResumeBlocks, structureResume } from './resume-format';

describe('parseResumeBlocks', () => {
  it('trata a primeira linha não vazia como título', () => {
    const blocks = parseResumeBlocks('Amanda Silva\namanda@email.com');
    expect(blocks[0]).toEqual({ type: 'title', text: 'Amanda Silva' });
  });

  it('reconhece cabeçalhos de seção conhecidos', () => {
    const blocks = parseResumeBlocks('Amanda Silva\nExperiência Profissional\nBRQ - DevOps Engineer');
    expect(blocks.find((b) => b.text === 'Experiência Profissional')?.type).toBe('heading');
  });

  it('não trata siglas curtas em caixa alta (CI/CD, AWS) como seção', () => {
    const blocks = parseResumeBlocks('Amanda Silva\nCI/CD\nGitLab CI, Argo CD');
    expect(blocks.find((b) => b.text === 'CI/CD')?.type).not.toBe('heading');
  });

  it('reconhece cabeçalhos em caixa alta como seção', () => {
    const blocks = parseResumeBlocks('Amanda Silva\nCOMPETÊNCIAS TÉCNICAS\nTerraform, Kubernetes');
    expect(blocks.find((b) => b.text === 'COMPETÊNCIAS TÉCNICAS')?.type).toBe('heading');
  });

  it('reconhece linhas com marcador como bullet', () => {
    const blocks = parseResumeBlocks('Amanda Silva\n- Implementei Kubernetes\n- Reduzi custos em 30%');
    const bullets = blocks.filter((b) => b.type === 'bullet');
    expect(bullets).toHaveLength(2);
    expect(bullets[0].text).toBe('Implementei Kubernetes');
  });

  it('reconhece e-mail e telefone como contato no cabeçalho', () => {
    const blocks = parseResumeBlocks('Amanda Silva\namanda@email.com\n(11) 91234-5678\nExperiência Profissional');
    expect(blocks[1]).toEqual({ type: 'contact', text: 'amanda@email.com' });
    expect(blocks[2]).toEqual({ type: 'contact', text: '(11) 91234-5678' });
  });

  it('trata linha curta de localização no cabeçalho como contato, não como parágrafo solto', () => {
    const blocks = parseResumeBlocks('Amanda Silva\namanda@email.com\nSão Paulo, SP\nExperiência Profissional');
    expect(blocks.find((b) => b.text === 'São Paulo, SP')?.type).toBe('contact');
  });

  it('reconhece roleMeta mesmo quando a data final tem mês (não só "atual")', () => {
    const blocks = parseResumeBlocks('Amanda Silva\nExperiência Profissional\nLuizalabs | DevOps Engineer | jan/2020 - jan/2022\nAtuei com Kubernetes.');
    expect(blocks.find((b) => b.text.startsWith('Luizalabs'))?.type).toBe('roleMeta');
  });

  it('trata linha "Conclusão:" como roleMeta (estilo discreto)', () => {
    const blocks = parseResumeBlocks('Amanda Silva\nFormação\nCiência da Computação\nConclusão: 2019');
    expect(blocks.find((b) => b.text === 'Conclusão: 2019')?.type).toBe('roleMeta');
  });

  it('não trata e-mail/telefone como contato fora do cabeçalho', () => {
    const blocks = parseResumeBlocks('Amanda Silva\nExperiência Profissional\nBRQ\ncontato: amanda@email.com');
    const last = blocks[blocks.length - 1];
    expect(last.type).toBe('text');
  });

  it('reconhece linha de cargo/empresa/datas como roleMeta', () => {
    const blocks = parseResumeBlocks('Amanda Silva\nExperiência Profissional\nBRQ | DevOps Engineer | fev/2022 - atual\nImplementei Kubernetes.');
    const meta = blocks.find((b) => b.type === 'roleMeta');
    expect(meta?.text).toBe('BRQ | DevOps Engineer | fev/2022 - atual');
  });

  it('reconhece linha "Tecnologias:" como bloco de tags', () => {
    const blocks = parseResumeBlocks('Amanda Silva\nExperiência Profissional\nTecnologias: Terraform, Kubernetes, Azure');
    const tags = blocks.find((b) => b.type === 'tags');
    expect(tags?.items).toEqual(['Terraform', 'Kubernetes', 'Azure']);
  });

  it('ignora linhas em branco', () => {
    const blocks = parseResumeBlocks('Amanda Silva\n\n\nExperiência Profissional');
    expect(blocks).toHaveLength(2);
  });

  it('trata texto comum como parágrafo', () => {
    const blocks = parseResumeBlocks('Amanda Silva\nProfissional com 8 anos de experiência em DevOps.');
    expect(blocks[1]).toEqual({ type: 'text', text: 'Profissional com 8 anos de experiência em DevOps.' });
  });
});

describe('parseResumeBlocks - separação de nome e cargo colados', () => {
  it('separa nome de cargo quando vêm colados na mesma linha, sem quebra', () => {
    const flat = 'Amanda Leandro Soares do Carmo DevOps Engineer | Cloud | Kubernetes RESUMO PROFISSIONAL Texto do resumo.';
    const blocks = parseResumeBlocks(flat);
    const title = blocks.find((b) => b.type === 'title');
    expect(title?.text).toBe('Amanda Leandro Soares do Carmo');
    expect(blocks.some((b) => b.type === 'contact' && b.text === 'DevOps Engineer')).toBe(true);
  });

  it('não quebra nomes curtos sem cargo junto', () => {
    const blocks = parseResumeBlocks('Amanda Silva\nExperiência Profissional');
    expect(blocks[0]).toEqual({ type: 'title', text: 'Amanda Silva' });
  });
});

describe('parseResumeBlocks - texto achatado (sem quebras de linha reais)', () => {
  it('segmenta um currículo extraído como um único parágrafo corrido', () => {
    const flat = 'Amanda Silva DevOps Engineer | SRE | Cloud | Uberlândia, MG | (34) 99341-6348 | amanda@email.com RESUMO PROFISSIONAL Engenheira DevOps com mais de 10 anos de experiência em automação de infraestrutura. EXPERIÊNCIA PROFISSIONAL BRQ — SRE Fevereiro de 2026 – Atual •Atuação como SRE em ambiente bancário de alta criticidade. •Gerenciamento de API Gateway com Apigee e NGINX. FORMAÇÃO Universidade Federal de Uberlândia CERTIFICAÇÕES AWS Certified Cloud Practitioner';
    const blocks = parseResumeBlocks(flat);
    const title = blocks.find((b) => b.type === 'title');
    expect(title?.text.length).toBeLessThan(80);
    expect(blocks.some((b) => b.type === 'heading' && b.text === 'RESUMO PROFISSIONAL')).toBe(true);
    expect(blocks.some((b) => b.type === 'heading' && b.text === 'EXPERIÊNCIA PROFISSIONAL')).toBe(true);
    expect(blocks.filter((b) => b.type === 'bullet').length).toBeGreaterThanOrEqual(2);
  });

  it('separa múltiplas experiências coladas sem marcador entre elas ("Empresa — Cargo Data")', () => {
    const flat = 'Amanda Silva EXPERIÊNCIA PROFISSIONAL BRQ — SRE Fevereiro de 2026 – Atual •Atuação como SRE. •Operação em GCP. Luizalabs — DevOps Janeiro de 2025 – Janeiro de 2026 •Desenvolvimento de pipelines. •Fomento à cultura. Anota AI — DevOps Maio de 2024 – Dezembro de 2024 •Criação de pipelines.';
    const blocks = parseResumeBlocks(flat);
    const roleMetas = blocks.filter((b) => b.type === 'roleMeta');
    expect(roleMetas.map((b) => b.text)).toEqual([
      'BRQ — SRE Fevereiro de 2026 – Atual',
      'Luizalabs — DevOps Janeiro de 2025 – Janeiro de 2026',
      'Anota AI — DevOps Maio de 2024 – Dezembro de 2024',
    ]);
  });

  it('não perde o ano ao inserir espaço em data colada ao texto anterior', () => {
    const flat = 'Amanda Silva EXPERIÊNCIA PROFISSIONAL BRQ — SRE (SRE)Fevereiro de 2026 – Atual •Atuação como SRE.';
    const blocks = parseResumeBlocks(flat);
    expect(blocks.find((b) => b.type === 'roleMeta')?.text).toContain('Fevereiro de 2026');
  });

  it('reconhece intervalo de data com mês longo no fim ("...Dezembro de 2024")', () => {
    const flat = 'Amanda Silva EXPERIÊNCIA PROFISSIONAL Anota AI — DevOps Maio de 2024 – Dezembro de 2024 •Criação de pipelines.';
    const blocks = parseResumeBlocks(flat);
    expect(blocks.find((b) => b.type === 'roleMeta')?.text).toBe('Anota AI — DevOps Maio de 2024 – Dezembro de 2024');
  });

  it('insere espaço em ano colado sem mês antes ("Informação2021 – 2027")', () => {
    const flat = 'Amanda Silva FORMAÇÃO ACADÊMICA Universidade Federal de Uberlândia (UFU) — Bacharelado em Sistemas de Informação2021 – 2027';
    const blocks = parseResumeBlocks(flat);
    const line = blocks.find((b) => b.text.includes('Bacharelado'));
    expect(line?.text).toContain('Informação 2021');
  });
});

describe('structureResume', () => {
  it('agrupa nome, contatos e seções separadamente', () => {
    const structured = structureResume('Amanda Silva\namanda@email.com\nExperiência Profissional\nBRQ | DevOps | fev/2022 - atual\n- Implementei Kubernetes\nFormação\nCiência da Computação');
    expect(structured.name).toBe('Amanda Silva');
    expect(structured.contacts).toEqual(['amanda@email.com']);
    expect(structured.sections.map((s) => s.heading)).toEqual(['Experiência Profissional', 'Formação']);
    expect(structured.sections[0].content[0].type).toBe('roleMeta');
    expect(structured.sections[0].content[1].type).toBe('bulletGroup');
  });
});
