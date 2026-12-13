"""Save the cited public pages locally, keeping raw bytes and a script-free reading copy."""
import argparse
import csv
import hashlib
import html
import io
import re
import unicodedata
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import urljoin, urlsplit

import requests
from bs4 import BeautifulSoup, Comment

BASE = Path(__file__).resolve().parent
LOCAL = BASE / "local"
PAGES = {
    "W2": "main", "W3": "article", "W4": "main", "W12": "article", "W9": ".content--main",
    "W6": ".post-full-content", "WL1": "[itemprop=articleBody]", "WL2": "#article-body",
    "P1": "main", "P6": "#blog_article", "P10": ".t_fsz", "P9": "main", "L1": "body",
    "S2": "body", "S5": ".gem-c-govspeak", "S6": ".st-body", "S4": "main",
    "S9": ".resource-single__content", "S11": "main", "S7": ".article--content",
    "SL1": "#article-body", "SL2": "#article-body",
}
KEEP = set("h1 h2 h3 h4 h5 h6 p ul ol li dl dt dd br blockquote table caption thead tbody tr th td pre code a b i strong em figure figcaption hr section article div sub sup details summary".split())
STYLE = """body{max-width:800px;padding:1.5rem;margin:auto;color:#17332e;font:17px/1.75 system-ui,sans-serif;overflow-wrap:anywhere}
h1,h2,h3{line-height:1.35} a{color:#0d654e} header,small{color:#526b65} header{border-bottom:1px solid #adccc2;margin-bottom:1em}
table,pre{display:block;overflow:auto}td,th{padding:.4em;border:1px solid #ddd} blockquote{margin:1em;padding-left:1em;border-left:3px solid #86b9aa}"""

def page(title, body):
    return ('<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
            '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'">'
            '<title>'+html.escape(title)+'</title><style>'+STYLE+'</style></head><body>'+body+'</body></html>\n')


def clean(raw, key, url):
    doc = BeautifulSoup(raw, "lxml", from_encoding={"P6":"gb18030", "P10":"gb18030", "L1":"windows-1252"}.get(key))
    if doc.title and re.search(r"just a moment|access denied|captcha|please verify", doc.title.get_text(), re.I):
        raise ValueError("访问验证页")
    node = doc.select_one(PAGES.get(key, "article"))
    if node is None:
        raise ValueError("页面结构有变化，需人工复核")
    for el in node.select("script,style,link,svg,math,iframe,object,form,button,noscript,nav,footer,template,.comments"):
        el.decompose()
    for c in node.find_all(string=lambda x: isinstance(x, Comment)):
        c.extract()
    for el in node.find_all(True):
        href = el.get("href") if el.name == "a" else None
        el.attrs = {}
        if href:
            dest = urljoin(url, href)
            if urlsplit(dest).scheme in ("https","http"):
                el["href"] = dest
                el["rel"] = "noreferrer"
        if el.name not in KEEP:
            el.unwrap()
    if len(node.get_text(" ", strip=True)) < 750:
        raise ValueError("未取得足够的正文")
    return node.decode_contents()


def digest(blob):
    return hashlib.sha256(blob).hexdigest()


def text_digest(article):
    text = BeautifulSoup(article, "lxml").get_text(" ", strip=True)
    return digest(" ".join(unicodedata.normalize("NFC", text).split()).encode())


def fetch(row):
    key, url, expected = row["方法"], row["下载地址"], row["SHA256"]
    ext = row["文件类型"]
    path = LOCAL / "originals" / (key+"."+ext)
    try:
        if path.is_file():
            raw = path.read_bytes()
        elif row["公开副本"] and ext == "pdf":
            raw = (BASE / row["公开副本"]).read_bytes()
        else:
            r = requests.get(url, headers={"User-Agent":"VisionTree/0.2 (public reading archive; +https://github.com/dsaj4/vision_experience)"}, timeout=(8, 30))
            r.raise_for_status()
            raw = r.content
        if ext == "pdf":
            if not raw.startswith(b"%PDF") or b"%%EOF" not in raw[-4096:]:
                raise ValueError("文件不是完整 PDF")
            link = "originals/"+path.name
        else:
            article = clean(raw, key, url)
            title = key+" · "+row["原题"]
            heading = '<header><h1>'+html.escape(title)+'</h1><p>'+html.escape(row["署名"])+' · <a href="'+html.escape(row["原文链接"])+'">访问原文</a></p></header>'
            link = "read/"+key+".html"
            (LOCAL/link).write_bytes(page(title,heading+article).encode())
        if not path.exists():
            path.write_bytes(raw)
        status = "与采集时一致"
        if digest(raw) != expected:
            if ext == "pdf":
                status = "PDF 与存档不同，请核对版本"
            elif text_digest(article) == row["阅读版文本SHA256"]:
                status = "网页文件有变化，阅读版文字一致"
            else:
                status = "阅读版文字有变化，请回查原文"
        return link, status, digest(raw)
    except (requests.RequestException, ValueError, OSError) as exc:
        return "", "未保存，"+str(exc)[:140], ""


def main():
    parser = argparse.ArgumentParser(description="下载本批方法对应的原文。已有本地原件会直接复用。")
    parser.add_argument("keys", nargs="*", type=str.upper, help="例如 W2 S2，不填则处理全部")
    args = parser.parse_args()
    with (BASE/"原文索引.csv").open(encoding="utf-8-sig",newline="") as f:
        rows = list(csv.DictReader(f))
    unknown = set(args.keys) - {r["方法"] for r in rows}
    if unknown:
        parser.error("未知编号 "+", ".join(sorted(unknown)))
    for name in ["originals","read"]:
        (LOCAL/name).mkdir(parents=True, exist_ok=True)
    selected = [r for r in rows if not args.keys or r["方法"] in args.keys or
                (LOCAL/"originals"/(r["方法"]+"."+r["文件类型"])).is_file()]
    with ThreadPoolExecutor(max_workers=4) as pool:
        results = list(pool.map(fetch, selected))
    body = '<h1>原文阅读目录</h1><p>点文章标题打开本地正文或 PDF。网页阅读版不运行脚本，不加载外部图片或视频。下载的原始文件在 originals 文件夹中。</p>'
    stats = io.StringIO(newline="")
    writer = csv.writer(stats)
    writer.writerow(["方法","本次状态","本地文件","本地 SHA256"])
    last = None
    failed = 0
    for r, (link, status, sha) in zip(selected, results):
        k = r["方法"]
        if last != r["场景"]:
            last = r["场景"]
            body += "<h2>"+html.escape(last)+"</h2>"
        title = html.escape(r["原题"])
        online = html.escape(r["原文链接"])
        if not link:
            failed += 1
        writer.writerow([k,status,link,sha])
        body += f'<p><b>{k}</b>　<a href="{link or online}">{title}</a><br><small>{html.escape(r["署名"])} · {html.escape(status)} · <a href="{online}">原站</a></small></p>'
        print(k,status)
    (LOCAL/"index.html").write_bytes(page("原文阅读目录",body).encode())
    (LOCAL/"status.csv").write_bytes(stats.getvalue().encode("utf-8-sig"))
    print(f"本地可读 {len(selected)-failed} 份，未保存 {failed} 份")
    if failed:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
