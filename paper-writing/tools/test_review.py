"""Offline end-to-end checks. A temporary, isolated profile prevents modifying the user's review."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import csv, io, json
root=Path(__file__).resolve().parents[1]
rows=[json.loads(line) for line in (root/'data/materials.jsonl').read_text(encoding='utf8').splitlines()]
doc=(root/'论文写作经验评审.html').as_uri()
with (root/'data/论文写作经验候选.csv').open(encoding='utf-8-sig') as f:
    assert [r['编号'] for r in csv.DictReader(f)]==[r['id'] for r in rows]
assert len(rows)==len({r['id'] for r in rows})==len({r['url'] for r in rows})
assert all(r['review']=='待判断' and not r['notes'] and r['url'].startswith(('http:','https:')) for r in rows)
with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome',headless=True)
    page=browser.new_page(viewport={'width':1320,'height':810},accept_downloads=True)
    page.set_default_timeout(4500)
    errors=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.goto(doc)
    assert page.locator('.row').count()==len(rows)
    for field in ['lang','channel','access','form','scope','metric']:
        page.select_option('#'+field,'中文' if field=='lang' else rows[0][field])
        assert page.locator('.row').count()==sum(r[field]==('中文' if field=='lang' else rows[0][field]) for r in rows)
        page.click('#clear')
    page.select_option('#scope','整篇写作')
    page.select_option('#access','有正文线索')
    print('full task + text',page.locator('.row').count())
    page.click('#clear')
    page.click('#quick')
    assert page.locator('.row').count()==126
    page.select_option('#lang','中文')
    assert page.locator('.row').count()==43
    page.click('#clear')
    page.fill('#q','陈耀')
    assert page.locator('.row').count()==1
    page.fill('#note','试用备注，甲\n乙 "123"')
    page.click('[data-tag="保留"]')
    assert page.locator('#state').inner_text()=='保留'
    page.reload()
    assert page.locator('#note').input_value().endswith('"123"')
    page.click('[data-tab="保留"]')
    with page.expect_download() as dl:page.click('#export')
    with open(dl.value.path(),encoding='utf-8-sig',newline='') as f:out=list(csv.DictReader(f))
    assert len(out)==1 and out[0]['人工判断']=='保留' and out[0]['人工备注']=='试用备注，甲\n乙 "123"'
    with page.expect_download() as dl:page.click('#backup')
    fresh=browser.new_page()
    fresh.goto(doc)
    fresh.set_input_files('#file',dl.value.path())
    fresh.wait_for_function("document.querySelector('#state').innerText=='保留'")
    assert fresh.locator('#note').input_value()==out[0]['人工备注']
    fresh.close()
    page.click('#clear')
    page.select_option('#metric','播放')
    page.select_option('#order','low')
    assert "播放 170" in page.locator('#meta').inner_text()
    page.click('#blind')
    assert '播放' not in page.locator('#meta').inner_text()
    assert page.locator('.count').first.inner_text()==''
    page.click('#blind')
    page.click('#clear')
    page.click('#jump')
    page.click('[data-tag="待核实"]')
    assert '待核实' in page.locator('#state').inner_text()
    page.click('[data-tab="待判断"]')
    page.click('[data-tag="不收录"]')
    assert page.locator('.row').count()==len(rows)-3
    page.click('#clear')
    page.fill('#q','2DA47411')
    assert page.locator('#alt').get_attribute('href').endswith('papers2/')
    for x,y in [(1440,900),(1024,690),(390,844),(350,700)]:
        page.set_viewport_size({'width':x,'height':y})
        page.click('#clear')
        page.locator('.row').nth(1).click()
        assert page.evaluate('document.body.scrollWidth')<=x+1,(x,page.evaluate('document.body.scrollWidth'))
        assert page.locator('#visit').get_attribute('href')==rows[1]['url']
    assert not errors, errors
    print(len(rows),'records. UI, source links, filters, notes, blind mode, persistence, backup, restore, CSV, desktop and mobile layouts OK')
    browser.close()
