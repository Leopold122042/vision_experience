"""Process papers by identifiers, recording both search and citation paths."""
from assemble import *
seen_doi=set();seen_pub=set();pub=[]
def remember(ref,search,title,a,year,doi,source,pmid='',pmc='',metric='',value='',oa='',lang=E,state='论文题录',hint=''):
    doi=re.sub(r'^https?://(dx\.)?doi.org/','',str(doi or '').strip(),flags=re.I).strip()
    pmid=str(pmid or '').split('/')[-1]
    doi_key=doi.lower()
    if (doi_key and doi_key in seen_doi) or (pmid and pmid in seen_pub):return
    if year and int(str(year)[:4])>2026:return
    if doi_key:seen_doi.add(doi_key)
    if pmid:seen_pub.add(pmid)
    title=clean(BeautifulSoup(title,'html.parser').get_text(' ',strip=True))
    doiurl='https://doi.org/'+doi if doi else ''
    pmurl='https://pubmed.ncbi.nlm.nih.gov/'+pmid+'/' if pmid else ''
    if pmc and pmc.isdigit():pmc='PMC'+pmc
    full='https://pmc.ncbi.nlm.nih.gov/articles/'+pmc+'/' if pmc else ''
    if doi_key.startswith('10.1371/journal.pcbi.'):full='https://journals.plos.org/ploscompbiol/article?id='+doi_key
    url=full or doiurl or pmurl or oa
    alt=next((u for u in [pmurl,doiurl,oa] if u and u!=url),'')
    form='写作指南';scope='W';prompt='核对作者给出的写作顺序、例子和适用学科。'
    patterns=[
        ('step|steps|algorithm|practical steps|procedure|process|十五步','步骤流程','看各阶段的先后顺序、输入和产物。'),
        ('checklist|mistakes|error|误区|禁忌','检查清单','留意检查项对应哪个阶段，以及怎样修正问题。'),
        ('rules|tips|principles|recommendation|要点|实用技巧','原则清单','看哪些建议可直接实施，哪些属于学科习惯。'),
        ('collaborat|multi-author','协作流程','检查作者间的写作分工和反馈安排。'),
        ('structure and organization|standard format|格式','章节结构','区分论文最终呈现的结构和实际起稿次序。'),
        ('experiences|journey','个人复盘','寻找文中具体的试错过程。')]
    for rx,v,note in patterns:
        if re.search(rx,title,re.I):form,prompt=v,note
    if re.search('the methods section|result section|introduction section|response to|revising|revised manuscript|审稿人|讨论|开篇|用词|格式要点|工具应用|revisions|title,|reply to|the art of the abstract',title,re.I):
        scope='A'
    if re.search('scientific writing$|science of scientific writing|^How to Write a Research Paper[.?]?$|^Writing a Scientific Paper[.?]?$|^How to write a paper$',title,re.I):
        scope='U'
    if hint:form,scope,prompt=hint
    source=source or ('Crossref' if 'Crossref' in search else 'OpenAlex')
    by='、'.join(a[:3])+(' 等' if len(a)>3 else '')
    extra='DOI '+doi if doi else 'PMID '+pmid if pmid else 'OpenAlex 题录'
    if lang==E:extra+='。英文题名，正文语言以原件为准。'
    if full and 'plos.org' in full:state='期刊原文入口'
    before=len(rows)
    add(ref,J,source,lang,title,by,url,str(year),form,scope,prompt,metric,value,state,search,ref,alt,extra)
    if len(rows)>before:pub.append(rows[-1])
def oa_record(k,n,work,route):
    links=(work.get("ids") or {})
    note={'seed0':('原则清单','W','比较第 7 条结果论证、第 9 条提纲和第 10 条反馈。'),
    'seed1':('原则清单','W','把十条写作规则与另一篇 PLOS 结构规则区分开。'),
    'seed2':('提纲模板','W','找课题组如何借助提纲、图表和反馈迭代成稿。'),
    'oa0_2':('问题清单','W','核对作者如何使用 Kipling 的问题组织论文。'),
    'oa4_31':('步骤流程','W','核对质性研究的写作路径，与实验类论文分开比较。'),
    'citing2_3':('步骤流程','W','初次写论文时如何建立节奏、搭起提纲、进入初稿。'),
    'ref0_5':('叙事结构','W','从参考文献反查的专著，留意怎样把科学证据组织成故事。')}.get(k if n is None else k+'_'+str(n))
    loc=work.get('primary_location') or {}; source=(loc.get('source') or {}).get('display_name')
    pmid=links.get('pmid','');pmcid=links.get('pmcid','').strip('/').split('/')[-1] if links.get('pmcid') else ''
    authors=[e['author']['display_name'] for e in work.get('authorships',[]) if e.get('author',{}).get('display_name')]
    remember(k+' / '+work['id'].split('/')[-1],route,work['title'],authors,work['publication_year'],work.get('doi'),source,pmid,pmcid,'OpenAlex 被引',work['cited_by_count'],work['id'],hint=note)
for i in range(3):oa_record('seed'+str(i),None,R('seed'+str(i)),'OpenAlex 标识符回查')
for k,ns in {'ref0':[2,5,10],'citing0':[1,4,6,8,19,20,23],'citing1':[4,14,19,20,21],'citing2':[3,16,19,20]}.items():
    for n in ns:oa_record(k,n,R(k)['results'][n],'OpenAlex 引文追踪')
for k,ns in {'pmc0':[5,9],'pmc2':[2]}.items():
    for n in ns:
        t=R(k)['resultList']['result'][n]
        remember(k+' / '+str(t['id']),'Europe PMC 检索',t['title'],[a.get('fullName','') for a in t.get('authorList',{}).get('author',[])],t['pubYear'],t.get('doi'),t['journalInfo']['journal']['title'],t['id'],t.get('pmcid',''),'Europe PMC 被引',t.get('citedByCount',''),state='题录及摘要' if t.get('abstractText') else '论文题录')
for k,ns in {'pub0meta0':[0,1,2,3,4,5,7,9,11,13,15,16,24],'pub0meta40':[0,1,2,3,5,6,8,14,29],'pub1meta0':[0,2,3,4,5,6]}.items():
    meta=R(k)['result']
    for i in ns:
        p=meta[meta['uids'][i]];ids={j['idtype']:j['value'] for j in p['articleids']}
        remember(k+' / '+p['uid'],'PubMed E-utilities',p['title'],[x['name'] for x in p['authors'] if x['authtype']=='Author'],p['pubdate'][:4],ids.get('doi',''),p['fulljournalname'],p['uid'],ids.get('pmc',''))
for k,ns in {'oa0':[0,2,23,27,31],'oa1':[0,1,2,5,10,31],'oa2':[1,7,11,14,28],'oa3':[0,9,10,11],'oa4':[1,9,26,29,31],'oa7':[0,1,2,3,4,17,21,27,28],'oa8':[5,6,11]}.items():
    for n in ns:oa_record(k,n,R(k)['results'][n],'OpenAlex 题名检索')
for k,ns in {'cr3':[0,1,2,3,6,7,8,13,18,19,20,24,25],'cr4':[1],'cr0':[18],'cr6':[47]}.items():
    for n in ns:
        rec=R(k)['message']['items'][n]
        authors=[(a.get('family','')+a.get('given','') if k in ('cr3','cr4') else a.get('given','')+' '+a.get('family','')).strip() or a.get('name','') for a in rec.get('author',[])]
        remember(k+' / '+rec['DOI'],'Crossref 元数据',rec['title'][0],authors,str(rec['published']['date-parts'][0][0]),rec['DOI'],(rec.get('container-title') or ['Crossref'])[0],metric='Crossref 被引',value=rec.get('is-referenced-by-count',''),lang=Z if k in ['cr3','cr4'] else E)
if __name__=='__main__':
    print(len(rows),len(pub))
    # Direct DOI, publisher or catalogue landing pages. Access status is distinct from quality.
    from collections import defaultdict
    batches=defaultdict(list)
    for j in pub:
        batches[urlsplit(j['url']).netloc if 'doi.org' not in j['url'] else 'doi'].append(('doi_'+j['id'],j['url'],j['title']))
    with cf.ThreadPoolExecutor(5) as pool:list(pool.map(group,batches.values()))
