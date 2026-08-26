# Fontes de oportunidades

O conector `scripts/scrapers/uberhub.py` coleta vagas públicas do UberHub e produz registros normalizados para a camada de Oportunidades. Cursos e eventos são descartados porque não fazem parte do objetivo do buscador.

Cada fonte deve ser isolada, deduplicada por URL/ID e registrada com sua origem e data de coleta. Antes de ativar uma fonte em produção, validar permissão de coleta, limites, frequência e política de dados da plataforma. A ingestão deve alimentar aderência, análise contextual do currículo e diagnóstico — não criar um portal genérico.
