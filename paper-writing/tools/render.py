"""Build the portable reviewer from the fixed, human-checkable catalogue, no network needed."""
from pathlib import Path
import json
ROOT=Path(__file__).resolve().parents[1]
data=[json.loads(s) for s in (ROOT/'data/materials.jsonl').read_text(encoding='utf8').splitlines() if s]
headers=json.loads((ROOT/'data/fields.json').read_text(encoding='utf8'))
template=(ROOT/'tools/reviewer.template.html').read_text(encoding='utf8')
pack=json.dumps([data,headers],ensure_ascii=False,separators=(',',':')).replace('<','\\u003c').replace('>','\\u003e')
(ROOT/'论文写作经验评审.html').write_text(template.replace('__CATALOG__',pack),encoding='utf-8')
