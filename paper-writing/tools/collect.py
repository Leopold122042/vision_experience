"""Fetch public, unauthenticated discovery records. Raw API replies are local scratch files."""
import argparse, concurrent.futures as cf, json, tempfile, os, re, time, datetime
from pathlib import Path
from urllib.parse import urlsplit
import requests
from bs4 import BeautifulSoup
ROOT=Path(__file__).resolve().parents[1]
CACHE=Path(os.environ.get("PAPER_CACHE",Path(tempfile.gettempdir())/"visiontree-paper-sources-1212"))
CACHE.mkdir(parents=True,exist_ok=True)
def stamp():return datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=8))).isoformat(timespec="seconds")
def fetch(key,url,params=None,kind="json",timeout=22):
    f=CACHE/(key+".json")
    if f.exists():return json.loads(f.read_text(encoding='utf8'))
    record={"id":key,"time":stamp(),"url":requests.Request('GET',url,params=params).prepare().url}
    try:
        r=requests.get(url,params=params,timeout=(8,timeout),headers={'User-Agent':'VisionTree-research/0.1 (academic writing source discovery)'})
        record.update(status=r.status_code,final=r.url)
        if r.status_code==200:
            if kind=="json": j=r.json()
            elif kind in ('xml','feed','sitemap'):
                soup=BeautifulSoup(r.content,'xml')
                if kind=='feed':
                    j=[dict(title=i.title.get_text(strip=True),url=i.link.get_text(strip=True) if i.link and i.link.text else i.link.get('href','') if i.link else '',
                         by=(i.find('creator') or i.find('author') or BeautifulSoup('','html.parser')).get_text(strip=True),
                         date=i.pubDate.text if i.pubDate else i.published.text if i.published else '',
                         categories=[c.get_text(strip=True) for c in i.find_all('category')]) for i in soup.find_all(['item','entry']) if i.title]
                elif kind=='sitemap':j=[i.text for i in soup.find_all('loc')]
                else:j=r.content.decode('utf-8','replace')
            else:j=r.content.decode('utf-8','replace')
            if isinstance(j,dict) and any(a in j for a in ('message','items','results','docs','result','hits','esearchresult')):
                for part in ('items','results','docs','hits','result','esearchresult','message'):
                    if part in j:
                        data=j[part]
                        if isinstance(data,dict):data=data.get('items',data.get('idlist',data.get('uids',data)))
                        record["size"]=len(data);break
            elif isinstance(j,list):record["size"]=len(j)
            f.write_text(json.dumps(j,ensure_ascii=False),encoding='utf-8')
    except Exception as e: record.update(error=type(e).__name__)
    (CACHE/(key+'.log')).write_text(json.dumps(record,ensure_ascii=False),encoding='utf8')
    print(key,record.get('status','-'),record.get("size",""),record.get("error",""),flush=True)
    return j if f.exists() else None
def route(name):
    def get(n,*a,**kwargs):
        r=fetch(name+str(n),*a,**kwargs);time.sleep(0.45);return r
    if name=='oa':
        for i,q in enumerate(['writing a scientific paper','how to write a research paper','writing a scientific article','how to write a good scientific paper','writing a research article','scientific writing','writing a manuscript','writing a scientific manuscript','how to write and publish']):
            get(i,'https://api.openalex.org/works',{'filter':f'title.search:{q}','per_page':65,'select':'id,doi,title,publication_year,cited_by_count,authorships,primary_location,open_access,type,ids,referenced_works'})
    if name=='pub':
        for i,q in enumerate(['("how to write"[ti] OR "tips for writing"[ti]) AND ("scientific paper"[ti] OR "research paper"[ti] OR "scientific article"[ti] OR "research article"[ti] OR "manuscript"[ti])','"writing a paper"[ti] OR "writing a scientific paper"[ti] OR "writing a manuscript"[ti] OR "writing a research paper"[ti]']):
            f=get(i,'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi',{'db':'pubmed','term':q,'retmax':90,'sort':'relevance','retmode':'json'})
            if f and f.get('esearchresult',{}).get("idlist"):
                for k in range(0,len(f["esearchresult"]["idlist"]),40):
                    ids=','.join(f['esearchresult']['idlist'][k:k+40])
                    get(str(i)+'meta'+str(k),'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi',{'db':'pubmed','id':ids,'retmode':'json'})
    if name=='ask':
        for i,q in enumerate(['writing a paper','write a paper','writing process','writing papers','writing a research paper','writing an article','writing a scientific paper','writing research papers','order to write','writing a journal','writing my first paper','writing a mathematics','writing a manuscript']):
            j=get(i,'https://api.stackexchange.com/2.3/search/advanced',{'title':q,'sort':'votes','order':'desc','answers':1,'pagesize':65,'site':'academia'})
            if j and j.get('backoff'):time.sleep(j['backoff']+1)
    if name=='hn':
        for i,q in enumerate(['how to write a research paper','writing papers','how to write a scientific paper','how to write a paper','writing a paper','writing academic papers']):
            get(i,'https://hn.algolia.com/api/v1/search',{'query':q,'tags':'story','hitsPerPage':50})
    if name=='lib':
        for i,q in enumerate(['how to write a scientific paper','how to write and publish a scientific paper','writing your journal article','writing science papers','writing research papers','scientific writing','writing for academic journals','how to write a paper','research papers writing']):
            get(i,'https://openlibrary.org/search.json',{'title':q,'limit':25,'fields':'title,key,author_name,edition_count,first_publish_year,subtitle,language,ia,isbn'})
    if name=='cr':
        for i,q in enumerate(['how to write a scientific paper','How to write a research paper','how to write a journal article','科技论文写作','学术论文写作','how to write a good paper','how to write a scientific manuscript']):
            get(i,'https://api.crossref.org/works',{'query.title':q,'rows':50,'select':'title,DOI,author,published,container-title,is-referenced-by-count,URL,type,link'})
    if name=='pod':
        for i,q in enumerate(['writing a research paper','writing a journal article','write a scientific paper','scientific writing podcast','论文写作','学术写作']):
            get(i,'https://itunes.apple.com/search',{'term':q,'entity':'podcastEpisode','limit':30,'country': 'cn' if i>=4 else 'us'})
    if name=='rss':
        for i,u in enumerate(['https://thesiswhisperer.com/category/writing/feed/','https://patthomson.net/category/journal-article/feed/','https://patthomson.net/tag/journal-article/feed/','https://thesiswhisperer.com/?s=journal+article&feed=rss2','https://patthomson.net/?s=writing+a+paper&feed=rss2','https://blogs.lse.ac.uk/impactofsocialsciences/?s=academic+writing&feed=rss2','https://explorationsofstyle.com/feed/','https://ahappyphd.org/index.xml','https://www.ithinkwell.com.au/feed/','https://thesiswhisperer.com/tag/publishing/feed/','https://patthomson.net/category/academic-writing/feed/','https://doctoralwriting.wordpress.com/?s=journal+article&feed=rss2','https://scientistseessquirrel.wordpress.com/?s=writing+a+paper&feed=rss2']):
            get(i,u,kind='feed')
    if name=='map':
        for i,u in enumerate(['https://patthomson.net/sitemap.xml','https://thesiswhisperer.com/sitemap.xml','https://ahappyphd.org/sitemap.xml','https://doctoralwriting.wordpress.com/sitemap.xml','https://explorationsofstyle.com/sitemap.xml','https://scientistseessquirrel.wordpress.com/sitemap.xml']):
            get(i,u,kind='sitemap')
    if name=='gh':
        for i,q in enumerate(['scientific writing papers','academic writing tips','how to write a paper scientific','论文写作 经验','科研写作','writing research papers','paper writing guide']):
            get(i,'https://api.github.com/search/repositories',{'q':q,'per_page':40})
    if name=='pmc':
        for i,q in enumerate(['TITLE:"writing a scientific paper"','TITLE:"how to write a research paper"','TITLE:"how to write a scientific article"']):
            get(i,'https://www.ebi.ac.uk/europepmc/webservices/rest/search',{'query':q,'format':'json','pageSize':45,'resultType':'core'},timeout=28)
if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument('routes',nargs='*',default=['oa','pub','ask','hn','lib','cr','pod','rss','map','gh','pmc'])
    args=parser.parse_args()
    print('Local cache:',CACHE)
    with cf.ThreadPoolExecutor(9) as pool:list(pool.map(route,args.routes))
