"""Coleta vagas públicas de uma página de carreiras InHire (empresa.inhire.app).

Uso: python scripts/scrapers/inhire.py --company nome-da-empresa --output data/inhire-opportunities.json

A InHire expõe uma API pública por trás da página de vagas (api.inhire.app), autenticada
por um header X-Tenant em vez de sessão de usuário. A listagem vem de /job-posts/public/pages/lean
e o detalhe de cada vaga (descrição, local, tipo de contrato) vem de
/job-posts/public/pages/{jobId}/careerPage/{careerPage}. Ambos os paths foram identificados
lendo o bundle JS público da página (main.js), não são documentados oficialmente.
"""
import argparse, html as html_lib, json, re, time, urllib.request
from pathlib import Path
from datetime import datetime, timezone

API_BASE = "https://api.inhire.app"
HEADERS = {"User-Agent": "CarreirasMatch Opportunity Connector/0.1"}


def fetch_json(url, tenant=None):
    headers = dict(HEADERS)
    if tenant:
        headers["X-Tenant"] = tenant
    request = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(request, timeout=20) as response:
        return json.loads(response.read().decode('utf-8', 'ignore'))


def resolve_tenant_name(company_slug):
    try:
        data = fetch_json(f"{API_BASE}/tenants/public/config/resolve/{company_slug}")
        return data.get('tenant', {}).get('name') or company_slug
    except Exception:
        return company_slug


def strip_html(value):
    if not value:
        return None
    text = re.sub(r'<[^>]+>', ' ', value)
    text = html_lib.unescape(text)
    return re.sub(r'\s+', ' ', text).strip() or None


def fetch_job_detail(company_slug, job_id, career_page_id):
    try:
        return fetch_json(
            f"{API_BASE}/job-posts/public/pages/{job_id}/careerPage/{career_page_id}",
            tenant=company_slug,
        )
    except Exception:
        return None


def normalize(job_stub, detail, company_name):
    job_id = job_stub.get('jobId')
    contract_types = (detail or {}).get('contractType') or []
    location_parts = [(detail or {}).get('location'), (detail or {}).get('workplaceType')]
    return {
        'source': 'inhire',
        'sourceId': job_id,
        'title': job_stub.get('displayName') or 'Vaga sem título',
        'company': company_name,
        'description': strip_html((detail or {}).get('description')),
        'location': ' · '.join(part for part in location_parts if part) or None,
        'url': job_stub.get('link'),
        'publishedAt': (detail or {}).get('publishedAt'),
        'contractType': ', '.join(contract_types) if contract_types else None,
        'collectedAt': datetime.now(timezone.utc).isoformat(),
    }


def scrape(company_slug, fetch_details=True, delay_seconds=0.5):
    company_name = resolve_tenant_name(company_slug)
    stubs = fetch_json(f"{API_BASE}/job-posts/public/pages/lean", tenant=company_slug)
    if not isinstance(stubs, list):
        raise RuntimeError('Resposta inesperada da API da InHire para esta empresa.')

    results = []
    for stub in stubs:
        if not stub.get('jobId'):
            continue
        detail = None
        if fetch_details:
            career_page_id = (stub.get('careerPage') or {}).get('id', 'default')
            detail = fetch_job_detail(company_slug, stub['jobId'], career_page_id)
            time.sleep(delay_seconds)
        results.append(normalize(stub, detail, company_name))
    return results


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--company', required=True, help='Slug da empresa, ex: minhaempresa em minhaempresa.inhire.app')
    parser.add_argument('--output', default='data/inhire-opportunities.json')
    parser.add_argument('--no-details', action='store_true', help='Não busca descrição/localização por vaga (mais rápido, uma request só)')
    args = parser.parse_args()

    opportunities = scrape(args.company, fetch_details=not args.no_details)
    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(opportunities, ensure_ascii=False, indent=2), encoding='utf-8')
    print(f'{len(opportunities)} oportunidades salvas em {output}')


if __name__ == '__main__':
    main()
