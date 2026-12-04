# Codex Resets Bar

[English](README.md) · **简体中文**

Codex 额度什么时候重置，你不用再盯着官网刷新。

一个常驻菜单栏的 [Metrix.Bar](https://metrix.bar) 看板，盯着 OpenAI Codex 的重置公告，一有动静就告诉你。

## 安装

点开下面的链接，再打开下载好的文件即可 —— Metrix.Bar 直接导入 `.bar`。

- [`codex-resets.bar`](https://cdn.jsdelivr.net/gh/0tt0/codex-resets-bar@v0.5.0/codex-resets.bar)

也可以把下面这行粘到浏览器地址栏，直接从 CDN 导入：

```text
metrixbar://install?url=https%3A%2F%2Fcdn.jsdelivr.net%2Fgh%2F0tt0%2Fcodex-resets-bar%40v0.5.0%2Fcodex-resets.bar&sha256=1664566545a2fbbb9c033766932a99f14902a37054f37addf44e4904a4521df7
```

GitHub 渲染 Markdown 时会剥离自定义协议，所以这里以可复制文本给出。

看板语言跟随 Metrix.Bar 宿主显示语言——`zh*` 显示中文，其余显示英文。语言在 Worker 创建（安装或重载看板）时捕获，切换系统或宿主语言后需重载看板才生效。

## 它能帮你做什么

- **一眼知道上次重置过去多久**，可切本地时间或 UTC。
- **分清常规重置与备用额度**，标签不同。
- **近四个月日历**，看到节奏而不只是最新一次。
- **菜单栏 30 天点阵**，一眼扫完近况，橙是常规重置、蜜桃是备用额度。
- **顺手掌握进度**：近 30 天次数、平均间隔、距上次天数。
- **新公告才发通知**，刚装完不会蹦出过期的；点击通知直达公告原文。
- **菜单里有公告**：未读数、多久之前，点一条直接打开原文。
- **支持刘海（Plus）**，刘海区显示距上次重置天数，点开展开最新公告。
- **断网或重启后显示缓存的上次数据**，并标注上次失败。
- **点一下把面板截图复制到剪贴板**。

![Codex Resets 面板：最近一次重置、统计、四个月日历与公告流](docs/screenshot.webp)

## 补充说明

每 2 分钟刷新一次；请求失败会保留上一次的数据并给出重试，不会变成空面板。请求直连 `codex-resets.com`，本机需要能访问该域名。提醒默认开启，可在看板设置里关闭。

## 开发

架构分层、显式状态机、依赖策略（运行时从 esm.sh 引入）以及踩过的宿主坑，见 [AGENTS.md](AGENTS.md)。

## 来源与许可

数据来自 [codex-resets.com](https://codex-resets.com) 的公开 API，与本项目无隶属关系，也不代表 OpenAI。

[Apache-2.0](LICENSE)。「OpenAI」「Codex」为 OpenAI 商标，仅用于标识所监控的服务。
