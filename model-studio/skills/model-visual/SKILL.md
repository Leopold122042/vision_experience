---
name: model-visual
description: 将 visiontree.text/1 展示文本渲染成统一风格的 SVG 模型图和响应式独立 HTML 展示页。用于重新出图、切换画布尺寸、制作离线分享页或统一工作室视觉样式。
---

# 渲染模型

只读取 model-text 输出的展示文本。不要访问原始对话、经验库或在线模型。对完整模型、缺失字段或不支持的格式给出错误提示，请文本层重新导出。

## 运行

从本目录执行，使用 Node.js 20 或更高版本。输出位置必须是新文件。

```sh
node render.cjs model.text.json model.html
node render.cjs model.text.json model.svg
node render.cjs model.text.json mobile.svg 390
```

也可用 - 读取标准输入。SVG 宽度范围为 300 到 1200 像素。默认宽度为 940。独立网页不加载脚本、字体文件或外部资源。

## 排版

- 使用 [theme.css](theme.css) 的统一字体、字重、字号和颜色。图形展示结论、理由、证据和简短出处。独立 HTML 另有可展开的目标和说明。
- 用同一套排版表达不同的关系。W2 分开呈现定位与范围限制。P2 让主要发现与限定性发现汇入同一主张。S2 仅在已提供一对有效的 metrics 时显示同尺度比较条。
- 用 ratio 控制长度，原样呈现 display、detail 和单位。禁止从句子提取数字、计算百分比、改写判断或用默认值补齐缺口。
- 窄屏重排，按行数增高。不得缩小整张桌面图来代替手机布局，不添加省略号。保留冲突、待补和手动修订标记。
- 通过 render.js 的 check、svg 和 page 生成结果。转义用户内容。修改后用窄屏、常规桌面和长文案样例检查标题、证据、来源以及控件。
