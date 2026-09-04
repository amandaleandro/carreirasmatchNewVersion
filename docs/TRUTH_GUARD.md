# Truth Guard

Contrato comum para qualquer saída gerada a partir do perfil profissional.

## Regra

Toda afirmação sobre experiência, skill, formação ou resultado deve apontar para uma evidência rastreável em uma destas fontes:

- `curriculo`: trecho extraído do currículo;
- `perfil`: contexto profissional informado no perfil;
- `confirmacao_usuario`: informação adicionada após confirmação explícita da pessoa.

Sem evidência, a afirmação fica `bloqueada`. Quando o fluxo permite confirmação, fica `requer_confirmacao` e não deve ser apresentada como fato antes da resposta do usuário.

## Estados

`mencionada` indica presença sem contexto; `demonstrada` indica contexto de experiência; `comprovada` indica contexto com resultado/impacto ou confirmação explícita. Esses estados não devem ser convertidos em afirmações mais fortes sem nova evidência.

## Uso

Use `buildEvidenceLedger` para montar as fontes e `validateClaim`/`guardClaims` antes de exibir ou persistir texto gerado. O tailoring e o currículo ajustado já passam por esse contrato.
