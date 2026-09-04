import { describe, expect, it } from 'vitest';
import { buildEvidenceLedger, guardClaims, validateClaim } from './truth-guard';

describe('Truth Guard', () => {
  it('aceita uma afirmação com resultado rastreável', () => {
    const ledger = buildEvidenceLedger({ resumeText: 'Implementei Kubernetes em produção, reduzindo falhas em 30%.' });
    const result = validateClaim('Experiência com Kubernetes', ledger, { requireDemonstrated: true });
    expect(result.allowed).toBe(true);
    expect(result.status).toBe('comprovada');
    expect(result.evidence[0].source).toBe('curriculo');
  });

  it('bloqueia afirmação que não existe nas fontes', () => {
    const result = validateClaim('Experiência com Terraform', buildEvidenceLedger({ resumeText: 'Experiência com Java.' }));
    expect(result.allowed).toBe(false);
    expect(result.status).toBe('bloqueada');
    expect(result.evidence).toHaveLength(0);
  });

  it('exige confirmação antes de liberar informação nova', () => {
    const withoutConfirmation = guardClaims(['Experiência com Terraform'], buildEvidenceLedger({ resumeText: 'Experiência com Java.' }), { requireDemonstrated: true, allowConfirmation: true });
    const withConfirmation = guardClaims(['Experiência com Terraform'], buildEvidenceLedger({ resumeText: 'Experiência com Java.', confirmedClaims: ['Terraform'] }), { requireDemonstrated: true, allowConfirmation: true });
    expect(withoutConfirmation[0].status).toBe('requer_confirmacao');
    expect(withConfirmation[0].allowed).toBe(true);
  });
});
