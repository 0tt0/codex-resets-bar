// 状态与状态机。宿主是拉取式渲染：改完状态后统一 $metrix.invalidate()。
//
// 四个显式状态机：
//   1. fetch  —— status: idle | loading | ready | error，inflight 单一来源去重
//   2. tz     —— 时区显示 local | utc，localStorage 持久化
//   3. notify —— seenId：首次只记录（武装），之后 id 变化才提醒
//                readId：已读点（托盘未读徽章），面板展开即推进
//                activityId/activityUntil：刘海 activity，新公告 30 分钟内提示
//   4. share  —— 截图态：先渲染完整内容，截完恢复

import { fetchAll } from "./api.js";
import { SHOT_HEIGHT, SITE } from "./constants.js";
import { setLang, t } from "./i18n.js";
import { relTime } from "./time.js";

const SNAP_KEY = "snapshot.v1";
const TZ_KEY = "tz";
const READ_KEY = "read.v1";
const ACTIVITY_MS = 30 * 60e3;

export const state = {
  status: null,      // /status 归一结果
  resets: [],        // 公告列表（时间倒序）
  fetch: "idle",     // idle | loading | ready | error
  error: "",         // 最近一次失败原因（失败时保留旧数据）
  lastLoadedAt: 0,
  seenId: "",        // 通知武装
  readId: "",        // 已读点（未读徽章基准）
  activityId: "",    // 刘海 activity 的公告 id
  activityUntil: 0,  // 刘海 activity 失效时间戳
  caps: { trayContent: false, notch: false }, // $metrix.caniuse 是异步的，load 时 await 一次存这里
  notifyEnabled: true, // 「新重置提醒」开关缓存（reload() 不带 env）
  tz: "local",
  sharing: false,
};

// 持久化：失败即忽略（宿主禁用 localStorage 时退化为会话内）
const read = (key, fallback) => {
  try { return JSON.parse(globalThis.localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
};
const write = (key, value) => {
  try { globalThis.localStorage.setItem(key, JSON.stringify(value)); } catch { /* 忽略 */ }
};

const cached = read(SNAP_KEY, null);
if (cached && cached.status) {
  state.status = cached.status;
  state.resets = cached.resets || [];
  state.lastLoadedAt = cached.at || 0;
  state.fetch = "ready";
}
state.tz = read(TZ_KEY, "local") === "utc" ? "utc" : "local";
state.readId = String(read(READ_KEY, "") || "");

// ---------------------------------------------------------------------------
// 派生
// ---------------------------------------------------------------------------
export const loading = () => state.fetch === "loading";
export const isSharing = () => state.sharing;

/** 有数据就照常显示（失败降级为横幅）；没数据则加载或报错 */
export const phase = () => (state.status ? "ready" : state.fetch === "error" ? "problem" : "loading");

/** 未读公告数：列表时间倒序，已读点之前的条数即未读 */
export function unreadCount() {
  if (!state.readId) return 0;
  const index = state.resets.findIndex(r => r.id === state.readId);
  return index > 0 ? index : 0;
}

/** 刘海 activity：新公告后 30 分钟内有效（过期由宿主按 expiresAt 收走） */
export const notchActivity = () =>
  (state.activityId && state.activityUntil > Date.now() ? { id: state.activityId, expiresAt: state.activityUntil } : null);

/** 面板展开 = 已读：把已读点推到最新公告，清掉托盘未读徽章 */
export function markRead() {
  const latest = state.status && state.status.latest;
  if (!latest || !latest.id || latest.id === state.readId) return;
  state.readId = latest.id;
  write(READ_KEY, state.readId);
  $metrix.invalidate();
}

// ---------------------------------------------------------------------------
// 交互
// ---------------------------------------------------------------------------
export const openSite = () => $metrix.openURL(SITE);

export function setTz(value) {
  state.tz = value;
  write(TZ_KEY, value);
  $metrix.invalidate();
}

// ---------------------------------------------------------------------------
// 状态机 1：fetch
// ---------------------------------------------------------------------------
let inflight = null;

/** 能力探测：$metrix.caniuse 返回 Promise，load 时 await 一次写 state.caps，render 里同步读布尔 */
async function probeCaps() {
  const probe = async name => {
    try { return !!(await $metrix.caniuse(name)); } catch { return false; }
  };
  const [trayContent, notch] = await Promise.all([probe("render.tray.content"), probe("render.notch")]);
  state.caps = { trayContent, notch };
}

async function load(env) {
  // 通知开关缓存：面板展开 / power.resume / 手动刷新走的是不带 env 的 reload()，
  // 若在 notify() 里直接读 env.inputs，那三条路径会退化成「开关为开」。
  if (env && env.inputs) state.notifyEnabled = env.inputs.notifyEnabled !== false;
  try { setLang(await $metrix.system("app.locale")); } catch { /* 沿用 navigator.language */ }
  await probeCaps();
  const { status, resets } = await fetchAll();
  state.status = status;
  state.resets = resets;
  state.error = "";
  state.lastLoadedAt = Date.now();
  state.fetch = "ready";
  write(SNAP_KEY, { status, resets, at: state.lastLoadedAt });
  notify(env, status.latest);
}

/** 状态机 3：只在 id 变化时提醒；首次只记录 */
function notify(env, latest) {
  if (!latest || !latest.id) return;
  const changed = state.seenId && state.seenId !== latest.id;
  const enabled = state.notifyEnabled !== false;
  if (changed) {
    // 刘海 activity 与通知开关无关：只是面板里的高亮
    state.activityId = latest.id;
    state.activityUntil = Date.now() + ACTIVITY_MS;
    if (enabled) {
      const body = latest.text.length > 120 ? `${latest.text.slice(0, 117)}…` : latest.text;
      // tag 带公告 id：同一条公告只替换不堆叠；group 让同看板通知归拢
      const note = new Notification(t("通知标题"), {
        body: body || t("通知兜底"),
        tag: `reset-${latest.id}`,
        group: "codex-resets",
        ...(latest.at ? { subtitle: relTime(latest.at) } : {}),
      });
      if (latest.url) note.onclick = () => $metrix.openURL(latest.url);
      // toast 不是必须能力：缺了不能把已经成功加载的状态打成 error
      try { if (typeof $metrix.toast === "function") $metrix.toast(t("通知标题")); } catch { /* 忽略 */ }
    }
  }
  state.seenId = latest.id;
  if (!state.readId) {
    // 首次装载只推进已读点（武装），不亮未读徽章
    state.readId = latest.id;
    write(READ_KEY, state.readId);
  }
}

export function refresh(env) {
  if (inflight) return inflight;
  state.fetch = "loading";
  $metrix.invalidate();
  inflight = load(env)
    .catch(e => {
      state.fetch = "error";
      state.error = String((e && e.message) || e);
    })
    .finally(() => {
      inflight = null;
      $metrix.invalidate();
    });
  return inflight;
}
export const reload = () => { void refresh(); };

// ---------------------------------------------------------------------------
// 状态机 4：截图 —— 先切分享态渲染完整内容，等 commit 再截
// ---------------------------------------------------------------------------
export function share() {
  if (state.sharing) return;
  if (typeof ($metrix.panel && $metrix.panel.screenshot) !== "function") {
    $metrix.notify("Codex Resets", t("截图不支持"));
    return;
  }
  state.sharing = true;
  $metrix.invalidate();
  setTimeout(async () => {
    try {
      const blob = await $metrix.panel.screenshot({ scale: 2, height: SHOT_HEIGHT });
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      $metrix.notify("Codex Resets", t("截图成功"));
    } catch (e) {
      $metrix.notify("Codex Resets", t("截图失败", String((e && e.message) || e)));
    } finally {
      state.sharing = false;
      $metrix.invalidate();
    }
  }, 1500);
}
