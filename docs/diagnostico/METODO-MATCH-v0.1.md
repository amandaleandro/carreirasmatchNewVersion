# Método MATCH — especificação de diagnóstico v0.1

Este documento transforma o briefing do novo CarreirasMatch em regras testáveis. É uma especificação de produto e pesquisa, não uma promessa de resultado nem um benchmark de mercado.

## 1. Resultado do diagnóstico

Cada diagnóstico deve produzir:

1. um gargalo principal provável (`G1` a `G6`);
2. até duas hipóteses alternativas relevantes;
3. a força dos sinais e a confiança nos dados separadamente;
4. evidências observadas, distinguindo fato de inferência;
5. uma recomendação do que não mudar agora;
6. no máximo três prioridades para os próximos sete dias;
7. um experimento com amostra, métrica e data de revisão.

O texto deve usar linguagem probabilística: “os dados indicam”, “há sinais de”, “o gargalo mais provável” e “vamos testar”. Nunca usar “seu problema é” ou garantir entrevista, proposta ou contratação.

## 2. Dados de entrada

### Objetivo

`target_roles`, `acceptable_roles`, `seniority`, `salary_range`, `location`, `work_mode`, `contract_type`, `sectors` e `constraints`.

### Perfil

`resume`, `experience`, `skills`, `education`, `languages`, `certifications`, `linkedin` e `portfolio`. Cada item extraído deve ter origem (`user_stated`, `document_observed` ou `inferred`) e o usuário deve poder corrigi-lo. Inferência nunca pode virar fato sem confirmação.

### Histórico agregado

`search_start`, `opportunities_analyzed`, `opportunities_qualified`, `applications`, `responses`, `screenings`, `interviews`, `final_stages`, `offers`, `rejections` e `open_processes`.

### Candidaturas reais

Registrar, quando disponível, empresa, cargo, descrição ou link, data, canal, currículo usado, status, etapa máxima, motivo de rejeição e observações. O primeiro diagnóstico deve pedir de 3 a 10 exemplos recentes; se não houver exemplos, registrar explicitamente a limitação.

## 3. Qualidade e suficiência dos dados

Cada diagnóstico calcula uma cobertura de dados de 0 a 1. A cobertura é a média dos quatro blocos, com estes pesos:

| Bloco | Peso | Completo quando |
|---|---:|---|
| Objetivo | 25% | cargo, senioridade, local/modalidade e restrições informados |
| Perfil | 25% | currículo ou experiência validada pelo usuário |
| Histórico | 25% | candidaturas e pelo menos uma etapa de retorno informadas |
| Casos reais | 25% | ao menos 3 candidaturas com cargo, data, canal e status |

Classificação da confiança:

- **Baixa:** cobertura abaixo de 0,55, menos de 5 candidaturas ou etapas críticas desconhecidas.
- **Moderada:** cobertura de 0,55 a 0,79 e pelo menos 5 candidaturas, com evidências parcialmente consistentes.
- **Alta:** cobertura a partir de 0,80, pelo menos 10 candidaturas ou 5 processos concluídos, e padrão repetido na mesma etapa.

A confiança nunca pode ser alta se o bloco de casos reais estiver ausente. Processos ainda abertos não contam como rejeição nem como falha de conversão.

## 4. Métricas do funil

Calcular apenas quando o denominador for maior que zero:

| Métrica | Fórmula |
|---|---|
| Qualificação | oportunidades qualificadas / analisadas |
| Candidatura | candidaturas / qualificadas |
| Resposta | respostas / candidaturas |
| Screening | screenings / candidaturas |
| Entrevista | entrevistas / screenings |
| Final | etapas finais / entrevistas |
| Proposta | propostas / etapas finais |

Números são descritivos. Sem referência confiável, não chamar uma taxa de boa ou ruim. Comparar primeiro períodos, canais, cargos, versões de currículo e tipos de candidatura da própria pessoa.

## 5. Pontuação das hipóteses

Para cada grupo, calcular uma força de sinal de 0 a 100. A pontuação é uma heurística para ordenar investigação, não uma probabilidade:

`força = soma(peso_do_sinal × intensidade) - penalidade_por_contradição`, limitada a 0–100.

Um sinal pode ter intensidade `0` (ausente), `1` (fraco), `2` (repetido) ou `3` (forte). Só contar sinais sustentados por dados conhecidos; dado ausente não equivale a zero.

### G1 — Direção

Sinais: cargos-alvo muito diferentes, senioridade incompatível recorrente, requisitos essenciais ausentes em várias vagas, restrições incompatíveis com o mercado escolhido e alta proporção de oportunidades descartadas.

Regra de destaque: destacar G1 quando houver pelo menos dois sinais fortes em três ou mais oportunidades, ou quando o objetivo estiver internamente incompatível. Não destacar apenas porque a pessoa aceita cargos alternativos.

### G2 — Estratégia de busca

Sinais: poucas oportunidades qualificadas por período, dependência de um canal, candidaturas tardias, semanas sem atividade, excesso de candidaturas não qualificadas e pouca diversidade de abordagem.

Regra de destaque: destacar G2 quando o alvo parece coerente, mas a entrada do funil é insuficiente ou concentrada. Não recomendar aumentar volume se a qualificação ou a conversão já forem o ponto de perda.

### G3 — Posicionamento

Sinais: experiência relevante confirmada pelo usuário, mas ausente ou pouco evidenciada no material; currículo genérico para alvos diferentes; bullets sem impacto; desalinhamento entre cargo desejado, resumo e vagas.

Regra de destaque: destacar G3 somente quando existir evidência de experiência real que não está sendo comunicada. Não inferir falta de posicionamento a partir de uma única rejeição.

### G4 — Conversão inicial

Sinais: volume suficiente de candidaturas qualificadas, baixa geração de respostas ou screenings, uso predominante de candidatura fria/genérica e pouca personalização ou variação de material.

Regra de destaque: destacar G4 quando a perda estiver entre candidatura e primeira conversa. Cruzar com G1–G3 antes de recomendar alteração de currículo.

### G5 — Entrevista

Sinais: screenings e entrevistas acontecem, mas rejeições se concentram em entrevista, case ou etapa final; feedbacks recorrentes; dificuldade de explicar impacto, decisões, casos ou expectativas.

Regra de destaque: destacar G5 quando houver pelo menos duas entrevistas com perda na mesma etapa, ou feedback consistente. Quando o currículo já gera entrevistas, não priorizar reconstruí-lo sem nova evidência.

### G6 — Dados insuficientes ou fatores externos

Sinais: amostra pequena, muitos processos abertos, vagas canceladas, ausência de feedback, mercado-alvo muito restrito ou explicações alternativas não observáveis.

Regra de destaque: G6 vence qualquer hipótese quando a confiança seria baixa e nenhum sinal supera 55/100. Também deve aparecer como ressalva quando fatores externos forem plausíveis.

## 6. Seleção do gargalo

1. Remover hipóteses contraditas por fatos confirmados.
2. Aplicar as regras específicas de G1–G6.
3. Ordenar pela força do sinal.
4. Se a diferença entre primeiro e segundo lugar for menor que 10 pontos, apresentar “hipóteses concorrentes” e escolher um experimento discriminante.
5. Se não houver hipótese com força mínima de 55, classificar como G6.
6. Rebaixar a confiança um nível quando houver menos de 5 casos reais, mesmo que a força do sinal seja alta.

O diagnóstico deve explicar a etapa de maior perda no funil e não confundir correlação com causa. Uma rejeição pode ter múltiplas causas; o próximo passo deve testar a hipótese mais reversível e observável.

## 7. Plano e experimento

O plano semanal tem no máximo três prioridades, nesta ordem:

1. reduzir incerteza sobre o gargalo;
2. fazer uma mudança pequena e reversível;
3. medir a mudança na etapa correspondente.

Formato mínimo do experimento:

```text
ID: CM-001
Hipótese: [o que acreditamos e por quê]
Mudança: [uma intervenção específica]
Amostra: [número ou período]
Métrica: [evento observável]
Critério de revisão: [quando e como decidir]
Status: aguardando | em andamento | concluído
```

Não declarar sucesso com uma única resposta isolada. Na revisão, registrar resultado, limitações e se a hipótese foi fortalecida, enfraquecida ou ficou inconclusiva.

## 8. Saída mínima para a pessoa

```text
Diagnóstico da busca

Gargalo principal provável: [G1–G6 — nome]
Confiança nos dados: [baixa | moderada | alta]

Os dados indicam que a maior perda está em [etapa].

Evidências:
- [fato observado]
- [fato observado]
- [limitação ou explicação alternativa]

O que não recomendamos mudar agora:
[ação que consumiria energia sem evidência suficiente]

Próximas 1–3 prioridades:
1. [...]
2. [...]
3. [...]

Experimento CM-[número]: [...]
Vamos revisar em: [data ou condição]
```

## 9. Guardrails obrigatórios

- Não garantir emprego, entrevista ou proposta.
- Não fabricar experiência, competência, feedback ou benchmark.
- Não atribuir toda rejeição à pessoa.
- Não recomendar candidatura em massa como resposta padrão.
- Não recomendar curso sem gap recorrente, relevante e confirmado.
- Não expor score heurístico como probabilidade ou verdade.
- Mostrar baixa confiança e dados ausentes.
- Pedir confirmação antes de usar uma inferência do perfil.
- Tratar vaga cancelada e processo aberto como estados diferentes de rejeição.
- Permitir revisão manual do diagnóstico e registrar o que mudou.

## 10. Critérios de validação do método

Antes de automatizar, testar o protocolo em atendimentos concierge. Para cada caso, verificar:

- a pessoa reconhece os fatos usados;
- consegue repetir qual é a próxima ação;
- a ação é executada em até sete dias;
- a métrica escolhida é observável em até 14 dias;
- o diagnóstico muda quando novos dados contradizem a hipótese;
- o método evita recomendações que a evidência não sustenta.

O sucesso inicial é avanço de estágio ou aprendizado acionável, não contratação garantida.
