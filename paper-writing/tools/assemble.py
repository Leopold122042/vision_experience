"""Assemble the 2026-12-12 discovery snapshot. All research records start unreviewed."""
from verify import *
import html, csv, hashlib, collections
from urllib.parse import urlparse
from datetime import datetime as DT, timezone
DATE='2026-12-12'
def clean(x):return ' '.join(html.unescape(str(x or '')).replace('\uFFFC','').split())
def find(rx,tx,d=''):
    m=re.search(rx,tx,re.I)
    return clean(m[1]) if m else d
def when(tx):
    t=str(tx or '')
    m=re.search(r'((?:19|20)\d{2})[-/.年](\d{1,2})[-/.月](\d{1,2})',t)
    return '-'.join(x.zfill(2) for x in m.groups()) if m else find(r'\b((?:19|20)\d{2})\b',t)
def epoch(t):return DT.fromtimestamp(t,timezone.utc).date().isoformat() if t else ''
def number(raw):
    if not str(raw):return ''
    if '万' in str(raw):return int(float(str(raw).replace('万',''))*10000)
    return int(raw)
rows=[];seen=set()
def add(ref,channel,platform,language,title,by,url,ds,form,scope,look,reach='',num='',check='原页有正文',way='网页检索',evidence='',also='',extra=''):
    if not url or not url.startswith('http') or not title:raise ValueError((ref,url,title))
    if url in seen:return
    seen.add(url)
    key=hashlib.sha1(url.encode()).hexdigest()[:8].upper()
    rows.append(dict(id=key,channel=channel,platform=platform,lang=language,title=clean(title),author=clean(by) or '署名待核',date=when(ds),url=url,alt=also,form=form,scope={'W':'整篇写作','A':'专题补充','U':'范围待核'}[scope],prompt=look,metric=reach if str(num) else '',count=number(num),observed=str(num),check=check,route=way,trace=evidence or ref,detail=extra,asof=DATE))
W='网页检索';Z='中文';E='英文';B='作者博客';F='论坛问答';S='社交媒体';T='传统媒体';P='出版材料';J='学术论文';U='高校与实验室';G='开源社区';D='播客访谈'
def annotations(s):
    result={}
    for line in s.strip().splitlines():
        k,style,loc=line.split(' ',2);result[k]=(style[1:],style[0],loc)
    return result
ann=annotations("""
bili1_0 W操作演示 看深度学习实验怎样转成论文，留意视频说明中的系列次序。
bili1_2 W个人复盘 土木研究生从第一次投稿经历回看写作和模板。
bili1_3 W经验讲解 计算机会议论文入门，账号有辅导业务。
bili1_4 W步骤流程 对照选题至投稿的覆盖范围，账号有辅导业务。
bili1_8 W步骤流程 核对作者给出的写作顺序及前置材料。
bili2_0 W分章课程 从选题到结果、讨论、结论。与其他系列课比较时留意是否同源。
bili2_1 W步骤流程 覆盖选题、文献、结构和成稿，可比较其与期刊论文的差别。
bili2_2 W章节结构 按摘要、引言、方法、实验、总结拆分。
bili2_7 W分章课程 核对定量、质性等不同类型论文共用哪些环节。
bili2_11 W分章课程 关注文献如何导出论点及研究目标，合集入口。
bili3_0 W操作演示 从初稿到录用的演示，简介含辅导推广，核对是否本人经历。
morevid_2 W个人复盘 将论文撰写和投稿环节分开看。
morevid_5 W讲座课件 核对讲者和上传者，查看科研实践怎样导出写作建议。
morevid_7 W经验讲解 观察作者怎样从无从下笔转成可执行的写作安排。
morevid_10 W章节结构 从整篇结构到表达细节，检查是否提供真实例文。
video4_0 W步骤流程 比较先做图表、最后写摘要的八个部分。
video4_1 W步骤流程 从写稿到期刊提交，确认写作和投稿各占多少。
zhihu1_3 W经验讲解 英文初稿与英语表达的关系。
zhihu1_4 W案例拆解 关注作者用哪四个问题解释论文框架。
zhihu1_5 W时间安排 关注一个月的写作安排，原文提到辅导服务。
zhihu1_6 W人机协作 从研究问题到文档验收，核对各阶段的输入输出。
zhihu1_9 W步骤流程 核查原创研究论文四阶段及其适用边界。
zhihu1_10 W个人复盘 看文献笔记如何发展为写作问题。
zhihu1_11 W个人复盘 关注多次写作后改变的做法。
zhihu2_0 W问答讨论 查看缺少导师指导时如何把阅读转成论文。
zhihu2_3 W个人复盘 计算机会议论文第一次成稿及英文写作经历。
zhihu2_4 W问答讨论 看实验材料如何成为动笔的切入点。
zhihu2_7 W问答讨论 看从同类研究到选定写作框架的过程。
chpress1_0 W采访报道 记者介绍王树义的写作五步法，区分报道与原书。
chpress1_11 W个人复盘 看作者如何回顾自己提高英文科研写作能力的经历。
chpress1_12 W采访报道 查找科研工作到成文之间的关键判断。
chpress1_14 A议论观点 看投稿定位怎样影响写法。
chpress2_4 W个人复盘 留意作者向同门介绍写作时如何安排准备工作。
chpress2_5 W对照分析 比较研究与写作的先后关系。
chpress2_10 W议论观点 核查科学论文里“叙事”的适用条件。
chpress2_12 W经验讲解 看学科习惯之外的组织方案。
chpress2_13 W个人复盘 从园艺类比回到作者自己的写作实践。
chpress3_0 A采访报道 留学生如何积累写作范例和与导师沟通。
chpress3_3 W讲座课件 社科论文从研究问题到文本组织的入门讲解。
chpress3_4 W问题清单 从法学编辑视角查看论文结构、论证和语言问题。
chpress3_5 A评价清单 法学期刊编辑的评价角度，适合作为检查依据。
chpress3_7 A议论观点 关注学术表达与文风的要求。
chpress3_8 W经验讲解 看研究问题如何约束论文写作。
chpress3_9 W多人经验 对比不同国家留学生的论文写作与资源使用习惯。
chpress3_10 W议论观点 考察固定结构与真实论证的区别，澎湃号载文。
chpress3_11 W讲座课件 法学编辑谈研究生论文写作。
blogchina1_0 W经验讲解 作者服务机构面向初次撰写 SCI 论文的建议。
blogchina1_1 W步骤流程 比较十步安排中前期准备与实际写稿的比重。
blogchina1_2 W步骤流程 原创研究从选题到投稿，注意与同账号其他文章重叠的段落。
blogchina1_4 W时间安排 看 7、1、2 分别对应哪类工作，以及这一比例的使用条件。
blogchina1_5 W个人复盘 查看科研推进与论文撰写的关系。
blogchina1_6 W人机协作 查看八个环节里哪些需要研究者亲自核对。
blogchina1_7 W案例拆解 用研究问题组织首篇社科论文，查看具体案例。
blogchina1_8 W检查清单 看检查条目覆盖了哪些章节及章节之间的关系。
blogchina1_11 W个人复盘 与同作者另一篇科研体会对照阅读。
chinablog2_0 W经验讲解 出版机构分享，关注提高写作效率的操作建议。
chinablog2_2 W经验讲解 对象为学位论文，核对可迁移至期刊论文的部分。
chinablog2_11 W步骤流程 从零到发表的准备工作，和同作者的问题导向案例对照。
chineseforum_0 W个人复盘 初稿撰写、请教导师和团队、修改引言的实际经历。
chineseforum_2 W个人复盘 兼看作者与审稿人的两种视角。
chineseforum_3 A个人复盘 从两年的投稿经历找出成稿后必须返工的原因。
chineseforum_5 W问答讨论 综述论文情景，留意与实证论文的区别。
chineseforum_7 W问答讨论 原创经验问答，按问题定位具体写作阻碍。
chineseforum_9 W问答讨论 看不同回帖给第一篇论文的动笔建议。
chineseforum_10 A个人复盘 区分投稿时间线和影响稿件修改的节点。
chineseforum_11 W检查清单 写作和投稿的分项注意事项。
zhforum2_0 A检查清单 投稿前从选刊到提交的核对项。
zhforum2_8 W步骤流程 查作者先写哪一部分、为什么采用这个顺序。
zhforum2_10 W个人复盘 经验帖，核查是否为转载及文中数量的实际含义。
media1_0 W多人经验 多位研究人员提供的做法可逐人拆开比较。
media1_1 W原则清单 面向研究生的三条科学写作建议。
media1_4 W编辑观点 期刊编辑如何看稿件的结构与可读性。
media1_7 W采访报道 该节目有文字页面，适合定位受访者原话。
media1_8 W讲座课件 讲座入口，核对视频和活动报道的内容边界。
media3_0 W章节结构 首篇期刊论文各部分如何各司其职。
media3_1 W检查清单 Elsevier 供稿，关注投稿前的准备。
media3_10 W原则清单 非英语母语作者的十条发表建议，Elsevier 供稿。
media4_0 W多人经验 编辑从成文到应对投稿的经验。
media4_1 W原则清单 学术期刊写作的十项做法。
media4_7 W问答讨论 出版相关问答摘编，可回看不同受访者的观点。
campus_0 W章节结构 图书馆科研写作指南，关注各节功能。
campus_2 W步骤流程 从研究材料发展出文稿的阶段性任务。
campus_6 A问题清单 写作前应明确的问题与准备工作。
campus_7 W章节结构 面向本科生的科学稿件整篇规范。
campus_9 W章节结构 比较研究报告与论文的章节安排。
blogEN_9 W实验室工作流 查看成文环节与项目其他阶段的衔接。
blogEN_10 W实验室工作流 查看实验室内部如何指导成员把项目写成论文。
author1_2 W原则清单 查看通用写作建议与具体论文结构的关系。
author1_7 W步骤流程 科研工作者的成文经验。
author1_8 W章节结构 研究报告分节说明，注意与投稿论文的区别。
author2_1 W讲义规范 注意这份讲义对引用格式和研究作业的要求。
author2_3 W步骤流程 以写作过程组织研究论文，核对从规划到修改的次序。
author2_8 W讲义规范 从科学论文的表达与格式要求入手。
author3_0 W图解框架 出版社样章，关注论文形成过程和论文质量要求。
author3_8 W图解框架 第 10 页附近的图 1-2 展示论文组成、编号和层级。
author3_9 W讲义规范 检查期刊论文各项写作规范。
author3_10 W讲义规范 从院校写作指导中定位章节与具体写法。
personal_6 W个人复盘 经济学研究者的做法，留意如何快速写出最小初稿。
fixed_1 W步骤流程 图表先行，区分最终章节顺序和实际动笔顺序。
fixed_2 W问题清单 从目标读者及论文目标构思整稿。
fixed_3 W讲座课件 原作者讲演与课件，留意写作与研究之间的反馈。
fixed_5 A反向提纲 已有草稿时如何逐段重建论证结构。
fixed_6 A图解框架 仅限引言。前两页说明 CARS 模型的三个修辞动作。
fixed_7 W讲义规范 计算机系统和网络论文的写作说明。
social1_0 W访谈对谈 选题至发表的英文论文，涉及工具服务介绍。
social1_1 W访谈对谈 写作瓶颈与国际发表策略。
social1_2 W访谈对谈 听受访者如何串联选题、写作和投稿。
social1_5 W访谈对谈 看目标期刊要求如何作用于写作。
social1_6 W人机协作 考察作者如何使用 AI 调整学术写作习惯。
social1_7 W访谈对谈 法学专业毕业论文的时间和工作计划。
""")

other={
'chpress3_0':('人民日报海外版','赵晓霞'),'chpress3_3':('澎湃新闻','俞志元'),'chpress3_4':('澎湃号·媒体','程绍燕'),'chpress3_5':('澎湃号·媒体','袁方'),'chpress3_7':('光明日报','朱旭东'),'chpress3_8':('澎湃号·媒体','杜敏'),'chpress3_9':('人民日报海外版','黄易鼎等'),'chpress3_10':('澎湃号载文','林珊珊'),'chpress3_11':('澎湃号·媒体','王沛'),
'media3_0':('Times Higher Education','Natalie K. D. Seedan'),'media3_1':('Times Higher Education','Jing Tang'),'media3_10':('Times Higher Education','Christopher Tancock'),
'media4_0':('The Guardian','Higher Education Network'),'media4_1':('The Guardian','Rowena Murray'),'media4_7':('The Guardian','Higher Education Network'),
'campus_0':'UC Berkeley','campus_2':'Harvard Catalyst','campus_6':'Harvard Catalyst','campus_7':'University of Illinois','campus_9':'University of Rhode Island',
'blogEN_9':'PennLINC','blogEN_10':'JRaviLab','author1_2':'Broad Institute Communication Lab','author1_7':'jobs.ac.uk','author1_8':'MIT','author2_1':'Carnegie Mellon University','author2_3':'UC Berkeley','author2_8':'Stanford University','author3_0':'清华大学出版社','author3_8':'清华大学出版社','author3_9':'中国农业大学','author3_10':'成都医学院','personal_6':'Sungmin Park','fixed_1':('Elsevier','Angel Borja'),'fixed_2':'MIT EECS Communication Lab','fixed_3':('Microsoft Research','Simon Peyton Jones'),'fixed_5':'UW–Madison Writing Center','fixed_6':'Purdue Writing Lab','fixed_7':'Columbia University',
'chineseforum_0':'cumtphdsunny','chineseforum_2':'zhbysw','chineseforum_3':'yuewenzhu','chineseforum_5':'yccas2010','chineseforum_7':'surface97','chineseforum_9':'dy1029','chineseforum_10':'William_13','chineseforum_11':'tangziying','zhforum2_0':'Med科研指南','zhforum2_8':'小书虫lq刘','zhforum2_10':'ting4977'
}
reddit={
'red1_0':'具体落笔和整理段落的过程。','red1_1':'先画图还是先搭文章骨架。','red1_4':'第一作者第一次成文的回帖建议。','red1_7':'已有可发表结果但迟迟写不出全文。','red1_8':'如何规划研究论文并把计划落实。','red1_9':'不同作者的写作习惯。','red1_10':'第一篇论文的切入点。',
'red2_0':'初次写研究论文的困难。','red2_1':'图表和文字的先后关系。','red2_2':'期刊稿的起稿流程。','red2_3':'写文章的阶段划分。','red2_4':'准备论文的时间投入。','red2_5':'日常写作节奏。','red2_6':'首篇学术论文的经验。','red2_9':'制作全部图表再动笔这一建议是否适用。','red2_10':'手稿起草的个人次序。'}
rssNotes=annotations("""
feed1_0 A修订策略 收到大修后如何避免只改措辞。
feed1_2 W问题辨析 如何从同一组数据界定多篇论文，注意各篇贡献边界。
feed1_4 W改写流程 从学位论文中发展可发表文章的第一步。
feed1_5 A案例拆解 重新审视以前收到的引言写作建议。
feed1_7 W议论观点 核对哪些写作规则有适用条件。
feed1_8 W步骤流程 通过八个步骤检查文章的意义和下一步。
feed2_1 W问题清单 ROAM 的四个动笔前问题。
feed2_2 A对照分析 如何避免摘要和引言彼此重复。
feed4_0 W问题辨析 用写作角度组织全文。
feed4_1 W问题辨析 怎么发现一篇文章承载了两篇的内容。
feed4_2 W对照分析 四种综述文章方案，区别于实证类研究。
feed4_5 W改写流程 会议稿怎样拆小任务改为期刊稿。
feed4_7 A修订策略 从引用方式检查作者声音。
feed4_9 W问题辨析 如何区分文章切入角度和真正的论点。
feed7_65 A修订策略 作者如何处理自己的期刊稿修改。
feed7_90 W原则清单 十项原则和该作者的十步操作可对照。
feed7_92 W个人复盘 作者用同一篇论文演示从核心想法、不同提纲、图表、引用到成稿和反馈。续篇合并在此条。
feed7_93 A问题辨析 分析科研写作困难的来源。
feed11_6 W原则清单 学位论文如何转成出版文章。
feed12_5 W个人复盘 第一百篇文章带来的回顾。
feed12_8 A反向提纲 作者如何用逆向提纲检查稿件。
""")
for k,url,title in candidates():
    r=R('check_'+k,{})
    text=clean(r.get('preview'));author=r.get('author','');start=r.get('date','')
    state='原页有正文';route=W;count='';m='';detail='';extraurl='';lang=Z
    if k in ann:form,scope,focus=ann[k]
    elif k in rssNotes:form,scope,focus=rssNotes[k]
    elif k in reddit:form,scope,focus='问答讨论','W',reddit[k]+' 多人回帖，逐条核对。'
    elif k.startswith('site'):
        form,scope,focus={
          '523':('图解框架','W','试用海报组织全文的思路。'),'544':('时间安排','W','每天五分钟如何积累出初稿。'),'552':('步骤流程','W','核对从规划到首稿的十二个步骤。'),'657':('问题清单','W','文章写作前如何规划。'),'675':('步骤流程','W','偏好提前规划的作者怎样形成初稿。'),'742':('问题辨析','A','参考文献数量如何决定。'),'758':('图解框架','W','将海报提纲转成论文。'),'1274':('改写流程','W','从学位论文改写为期刊稿的五个提醒。'),'911':('类比讲解','W','借类比解释作者眼中的科学论文。')}.get(k.split('_')[1],('经验讲解','U','核对作者文章。'))
    elif k.startswith('zhbook'):form,scope,focus='教材目录','U','通过目录和章节说明定位写作方法，再查原书。'
    else:continue
    if k.startswith(('bili','morevid')):
        c,p=S,'哔哩哔哩'
        title=r.get('title',title).split('_哔哩')[0]
        start=find(r'(20\d\d-\d\d-\d\d)',text)
        count=find(r'([\d.]+万?)\s+[\d.]+万?\s+20\d\d-\d\d-',text);m='播放'
        state='视频页简介';detail='署名为上传账号。未观看全片，上传者可能与讲者不同。'
    elif k.startswith("video4"):
        c,p,lang=S,'YouTube',E
        author='Scientific Writing with Karen L.' if k.endswith('_1') else ''
        state='视频页简介';detail='网页索引及页面标题，未观看正片。'
    elif k.startswith("zhihu"):
        c,p=S,'知乎回答' if '/answer/' in url else '知乎专栏'
        state='仅索引片段';author='';detail='检索索引提供片段，直接取页受限。原文可能需登录，注意区分推广与亲历。'
    elif k.startswith('chpress'):
        c=T
        if k in other:p,author=other[k]
        else:p,author=find(r'来源：\s*([^\s]+)',text,'中国科学报'),find(r'作者：\s*([^\s]+)',text)
        start=when(text)
        title='学术规范那些事儿' if k=='chpress3_0' else title.split('_')[0].replace('科学网—','').replace('—新闻—科学网','').split('-光明日报')[0]
    elif k.startswith(('blogchina','chinablog')):
        c,p=B,'科学网博客';m='阅读';count=find(r'已有\s*(\d+)\s*次阅读',text)
        author=find(r' - (.+)的博文',title)
        start=find(r'次阅读\s+(20\d\d-\d+-\d+)',text)
        title=title.replace('科学网—','').split(' - ')[0]
    elif k.startswith(('chineseforum','zhforum')):
        c,p,author=F,'小木虫',other[k];title=title.split(' - 论文投稿')[0]
        m='帖子查看';count=find(r'查看:\s*(\d+)',text);reply=find(r'回复:\s*(\d+)',text)
        if reply:detail='页面显示 '+reply+' 条回复。'
    elif k.startswith("red"):
        c,p,lang=F,'Reddit · '+find(r'/r/([^/]+)',url),E
        author='多位回帖者';state='仅索引片段';detail='脚本直连只返回页面外壳。打开原帖查看回帖和作者。'
    elif k.startswith('media'):
        c,lang=T,E
        if k in other:p,author=other[k]
        else:p='Nature Methods' if k=='media1_4' else 'Nature'
        if k=='media1_4':author='Nature Methods 编辑部'
        if k=='media1_8':state='讲座入口'
        if k in ('media3_1','media3_10'):detail='赞助内容，注意作者机构。'
        title=title.split(' | ')[0]
    elif k.startswith(('feed','site')):
        c,p,lang=B,urlsplit(url).netloc,E
        route='RSS / Atom' if k.startswith('feed') else '站点地图'
        author={'patthomson.net':'Pat Thomson','ahappyphd.org':'Luis P. Prieto','scientistseessquirrel.wordpress.com':'Stephen B. Heard','doctoralwriting.wordpress.com':'DoctoralWriting SIG'}.get(p,author)
        title=title or r.get('title','').split(' | ')[0].split(' – patter')[0]
        if k=='feed7_92':extraurl=R('check_feed7_91')['url']
    elif k.startswith('social'):
        c,p=D,'小宇宙';author=title.split(' - ')[1].split(' | ')[0];title=title.split(' - ')[0];state='单集简介';detail='音频未逐分钟收听。'
    elif k.startswith('zhbook'):
        c,scope=P,'W'
        if k.startswith('zhbook1'):
            if k not in ('zhbook1_0','zhbook1_2','zhbook1_3','zhbook1_4'):continue
            p='清华大学出版社'
            title={'zhbook1_0':'学术规范与论文写作','zhbook1_2':'文献检索与科技写作实践教程','zhbook1_3':'论文写作','zhbook1_4':'研究生学术英语写作：人文类'}[k]
            author=find(r'作者：([^\s]+)',text)
            start=find(r'出版日期：([\d.]+)',text)
            state='出版社书页' if k!='zhbook1_4' else '出版社前言'
        else:
            p='豆瓣读书';title=title.replace(' (豆瓣)','')
            author=find(r'作者 : (.+?) (?:出版社|译者|副标题|出品方)',text)
            start=find(r'出版时间: ([0-9-]+)',text)
            state='书目记录'
        isbn=find(r'ISBN[:：]\s*(\d{10,13})',text)
        if isbn:detail='ISBN '+isbn
    elif k in other:
        c=U;lang=Z if k.startswith('author3') else E
        p,author=other[k] if isinstance(other[k],tuple) else (other[k],other[k] if not author or author.startswith('@') else author)
        title=title.replace('1','') if k=='personal_6' else title.lstrip('# ')
        if k=='fixed_1':c=P
        if k=='fixed_3':state='讲座入口'
        if k=='personal_6':c=B
        if k in ['author3_0','author3_8']:c=P;title=title.replace('10　','')+'（样章）'
        if r.get('pdf'):state='PDF 可达'
    else:continue
    if state=='原页有正文' and (r.get('chars',0)<600 or r.get('status')!=200):state='仅索引片段'
    evidence=k if route==W else (('rss' if k.startswith('feed') else 'map')+re.search(r'(\d+)',k)[1]+' → '+k)
    add(k,c,p,lang,title,author,url,start,form,scope,focus,m,count,state,route,evidence,extraurl,detail)

qs={a['question_id']:(f'ask{i}',a) for i in range(13) for a in R('ask'+str(i),{}).get('items',[])}
answerNotes=annotations("""
45431 W问答讨论 研究什么时候才算完成，写作应该何时介入。
45432 W问答讨论 同一问题的另一种看法，区分起草与打磨。
45434 W个人复盘 研究推进时怎样同时思考整篇故事线。
27409 W问答讨论 先从哪一章开始写，是否有统一顺序。
27410 W对照分析 对照不同作者及合作者的写作习惯。
221568 W个人复盘 研究前先起草引言和方法的个人做法。
43888 W章节结构 如何从硕士学位论文中选出一篇文章的材料。
98308 W协作流程 多位作者如何管理版本并行协作。
5286 A协作流程 采用版本控制的额外工作和收益。
2543 W个人复盘 非母语作者先写母语稿还是直接用英语。
122163 W时间安排 时间紧时写作与修改如何分配。
197997 W问答讨论 将写作理解为形成思考的过程。
193391 W原则清单 从阅读和动笔中学习，怎样避免被任务压倒。
75580 W提纲模板 先写提纲来提高产出效率。
215185 A问答讨论 阅读障碍作者的写作辅助做法。
76846 A图解框架 通过沙漏形结构区分研究目标与实际贡献。
32126 W经验讲解 第一次写手稿时如何开始训练。
192066 A问答讨论 如何处理第一篇写作中的自我怀疑。
215511 W个人复盘 数学研究者回应提高论文写作速度的问题。
112331 W协作流程 课题组成员什么时候参与初稿和修改。
30274 A问答讨论 如何让读者看到非平凡结果的意义。
220316 A问答讨论 如何决定理论部分的长度。
""")
for i in [0,6,12,18]:
    for a in R('ans'+str(i),{}).get('items',[]):
        aid=str(a['answer_id'])
        if aid not in answerNotes:continue
        f,scope,focus=answerNotes[aid];route,q=qs[a['question_id']]
        add('a'+aid,F,'Academia Stack Exchange',E,q['title'],a['owner'].get('display_name'),f'https://academia.stackexchange.com/a/{aid}',epoch(a['creation_date']),f,scope,focus,'回答得分',a['score'],'回答正文','Stack Exchange API',route+' → ans'+str(i)+' / '+aid,q['link'],'原帖浏览 '+str(q['view_count'])+' 次。标题为所答问题，链接直达该条回答。')
for id,comments in {'6989806':{6990110:'先写出想法可能导致哪些判断偏差，留意反例。',6990237:'研究结果已经有了，作者被哪部分写作卡住。'},'30504663':{30506878:'从已有知识推进到个人贡献的组织方式。'},'19833483':{19833745:'如何将课程作业发展成研究论文。'},'40291448':{40291520:'逐句起草需要花多少时间，回帖者怎样看这个限制。'}}.items():
    thread=R('thread'+id,{})
    for t in thread.get('children',[]):
        if t['id'] not in comments:continue
        add('hn'+str(t['id']),F,'Hacker News',E,thread['title'],t['author'],'https://news.ycombinator.com/item?id='+str(t['id']),t['created_at'],'问答讨论','A' if id in ('6989806','40291448') else 'W',comments[t['id']],'主题得分',thread['points'],'回答正文','Hacker News Algolia','thread'+id+' / '+str(t['id']),'https://news.ycombinator.com/item?id='+id,'主题得分属于讨论串。链接指向该作者的单条评论。')
podNotes=annotations("""
4_0 W经验讲解 科学论文的写作指导，留意哪些是嘉宾自己的经验。
4_1 W案例拆解 拆解样文后可以学习哪些表达和结构。
4_2 W经验讲解 MBA 学位论文的写法与约束。
4_4 W个人复盘 五年读博期间形成的论文写作日程。
4_5 A经验讲解 如何突破英文写作瓶颈。
4_9 W经验讲解 如何把创新点转成可以写的文章。
4_10 A工具实践 如何积累个人论文写作语料库。
4_11 W经验讲解 科学写作的全局建议。
5_0 A问题清单 处理写作拖延的不同方法。
5_2 A访谈对谈 论证范围与写作取舍。
0_0 W对照分析 论文各部分是否有优先顺序。
0_1 W步骤流程 五阶段研究论文计划，关注各阶段如何衔接。
0_3 W问题清单 写论文时的五个常见误解。
0_5 W访谈对谈 与法律从业者讨论研究论文写作。
1_0 W访谈对谈 博士生写第一篇期刊论文的过程。
1_2 W经验讲解 期刊文章的简短经验答疑。
1_3 W问答讨论 第一篇期刊论文的常见问题。
1_13 W时间安排 对十二周写作法的讲解，可对照原书。
1_14 W个人复盘 作者回顾第一次写作经历。
2_1 W经验讲解 从研究进入发表的实践过程。
2_2 W叙事结构 看故事线如何帮助整理研究。
2_3 W经验讲解 化学领域论文的写法。
2_5 W访谈对谈 作者访谈，可对照 Saramäki 原书。
2_10 W讲座课件 科学论文整篇写作讲解。
2_12 W步骤流程 四阶段的时间与精力安排。
2_13 W叙事结构 作者如何通过科学叙事框架组织论文。
2_15 U读书讨论 读书节目，区分节目讨论和书中做法。
2_18 W访谈对谈 科研写作与发表实践。
""")
for pos,(form,scope,focus) in podNotes.items():
    x,i=pos.split('_');j=R('pod'+x)['results'][int(i)]
    add('pod'+pos,D,'Apple Podcasts',Z if x in '45' else E,j['trackName'],j['collectionName'],j['trackViewUrl'].split('&uo=')[0],j['releaseDate'],form,scope,focus,'','','单集简介','Apple 播客检索','pod'+x+' / '+str(j['trackId']),extra='节目名称作为出处。'+(str(round(j['trackTimeMillis']/60000))+' 分钟。' if j.get('trackTimeMillis') else '')+'未收听整集。')
gh={j['full_name']:('gh'+str(i),j) for i in range(7) for j in R('gh'+str(i),{}).get('items',[])}
for pos,repo,lang,form,scope,focus in [
(2,'CapraLab/lab-manuscript-template',E,'提纲模板','W','实验室 Word 与 LaTeX 模板，查看各节占位内容和写作提示。'),
(4,'pyChengZi/AcademicWriting',Z,'用语清单','A','中英混合，核对措辞建议如何用于润色。'),
(5,'cooelf/PaperWritingTips',Z,'原则清单','A','作者积累的英语用法和常见问题笔记。'),
(7,'liangliangzhuang/Research_writing_tips',Z,'问题清单','A','面向同门的科研写作易错点及规范。'),
(8,'Uehwan/how-to-write-research-papers',E,'经验讲解','W','机器人和深度学习研究生整理的写作资料，含二次整理。'),
(9,'IDEA-NTHU-Taiwan/research_paper_writing_tips',E,'原则清单','U','看实验室提供的写作提示和仓库文件。'),
(11,'leissa/scientific_writing',E,'原则清单','W','以读者是否容易理解为切入点。'),
(14,'sergiorico/Writing-Tips',E,'讲义规范','W','面向软件工程学生的写作指导。'),
(15,'CP-bee-git/science-cn-journal',Z,'人机协作','W','作者描述的工科写作五步流程与易错记录。仅核对文档。'),
(16,'wovenarchbridge/ly-academic-paper-editor',Z,'修订策略','A','从建筑史写作与审稿经验整理的审校工具。核查经验归属。')]:
    key,j=gh[repo];readme=R('repo'+str(pos),'')
    if not readme:continue
    title=clean(readme.lstrip('\ufeff# ').splitlines()[0]).strip('# ')
    title=re.sub(r'\[(.+?)\]\(.*?\)',r'\1',title)
    add('repo'+str(pos),G,'GitHub',lang,title,j['owner']['login'],j['html_url'],j['created_at'],form,scope,focus,'仓库 Star',j['stargazers_count'],'README 文本','GitHub 仓库检索',key+' → repo'+str(pos),extra='日期为建库日。未执行仓库代码。')
for code,focus in {'0_0':'Saramäki 的科学论文写作法，另见同名作者访谈。','0_2':'核查作者的科学论文写作安排。','1_0':'查看原著版本和章节，可与中译本对照。','2_0':'十二周工作簿，查每周的具体任务与检查项。','4_0':'研究论文的通用写作手册。','4_1':'不同学科的写作要求。','4_2':'生物医学论文写作的分章要点。','5_2':'科学写作与交流教材，查研究文章章节。','6_0':'期刊论文从起稿到投稿的写作安排。','7_0':'多作者写作指导，逐章定位不同写法。'}.items():
    k,n=code.split('_');b=R('lib'+k)['docs'][int(n)]
    add('lib'+code,P,'Open Library',E,b['title'],', '.join(b.get('author_name',[])),'https://openlibrary.org'+b['key'],b.get('first_publish_year'),'时间安排' if code=='2_0' else '图书手册','W',focus,'','','书目记录','Open Library 书目检索','lib'+k+' / '+b['key'],extra='题录年份为该书目记录首版年。不同语言和版本可能另列，需另行获取原书。')
