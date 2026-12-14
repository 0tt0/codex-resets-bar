# AGENTS.md

给接手这个仓库的 agent / 开发者看的实现说明。使用者文档见 [README](README.md)。

## 架构

```
src/
├─ main.js        Worker 入口：scheduled / render / event
├─ store.js       状态与四个状态机
├─ api.js         取数：ofetch + destr，形状归一
├─ time.js        dayjs 格式化（相对时间 / 绝对时间 / 月份标签）
├─ icons.js       lucide 内联图标 + Codex 官方 mark
├─ brand.js       Codex 单色 mark（构建脚本也从这里取，故与 icons.js 分开）
├─ constants.js   尺寸、接口地址、展示条数
├─ i18n.js        中英文案（键名即中文原文）
└─ ui/
   ├─ theme.js    色板 + 原子组件（htm 模板）
   └─ panel.js    Header / Hero / Watch / Stats / Calendar / Feed / Footer
```

依赖方向单向：`ui/* → ui/theme → store → api / time → constants`。`api.js` 不引用任何 UI。

`brand.js` 单独存在是因为 `build.mjs` 需要它注入根元素图标，而 `icons.js` 会 import esm.sh 的 lucide —— Node 无法加载 https 模块。

## 状态机

全部在 `store.js`，都是显式字段。

| 机器 | 字段 | 状态 | 说明 |
| --- | --- | --- | --- |
| fetch | `fetch` | `idle` / `loading` / `ready` / `error` | `inflight` Promise 去重；失败保留旧数据 |
| phase | 派生 | `ready` / `loading` / `problem` | 有数据就是 ready（错误降级为横幅） |
| tz | `tz` | `local` / `utc` | 时间显示时区，localStorage 持久化 |
| notify | `seenId` | 已武装 / 未武装 | 重启从快照恢复，首次无快照时只记录最新公告 id（不通知），之后 id 变化才提醒 |
| share | `sharing` | `true` / `false` | 截图前先切「分享态」渲染完整内容，截完恢复 |

## 依赖策略

第三方库**运行时**从 esm.sh 引入，不落库（构建时 `external: ["https://*"]`）。当前用到：`htm`、`lucide`、`dayjs`（含 relativeTime 插件）。

`es-toolkit`（主包超出 15s 预算、子路径 404）与 `date-fns`（冷启动 6.2s）实测不可用，别再加回来。

## 构建与校验

```sh
pnpm install
pnpm build      # src/ → codex-resets.bar
pnpm check      # XML、脚本语法、与 src/ 构建一致
```

- `pnpm-workspace.yaml` 的 `allowBuilds: esbuild` 是 pnpm 12 的构建脚本授权；`package.json` 里的 `pnpm.onlyBuiltDependencies` 在 pnpm 12 已被忽略（实测打 WARN），不要再往 package.json 里加。

## 宿主能力边界（实测）

- **离线兜底用 localStorage，不用 `caches`**：少一个 `apis` 权限，逻辑也少一层。缓存的是归一后的 `{status, resets, at}`。
- **`Progress` / `Badge` 等组件用 `textColor` 着色**；面板 `Progress` 的 `color` 不存在。
- **htm 里 `undefined` 会被当成属性值**：条件属性用 `...${{ k: v }}` 展开。
- **自定义请求头会炸**：只传 `Accept`，别传 `User-Agent`。
- **截图必须先等面板 commit**：同步直调 `$metrix.panel.screenshot` 会报 context canceled，所以 `share()` 里先 `invalidate()` 再 `setTimeout`。
- **分享态高度固定**（`SHOT_HEIGHT`）：常规面板 600 高 + `Scroll` 会裁掉内容，分享态换成 `Column` 才能截全。

## 截图

`README` 里的图由本地 API 真实渲染：

```sh
POST /v0/check  {"source": "...", "scheduled": true, "screenshot": {"theme": "light", "width": 380, "height": 600, "scale": 2}}
```
