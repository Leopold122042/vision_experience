# VisionTree 方法库

做官网只剩三天，第一版要放什么？实验图表都有了，论文的主线在哪里？两套原型各有优点，八分钟怎么讲清先试哪套？

我们给这三个问题各选了 11 种完整做法，另收了 7 个专门解决某一步的办法。每张卡只讲一篇原文。你可以直接试一张，也可以把两种方法放在一起，看看哪种更适合手头的材料。

**[下载离线包](https://github.com/dsaj4/vision_experience/raw/refs/heads/main/vision-experience-0.2.zip)**　·　[查原文](sources/README.md)　·　[看全部 40 张卡](方法总索引.csv)　·　[给开发同学的说明](handoff/README.md)

## 先看哪一张

| 你正在做的事 | 先试一张 | 什么时候换 |
| --- | --- | --- |
| [三天内上线单页官网](website-development/dataset/README.md) | [W2 先定哪些内容不做](handoff/examples/W2.md) | 想做的内容已经定了，也能用 v0 公开发布，就看 [W3](website-development/dataset/methods/W3.md)。 |
| [一周内交论文初稿](paper-writing/dataset/README.md) | [P2 看几张图共同支持什么结论](handoff/examples/P2.md) | 已经能说清主张，但同一结果还有别的解释，试试 [P7](paper-writing/dataset/methods/P7.md)。 |
| [用八分钟汇报两套原型](presentation/dataset/README.md) | [S2 检查每页标题有没有证据](handoff/examples/S2.md) | 还不清楚听众在意什么，可以看 [S1](presentation/dataset/methods/S1.md)。已经有了建议，试讲总超时，就看 [S6](presentation/dataset/methods/S6.md)。 |

解压后，打开各场景 `dataset` 文件夹里的 HTML 就能并排比较。点“复制任务与方法”，会得到一份任务说明和当前这张卡，方便发给同事。评分和其他候选不会一起复制。

三个任务都是给团队试用的例子。卡片里的“结构”和“做法”来自原文，括号里标了出处。“用于任务”一节写的是我们对这次任务的建议，尚未拿真实项目验证。

## 想核对原文

[原文目录](sources/README.md)把 40 张卡和文章一一对应起来。公开包附有 6 份可再分发的原文。其余 34 份保留原站链接和本地下载方式。比如要找 W2 的第 3 步，先点进原文，找到讲站点图和线框的那一节。

全部筛选记录有 524 条，里面也有课程目录和图书题录。想看哪些读过正文、为什么选这几篇，请查[网站](website-development/dataset/材料筛选.csv)、[论文](paper-writing/dataset/材料筛选.csv)和[汇报](presentation/dataset/材料筛选.csv)的筛选表。

## 给画图和协作组

两组用同一份输入，先约好任务编号和方法编号。可以直接读 [dataset.json](handoff/dataset.json)，也可以在仓库或解压目录里用 Python 3.10 以上版本运行下面的例子。

```sh
python handoff/read.py W
python handoff/read.py W W2
python handoff/read.py P P2
python handoff/read.py S S2
```

第一条列出网站的完整方法。其余每条各返回一个任务和一张卡。画图时先看各部分是什么关系。比如 P2 的几张图会共同支持一个判断，不能只按原文的段落顺序画箭头。规划协作时，先问用户已经做出了什么，再判断该从哪里接手。

S7 是个容易选错的例子。它能帮你把评审会开好，却没讲怎么把两套测试结果做成一份汇报。所以 S7 只在已有比较内容时使用，读取命令是 `python handoff/read.py S S7 --include-supplements`。[查看当时的三项复核决定](docs/网站与汇报-人工复核.md)。

## 更新资料

先改卡片和相应的筛选记录，再生成阅读页和交付包。下载仓库后只想检查文件是否齐全，直接运行最后两条命令即可。下载原文是[单独的一步](sources/README.md)，构建和测试都可以离线完成。

```sh
python -m pip install -r requirements.txt
python paper-writing/dataset/build.py
python dataset-tools/build.py
python dataset-tools/pack.py
python dataset-tools/pack.py --check
python -m unittest discover -s tests
```

[采集与构建说明](dataset-tools/README.md)　·　[论文的历史评审](paper-writing/README.md)　·　[分工计划](docs/experience-discovery-plan.md)
