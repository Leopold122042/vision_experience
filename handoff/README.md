# 给画图和协作组的接入说明

第一次试跑，建议两组都用 [S2](examples/S2.md)。它有一个很好核对的要求，每页的标题都要有证据。画图的人可以检查标题和图表有没有连对，做协作的人可以检查用户拿不出证据时，系统会不会贸然替他下结论。

## 三个可以直接用的例子

| 输入 | 画图时看什么 | 安排下一步时看什么 |
| --- | --- | --- |
| [W2 三天上线官网](examples/W2.md) | 访客的目标决定页面要留哪些内容。把发布前测试和上线后的反馈也画进去。 | 有没有确认素材和发布权限？已有预览时，先问用户想改哪里。 |
| [P2 一周交初稿](examples/P2.md) | 哪几幅图支持同一个判断？这些判断和整篇论文的贡献有什么关系？ | 如果作者还在找主线，先让他逐图说出观察。 |
| [S2 八分钟评审](examples/S2.md) | 每个判断连到对应证据，标明它能解释到哪一步。 | 测试表现和访谈偏好指向不同方案时，先查两组条件能否比较。 |

每个例子只含一个任务和一张卡。任务里描述的是假设的起点，应用还需要另行传入真实素材和用户进度。

## 用 Python 试读

在仓库或解压包的根目录执行。运行示例只需要 Python 3.10 或更高版本。

```sh
python handoff/read.py W
python handoff/read.py S S2
python handoff/read.py S S7 --include-supplements
```

只给任务编号会列出完整方法。再给一个方法编号，就会得到 `{task, method}`。第三条显式选取局部补充。编号不存在、任务和方法配错，或没有允许使用局部补充时，命令会报错退出。

## 直接读 JSON

把 [dataset.json](dataset.json) 放进应用的静态资源目录，读成对象后交给下面的函数。调用 `pick(data, "S", "S2")` 和上面的第二条命令会得到相同的内容。

```js
export function pick(data, taskId, methodId, allowSupplement = false) {
  const task = data.tasks[taskId]
  const method = data.methods[methodId]
  if (data.schema_version !== "1.0" || !task || method?.task_id !== taskId)
    throw new Error("版本或任务与方法不匹配")
  if (method.scope !== "full" && !(allowSupplement && method.scope === "supplement"))
    throw new Error("请核对方法的使用范围")
  return { task, method }
}
```

### 字段怎么用

`schema_version` 为 `"1.0"`，`dataset_version` 为 `"0.2"`。文件使用 UTF-8 编码。`tasks` 和 `methods` 分别用任务编号和方法编号作键。

| 对象 | 字段 | 含义 |
| --- | --- | --- |
| task | `id`、`name`、`situation` | 任务编号、场景名、用户想做的事 |
| task | `context`、`materials`、`acceptance` | 哪些事还不知道、手头有什么、做到什么算完成 |
| method | `id`、`task_id`、`scope` | 方法编号、所属任务、完整方法或局部补充 |
| method | `name`、`use_when` | 中文简称和适用情形 |
| method | `structure_md`、`actions_md` | 结构与具体做法，保留 Markdown 列表和原文位置 |
| method | `first_output`、`limits` | 第一件可以动手做的事，以及套用时要留意什么 |
| method.source | `id`、`credit`、`title`、`url`、`checked_on` | 材料编号、署名、原题、链接、核对日期 |

原作者的做法和团队的应用建议分开存放。需要追溯时，用 `method.source.id` 查[原文索引](../sources/原文索引.csv)的“材料ID”列，或在[总索引](../方法总索引.csv)中按“方法编号”找到卡片。

### 容易踩到的两个坑

- **用编号猜方法范围。** S7、L1 和 L2 都是局部补充。请读 `scope`，默认只给用户 `full`，已有相应内容再考虑 `supplement`。
- **把高分当成默认推荐。** 用户只说会用 AI，先用 W2 确定官网范围。确认能用 v0、素材可以提交且有权公开发布后，才考虑换 W3。其他已讨论的情况见[复核记录](../docs/网站与汇报-人工复核.md)。

本批没有预先画好的模型、协作步骤或最终提示词。这些都要结合用户的实际进度生成。要改文字，请编辑对应的 Markdown 原件，再运行构建脚本。
