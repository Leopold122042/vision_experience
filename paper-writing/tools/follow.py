"""Look up direct answers and comments, repository READMEs and cited works."""
from collect import *
def R(key):
    p=CACHE/(key+'.json');return json.loads(p.read_text(encoding='utf8')) if p.exists() else {}
def follow(name):
    if name=='answers':
        ids='5277 45427 5553 43888 98306 209400 30272 192061 142249 32118 112322 215507 2541 213171 75559 193340 122157 197968 27408 55756 147652 220315 76843 111399'.split()
        for n in range(0,len(ids),6):
            data=fetch('ans'+str(n),'https://api.stackexchange.com/2.3/questions/'+';'.join(ids[n:n+6])+'/answers',{'site':'academia','filter':'withbody','pagesize':100,'sort':'votes','order':'desc'})
            time.sleep(1+(data or {}).get('backoff',0))
    if name=='comments':
        for id in '6989806 817997 19833483 30504663 41529590 31081568 40291448 24704495'.split():
            fetch('thread'+id,'https://hn.algolia.com/api/v1/items/'+id);time.sleep(.5)
    if name=='refs':
        for k,doi in enumerate(['10.1371/journal.pcbi.1005619','10.1371/journal.pcbi.1003453','10.1002/adma.200400767']):
            w=fetch('seed'+str(k),'https://api.openalex.org/works/https://doi.org/'+doi)
            if not w:continue
            ids='|'.join(x.split('/')[-1] for x in w.get('referenced_works',[])[:45])
            if ids:fetch('ref'+str(k),'https://api.openalex.org/works',{'filter':'ids.openalex:'+ids,'per_page':50})
            fetch('citing'+str(k),'https://api.openalex.org/works',{'filter':'cites:'+w['id'].split('/')[-1],'per_page':80})
            time.sleep(1)
    if name=='code':
        repos={r['full_name']:r for i in range(7) for r in R('gh'+str(i)).get('items',[])}
        for i,id in enumerate('timueh/how-to-write-a-paper JieyingJiao/Writing-Style-Tips CapraLab/lab-manuscript-template lukereding/writing_tips pyChengZi/AcademicWriting cooelf/PaperWritingTips minghchen/cs_research_guide liangliangzhuang/Research_writing_tips Uehwan/how-to-write-research-papers IDEA-NTHU-Taiwan/research_paper_writing_tips vinhphunguyen/how-to-write-a-paper leissa/scientific_writing rameshbalan/write_paper annascanu/Paper_Example sergiorico/Writing-Tips CP-bee-git/science-cn-journal wovenarchbridge/ly-academic-paper-editor'.split()):
            if id in repos:
                fetch('repo'+str(i),'https://raw.githubusercontent.com/'+id+'/'+repos[id]['default_branch']+'/README.md',kind='text');time.sleep(.4)
    if name=='rssmore':
        for k,url in enumerate(['https://thesiswhisperer.com/sitemap-1.xml','https://thesiswhisperer.com/sitemap-2.xml','https://thesiswhisperer.com/sitemap-3.xml']):
            fetch('extra'+str(k),url,kind='sitemap')
if __name__=='__main__':
    with cf.ThreadPoolExecutor(5) as p:list(p.map(follow,['answers','comments','refs','code','rssmore']))
