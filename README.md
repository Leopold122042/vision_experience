# VisionTree · 三场景方法库

分工 1 交付版 0.2。每个场景对应一个完整任务，团队可以在相同输入下对照不同方法。共 **33 套完整方法、7 项局部补充**。每张卡从单份原文提取，保留出处、原文位置、方法结构、具体做法和项目应用边界。

**[下载离线交付包](https://github.com/dsaj4/vision_experience/raw/refs/heads/main/vision-experience-0.2.zip)**　·　[程序对接说明](handoff/README.md)　·　[统一数据 JSON](handoff/dataset.json)　·　[40 张卡总索引 CSV](方法总索引.csv)

## 第一次使用

- **人工选方法**　直接点表中的样例或方法目录。在本机解压交付包，打开任一场景 `dataset` 下的 HTML，即可并排比较和复制任务与方法。无需启动服务。
- **分工 2 画模型**　先看方法的结构与做法，辨别先后、支撑或反馈关系。例如 P2 的多张结果图共同支撑一个核心贡献。
- **分工 3 规划人机协作**　先读可用材料和交付标准，再根据已有产物、具体做法和使用限制判断下一步。示例任务没有提供真实用户进度。

| 任务与交付物 | 完整 / 局部 | 先打开一份完整输入 | 换一种方法的条件 |
| --- | ---: | --- | --- |
| [W 网站开发](website-development/dataset/README.md) · 三天内交可访问的单页官网 | 11 / 2 | [W2 先限定范围](handoff/examples/W2.md) | 确认平台和素材可用后，可换 [W3](website-development/dataset/methods/W3.md) 生成预览并发布 |
| [P 论文写作](paper-writing/dataset/README.md) · 一周内交实证论文初稿 | 11 / 2 | [P2 找核心贡献](handoff/examples/P2.md) | 有主张但存在不同解释时，比较 [P7](paper-writing/dataset/methods/P7.md) |
| [S 汇报 PPT](presentation/dataset/README.md) · 八分钟内支持原型试点决策 | 11 / 3 | [S2 逐句配证据](handoff/examples/S2.md) | 材料刚汇总可看 [S1](presentation/dataset/methods/S1.md)，建议已定但超时可看 [S6](presentation/dataset/methods/S6.md) |

## 取一张卡联调

读取交付包中的 `handoff/dataset.json` 即可。下面的 Python 示例使用标准库，在仓库或交付包根目录执行。

```sh
python handoff/read.py W
python handoff/read.py W W2
python handoff/read.py P P2
python handoff/read.py S S2
```

只传任务编号会列出 11 套完整方法。传入两个编号会返回 `{task, method}`，其中保留来源和 Markdown 段落。评分和其他候选留在审阅材料里。错配会报错。只想组织评审讨论时，可用 `python handoff/read.py S S7 --include-supplements`。

## 数据边界和复核

- 三个情景均为项目拟定的共用输入。公开资料支持方法提取，尚未用真实项目材料验证交付效果。这一版可离线读取，未接入实时检索服务。
- 以 `scope` 判断范围。S7 覆盖整场设计评审，仍不足以独立完成整份证据汇报，因此归为局部补充。局部加分与主分分列。[查看三轮人工复核](docs/网站与汇报-人工复核.md)。
- 524 条筛选记录包含正文、摘要和索引等不同层级，候选数不等于独立方法数。查看[网站筛选表](website-development/dataset/材料筛选.csv)、[论文筛选表](paper-writing/dataset/材料筛选.csv)、[汇报筛选表](presentation/dataset/材料筛选.csv)。
- 各卡保留原作者或机构、原题与链接。中文方法名和“用于任务”段落属于项目整理。引用原作时请回查来源。

## 修改与验证

修改 `*/dataset/任务-*.md`、`*/dataset/methods/*.md` 和对应的筛选或评审记录。由脚本更新统一数据和样例。只想校验已下载的仓库时，直接运行最后两条，无需安装依赖。

```sh
python -m pip install -r requirements.txt
python paper-writing/dataset/build.py
python dataset-tools/build.py
python dataset-tools/pack.py
python dataset-tools/pack.py --check
python -m unittest discover -s tests
```

[采集与构建说明](dataset-tools/README.md)　·　[论文采集及历史评审](paper-writing/README.md)　·　[分工 1 计划与取舍依据](docs/experience-discovery-plan.md)
