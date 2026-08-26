"""Coleta vagas públicas do UberHub em um formato consumível pelo CarreirasMatch.

Uso: python scripts/scrapers/uberhub.py --output data/uberhub-opportunities.json
O conector coleta apenas oportunidades de trabalho; cursos e eventos são ignorados.
"""
import argparse, json, re, urllib.request
from html.parser import HTMLParser
from pathlib import Path
from datetime import datetime, timezone

URL = "https://app.uberhub.com.br/vagas/"
HEADERS = {"User-Agent":"CarreirasMatch Opportunity Connector/0.1"}

class ParagraphParser(HTMLParser):
    def __init__(self): super().__init__(); self.in_p=False; self.in_a=False; self.text=[]; self.links=[]; self.items=[]; self.href=None; self.link_text=[]
    def handle_starttag(self,tag,attrs):
        if tag=='p': self.in_p=True; self.text=[]; self.links=[]
        elif tag=='a' and self.in_p: self.in_a=True; self.href=dict(attrs).get('href'); self.link_text=[]
        elif tag=='br' and self.in_p: self.text.append('\n')
    def handle_endtag(self,tag):
        if tag=='a' and self.in_p:
            self.in_a=False
            if self.href: self.links.append({'href':self.href,'text':' '.join(self.link_text).strip()})
        elif tag=='p':
            self.in_p=False; value=''.join(self.text).strip()
            if value: self.items.append((value,self.links))
    def handle_data(self,data):
        if self.in_p: self.text.append(data)
        if self.in_a: self.link_text.append(data)

def fetch(url):
    request=urllib.request.Request(url,headers=HEADERS)
    with urllib.request.urlopen(request,timeout=20) as response: return response.read().decode('utf-8','ignore')

def clean(value): return re.sub(r'\s+',' ',value).strip()

def scrape():
    parser=ParagraphParser(); parser.feed(fetch(URL)); results=[]
    excluded=('curso','bootcamp','oficina','bolsa','treinamento','formação','aprenda','workshop','imersão')
    for raw,links in parser.items:
        if not links: continue
        lines=[clean(x) for x in raw.splitlines() if clean(x)]
        if not lines: continue
        title=re.sub(r'^[^A-Za-zÀ-ÿ0-9]+','',lines[0])
        company=lines[1] if len(lines)>1 and not lines[1].startswith('http') else None
        if any(word in raw.casefold() for word in excluded): continue
        link=links[0]['href']
        results.append({'source':'uberhub','sourceId':link,'title':title,'company':company or 'Não informada','description':' | '.join(lines),'url':link,'publishedAt':None,'collectedAt':datetime.now(timezone.utc).isoformat()})
    unique={item['url']:item for item in results}
    return list(unique.values())

def main():
    parser=argparse.ArgumentParser(); parser.add_argument('--output',default='data/uberhub-opportunities.json'); args=parser.parse_args()
    opportunities=scrape(); output=Path(args.output); output.parent.mkdir(parents=True,exist_ok=True); output.write_text(json.dumps(opportunities,ensure_ascii=False,indent=2),encoding='utf-8'); print(f'{len(opportunities)} oportunidades salvas em {output}')

if __name__=='__main__': main()
