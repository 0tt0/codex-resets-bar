# Codex Resets Bar

[English](README.md) · **简体中文**

别再错过 Codex 的额度重置。

<img src="docs/screenshot.webp" width="520" alt="Codex Resets 面板：最近一次重置、统计、四个月日历与公告流">

[Metrix.Bar](https://metrix.bar) 的菜单栏看板：盯着 OpenAI Codex 的重置公告，一有新的就告诉你——菜单栏、看板、刘海和桌面小组件里都能看到。

## 安装

打开下面的链接，再打开下载到的文件即可——Metrix.Bar 能直接导入 `.bar` 看板。

- [`codex-resets.bar`](https://cdn.jsdelivr.net/gh/0tt0/codex-resets-bar@v0.5.0/codex-resets.bar)

或者把下面这串粘到浏览器地址栏，直接从 CDN 导入：

```text
metrixbar://install?url=https%3A%2F%2Fcdn.jsdelivr.net%2Fgh%2F0tt0%2Fcodex-resets-bar%40v0.5.0%2Fcodex-resets.bar&sha256=1664566545a2fbbb9c033766932a99f14902a37054f37addf44e4904a4521df7
```

GitHub 会过滤掉 Markdown 里的自定义 scheme，所以这行是待复制的文本而不是可点的链接。

## 能做什么

- **距上次重置过了多久**，本地时间或 UTC 任选。
- **常规重置与存留（banked）重置**分开标注。
- **四个月日历**——看的是节奏，不只是最新一条。
- **菜单栏 30 天点带**——最近 30 天一眼扫完，常规重置是橙色，存留重置是浅橙。
- **节奏统计**——30 天内重置次数、平均间隔、距上次几天。
- **有新公告时发通知**——安装时不会拿旧公告打扰你；点通知直接跳到那条公告。
- **带最新公告的菜单**——未读数、距今多久，点一下打开任意一条。
- **刘海支持**（Plus）——刘海里显示距上次重置的天数，点开是最新公告。
- **重启或断网后有缓存**——显示上一次的好数据，并标明这是上次刷新失败。
- **一键截图分享。**

## 注意事项

- 每 **2 分钟**刷新一次。请求失败时保留上次的好数据，并提供重试。
- 请求直连 `codex-resets.com`，因此该域名必须可达。
- 提醒默认开启，可在设置里关掉。
- 界面语言跟随 Metrix.Bar 的显示语言（`zh*` 为中文，其余为英文）。

## 来源与许可

数据来自公开的 [codex-resets.com](https://codex-resets.com) API。与 codex-resets.com、OpenAI 均无关联。

从源码构建、架构说明与所规避的宿主怪癖都写在 [AGENTS.md](AGENTS.md) 里。

[Apache-2.0](LICENSE)。「OpenAI」「Codex」是 OpenAI 的商标，此处仅用于指明所监控的服务。
