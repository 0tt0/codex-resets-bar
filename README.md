# Codex Resets Bar

**English** · [简体中文](README.zh-CN.md)

Never miss a Codex quota reset again.

A menu bar dashboard for [Metrix.Bar](https://metrix.bar) that watches OpenAI Codex reset announcements and tells you when one lands.

## Install

Open the link, then open the downloaded file — Metrix.Bar imports `.bar` files directly.

- [`codex-resets.bar`](https://cdn.jsdelivr.net/gh/0tt0/codex-resets-bar@v0.4.1/codex-resets.bar)

Or paste this into your browser's address bar to import straight from the CDN:

```text
metrixbar://install?url=https%3A%2F%2Fcdn.jsdelivr.net%2Fgh%2F0tt0%2Fcodex-resets-bar%40v0.4.1%2Fcodex-resets.bar&sha256=37037299d08f08104c5f52649f70f1ab07a7970213edde3088c5e711e38c703d
```

GitHub strips custom schemes from rendered Markdown, so that link is copyable text rather than a clickable anchor.

The dashboard language follows your Metrix.Bar display language — Chinese for `zh*` locales, English otherwise. The language is captured when the dashboard's Worker is created, so reload the dashboard after switching your system or host language.

## What you get

- **How long since the last reset**, in local time or UTC.
- **Regular vs. banked** resets, labelled differently.
- **A four-month calendar** — the rhythm, not just the latest entry.
- **Pace**: resets in 30 days, average interval, days since the last.
- **A notification when a new announcement drops**, and never a stale one on install. Click it to jump straight to the announcement.
- **Cached data after a restart or offline**: the last good data is shown, marked as last failed.
- **One-click screenshot sharing.**

![The Codex Resets panel: latest reset, stats, a four-month calendar and recent announcements](screenshot-en.webp)

## Good to know

It refreshes every 2 minutes; a failed request keeps the last good data and offers Retry. Requests go straight to `codex-resets.com`, so that host must be reachable. Alerts are on by default and can be turned off in dashboard settings.

## Development

See [AGENTS.md](AGENTS.md) for the architecture, the explicit state machines, the dependency policy (esm.sh at runtime) and the host quirks this project works around.

## Credits & license

Data comes from the public [codex-resets.com](https://codex-resets.com) API. Not affiliated with codex-resets.com or OpenAI.

[Apache-2.0](LICENSE). "OpenAI" and "Codex" are trademarks of OpenAI, used only to identify the monitored service.
