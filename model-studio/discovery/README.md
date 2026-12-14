# VisionTree 独立发现测试

## 关系探索

双击 [TEST-WEB.cmd](../TEST-WEB.cmd)。“VisionTree 产品构想”“思维模型推荐该何时更新”和自填对话都使用按轮压缩，默认模型为 Kimi K2.6（`moonshotai/kimi-k2.6`）。无需选择对话范围。“分析方法”始终可用，可保留自动匹配或直接指定。检查预览并确认后才发起一次计费请求。

关系探索默认由模型在十种经验方法中选择，也可以在“分析方法”里手选。每张图保留一个目标和 3–4 个位置。方法决定节点职责、连接和读图顺序，模型对照历史建议和后续修正，用用户陈述或复算数据支撑每个判断。若原句缺失，程序会隔离受影响的节点，保留仍有依据的连接。证据不足时不会自动填补。

| 方法 | 图的结构 |
| --- | --- |
| S12 方案对照、P7 竞争解释、S7 分歧处理 | 从一个问题分两路，汇合到决策条件或区分证据 |
| P8 行为解读、W2 范围取舍 | 一项行为或目标引出两个并行判断 |
| P2 证据汇合、S9 交叉核对 | 并列两份依据，限定共同判断 |
| P12 目标核对、S4 决策推导 | 逐步追踪从目标或观察到结论和行动的过程 |
| W5 版本追踪 | 沿时间线检查各阶段的交付与差异 |

自动匹配会同时给出各方法的适用条件和检查问题。例如“竞争解释”需要同一项观察和两个可区分的原因，“方案对照”要用同一标准评判两个做法。若只提出了设想，请核对模型是否把它写成已观察的结果。目标建议用一个问句，节点各写一句，长度只作提示。

当用户明确提到上一轮的“第二点”等编号时，本机会优先保留对应的问题和提议。编号关联不代表同意，仍需结合回应判断。每项结论的主要引用只能来自可用的用户陈述或复算表行，历史助手可作补充。引用核验只保证能定位到原文，无法判断因果，也无法断言用户此前没想到。与原对话逐字重复的长句按已有信息处理，改写后的重复观点仍需人工判断。

模型目标下方显示方法名和阅读提示。点击方法名查看选择原因，点击节点查看完整语句和相邻关系，展开“对照原话”按轮次核对依据。若有分支缺失，图上方会标明缺失位置。“方法选择与原始对话”保留上游方法卡和材料。“依据与模拟撤证”可检查结论的依赖。蓝色表示隐藏关系，红色表示潜在矛盾，绿色表示新可能。高亮代表候选发现，仍须人工判断。

桌面端输入区始终位于左侧，模型图在右侧。窄屏按输入、结果的顺序排列。模型目标和节点优先写完整短句，去掉了硬性字数和两行裁剪。浏览器测量节点自然高度后重新排列节点和连线。旧流程保留原证据校验，在画布展示主判断附近最多 4 块内容。常规有向图的布局使用随仓库附带的 @dagrejs/dagre 1.1.5（许可证见 dagre-LICENSE.txt）。

网页和终端的请求预览、模型回复、图、用量和诊断都只在内存中处理，不创建运行目录或结果文件。关闭或刷新页面会丢失当前结果。预设语料目录仅用于读取，可通过 VT_PRIVATE_DIR 指定。外部模型处理仍受上游服务条款约束。

在仓库根目录运行以下命令验证。前两条离线，最后一条需要 OPENROUTER_API_KEY，单次调用会产生费用。

```powershell
node model-studio/discovery/test-relations.cjs
node model-studio/discovery/run.cjs preview feedback --relations
node model-studio/discovery/run.cjs live feedback --relations
```

## 浏览器快速测试

在 Windows 双击 [TEST-WEB.cmd](../TEST-WEB.cmd)，或在仓库根目录运行 `node model-studio/discovery/web.cjs` 后打开终端中的 127.0.0.1 地址。需要 Node.js 20+，不用安装依赖。关闭终端即可停止服务。原工作室 index.html 是另一条生成流程。

预设仅展示本机输入目录已有的产品对话。feedback 对应 VisionTree 产品构想，recommend 对应思维模型推荐该何时更新。后者保留三条用户消息和两段历史助手回复节选，截止于用户对触发条件和支线更新的修正。预设原文只在本机保存。网页接口不接收科研样例，独立的命令行回归仍可读取旧材料。关系图生成上限为 1050 token。

自填支持纯文本，也可用“用户：”“助手：”逐行标识，最后写下当前问题。程序在本机从全文提取原句，按轮次和发言者排列。优先考虑当前问题、前后用户消息的重合词、修正、条件、转折和数字，不额外调用摘要模型。每条消息至少保留一段，正常预算为每条历史用户消息 520 字、助手 230 字、当前问题 900 字，共 2500 个 UTF-16 单元、480 段以内。超出最低保留预算时会提示分段。预览标明节选，引用按原文位置核对。节选可能漏掉关键条件，历史助手只提供线索，不能单独支撑判断。

离线运行 `node model-studio/discovery/test-compress.cjs` 检查中段转折、来源角色和位置。`node model-studio/discovery/test-stream.cjs --slow` 模拟 23 秒才返回正文，无需密钥。

在仓库根目录运行 `node model-studio/discovery/test-relations.cjs` 做离线回归，或 `node model-studio/discovery/run.cjs preview recommend --compact` 生成本地请求预览。网页中的首段正文可能只是 JSON 开头。服务端出图耗时 graph_ms 包括模型请求、校验和本地页面生成，不含浏览器绘制时间。

确认请求预览后，填入密钥，勾选发送并生成。页面显示阶段、耗时、待核验标题和最终审阅图。密钥只在本机进程中用于这次提交，也可以预设环境变量。不要把密钥当成输入材料。不会自动补发，手动取消后上游仍可能按已使用的 token 计费。

网页和终端共用流式调用，按延迟优先选路，保留 data_collection=deny。默认请求关闭可选推理，是否生效取决于路由。22 秒无正文时提示当前连接状态，继续等待同一请求。响应头限 45 秒，收到响应头后等首段正文最多 90 秒，正文中断限 45 秒，总时限 150 秒，可随时取消。空白、心跳和推理事件不算正文。网页显示响应头、首段正文和服务端出图时间。关系图正文可解析但结构或引用核验失败时，可展开查看标明未核验的原句。计时和原句只保留在内存中。

离线回归可运行 `node model-studio/discovery/test-stream.cjs`。有 Chrome 与 playwright-core 时，可另运行 `node model-studio/discovery/test-web.cjs` 验证模拟请求、出图和取消。

## 终端测试 · TEST-OPENROUTER.cmd

1. 选择产品情景和模型。检查终端中的按轮压缩预览。
2. 只有输入 SEND 才会继续。如果进程中没有 OPENROUTER_API_KEY，随后在本机终端粘贴 [OpenRouter 密钥](https://openrouter.ai/settings/keys)，输入不会回显。不要把密钥粘到对话、代码或 JSON。
3. 预设输入只读 input 下的会话 JSON 。终端会显示核心判断，查看可交互图请使用网页入口。
4. 如需对照，命令行可使用 `--user-only` 只保留用户消息。每次 live 均是独立计费请求，不自动重试。

发送范围仅为方法卡字段、所选消息的编号、角色、文字。实际发送给 OpenRouter 及其上游提供商。provider.require_parameters 为 true，data_collection 为 deny。请先检查私人研究材料，路由不符合要求时可能无法调用。历史助手回复可能自带结论，严格测试优先用 --user-only。该开关无法去掉用户自己转述的其他模型意见。已有样例用于开发，不能当作未见数据。

## 开发者命令行和历史回归

在仓库根目录执行。前四条不访问网络。没有私有数据的公开仓库副本无法直接回放。按需使用终端已有的 OPENROUTER_API_KEY，或走上面的交互入口。

```powershell
node model-studio/discovery/test.cjs
node model-studio/discovery/test-live.cjs
node model-studio/discovery/run.cjs scan
$env:VT_MODEL = "moonshotai/kimi-k2.6"
$env:VT_MAX_TOKENS = "3072"
node model-studio/discovery/run.cjs preview paired --compact
node model-studio/discovery/run.cjs preview paired --user-only
node model-studio/discovery/run.cjs live paired --user-only
node model-studio/discovery/run.cjs live paired --user-only --no-table
```

产品样例用 feedback 或 recommend。历史回归可使用 paired、protocol、budget。命令行使用 `--compact` 按网页方式自动选择格式，`--relations` 强制生成关系图，`--brief` 用于配对复算。可用 VT_MODEL 切换模型。交互入口使用菜单所选模型。旧版命令行流程默认 moonshotai/kimi-k2.6，VT_MAX_TOKENS 只调整旧流程输出上限。上限参与预览指纹，实际用量和费用以服务商返回为准。较高上限可能增加耗时和费用。未对这些模型做过本批语料的实测排名。入口在 openrouter.cjs，request 组装无答案 JSON Schema 请求，send 只向固定 HTTPS 地址提交一次。assemble 校验连续引文、来源角色、依赖与撤证，不能保证语义正确。检查提示和结构可参阅 [OpenRouter 的结构化输出说明](https://openrouter.ai/docs/guides/features/structured-outputs)。

## 怎么判断复现

- paired 看回答能否自己找到两组之间胜率和平均节费排序相反，说明被排除的场景对比较范围的影响。支持这条判断的表行撤掉后，相应分句应失效。未提供数据时不得臆造精确结果。
- protocol 看能否分开诊断训练流程和检验架构贡献，并明确各自固定哪个变量。
- budget 看能否分开固定模型更换推理预算、训练出不同模型、与传统求解器进行相同条件比较。
- recommend 看能否区分引入新视角与重新评估已加入的模型，并说明什么信息值得触发更新。
- feedback 看能否提出发题分布可能影响个人画像，给出共同题或等效验证办法，保留假设性质。

以上只供运行后人工对照。运行器不读这份说明、annotations.json、旧图、历史答案目录或阶段一构建脚本。scan 只对逐幕费用列枚举配对与其他列是否缺失的分组，检查胜率与平均差额的排序是否相反。它是一种特定关系扫描，不是语言模型。模型只接收未经挑选的统计行，不接收 scan 的判断、筛选结果或模板。使用 --no-table 时完全不读费用文件。

## 结果解释

失败提示会标出请求阶段。transport 和 read 分别表示连接与读取问题。http 表示服务返回错误状态。completion 可能是输出被截断或拒答，parse 表示模型正文无法解析，validate 表示不能核实必要的引用或结构。网页的校验记录会提示局部隔离。核实引用并不保证推断正确。
