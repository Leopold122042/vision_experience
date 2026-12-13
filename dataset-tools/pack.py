"""Create a unified, lightweight handoff without modifying the paper dataset."""
import argparse
import csv
import hashlib
import io
import json
import re
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parent.parent
SCENARIOS = [
    ("W", "网站开发", "website-development"),
    ("P", "论文写作", "paper-writing"),
    ("S", "汇报 PPT", "presentation"),
]
REVIEW = "docs/网站与汇报-人工复核.md"
INDEX = "方法总索引.csv"
ARCHIVE = "vision-experience-0.2.zip"
DATA = "handoff/dataset.json"
EXAMPLES = ("W2", "P2", "S2")

def read(path):
    return path.read_text(encoding="utf-8-sig").strip()

def rel(path):
    return path.relative_to(ROOT).as_posix()

def collect():
    index = []
    paths = [REVIEW, "dataset-tools/README.md", "dataset-tools/网页检索.csv", "dataset-tools/检索记录.csv",
             "handoff/README.md", "handoff/read.py", "sources/README.md", "sources/原文索引.csv",
             "sources/download.py", "sources/requirements.txt"]
    with (ROOT/"sources/原文索引.csv").open(encoding="utf-8-sig", newline="") as f:
        entries = list(csv.DictReader(f))
        sources = {row["方法"]: row for row in entries}
        assert len(entries) == len(sources)
    paths.extend("sources/"+s["公开副本"] for s in sources.values() if s["公开副本"])
    guide = ["# VisionTree · 三个完整任务的方法集", "",
             "解压后打开下方对应的 HTML，或在相应目录中双击阅读页。每页都能离线比较和复制一张方法卡。想看出处，请打开[原文目录](sources/README.md)。", ""]
    for x, name, directory in SCENARIOS:
        base = ROOT/directory/"dataset"
        task = base/f"任务-{x}.md"
        paper = x == "P"
        page, = base.glob("*.html")
        method_key = "首批方法" if paper else "方法编号"
        with (base/"材料筛选.csv").open(encoding="utf-8-sig", newline="") as f:
            selected = [r for r in csv.DictReader(f) if r[method_key]]
            entries = {r[method_key]:r for r in selected}
            assert len(entries) == len(selected), f"{x} 有重复方法编号"
        keys = list(dict.fromkeys(re.findall(r"\]\(methods/([A-Z]+\d+)\.md\)", read(base/"README.md"))))
        assert set(keys) == set(entries) == {p.stem for p in (base/"methods").glob("*.md")}
        for key in keys:
            path = base/"methods"/(key+".md")
            r, raw = entries[key], read(path)
            title, lead, ref, body = raw.split("\n\n",3)
            assert r["材料ID"] in ref and title.startswith("# "+key+" · ")
            complete = (r["建议用途"] == "整稿候选") if paper else (r["去向"] == "完整入选")
            index.append({
                "任务":x,"场景":name,"方法编号":key,"范围":"完整" if complete else "局部",
                "方法名称":title.split(" · ",1)[1],"适用情形":lead.removeprefix("> "),
                "结构":body.split("**",2)[1].rstrip("。"),
                "主分":r["主分/10" if paper else "主分"],"局部另计":r["局部加分（独立）" if paper else "局部另计"],
                "任务文件":rel(task),"方法文件":rel(path),"材料ID":r["材料ID"],
                "原文":ref.split("](",1)[1].rsplit(")",1)[0]})
        full = sum(t["范围"]=="完整" and t["任务"]==x for t in index)
        guide.append(f"- [{name}阅读页]({rel(page)})　·　[方法目录]({rel(base)}/README.md)　·　{full} 套完整方法和 {len(keys)-full} 项局部补充")
        paths.extend(rel(p) for p in [task, base/"README.md", base/"使用说明.md", base/"材料筛选.csv", page])
        paths.extend(rel(p) for p in sorted((base/"methods").glob("*.md")))
    assert len(set(r["方法编号"] for r in index)) == len(index)
    assert set(sources) == {r["方法编号"] for r in index}
    for row in index:
        origin = sources[row["方法编号"]]
        assert (row["材料ID"],row["原文"]) == (origin["材料ID"],origin["原文链接"])
    guide.extend(["",f"[对接说明](handoff/README.md)　·　[程序用数据]({DATA})　·　[一张卡示例](handoff/examples/S2.md)",
                  "",f"[总索引]({INDEX})含 {len(index)} 张卡的相对路径、适用情形和出处。文件路径以解压目录为起点。用“范围”列判断是否为完整方法。",
                  "",f"[网站与汇报的人工复核]({REVIEW})　·　[两个新增场景的采集记录](dataset-tools/README.md)",
                  "", "三个任务都是供团队试用的例子，还没有用真实项目验证效果。局部加分单列。"])
    return index, paths, "\n".join(guide)+"\n"

def parse_task(row):
    raw = read(ROOT/row["任务文件"]).split("**当前选择**", 1)[0].strip()
    fields = dict(re.findall(r"^\*\*(.+?)\*\*　(.+)$", raw, re.M))
    return {
        "id": row["任务"], "name": row["场景"],
        "situation": re.search(r"^> (.+)$", raw, re.M)[1],
        "context": fields["任务性质"], "materials": fields["可用材料"],
        "acceptance": fields["交付标准"],
    }, raw


def parse_card(row):
    raw = read(ROOT/row["方法文件"])
    _, _, ref, body = raw.split("\n\n", 3)
    match = re.fullmatch(
        r"\*\*来源\*\*　(.+?) · \[([^\]]+)\]\((https?://.+?)\)(?: · (.+?))?　·　"
        r"材料 \x60([A-F0-9]{8})\x60　·　核对日期 (\d{4}-\d{2}-\d{2})", ref)
    if not match:
        raise ValueError(f"来源无法解析 {row['方法文件']}")
    credit, title, url, venue, sid, date = match.groups()
    assert url == row["原文"] and sid == row["材料ID"]
    x = row["任务"]
    assert re.findall(r"^## (.+)$", body, re.M) == ["结构", "做法", "用于任务 "+x]
    _, structure, actions, application = re.split(r"^## .+\n+", body, flags=re.M)
    first, limits = application.strip().removeprefix("**先试试**").split("**注意**")
    assert "**先试试**" in application and all(t.strip() for t in (structure, actions, first, limits))
    return {
        "id": row["方法编号"], "task_id": x,
        "scope": "full" if row["范围"] == "完整" else "supplement",
        "name": row["方法名称"], "use_when": row["适用情形"],
        "source": {"id": sid, "credit": credit + (" · "+venue if venue else ""),
                   "title": title, "url": url, "checked_on": date},
        "structure_md": structure.strip(), "actions_md": actions.strip(),
        "first_output": first.strip(), "limits": limits.strip(),
    }, raw


def export_files(index):
    stream = io.StringIO(newline="")
    writer = csv.DictWriter(stream, fieldnames=index[0])
    writer.writeheader()
    writer.writerows(index)
    files = {INDEX: stream.getvalue().encode("utf-8-sig")}
    data = {"schema_version": "1.0", "dataset_version": "0.2", "tasks": {}, "methods": {}}
    for row in index:
        task, context = parse_task(row)
        method, card = parse_card(row)
        key = method["id"]
        data["tasks"][task["id"]] = task
        data["methods"][key] = method
        if key in EXAMPLES:
            assert method["scope"] == "full"
            note = "这张卡只讲一篇原文里的做法。最后一节是我们给这次任务的建议。"
            files[f"handoff/examples/{key}.md"] = f"{context}\n\n---\n\n{note}\n\n{card}\n".encode()
    assert set(EXAMPLES) <= set(data["methods"])
    files[DATA] = (json.dumps(data, ensure_ascii=False, indent=2)+"\n").encode()
    return files


def canonical(content):
    return content.replace(b"\r\n", b"\n")


def pack(check=False):
    index, paths, guide = collect()
    generated = export_files(index)
    for path, content in generated.items():
        if check:
            if canonical((ROOT/path).read_bytes()) != canonical(content):
                raise SystemExit(f"{path} 已过期，请重新运行 pack.py")
        else:
            (ROOT/path).parent.mkdir(parents=True, exist_ok=True)
            (ROOT/path).write_bytes(content)
    archive = {"README.md": guide.encode(), **generated}
    for p in paths:
        content = (ROOT/p).read_bytes()
        if p.endswith((".md", ".html", ".csv", ".py", ".txt")):
            content = canonical(content)
        archive[p] = content.replace(b"\n", b"\r\n") if p.endswith(".csv") else content
    # Validate the exact bytes in the public archive, including the source PDFs.
    for source in csv.DictReader(io.StringIO(archive["sources/原文索引.csv"].decode("utf-8-sig"))):
        if source["公开副本"]:
            key = "sources/" + source["公开副本"]
            if hashlib.sha256(archive[key]).hexdigest() != source["公开副本SHA256"]:
                raise SystemExit(f"原文副本校验失败 {key}")
    if not check:
        # Use a fixed timestamp and a stable path order for the offline bundle.
        with ZipFile(ROOT/ARCHIVE, "w") as z:
            for path, content in archive.items():
                info = ZipInfo(path, date_time=(2026, 12, 13, 0, 0, 0))
                info.create_system = 3
                info.external_attr = 0o100644 << 16
                z.writestr(info, content, compress_type=ZIP_DEFLATED)
    with ZipFile(ROOT/ARCHIVE) as z:
        if z.testzip() or sorted(z.namelist()) != sorted(archive):
            raise SystemExit("交接包文件清单不匹配")
        for path, content in archive.items():
            if z.read(path) != content:
                raise SystemExit(f"交接包内的 {path} 已过期")
    print("打包校验通过", len(index), "张卡", len(archive), "个文件")

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true", help="只检查，不修改文件")
    pack(parser.parse_args().check)
