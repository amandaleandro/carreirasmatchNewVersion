# Descoberta do novo CarreirasMatch

## Especificação derivada

O briefing do Método MATCH foi convertido em regras testáveis no documento [Método MATCH — especificação de diagnóstico v0.1](../diagnostico/METODO-MATCH-v0.1.md). Ele define os dados mínimos, métricas do funil, pontuação heurística, confiança, seleção do gargalo, experimentos e guardrails. A especificação deve ser validada em concierge antes de virar software.

Este projeto está no ponto zero. O código e o produto anteriores são infraestrutura e contexto, não uma especificação do produto novo.

## Decisão atual

Ainda não existe uma decisão de produto. A hipótese de trabalho é investigar se o CarreirasMatch pode ajudar uma pessoa em busca de emprego a identificar o gargalo atual da sua busca e escolher a próxima ação. H4 é uma aposta de pesquisa, não um posicionamento aprovado.

Não vamos construir telas, menu, dashboard, kanban ou um conjunto de ferramentas antes de validar uma dor específica e recorrente.

## As quatro hipóteses a investigar

| ID | Hipótese | Evento de dor observável | Resultado que precisa ser percebido |
|---|---|---|---|
| H1 | Não sei quais vagas devo perseguir | A pessoa vê muitas vagas, mas não consegue priorizar | Menos candidaturas desperdiçadas e escolhas mais confiantes |
| H2 | Estou me candidatando e não recebo entrevistas | A pessoa envia candidaturas por semanas sem retorno | Mais entrevistas ou uma explicação acionável para mudar a estratégia |
| H3 | Consigo entrevistas, mas não avanço | A pessoa chega à entrevista e é rejeitada repetidamente | Melhor preparação, avanço de etapa ou aprendizado específico |
| H4 | Procuro há semanas e não sei onde está meu gargalo | A pessoa acumula ações e rejeições sem saber o que mudar | Diagnóstico contínuo, prioridade clara e próxima ação útil |

## Critério de escolha

Uma hipótese só avança se houver evidência de que:

1. a dor acontece agora, e não apenas como uma opinião abstrata;
2. o problema se repete durante a busca;
3. a pessoa já tenta resolver o problema e paga, ou demonstra forte disposição de pagar;
4. é possível observar uma mudança em até duas semanas;
5. o resultado não depende de prometer contratação ou controlar decisões do recrutador.

Pontuação de cada hipótese: 1 a 5 em intensidade, frequência, urgência, disposição de pagamento, observabilidade do resultado e diferenciação. Não usar a soma para encerrar a descoberta; registrar também os contraexemplos.

## Perguntas de pesquisa de mercado

- O que faz alguém começar a procurar emprego agora?
- Em qual momento a busca passa a parecer travada?
- Quantas vagas, candidaturas, entrevistas e rejeições acontecem antes de a pessoa mudar de estratégia?
- Que decisões ela não consegue tomar sozinha?
- O que já usa para resolver isso: planilha, LinkedIn Premium, consultor, IA, grupos, indicação, cursos ou nada?
- Pelo que já pagou? Quanto, quando e por qual resultado esperado?
- O que faria uma assinatura mensal continuar valiosa na semana 4?
- O que faria a pessoa cancelar imediatamente?

## Roteiro de entrevista

Entrevistar pessoas que estejam procurando emprego agora ou tenham procurado nos últimos seis meses. Não apresentar a solução nem perguntar “você usaria este produto?”.

1. “Me conte sobre a última vez que você decidiu procurar emprego.”
2. “O que você fez na primeira semana?”
3. “Qual foi o momento mais frustrante?”
4. “Quantas candidaturas e entrevistas aconteceram antes desse momento?”
5. “Como você decidiu o que mudar?”
6. “Que ferramentas ou pessoas ajudaram? O que não ajudou?”
7. “Você gastou dinheiro para melhorar a busca? Conte a última compra.”
8. “O que teria sido um resultado valioso naquela semana?”
9. “O que ainda está sem resposta hoje?”

Registrar frases literais, fatos e comportamentos. Separar claramente observação, interpretação e hipótese.

## Primeiros experimentos sem código

### 1. Entrevistas problem-first

Meta inicial: 12 entrevistas, distribuídas entre H1–H4. Recrutar pelo menos três pessoas em cada situação relevante, sem misturar busca ativa com busca ocasional.

Saída: mapa de episódios reais, linguagem do problema, soluções atuais e sinais de pagamento.

### 2. Diário de busca por 14 dias

Convidar cinco entrevistados para registrar vagas analisadas, candidaturas, respostas, entrevistas, rejeições e decisões tomadas. O objetivo é medir o loop real, não pedir opinião sobre uma tela.

Saída: frequência dos eventos e pontos em que a pessoa fica sem saber o próximo passo.

### 3. Concierge diagnóstico

Depois de observar os dados, oferecer manualmente um diagnóstico para um pequeno grupo, usando apenas evidências fornecidas pela pessoa. Entregar uma hipótese de gargalo, evidências, recomendação da semana e critério de revisão.

Saída: verificar se o diagnóstico muda comportamento e é percebido como valioso antes de automatizar.

## O que ainda não vamos decidir

- nome das áreas e navegação;
- formato de dashboard, kanban ou ferramentas;
- modelo de dados e arquitetura;
- promessa de score, aderência ou contratação;
- público definitivo;
- preço definitivo;
- reaproveitamento de qualquer fluxo existente.

## Evidências de mercado já coletadas

Esta é uma leitura inicial, não validação de demanda.

- O LinkedIn já oferece, no Premium, identificação de “melhor candidato” com base no perfil, requisitos da vaga e feedback anterior; isso torna “qual vaga combina comigo?” um espaço competitivo. [LinkedIn — Candidato principal](https://www.linkedin.com/help/linkedin/answer/a554235/usando-o-recurso-do-candidato-principal-para-se-candidatar-vagas?lang=pt)
- O LinkedIn também apresenta insights gerados por IA sobre a correspondência entre perfil e vaga, reforçando que currículo, match e explicações isoladas estão sendo incorporados por plataformas grandes. [LinkedIn — Insights de vagas](https://www.linkedin.com/help/linkedin/answer/a4838461?lang=pt-BR)
- No Brasil, há ofertas avulsas e pacotes de currículo, feedback, monitoramento e relatórios; isso indica disposição de pagamento por recolocação, mas não prova retenção mensal. [Curriculum Emprega — pacotes](https://www.curriculum.com.br/pro/curriculum-emprega/pacotes/)
- Também existem ofertas integradas que combinam recomendações de vagas, IA e mentoria humana, o que sugere que a diferenciação não deve ser “ter várias ferramentas”. [Talenn — preços](https://talenn.ia.br/precos)
- Existem produtos que empacotam currículo, preparação de entrevista e acompanhamento de candidaturas; o espaço de “fazer tudo” já está ocupado e precisa ser tratado como substituto, não como referência de escopo. [Melzi Job Coach](https://apps.apple.com/br/app/melzi-job-coach/id6758606425)

## Próxima decisão

Ao final das entrevistas e do diário, produzir uma síntese com:

- segmento inicial mais afetado;
- episódio de dor mais frequente e caro;
- solução atual e seus limites;
- evidência de pagamento;
- métrica de melhora em 14 dias;
- hipótese escolhida ou decisão explícita de matar H1–H4.

Só depois disso definir o menor ciclo de solução e decidir o que, se algo, deve virar software.
