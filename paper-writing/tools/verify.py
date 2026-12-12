"""Resolve original pages from curated web search, RSS entries and authors' sitemaps. Never logs in."""
from collect import *
import sys
from collections import defaultdict
def R(key,default=None):
    p=CACHE/(key+'.json');return json.loads(p.read_text(encoding='utf8')) if p.exists() else default
def candidates():
    data=[]
    for file in sorted((ROOT/'tools').glob('web*.json')):
        for k,url,t in json.loads(file.read_text(encoding='utf8')):
            if k.startswith('media3_'):url='https://www.timeshighereducation.com/campus/'+url.split('/campus/')[-1]
            if url.startswith('http'):data.append((k,url,t))
    for code,inds in {1:[0,2,4,5,7,8],2:[1,2],4:[0,1,2,5,7,9],7:[65,90,91,92,93],10:[1,5],11:[6],12:[5,8]}.items():
        rows=R('rss'+str(code),[])
        for idx in inds:
            if idx<len(rows):data.append((f'feed{code}_{idx}',rows[idx]['url'],rows[idx]['title']))
    for k in [0,3,4,5]:
        for pos,u in enumerate(R('map'+str(k),[])):
            if not re.search('/(tag|category)/|\\.(jpg|png|pdf)',u) and re.search('a-planners-approach|working-up-a-first-draft|a-first-draft-in-five-minutes|planning-a-journal-article|using-a-poster-to-write|thesis-to-journal-article|writing-a-journal-article-how|make-a-poster-to-help-write|reverse-outlines?$|the-perfect-scientific-paper|writing-a-first-draft|writing-scientific-papers|conference-paper-to-journal-article-understanding',u):
                data.append((f'site{k}_{pos}',u,''))
    return data
def inspect(record):
    k,url,t=record
    dest=CACHE/('check_'+k+'.json')
    if dest.exists():
        saved=R('check_'+k,{})
        if not (k.startswith(('chineseforum','zhforum','chpress','zhbook1')) and len(saved.get('preview',''))<=650):return
    result=dict(id=k,url=url,time=stamp())
    try:
        r=requests.get(url,timeout=(6,13),headers={'User-Agent':'VisionTree-research/0.1 (academic writing source review)'})
        result.update(status=r.status_code,final=r.url)
        if r.status_code==200 and not r.content.startswith(b'%PDF'):
            raw=r.content
            try:raw=raw.decode('utf-8')
            except UnicodeDecodeError:
                if any(x in r.url for x in ['.cn','muchong','csdn','douban']):
                    raw=raw.decode('utf8' if raw.startswith(b'\xef\xbb\xbf') or b'utf-8' in raw[:650].lower() else 'gb18030','replace')
            p=BeautifulSoup(raw,'lxml')
            title=p.title.get_text(' ',strip=True) if p.title else ''
            meta={item.get('property',item.get('name','')).lower():str(item.get('content',''))[:195] for item in p.select('meta') if item.get('property') or item.get('name')}
            author=next((meta[f] for f in ['author','article:author','citation_author','dc.creator','twitter:creator'] if meta.get(f)),'')
            date=next((meta[f] for f in ['article:published_time','date','citation_publication_date','dc.date','og:release_date','publishdate','pubdate'] if meta.get(f)),'')
            for tag in p.select('script,style,nav,footer,aside'):tag.decompose()
            tx=' '.join((p.find('article') or p).stripped_strings)
            result.update(title=title,author=author,date=date,chars=len(tx),preview=tx[:1500],description=meta.get('description','')[:185])
        elif r.content.startswith(b'%PDF'):result['pdf']=True
    except Exception as e:result['err']=type(e).__name__
    dest.write_text(json.dumps(result,ensure_ascii=False),encoding='utf8')
    print(k,result.get('status','-'),str(result.get('title',''))[:30],flush=True)
def group(items):
    for item in items:
        inspect(item);time.sleep(.45)
if __name__=='__main__':
    batches=defaultdict(list)
    for t in candidates():batches[urlsplit(t[1]).netloc].append(t)
    with cf.ThreadPoolExecutor(12) as pp:list(pp.map(group,batches.values()))
