# VisionTree 模型工作室

**产品对话建模**　运行 [TEST-WEB.cmd](TEST-WEB.cmd)，预览对话或自填材料，确认后调用 OpenRouter。默认使用 Kimi K2.6（`moonshotai/kimi-k2.6`）。

**终端测试**　Windows 下运行 [TEST-OPENROUTER.cmd](TEST-OPENROUTER.cmd)，或看 [离线复算和 OpenRouter 测试说明](discovery/README.md)。这条流程独立于原网页，需要本机私有语料。

直接用浏览器打开 [index.html](index.html)。选择场景，粘贴用户材料，点「生成模型」。点击图中标题或任意一项可以检查依据、查看原句或编辑文字。手机上从「编辑情景」进入输入区。

示例展示页可以独立打开。试试 [首屏取舍](examples/W2.html)、[论文贡献](examples/P2.html) 和 [注册原型评审](examples/S2.html)。

## 文本与出图

| 模块 | 输入 | 输出 |
| --- | --- | --- |
| [model-text](skills/model-text/SKILL.md) | 方法卡、用户材料、手动排除标记 | 标题、目标、理由、判断、组成、关系、冲突与缺口、可复核的度量、出处 |
| [model-visual](skills/model-visual/SKILL.md) | 一份 visiontree.text/1 文本 | 同源 SVG、响应式静态网页。工作室还可导出双倍分辨率 PNG |

在「模型文本」中编辑名称、判断、理由或说明，保存后图形立即更新。手工改动会被标记。数据、分母或事实发生变化时，请修改原始输入重新生成。重新生成和刷新会清除手动修改。

要复用同一份文案，选择「导出 → 展示文本 JSON」，再在「模型文本 → 从展示文本出图」导入它。预览可以单独下载，不会覆盖当前情景。展示文本不含对话记录和排除清单，但可能含有用户在模型中保留的项目名、原话片段或数字。分享前核对内容。「完整模型 JSON」含全部原始对话，仅用于复核。

## 单独运行

以下命令从仓库根目录运行。使用 Node.js 20+，读取原始方法并运行仓库测试还需 Python 3.10+。构建和出图均无需安装依赖。命令行输入为 UTF-8。以下示例中的 input.txt 是用户材料。

```sh
node model-studio/skills/model-text/generate.cjs S2 input.txt > model.text.json
node model-studio/skills/model-visual/render.cjs model.text.json report.html
node model-studio/skills/model-visual/render.cjs model.text.json report.svg 940
```

也可以直接用现成的 [S2 展示文本](examples/S2.text.json) 验证渲染。渲染器拒绝覆盖已有文件。

```sh
node model-studio/skills/model-visual/render.cjs model-studio/examples/S2.text.json demo.html
```

## 文本协议

- format 固定为 visiontree.text/1。method 标识来源方法。name、question、goal、why、center 保存题目和中心判断。citation、material 标注方法来源。
- parts 保留蓝图中的顺序和稳定键。label、role、insight、meaning、signal 描述名称、作用、判断、说明和证据摘要。state、statusLabel、relation、relationLabel 和 editLabel 描述状态、关系和修改情况。
- 只有同条件下的有效比较才带两项 metrics。label、detail 和 display 是已经写好的文字，ratio 是位于 0 到 1 之间的比例。数据不足时数组为空。调整标题不会改变数值。
- 完整模型保留 method、sourceData、records、nodes、edges 与证据索引。data 里的三份 schema 用于结构化模型初稿。完整模型和初稿都不能直接作为展示文本使用。

## 维护与测试

双击 START.cmd 重新同步方法并打开页面。也可以在仓库根目录依次运行以下命令。

```sh
node model-studio/run.cjs --test
node model-studio/tests/contract.cjs
```

构建器对照 handoff/read.py 与 handoff/dataset.json，验证来源和示例，重新生成 index.html、技能快照、示例、测试报告与初稿 schema。离开仓库后可以运行 node run.cjs --snapshot --test 使用快照，此时会跳过仓库测试。不要直接编辑生成的 HTML。

可选的浏览器回归测试在 model-studio 目录中运行 npm install 后执行 npm run test:ui。默认使用已安装的 Chrome，也可设置 VT_CHROME 指向浏览器可执行文件。测试包含 18 个情景、3 个自定义输入、键盘选取、手工编辑、导入导出、长文排版和窄屏布局。

统一视觉规范位于 [theme.css](skills/model-visual/theme.css)。默认优先使用本机无衬线字体，中文回退至苹方、微软雅黑和 Noto Sans SC。桌面标题 28px，手机标题 23px，判断 17/16px，正文 14px，辅助信息 12–13px。数字采用等宽数字样式。网页与 SVG 共用字形和颜色定义，不请求网络字体。

## 适用范围

当前仅对 W2、P2、S2 三张完整卡做了证据与组成映射。新方法需要提供蓝图、文本逻辑、展示关系及回归样例。单份对话最多 16000 字。规则对跨句指代、含蓄表达和复杂纠正可能识别不全，请用「对话提取」核对。

默认离线运行。模拟接口测试不代表真实模型已验证。独立在线验证未通过时，OpenRouter 保持关闭。只有获得授权且配置专用测试服务和凭据后才应运行 tests/verify.cjs，它会对外发送测试情景并可能产生费用。不要提交密钥或 verification.json。
