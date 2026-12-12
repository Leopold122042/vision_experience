"""Save section headings only, when Europe PMC exposes an OA XML record."""
from collect import *
import sys
def getheadings(pmc):
    destination=CACHE/('headings_'+pmc+'.json')
    if destination.exists():return
    u='https://www.ebi.ac.uk/europepmc/webservices/rest/'+pmc+'/fullTextXML'
    rec={'url':u,'time':stamp(),'id':'headings_'+pmc}
    try:
        r=requests.get(u,timeout=(5,10))
        rec['status']=r.status_code
        if r.ok:
            soup=BeautifulSoup(r.content,'xml')
            headings=[n.get_text(' ',strip=True) for n in soup.select("body > sec > title")]
            destination.write_text(json.dumps(headings,ensure_ascii=False),encoding='utf8')
            rec['size']=len(headings)
    except Exception as err:rec['error']=type(err).__name__
    (CACHE/('headings_'+pmc+'.log')).write_text(json.dumps(rec,ensure_ascii=False),encoding='utf8')
    print(pmc,rec.get('status'),rec.get('size'),flush=True)
    time.sleep(.4)
if __name__=='__main__':
    for pmc in sys.argv[1:]:getheadings(pmc)
