# 接入一个任务和一张方法卡

直接读 [dataset.json](dataset.json)，或把下列任一份 Markdown 交给画图和协作组。离线包包含相同的数据文件、示例和读取脚本。

| 联调场景 | 一份可直接使用的输入 | 画图时检查 | 协作时检查 |
| --- | --- | --- | --- |
| 网站开发 | [W2 限定官网范围](examples/W2.md) | 目标如何约束区块，何时测试与发布 | 先确认发布条件和手里的素材，已有预览时不要从头收集 |
| 论文写作 | [P2 围绕核心贡献组织全文](examples/P2.md) | 结果图、判断与贡献间的支撑关系 | 主张还不稳时先回查图表，不能替作者编结论 |
| 汇报 PPT | [S2 逐句核对证据](examples/S2.md) | 标题与证据如何对应，局限在哪 | 行为结果和访谈偏好分开，核对可比性后再组织建议 |

这三份是联调样例。每次只取其中一份，模型组与协作组使用同一方法编号。任务是拟定情景，实际进度和原始素材需要由应用另行提供。

## 用 Python 检查交接数据

在仓库或解压包根目录运行，Python 3.10 及以上即可，不需要额外依赖。第一条列出 W 的完整方法，第二条返回一个任务和一张卡，第三条显式选取补充材料。

```sh
python handoff/read.py W
python handoff/read.py S S2
python handoff/read.py S S7 --include-supplements
```

输入错误、跨任务配错编号或直接把局部补充当作完整方法时，命令以非零状态结束。可在命令后加 `--help` 查看参数。脚本只做选择和读取，不推断用户进度。

## 在应用中读取

将 `dataset.json` 放入应用自己的静态资源目录。浏览器通过应用的 HTTP 服务取文件即可。本地直接打开文件时可以使用各场景自带的离线阅读页。

```js
export function pick(data, taskId, methodId, allowSupplement = false) {
  const task = data.tasks[taskId]
  const method = data.methods[methodId]
  if (data.schema_version !== "1.0" || !task || method?.task_id !== taskId)
    throw new Error("版本或任务与方法不匹配")
  if (method.scope !== "full" && !allowSupplement)
    throw new Error("该方法只适合局部使用")
  return { task, method }
}
```

例如 `pick(data, "S", "S2")` 和 Python 示例返回相同的两个字段。候选列表按 `method.task_id` 和 `method.scope` 过滤。不要按编号前缀或数组位置判断使用范围。

## 字段约定

格式版本为 `schema_version = "1.0"`，本批资料版本为 `dataset_version = "0.2"`。两个映射分别以任务和方法编号为键，均为 UTF-8 编码。JSON 只整理到原有自然段层级，方法内部保留 Markdown。

| 路径 | 内容 | 主要使用者 |
| --- | --- | --- |
| `tasks[id].id / name / situation` | 任务编号、场景名、拟定的用户描述 | 选择方法 |
| `context / materials / acceptance` | 情景边界、可用材料、交付标准 | 两组共用 |
| `methods[id].id / task_id / scope` | 方法编号、所属任务和范围。范围只取 `full` 或 `supplement` | 选择方法 |
| `name / use_when` | 整理后的方法名和适用情形 | 推荐与选择 |
| `source` | `id` 材料编号、`credit` 作者或机构、`title` 原题、`url` 地址、`checked_on` 查阅日期 | 展示与回查 |
| `structure_md` | 关系、顺序、分组或反馈循环 | 分工 2 画模型 |
| `actions_md` | 成段做法，含原文位置，保留有序或无序列表 | 分工 2 和 3 |
| `first_output / limits` | 项目给出的首个产物、适用条件与限制 | 分工 3 判断当前进度 |

`structure_md` 和 `actions_md` 提取自卡片标注的单一来源。应用建议与原作者内容分开，避免误作原文。数据不包含预生成的最终图、协作步骤、提示词和实际进度。原始材料中的缺失项应保留为待核信息。

## 推荐与取材边界

- 用户只说会用 AI 且三天上线时先用 W2。能用 v0、允许提交素材且可以公开部署时可换 W3。
- 测试表现和偏好冲突时先取 S2。S7 仅在已有汇报内容时补充评审组织。论文中的 L1、L2 也属于局部补充。
- [三轮人工复核](../docs/网站与汇报-人工复核.md)只覆盖这几项边界。材料主分与局部加分保留在[总索引](../方法总索引.csv)，不进入模型输入。某一来源得分高不代表已在真实项目验证。
- 如需定位原件，用总索引的“方法文件”列和材料 ID。相对路径以仓库或解压目录为起点。修改原始 Markdown 后再生成交付数据，避免手工维护两份内容。
