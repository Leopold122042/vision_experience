"""Freeze this one discovery run. Candidate positions require the original API replies."""
from publications import *
from itertools import zip_longest
import os
if os.environ.get('PAPER_FREEZE_1212')!='original':
    raise SystemExit('Snapshot-only step. Do not reuse human annotations with a refreshed search ranking.')
base=ROOT/'data';base.mkdir(exist_ok=True)
lang=['中文','英文']
def dump(n,obj):
    (base/n).write_text(json.dumps(obj,ensure_ascii=False,indent=2),encoding='utf-8')
steps=[]
evidence=[]
data=[]
for j in rows:
    ID=j['id'];raw=j['trace'].split(' → ')[-1]
    j['platform']=clean(j['platform'])
    if j['platform'].lower()=='plos computational biology':j['platform']='PLOS Computational Biology'
    if j['platform']=='Crossref':j['platform']='Crossref 题录'
    if j['platform']=='OpenAlex':j['platform']='OpenAlex 题录'
    if j['platform']=='PubMed Central':j['platform']='PMC'
    if j['platform']=='Academia Stack Exchange':
        j['detail']=j['detail'].split('。')[1]+'。'
    if j['trace']=='fixed_1':j.update(check='原页有正文',detail='出版商网页已通过网页检索打开。')
    if j['trace']=='video4_0':
        j.update(author='Andy Stapleton',date='2026-09-30',count=15890,observed='15890',metric='播放',detail='YouTube 索引显示的播放快照，未观看全片。')
    if j['trace']=='chpress3_9':j['author']='黄易鼎等多位留学生'
    if j['trace']=='zhbook1_4':j.update(author='陈新仁、黄燕、张文忠等',date='2022-10-01',alt='https://www.tup.com.cn/booksCenter/book_09523901.html')
    if j['trace']=='author3_0':j.update(author='梁福军',date='2024-03-01',alt='https://www.tup.com.cn/booksCenter/book_10369601.html')
    if j['trace']=='author3_8':j.update(author='梁福军',date='2014-09-01',alt='https://www.tup.com.cn/booksCenter/book_06075102.html')
    if j['trace'].startswith('cr6 / 10.32873/unmc.dc.gmerj.5.2.008'):j.update(author='Yuqian Tian、Ivy N. Haskins',alt='https://digitalcommons.unmc.edu/gmerj/vol5/iss2/8/')
    if raw=='site0_1280':j.update(prompt='从学位论文中辨认适合单独成文的部分。',scope='整篇写作',form='改写流程')
    if raw=='site0_1365':j.update(prompt='如何把会议稿改为期刊论文。',scope='整篇写作',form='改写流程')
    if j['trace'].startswith('cr3') and j['author']=='署名待核':
        text=R('check_doi_'+ID,{}).get('author','')
        if text:j['author']=clean(re.sub('<sup>.*?</sup>','',text))
    if j["id"]=="A555E240":continue
    if j['channel']==J:
        j['channel']='学术文献'
        ver=R('check_doi_'+ID,{})
        meta=R('check_alt_'+ID,{})
        # Do not infer access to full text from HTTP status alone.
        title=ver.get('title','')
        if ver.get('status')==200 and ver.get('chars',0)>700 and not re.search('checking your browser|^OpenAlex$|access denied|^Redirecting|captcha|Forbidden',title,re.I):
            j['check']='出版页面'
            if ('plos.org' in j['url'] or 'pmc.ncbi' in j['url'] or 'xiahepublishing' in ver.get('final','')) and ver.get('chars',0)>3300:j['check']='原页有正文'
        if j['url'].startswith('https://openalex.org'):j['check']='论文题录'
        if 'mrp.' in j['url'] and ver.get('final','').startswith('https://www.xiahepublishing.com/'):
            j['alt']=ver['final']
        if not j['alt'] and j['url'].startswith('https://doi.org/'):j['alt']='https://api.crossref.org/works/'+j['url'][16:]
        if ID=='C8913D1D':
            j['alt']='https://www.gmwgroup.harvard.edu/publications/whitesides-group-writing-paper'
            j['detail']='备用入口指向哈佛大学课题组页面，含 PDF 链接。DOI 10.1002/adma.200400767'
        if ID=='F2624942':j['alt']='https://scholars.duke.edu/publication/881487'
        if ID=='87C77A1F':j.update(channel=P,check='书目记录',form='叙事结构')
        if j['id']=='FA1EA0F1':j.update(channel=P,check='书目记录',form='图书手册')
        doc=find(r'articles/(PMC\d+)',j['url'])
        if ID=='4EC1433B':doc='PMC12459795'
        heads=R('headings_'+doc,[]) if doc else []
        if len(heads)>1:
            j['check']='开放全文分节'
            j['detail']+=' 正文定位：'+' → '.join(h[:70] for h in heads[:2])+(' …' if len(heads)>2 else '')
        if j['id']=='8C542186':j['prompt']='检查作者如何从固定日程、提纲、初稿一直推进到修订。'
        if ID=='2B340507':j['lang']='英题 / 俄文页'
        if ID=='51402FC9':j['lang']='英题 / 日文页'
        if j['trace'].startswith('cr3 / 10.14218'):j['platform']='医学研究与发表'
        if j['trace'].startswith('ref0 / W96664533'):j['scope']='范围待核'
        if j['check']=='论文题录' and not j['alt'] and j['url'].startswith('https://pubmed'):j['detail']+=' 请在 PubMed 查看全文按钮。'
    if ID=='99742826':
        j['alt']='https://press.uchicago.edu/ucp/books/book/chicago/W/bo26985005.html'
        j['detail']='备用入口为芝加哥大学出版社第 2 版页面，与首版分开看。'
    j['access']={'原页有正文':'有正文线索','回答正文':'有正文线索','README 文本':'有正文线索','开放全文分节':'有正文线索','PDF 可达':'有正文线索','出版社前言':'有正文线索','仅索引片段':'仅索引片段','单集简介':'影音入口','视频页简介':'影音入口','讲座入口':'影音入口'}.get(j['check'],'题录或出版页')
    if j in pub:doc=R('check_doi_'+ID,{})
    elif j['route'] in [W,'站点地图','RSS / Atom']:doc=R('check_'+raw,{})
    else:doc={}
    if j['route']=='Stack Exchange API':j['detail']='原问题下的具体回答。点击备用入口查看整个讨论和不同答主。'
    if doc:
        step=dict(id=ID,trace=j['trace'],http=doc.get('status') or doc.get('err',''),checked=doc['time'],status=j['check'])
        if j in pub and R('check_alt_'+ID,{}).get('url')==j['alt']:step['alt_http']=R('check_alt_'+ID,{}).get('status')
        steps.append(step)
    data.append(j)
# Channel rotation, no quality scores. Surface contrasting forms before repeating.
order={'D793F26B':0,'602F85E4':1,'F43538C0':2,'98998F5D':3,'7AD825AF':4,'D68B1428':5,'2DA47411':6,'C5C44F91':7,'38F8C58C':8,'8B1815CC':9,'DCA3D37C':10,'0B754AC2':11,'B565681C':12,'C8913D1D':13,'99742826':14,'8C542186':15}
mixed=sorted((r for r in data if r['id'] in order),key=lambda j:order[j['id']])
buckets=collections.defaultdict(list)
for r in sorted(data,key=lambda r:(r['scope']!='整篇写作',r['access']=='仅索引片段',r['id'])):
    if r['id'] not in order:buckets[r['channel']].append(r)
mixed+=[j for group_ in zip_longest(*buckets.values()) for j in group_ if j]
assert len(data)==len(mixed)==len(set(x['id'] for x in data))
for j in mixed:
    assert j['check'] and j['form'] and j['url'] and j['title'] and j['prompt']
    assert not j['alt'] or j['alt'].startswith('https://') or j['alt'].startswith('http://')
    assert 'PMC' in j['url'] or not 'pmc.ncbi' in j['url']
    j.update(review='待判断',notes='')
columns=dict(id='编号',review='人工判断',notes='人工备注',title='原题',author='作者或账号',platform='来源',url='原始入口',alt='备用或关联入口',channel='渠道',lang='题名语言',scope='任务范围线索',form='结构线索',prompt='阅读时可关注',metric='指标口径',observed='页面数字',count='指标数值',date='材料日期或年份',access='入口类型',check='已取得内容',detail='补充说明',route='获取方式',trace='检索记录',asof='采集日')
def csvout(name,table,labels):
    def safe(v):
        t=str(v)
        return ("'"+t) if t.startswith(('=','+','-','@','\t','\r')) else t
    with (base/name).open('w',newline='',encoding='utf-8-sig') as out:
        writer=csv.writer(out);writer.writerow(labels.values())
        for row in table:writer.writerow([safe(row.get(k,'')) for k in labels])
csvout('论文写作经验候选.csv',mixed,columns)
(base/'materials.jsonl').write_text(''.join(json.dumps(r,ensure_ascii=False)+'\n' for r in mixed),encoding='utf8')
dump('fields.json',columns)
for file in sorted(CACHE.glob('*.log')):
    record=json.loads(file.read_text(encoding='utf8'))
    if record['id'] not in ['seed3','ref3','citing3']:evidence.append({k:v for k,v in record.items() if k!='final'})
dump('requests.json',evidence)
csvout('入口核查.csv',steps,dict(id='编号',trace='检索记录',http='脚本初次或复核HTTP结果',checked='核查时间',status='最终证据状态',alt_http='关联入口HTTP'))
print(len(mixed))
for f in ['channel','access','route','check','metric','lang','scope']:print(f,collections.Counter(x[f] for x in mixed))
print('forms',len({j['form'] for j in mixed}), 'requests',len(evidence))
