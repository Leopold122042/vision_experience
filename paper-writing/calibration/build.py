"""Rebuild the offline scorecard from source-anchored judgments. No network or model calls."""
import csv
import hashlib
import json
import re
from collections import Counter
from pathlib import Path

BASE = Path(__file__).resolve().parent
POOL = BASE.parent / 'data' / 'materials.jsonl'
ASOF = '2026-12-12'
VERSION = 'P-0.1'
TASK = '已做完用户实验，手上有图表、方法记录与文献笔记，主线还不清楚。一周内写出交给导师的实证论文初稿，交代问题、方法、发现、解释和局限。'
RULES = [
    ['整稿适配', '仅出版事务或无关', '只解决一个局部，或需更换研究类型、起点', '直接组织实证整稿的多个部分，可用现有材料起步'],
    ['可执行性', '只说目标、困难或态度', '给单个动作或笼统方向', '有可重复的操作次序，或明确能产出什么的做法'],
    ['论点与证据', '未涉及论证关系', '提及主张、材料或推理，未明确如何核对', '让具体主张回到图表、观察或文献，或明确限制可作的推论'],
    ['检查与修正', '没有检查线索', '提出检查问题、标准或反馈请求', '发现问题后有对应改法，或有反馈后再修改的过程'],
    ['可对照示例', '没有可仿写的例子', '单句、局部案例、填空框架或示意图', '同一内容有改前改后对照，或同一案例贯穿多步'],
]
BANDS = {'A':'核过原文选段', 'B':'仅部分内容', 'C':'题名或索引'}
LABELS = ['整稿候选','局部参考','暂不采用','待补原文']
THRESHOLD = 7

def read_lines(path):
    return [json.loads(line) for line in path.read_text(encoding='utf-8').splitlines() if line.strip()]

def classify(level, ds, threshold=THRESHOLD):
    if level!='A' or None in ds:
        return LABELS[3]
    if sum(ds)>=threshold and ds[:2]==[2,2] and min(ds[2:4])>=1:
        return LABELS[0]
    return LABELS[1] if sum(ds)>=4 and ds[0]>0 else LABELS[2]

def is_classic(r):
    return bool(r['metric']=='OpenAlex 被引' and r['count']!='' and int(r['count'])>=100
                and re.match(r'^\d{4}',r['date']) and int(r['date'][:4])<=2017)

def make():
    pool=read_lines(POOL)
    ann=read_lines(BASE/'annotations.jsonl')
    cases=json.loads((BASE/'cases.json').read_text(encoding='utf-8'))
    ids={r['id'] for r in pool}
    lookup={r['id']:r for r in ann}
    focus={r['id']:r for r in cases}
    assert len(pool)==len(ann)==len(ids)==346 and ids==set(lookup)
    assert len(cases)==len(focus)==12 and set(focus)<=ids
    assert {r['id'] for r in pool if is_classic(r)}==set(list(focus)[:7])
    rows=[]
    for no,r in enumerate(pool,1):
        item=lookup[r['id']]
        mark=item['mark']
        assert re.fullmatch(r'[ABC][012?]{5}',mark) and item['locator'] and item['reason']
        level=mark[0]
        ds=[None if v=='?' else int(v) for v in mark[1:]]
        assert level!='A' or None not in ds
        assert all(re.match(r'https?://',u) for u in [item['url'],r['url'],item['extra']] if u)
        pts=sum(v for v in ds if v is not None)
        case=focus.get(r['id'])
        if case:
            assert len(case['dims'])==5 and all(case['dims'])
        pick=classify(level,ds)
        rows.append(dict(version=VERSION,asof=ASOF,no=no,**{k:r[k] for k in ('id','title','author','channel','platform','lang','form','date','metric','count','url')},
            classic=is_classic(r),panel='经典候选' if is_classic(r) else '对照' if case else '',
            level=level,scope=item['scope'],scores=ds,known=pts,unseen=ds.count(None),
            total=pts if level=='A' else None,decision=pick,
            excluded=level=='A' and pts>=THRESHOLD and pick!=LABELS[0],
            locator=item['locator'],reason=item['reason'],source=item['url'],supplement=item['extra'],
            review_case=case))
    return rows,cases

def csvsafe(v):
    if isinstance(v,str) and re.match(r'^\s*[=+@-]',v):
        return "'"+v
    return v

def output(rows,cases):
    with (BASE/'全部评分.csv').open('w',newline='',encoding='utf-8-sig') as f:
        w=csv.writer(f)
        w.writerow(['原序','原ID','复核组','标题','作者','建议用途','证据级别','核对范围','正式分/10（仅A）','已见项合计','未知项数',
                    *[r[0] for r in RULES],'原文定位','评分理由','仅凭总分会新增','核对链接','补充链接','原始入口','渠道','平台','材料形式','语言','日期','传播口径','原池数值','评分版本','评审日期',
                    *['复核卡·'+r[0] for r in RULES]])
        for r in rows:
            w.writerow(list(map(csvsafe,[r['no'],r['id'],r['panel'],r['title'],r['author'],r['decision'],r['level'],r['scope'],r['total'],r['known'],r['unseen'],
                   *['?' if v is None else v for v in r['scores']],r['locator'],r['reason'],'是' if r['excluded'] else '',
                   r['source'],r['supplement'],r['url'],r['channel'],r['platform'],r['form'],r['lang'],r['date'],r['metric'],r['count'],VERSION,ASOF,
                   *(r['review_case']['dims'] if r['review_case'] else ['']*5)])))
    (BASE/'scores.jsonl').write_text(''.join(json.dumps(r,ensure_ascii=False)+'\n' for r in rows),encoding='utf-8')
    data=dict(task=TASK,version=VERSION,date=ASOF,rules=RULES,bands=BANDS,labels=LABELS,
              threshold=THRESHOLD,rows=rows,order=[x['id'] for x in cases])
    pack=json.dumps(data,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c')
    template=(BASE/'review.template.html').read_text(encoding='utf-8')
    assert template.count('__DATA__')==1
    (BASE/'评分复核.html').write_text(template.replace('__DATA__',pack),encoding='utf-8')
    report(rows,cases)

def report(rows,cases):
    stats=Counter(r['decision'] for r in rows)
    bands=Counter(r['level'] for r in rows)
    idx={r['id']:r for r in rows}
    sens=[sum(classify(r['level'],r['scores'],t)==LABELS[0] for r in rows) for t in [6,7,8]]
    by_points=sum(r['level']=='A' and r['known']>=7 for r in rows)
    excluded=sum(r['excluded'] for r in rows)
    av=[r for r in rows if r['channel'] in ('社交媒体','播客访谈')]
    media_graded=sum(r['level']=='A' for r in av)
    lines=[
        '# 论文写作经验初评 · '+VERSION,
        '[打开复核页](评分复核.html)　·　[全部评分 CSV](全部评分.csv)　·　[结构化评分](scores.jsonl)　·　[原始材料池](../README.md)',
        '**建议先审前三份。** 分别检验一套整稿方法、一个高分局部方法、一套需要改换研究类型的方法。先独立选择用途，再展开我的五项理由。其他 4 份经典和 5 份对照可按争议选读。',
        '## 任务与判据',TASK,
        '评的是这份材料对当前任务的用处。传播度、作者头衔、语言、渠道和篇幅均不加分。10 分也不能证明一周内一定有效。数据与隐私、引用真实性、研究规范要在实际采用前另行核对。',
        '| 维度 | 0 分 | 1 分 | 2 分 |\n|---|---|---|---|\n'+'\n'.join('| '+' | '.join(row)+' |' for row in RULES),
        '每项等权，各 0–2 分。先查来源，再记具体动作和原文定位。按所读材料自身的论证方式评后三项，研究类型不同只在整稿适配项扣一次。示例看是否展示了写法，不要求是真实研究数据。个人经历若未示范写作动作，不计示例分。' ,
        '**一次回查**　复核靠近分数线的原文后修正了漏判。例如 [Broad Institute 的指南](https://mitcommlab.mit.edu/broad/commkit/general-tips/) 让作者给每个实验写结论、重排次序，不信服时重新排列再试，检查与修正从 1 调至 2。回查属于同一评审者的自检。',
        '**A · 原文选段**　'+str(bands['A'])+' 条。所核正文、样章、讲义或回答足以对五项作出初步判断。0 表示在所核范围没有见到该特征，不外推至整本书或同作者其他版本。',
        '**B · 部分内容**　'+str(bands['B'])+' 条。摘要、简介、详目、部分可读片段等。**C · 题名或索引**　'+str(bands['C'])+' 条。题名可判断任务范围或明示的单一动作，不能替回答或正文作证。两组都只报已见项合计，未知项为问号，不算零，无正式总分。补读后所有项均可重评。',
        '## 暂定用途',
        '1. A 级总分至少 7 分，整稿适配、可执行性都为 2，论证和检查各至少 1 分，列为**整稿候选**。这是优先试用名单，仍可能需要别的材料补充。\n2. 其余 A 级若达到 4 分且适配至少 1，列为**局部参考**。剩余 A 级**暂不采用**。4 分分界也属于待审假设。\n3. B、C 级全部**待补原文**。若有争议，按本次核对版本和段落追溯，先补证据再调分。',
        ' · '.join('**'+key+' '+str(stats[key])+' 条**' for key in LABELS)+'。原池 '+str(len(rows))+' 条逐一保留，同作者、相近课程和译本不能当成独立证据累加。',
        '**渠道偏差**　社交媒体和播客共 '+str(len(av))+' 条，其中 '+str(media_graded)+' 条取得正式分。当前筛选对可直接读正文的材料更有利，不能据此比较各渠道的经验质量。个别索引长摘可给出五项暂估，仍需核对原件。\n\n在 CSV 里可按原 ID 对照初评与材料池。同一数字的含义取决于证据级别，请勿把已见项合计和正式分合并排序。',
        '## 两个容易影响结论的选择',
        f'- 保留分项门槛时，总分门槛分别设为 6、7 和 8 分，分别留下 {sens[0]}、{sens[1]}、{sens[2]} 条。若只要求总分至少 7 分，则有 {by_points} 条，新增 {excluded} 条。复核页可以直接筛出这批。\n- 从池内 {sum(r["metric"]=="OpenAlex 被引" for r in rows)} 条有 OpenAlex 被引数据的材料中，按发表年不晚于 2017 年、被引至少 100 次抽取全部 7 条。计数采用原池 '+ASOF+' 快照，年份按原记录。这是一组可复查的经典候选，范围偏英文文献，遗漏了没有同口径计数的中文经验、手册和课程。筛选与本轮分数独立。',
        '## 七份经典候选与五份对照',
        '| 次序 | 材料与入口 | 年份 | OpenAlex 被引 | 分项顺序同上 | 分数 | 用途 |\n|---|---|---|---:|---|---:|---|']
    table=[]
    details=[]
    for i,c in enumerate(cases,1):
        r=idx[c['id']]
        marks=' / '.join('?' if x is None else str(x) for x in r['scores'])
        points=str(r['total']) if r['total']!=None else '已见 '+str(r['known'])
        table.append('| '+' | '.join(map(str,[i,'['+c['who']+']('+r['source']+')',r['date'] or '—',r['count'] if r['classic'] else '—',marks,points,r['decision']]))+' |')
        links='[核对原文]('+r['source']+')'
        if r['supplement']:links+='　[补充选段]('+r['supplement']+')'
        if r['source']!=r['url']:links+='　[原始入口]('+r['url']+')'
        details.extend(['### '+str(i)+' · '+c['who']+'　'+points+' 分 · '+r['decision'],
            r['title']+'　'+links+'　'+r['id'],c['summary'],c['find'],
            '\n'.join('- **'+rule[0]+' '+('待核' if p==None else str(p)+' 分')+'**　'+txt for rule,p,txt in zip(RULES,r['scores'],c['dims'])),
            '**请裁决**　'+c['question']+' '+c['verdict']])
    lines[-1]+='\n'+'\n'.join(table)
    lines+=details
    lines+=['## 怎样判断这套标准是否可靠',
        '目前只有一次初评。第一步请先对前三份独立判断用途，并挑不认同的分项改分。对同一份材料，若只争论原文写了什么，先核原文。若认可事实却选了不同用途，检查分项定义或门槛。若只在 7 分附近翻转，优先试调阈值。',
        '这批经典有意挑了容易争论的例子，不能用它估计总体一致性。定稿前可从未展示的 A 级里按总分和渠道分层留出 20 条，由两人独立判用途并记录分歧。再用同一份脱敏实验材料试写两套提纲，看是否都能追到原始图表、发现缺口且能在期限内完成。上述盲评和试写还未执行。',
        '## 复现与数据边界',
        'annotations.jsonl 逐条存放初评标记、核查链接、核查范围、定位和理由。标记首位为 A、B 或 C，随后五位按规则表顺序。cases.json 补充复核卡。运行 python build.py 可从这两个文件及原清单重算总分、分组和导出，不会重做内容判断。scores.jsonl 中 scores 按表中顺序存放，缺项为 null。known 是已见合计，total 仅用于 A 级。',
        '网页仅在当前浏览器本地存储复核结果，建议导出 JSON 备份。原始人工评审页的数据保持独立。原文可能受登录或版本限制。所有卡片为中文概述，引用数沿用原池，未从外部重新更新。',
        '原清单 SHA-256　'+hashlib.sha256(POOL.read_bytes()).hexdigest()]
    (BASE/'评分标准与经典复核.md').write_text('\n\n'.join(lines)+'\n',encoding='utf-8')
    print('Counts',bands,stats,'Thresholds',sens,'Extra',excluded)

if __name__=='__main__':
    output(*make())
