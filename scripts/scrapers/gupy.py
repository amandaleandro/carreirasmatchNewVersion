"""Coleta vagas públicas de uma página de carreiras Gupy (empresa.gupy.io).

Uso: python scripts/scrapers/gupy.py --company nome-da-empresa --output data/gupy-opportunities.json

A Gupy renderiza a listagem via Next.js e embute os dados da página em um bloco
<script id="__NEXT_DATA__">. Este conector lê esse bloco tanto na listagem quanto em cada
página de vaga (/jobs/{id}, no plural — /job/{id} no singular não existe e é 307-redirecionado
para a home) para trazer descrição, localização e data de publicação completas.
"""
import argparse, html as html_lib, json, re, time, urllib.request
from pathlib import Path
from datetime import datetime, timezone

HEADERS = {"User-Agent": "CarreirasMatch Opportunity Connector/0.1"}


def fetch(url):
    request = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(request, timeout=20) as response:
        return response.read().decode('utf-8', 'ignore')


def extract_next_data(page_html):
    match = re.search(
        r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>',
        page_html,
        re.DOTALL,
    )
    if not match:
        return None
    try:
        return json.loads(match.group(1))
    except json.JSONDecodeError:
        return None


def find_job_lists(node, found=None):
    """Busca recursiva por listas de dicts com cara de vaga (id + título)."""
    if found is None:
        found = []
    if isinstance(node, list):
        if node and all(isinstance(item, dict) for item in node):
            keys = set().union(*(item.keys() for item in node)) if node else set()
            if {'id'} <= keys and ({'name'} <= keys or {'title'} <= keys):
                found.append(node)
        for item in node:
            find_job_lists(item, found)
    elif isinstance(node, dict):
        for value in node.values():
            find_job_lists(value, found)
    return found


def strip_html(value):
    if not value:
        return None
    text = re.sub(r'<[^>]+>', ' ', value)
    text = html_lib.unescape(text)
    return re.sub(r'\s+', ' ', text).strip() or None


def fetch_job_detail(base_url, job_id):
    detail_html = fetch(f"{base_url}/jobs/{job_id}?jobBoardSource=gupy_public_page")
    data = extract_next_data(detail_html)
    if not data:
        return None
    return data.get('props', {}).get('pageProps', {}).get('job')


def normalize(job_stub, detail, company_slug, base_url):
    job_id = job_stub.get('id')
    url = f"{base_url}/jobs/{job_id}?jobBoardSource=gupy_public_page"
    title = (detail or {}).get('name') or job_stub.get('name') or job_stub.get('title') or 'Vaga sem título'
    company = ((detail or {}).get('careerPage') or {}).get('name') or company_slug
    location = None
    if detail:
        city, state = detail.get('addressCity'), detail.get('addressStateShortName')
        location = ', '.join(part for part in [city, state] if part) or detail.get('workplaceType')
    return {
        'source': 'gupy',
        'sourceId': str(job_id),
        'title': title,
        'company': company,
        'description': strip_html((detail or {}).get('description')),
        'location': location,
        'url': url,
        'publishedAt': (detail or {}).get('publishedAt'),
        'collectedAt': datetime.now(timezone.utc).isoformat(),
    }


def scrape(company_slug, fetch_details=True, delay_seconds=0.5):
    base_url = f"https://{company_slug}.gupy.io"
    listing_html = fetch(f"{base_url}/")
    data = extract_next_data(listing_html)
    if data is None:
        raise RuntimeError(
            'Não foi possível encontrar dados da listagem nesta página. '
            'A estrutura da página Gupy pode ter mudado.'
        )
    job_lists = find_job_lists(data)
    stubs = {}
    for job_list in job_lists:
        for job in job_list:
            if job.get('id') is not None:
                stubs[job['id']] = job

    results = []
    for job_id, stub in stubs.items():
        detail = None
        if fetch_details:
            try:
                detail = fetch_job_detail(base_url, job_id)
            except Exception:
                detail = None
            time.sleep(delay_seconds)
        results.append(normalize(stub, detail, company_slug, base_url))
    return results


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--company', required=True, help='Slug da empresa, ex: minhaempresa em minhaempresa.gupy.io')
    parser.add_argument('--output', default='data/gupy-opportunities.json')
    parser.add_argument('--no-details', action='store_true', help='Não busca descrição/localização por vaga (mais rápido, uma request só)')
    args = parser.parse_args()

    opportunities = scrape(args.company, fetch_details=not args.no_details)
    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(opportunities, ensure_ascii=False, indent=2), encoding='utf-8')
    print(f'{len(opportunities)} oportunidades salvas em {output}')


if __name__ == '__main__':
    main()
