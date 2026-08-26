import { describe, expect, it } from 'vitest';
import { tailorResume } from './resume-tailor';

it('prioriza bullets que contêm palavras-chave da vaga', () => {
  const result = tailorResume({
    resumeText: 'Experiência com marketing digital.\nDomínio de Kubernetes e AWS.\nOrganização de eventos internos.',
    jobTitle: 'SRE Sênior',
    jobText: 'Buscamos alguém com Kubernetes, AWS e Terraform para atuar como SRE.',
  });
  expect(result.prioritizedBullets[0]).toContain('Kubernetes');
});

it('identifica palavras-chave da vaga ausentes no currículo', () => {
  const result = tailorResume({
    resumeText: 'Experiência com Python.',
    jobTitle: 'Backend Engineer',
    jobText: 'Requisitos: Python, Golang e Kafka.',
  });
  expect(result.missingKeywords).toContain('golang');
  expect(result.matchedKeywords).toContain('python');
});

it('retorna score zero quando a vaga não tem texto', () => {
  const result = tailorResume({ resumeText: 'Qualquer coisa.', jobTitle: '', jobText: '' });
  expect(result.score).toBe(0);
});
