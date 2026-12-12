# 论文写作经验材料｜人工评审

**当前版本 P-0.2**　[论文写作方法集](dataset/README.md)　·　[离线阅读与比较](dataset/论文写作方法集.html)　·　[新规则与交接方式](dataset/使用说明.md)　·　[346 条筛选结果](dataset/材料筛选.csv)

**历史初评 P-0.1**　[原评分复核页](calibration/评分复核.html)　·　[7 份经典与 5 份对照的给分理由](calibration/评分标准与经典复核.md)　·　[346 条逐项初评 CSV](calibration/全部评分.csv)

P-0.1 初评单独保存在 `calibration/` 下。158 条按原文选段给出五项分数，188 条因证据不足只记录已见分。复核页和下方原评审页分别保存意见，初评分数不会替你作出采用决定。

2026 年 12 月 12 日采集，收录 **346 条候选**。每条从“待判断”开始。这里只做主题筛查、来源定位、去重和结构标记，是否值得提炼为方法由评审人决定。

**[打开评审页](论文写作经验评审.html)**　·　[原始入口清单 CSV](data/论文写作经验候选.csv)　·　[结构化清单 JSONL](data/materials.jsonl)　·　[采集过程与限制](采集记录.md)

## 从哪里看起

这次沿用[分工计划](../docs/experience-discovery-plan.md)里的论文任务。用户已完成实验，有图表、方法记录和文献笔记，希望写出一篇可交导师审阅的完整论文。为了覆盖不同做法，也保留了计算机、理工、医学、社科和法学等相邻情景。

1. 用浏览器打开评审页。点 **整篇写作＋正文** 可看到 126 条同时满足这两个条件的材料。再把题名语言选成中文，剩 43 条。单击同一个快捷按钮可取消这两个条件。重置筛选不影响已记录的判断。
2. 左边选择一条，右边打开原文或关联入口。需要减少热度影响时勾选 **隐藏热度**。列表开头混排不同渠道和结构，其余条目按渠道轮换。没有质量分和推荐名次。
3. 记录“保留”“待核实”或“不收录”。备注里可以写章节、楼层、时间码、能复用的动作和适用限制。**导出筛选结果** 只导出当前范围。先点“重置筛选”，再点“保留”，即可导出全部保留项。
4. 判断和备注保存在当前浏览器本地。**备份进度** 保存所有判断与备注，换设备、浏览器或文件路径后用“导入进度”恢复。原始 CSV 和 JSONL 保持初始状态。浏览器不允许本地存储时页面会提示。无需启动服务，访问原文需要联网。

## 入口与阅读范围

| 取得的材料 | 条数 | 阅读时需要确认 |
| --- | ---: | --- |
| 有正文线索 | 164 | 包含原页、具体回答、仓库说明、开放分节、前言和可打开的 PDF。入口可读不代表逐篇精读。 |
| 题录或出版页 | 102 | 可查到作者、题名、期刊或书目。部分只有题录、摘要、目录或付费入口。 |
| 影音入口 | 53 | 节目介绍、视频页或讲座入口。未完整观看或收听，注意核实上传人和实际讲者。 |
| 仅索引片段 | 27 | 知乎 11 条、Reddit 16 条。索引可见，直连脚本没有取到正文。需到原平台核实。 |

共 284 条标为“整篇写作”，50 条为“专题补充”，12 条为“范围待核”。这些标签依据可取得的正文、标题、介绍或目录，代表建议查阅的方向。首轮要确认材料能否覆盖整稿，局部做法可以单独留在备注。

## 同一个问题如何比较

| 观察角度 | 对照阅读的入口 |
| --- | --- |
| 先写哪一部分 | 小木虫[讨论顺序的帖子](https://muchong.com/t-16816599-1)与 Academia Stack Exchange 同一问题下的 [Jessica B](https://academia.stackexchange.com/a/27409)、[DCTLib](https://academia.stackexchange.com/a/27410)、[Dikran Marsupial](https://academia.stackexchange.com/a/221568) 三条回答。 |
| 图表、提纲或核心贡献如何组织整稿 | [Borja 的十一步](https://www.elsevier.com/en-gb/connect/11-steps-to-structuring-a-science-paper-editors-will-take-seriously)、[Prieto 的亲历示例（上）](https://ahappyphd.org/posts/how-i-write-papers/)和[下篇](https://ahappyphd.org/posts/how-i-write-papers2/)、[Mensh 与 Kording 的十条规则](https://journals.plos.org/ploscompbiol/article?id=10.1371/journal.pcbi.1005619)。 |
| 怎样安排时间 | [陈耀的 7-1-2 时间配比](https://blog.sciencenet.cn/home.php?do=blog&id=1412507&mod=space&uid=685476)和 [Belcher 的十二周工作簿](https://press.uchicago.edu/ucp/books/book/chicago/W/bo26985005.html)。 |
| 到哪里找不同人的实践 | [《人民日报海外版》留学生经验](https://paper.people.com.cn/rmrbhwb/html/2023-07/13/content_26005554.htm)、[Nature 多人采访](https://www.nature.com/articles/d41586-018-02404-4)、[土木研究生的视频复盘](https://www.bilibili.com/video/BV1mL4y1476j/)。 |
| 如何检查手稿 | [陈蕴真的检查要点](https://blog.sciencenet.cn/blog-3477506-1386525.html)、[威斯康星大学写作中心的反向提纲](https://writing.wisc.edu/handbook/processandstructure/reverseoutlines/)、[课题组的稿件模板](https://github.com/CapraLab/lab-manuscript-template)。 |

这些对照组只是不同结构的例子。人物专访、编辑整理、个人复盘和平台转载都保留出处，采集并未证明所有作者都首创了所述做法。
