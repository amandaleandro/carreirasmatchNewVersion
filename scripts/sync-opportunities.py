"""Orquestra o pipeline completo de oportunidades: roda todos os scrapers configurados
em scripts/scrapers/sources.json e depois ingere os resultados no banco para um usuário.

Uso: python scripts/sync-opportunities.py --user email@exemplo.com
Configuração das fontes: edite scripts/scrapers/sources.json, formato:
  [{"source": "gupy", "company": "creditas"}, {"source": "inhire", "company": "santosbrasil"}]

Pensado para ser chamado por um agendador (Task Scheduler, cron) sem interação.
"""
import argparse, json, subprocess, sys
from pathlib import Path
from datetime import datetime, timezone

ROOT = Path(__file__).resolve().parent.parent
SCRAPERS_DIR = ROOT / 'scripts' / 'scrapers'
CONFIG_PATH = SCRAPERS_DIR / 'sources.json'
DATA_DIR = ROOT / 'data'

SCRAPER_MODULES = {'gupy': SCRAPERS_DIR / 'gupy.py', 'inhire': SCRAPERS_DIR / 'inhire.py'}


def log(message):
    timestamp = datetime.now(timezone.utc).isoformat()
    print(f'[{timestamp}] {message}', flush=True)


def load_sources():
    if not CONFIG_PATH.exists():
        return []
    return json.loads(CONFIG_PATH.read_text(encoding='utf-8'))


def run_scraper(source, company):
    script = SCRAPER_MODULES.get(source)
    if not script:
        log(f'Fonte desconhecida "{source}", pulando.')
        return False
    output = DATA_DIR / f'{source}-{company}-opportunities.json'
    result = subprocess.run(
        [sys.executable, str(script), '--company', company, '--output', str(output)],
        cwd=ROOT,
        capture_output=True,
        text=True,
    )
    if result.returncode != 0:
        log(f'Falha ao raspar {source}/{company}: {result.stderr.strip()}')
        return False
    log(result.stdout.strip())
    return True


def run_ingest(user_email):
    result = subprocess.run(
        ['npx', 'tsx', 'scripts/ingest-opportunities.ts', '--user', user_email, '--dir', 'data'],
        cwd=ROOT,
        capture_output=True,
        text=True,
        shell=True,
    )
    if result.returncode != 0:
        log(f'Falha na ingestão: {result.stderr.strip()}')
        return False
    log(result.stdout.strip())
    return True


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--user', required=True, help='E-mail do usuário dono das oportunidades importadas')
    args = parser.parse_args()

    sources = load_sources()
    if not sources:
        log('Nenhuma fonte configurada em scripts/scrapers/sources.json — nada a fazer.')
        return

    ok = 0
    for entry in sources:
        source, company = entry.get('source'), entry.get('company')
        if not source or not company:
            continue
        log(f'Raspando {source}/{company}...')
        if run_scraper(source, company):
            ok += 1

    if ok == 0:
        log('Nenhum scraper concluído com sucesso, ingestão pulada.')
        return

    log('Ingerindo resultados no banco...')
    run_ingest(args.user)


if __name__ == '__main__':
    main()
