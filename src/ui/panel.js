// 面板、托盘与刘海：Header / Hero / Watch / Stats / Calendar / Feed / Footer。
// 只做渲染；取数、状态与交互在 store.js。

import { FEED_COUNT, H, SHOT_HEIGHT, SITE, W } from "../constants.js";
import { isSharing, notchActivity, openSite, phase, reload, loading, setTz, share, state, unreadCount } from "../store.js";
import { CODEX_ICON } from "../icons.js";
import { absTime, daysSince, fmtDays, hhmm, monthLabel, monthLabelWidth, pad2, relTime } from "../time.js";
import { t } from "../i18n.js";
import { C, Icon, IconButton, TX, TypeBadge, card, html, swatch } from "./theme.js";

const updateLine = () => (state.lastLoadedAt ? `${t("更新时间", hhmm(state.lastLoadedAt))}${state.error ? t("请求失败后缀") : ""}` : t("未加载"));

// 1. 头部
const Header = () => html`
  <Column gap=${2} fillWidth shrink=${0}>
    <Row gap=${8} alignItems="center" fillWidth>
      ${TX("Codex Resets", { fontSize: 15, fontWeight: 700, singleLine: true })}
      <Spacer />
      ${TX(updateLine(), { fontSize: 10, textColor: C.MUTED, singleLine: true })}
      ${IconButton("refresh-cw", t("刷新按钮"), reload, loading())}
      ${IconButton("share", t("分享按钮"), share, isSharing())}
    </Row>
    ${TX(t("副标题"), { fontSize: 11, textColor: C.MUTED, singleLine: true })}
  </Column>`;

// 2. Hero：上次重置多久以前 + 绝对时间 + 时区切换
const TZSwitch = () => {
  const seg = (value, label) => {
    const active = state.tz === value;
    return html`<Box padding=${[3, 9]} radius=${6} shrink=${0} cursor="pointer"
      background=${active ? C.INK : C.TILE} onClick=${() => setTz(value)}>
      ${TX(label, { fontSize: 10, fontWeight: 600, singleLine: true, textColor: active ? C.CARD : C.MUTED })}
    </Box>`;
  };
  return html`<Row gap=${0} padding=${2} radius=${8} shrink=${0} background=${C.TILE}
    border=${[1, C.LINE]} alignItems="center">
    ${seg("local", t("本地时区"))}${seg("utc", t("UTC时区"))}
  </Row>`;
};

function Hero() {
  const latest = state.status && state.status.latest;
  return card(html`
    <Row gap=${6} alignItems="center" fillWidth>
      ${TX(t("最新重置标题"), { fontSize: 11, textColor: C.MUTED, singleLine: true })}
      <Spacer />
      ${TZSwitch()}
    </Row>
    ${latest && latest.at ? html`
      <Column gap=${5} fillWidth padding=${[2, 0, 0, 0]}>
        ${TX(relTime(latest.at), { fontSize: 34, fontWeight: 700, singleLine: true })}
        <Row gap=${8} alignItems="center" wrap>
          ${TX(absTime(latest.at, state.tz === "utc"), { fontSize: 11, textColor: C.MUTED })}
          ${TypeBadge(latest.type)}
        </Row>
      </Column>` : html`
      <Column gap=${6} padding=${[10, 0]}>
        ${TX(t("暂无数据"), { fontSize: 26, fontWeight: 700 })}
        ${TX(t("等待数据"), { fontSize: 11, textColor: C.MUTED })}
      </Column>`}`);
}

// 3. 值守：待定重置 / 进行中的值守（都可能没有）
function Watch() {
  const s = state.status;
  const slot = (title, item) => {
    if (!item || (!item.at && !item.text)) return null;
    return html`<Column gap=${4} fillWidth>
      <Row gap=${6} alignItems="center" wrap>
        ${TX(title, { fontSize: 11, fontWeight: 600, textColor: C.ACCENT, singleLine: true })}
        ${item.at ? TX(relTime(item.at), { fontSize: 11, singleLine: true }) : null}
        ${item.at ? TX(absTime(item.at, state.tz === "utc"), { fontSize: 10, textColor: C.MUTED, singleLine: true }) : null}
      </Row>
      ${item.text ? TX(item.text, { fontSize: 12, lineHeight: 1.4 }) : null}
    </Column>`;
  };
  const scheduled = slot(t("待定重置"), s.scheduled);
  const watch = slot(t("值守中"), s.watch);
  if (!scheduled && !watch) return null;
  return card(html`
    ${TX(t("值守标题"), { fontSize: 12, fontWeight: 600 })}
    <Column gap=${10} fillWidth padding=${[6, 0, 0, 0]}>
      ${scheduled}${watch}
      ${TX(t("值守说明"), { fontSize: 10, textColor: C.MUTED })}
    </Column>`);
}

// 4. 统计瓦片
const recentCount = days => {
  const cut = Date.now() - days * 864e5;
  return state.resets.filter(r => Date.parse(r.at) >= cut).length;
};

function Stats() {
  const s = state.status;
  const tile = (bg, label, value) => html`<Box background=${bg} border=${[1, C.HAIR]} radius=${10}
    padding=${[10, 10]} grow=${1} basis=${0}>
    <Column gap=${2}>
      ${TX(label, { fontSize: 10, singleLine: true })}
      ${TX(value, { fontSize: 16, fontWeight: 700, singleLine: true })}
    </Column>
  </Box>`;
  return html`<Grid columns=${3} gap=${8} fillWidth shrink=${0}>
    ${tile(C.SUN, t("统计次数"), s && s.total != null ? t("统计次数值", s.total) : "—")}
    ${tile(C.ROSE, t("统计间隔"), s && s.avgIntervalDays != null ? t("统计间隔值", s.avgIntervalDays) : "—")}
    ${tile(C.SKY, t("统计近期"), t("统计近期值", recentCount(30)))}
  </Grid>`;
}

// 5. 日历热力图：近 4 个月，橙=常规、蜜桃=备用
function Calendar() {
  const marks = {};
  for (const r of state.resets) {
    if (!r.at) continue;
    const key = r.at.slice(0, 10);
    if (!(key in marks)) marks[key] = r.type;   // 同一天多条取最新
  }
  const today = new Date();
  const todayKey = `${today.getFullYear()}-${pad2(today.getMonth() + 1)}-${pad2(today.getDate())}`;

  const rows = [];
  for (let back = 3; back >= 0; back -= 1) {
    const first = new Date(today.getFullYear(), today.getMonth() - back, 1);
    const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    const prefix = `${first.getFullYear()}-${pad2(first.getMonth() + 1)}-`;
    const cells = [];
    for (let day = 1; day <= days; day += 1) {
      const key = prefix + pad2(day);
      const type = marks[key];
      cells.push(html`<Box aspectRatio=${1} radius=${2} grow=${1} basis=${0} shrink=${1}
        background=${type ? (type === "banked" ? C.PEACH : C.ACCENT) : C.TILE}
        opacity=${key > todayKey ? 0.35 : 1}
        tooltip=${t("日历格提示", key, type)}
        ...${key === todayKey ? { border: [1, C.TODAY] } : {}} />`);
    }
    rows.push(html`<Row gap=${8} alignItems="center" fillWidth>
      ${TX(monthLabel(first.getMonth()), { fontSize: 10, textColor: C.MUTED, width: monthLabelWidth(), shrink: 0 })}
      <Row gap=${2} fillWidth grow=${1} basis=${0}>${cells}</Row>
    </Row>`);
  }

  return card(html`
    ${TX(t("日历标题"), { fontSize: 12, fontWeight: 600 })}
    <Column gap=${4} fillWidth padding=${[8, 0, 0, 0]}>${rows}</Column>
    <Row gap=${12} padding=${[8, 0, 0, 0]}>
      ${swatch(C.ACCENT, t("图例常规"))}${swatch(C.PEACH, t("图例备用"))}
    </Row>`);
}

// 6. 公告流
const FeedItem = item => html`
  <Box background=${C.CARD} border=${[1, C.HAIR]} radius=${10} padding=${[10, 12]}
       fillWidth shrink=${0} tooltip=${absTime(item.at, state.tz === "utc") + (item.url ? t("公告点击提示") : "")}
       hover=${{ background: item.url ? C.HOVER : C.CARD }}
       cursor=${item.url ? "pointer" : "default"}
       ...${item.url ? { onClick: () => $metrix.openURL(item.url) } : {}}>
    <Column gap=${4} fillWidth>
      <Row gap=${6} alignItems="center" wrap>
        ${TypeBadge(item.type)}
        ${TX(relTime(item.at), { fontSize: 11, fontWeight: 600 })}
      </Row>
      ${item.text ? TX(item.text, { fontSize: 12, lineHeight: 1.4 }) : null}
    </Column>
  </Box>`;

function Feed() {
  const list = state.resets;
  const shown = list.slice(0, FEED_COUNT);
  return html`<Column gap=${8} fillWidth shrink=${0}>
    <Row gap=${6} alignItems="center" fillWidth>
      ${TX(t("公告标题"), { fontSize: 12, fontWeight: 600 })}
      ${TX(list.length ? t("公告计数", shown.length, list.length) : "", { fontSize: 10, textColor: C.MUTED })}
    </Row>
    ${shown.map(FeedItem)}
    ${list.length > FEED_COUNT ? html`<Row center fillWidth>
      <Link text=${t("查看全部")} url=${SITE} href=${SITE} fontSize=${10} textColor=${C.MUTED} />
    </Row>` : null}
  </Column>`;
}

const Footer = () => TX(t("页脚"), { fontSize: 10, textColor: C.MUTED, textAlign: "center", lineHeight: 1.4, padding: [2, 0, 6, 0] });

// 7. 空态
const Banner = () => html`
  <Row gap=${8} padding=${[8, 10]} radius=${8} background=${C.ROSE} border=${[1, C.INK]}
       alignItems="center" fillWidth shrink=${0}>
    ${Icon("triangle-alert", 13, C.INK)}
    ${TX(state.error, { fontSize: 11, grow: 1, shrink: 1, lineHeight: 1.3 })}
    <Button onClick=${reload}>${t("重试")}</Button>
  </Row>`;

const Problem = () => html`
  <Column gap=${10} center padding=${[36, 20]} fillWidth grow=${1}>
    ${Icon("triangle-alert", 22, C.ACCENT)}
    ${TX(t("加载失败"), { fontSize: 14, fontWeight: 600, textAlign: "center" })}
    ${TX(state.error, { fontSize: 11, textColor: C.MUTED, textAlign: "center", lineHeight: 1.35 })}
    <Button onClick=${reload}>${t("重试")}</Button>
  </Column>`;

const Loading = () => html`
  <Column gap=${12} center padding=${[40, 20]} fillWidth>
    <Spinner />
    ${TX(t("加载中"), { fontSize: 12, textColor: C.MUTED })}
  </Column>`;

function Body() {
  const p = phase();
  if (p === "problem") return Problem();
  if (p === "loading") return Loading();
  return html`
    <Column gap=${12} padding=${[14, 16, 10, 16]} fillWidth>
      ${state.error ? Banner() : null}
      ${Header()}${Hero()}${Watch()}${Stats()}${Calendar()}${Feed()}${Footer()}
    </Column>`;
}

// ---------------------------------------------------------------------------
// 托盘 / 刘海 / 面板
// ---------------------------------------------------------------------------

/** 距上次重置天数：优先用接口给的，缺了按公告时间自算 */
const daysSinceLast = () => {
  const s = state.status;
  const latest = s && s.latest;
  return (s && s.daysSinceLast != null ? s.daysSinceLast : null)
    ?? daysSince((s && s.lastResetAt) || (latest && latest.at) || "");
};

// 菜单栏标题与刘海右翼都受宿主「≤4 字符」约束：脏数据（负数/三位数天）会越界，
// 与 agy 版一致地钳到 4 字符。
const daysBadge = days => {
  const text = `${fmtDays(days)}d`;
  return text.length > 4 ? "999d" : text;
};

const shortText = (text, max) => {
  const s = String(text || "").replace(/\s+/g, " ").trim();
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
};

/** 最近 N 天每天的重置密度（local 日期；按 regular / banked 分开计数） */
function dayCounts(days) {
  const buckets = {};
  for (const r of state.resets) {
    if (!r.at) continue;
    const key = r.at.slice(0, 10);
    const bucket = (buckets[key] ||= { regular: 0, banked: 0 });
    bucket[r.type === "banked" ? "banked" : "regular"] += 1;
  }
  const out = [];
  for (let back = days - 1; back >= 0; back -= 1) {
    const d = new Date(Date.now() - back * 864e5);
    out.push(buckets[`${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`] || { regular: 0, banked: 0 });
  }
  return out;
}

// 托盘面积图：近 30 天，宽 119（16..240 整数）、height 必须字面量 22
const TRAY_DAYS = 30;
const TRAY_WIDTH = 119;
const TRAY_HEIGHT = 22;
const TRAY_MENU_ANNOUNCEMENTS = 3;

/**
 * tray.content（仅 macOS，需 caniuse("render.tray.content")）：近 30 天重置密度面积图。
 * 宿主类型 Metrix.TrayContentRoot 要求根节点带 type，尺寸在 props.width/props.height；
 * 这里只有 Row / Chart 两种节点，Box/background 等面板组件在 tray.content 里不存在。
 * 双色：两条 series（regular / banked）对应日历的橙 / 蜜桃两种类型。
 */
function trayContent() {
  if (!state.caps.trayContent) return null;
  const counts = dayCounts(TRAY_DAYS);
  const series = key => ({
    name: key === "banked" ? t("徽章备用") : t("徽章常规"),
    points: counts.map((day, index) => ({ x: index, y: day[key] })),
  });
  return {
    type: "Row",
    props: { width: TRAY_WIDTH, height: TRAY_HEIGHT, alignItems: "center" },
    children: [{
      type: "Chart",
      props: {
        width: TRAY_WIDTH,
        height: TRAY_HEIGHT,
        type: "area",
        series: [series("regular"), series("banked")],
      },
    }],
  };
}

/** tray.menu：未读徽章 + 最新公告相对时间 + 最近 3 条子菜单；菜单项带 id 便于就地 patch */
function trayMenu() {
  const latest = state.status && state.status.latest;
  const unread = unreadCount();
  // id 必须稳定且唯一：宿主按 id 就地 patch，两条无 id 的公告会撞成同一个 announcement-，
  // 刷新时后一条的内容会打到前一条上，所以与 agy 一样加 index 兜底。
  const items = state.resets.slice(0, TRAY_MENU_ANNOUNCEMENTS).map((r, index) => ({
    id: `announcement-${r.id || index}`,
    label: shortText(r.text, 40) || t("公告标题"),
    ...(r.at ? { subtitle: relTime(r.at) } : {}),
    onClick: () => $metrix.openURL(r.url || SITE),
  }));
  const menu = [{ id: "open-site", label: t("菜单打开官网"), onClick: openSite }];
  if (items.length) {
    menu.unshift({
      id: "announcements",
      label: t("最新公告"),
      ...(latest && latest.at ? { subtitle: relTime(latest.at) } : {}),
      ...(unread > 0 ? { badge: String(unread) } : {}),
      items,
    });
  }
  return menu;
}

export function tray() {
  const s = state.status;
  const latest = s && s.latest;
  const days = daysSinceLast();
  const content = trayContent();
  const item = {
    icon: CODEX_ICON,
    iconTemplate: true,
    // 不支持 tray.content 的宿主（非 macOS / 旧版）继续用 title 降级
    title: days != null ? daysBadge(days) : state.error ? "!" : "—",
    tooltip: latest && latest.text ? `Codex Resets · ${t("托盘最近重置")}${relTime(latest.at)} · ${latest.text.slice(0, 60)}` : "Codex Resets",
    menu: trayMenu(),
    ...(content ? { content } : {}),
  };
  if (!state.status && state.error) item.error = state.error;
  return item;
}

/** 刘海（Plus）：compact 只留天数，expanded 给最新公告摘要与官网入口 */
export function notch() {
  if (!state.caps.notch) return null;
  const latest = state.status && state.status.latest;
  const days = daysSinceLast();
  const badge = days != null ? daysBadge(days) : "—";
  const activity = notchActivity();
  return {
    compact: {
      leading: Icon("refresh-cw", 12, C.CARD),
      trailing: TX(badge, { fontSize: 11, fontWeight: 600, textColor: C.CARD, singleLine: true }),
    },
    minimal: TX(badge, { fontSize: 11, fontWeight: 600, textColor: C.CARD, singleLine: true }),
    expanded: html`<Column gap=${8} padding=${[10, 12]} width=${300}>
      <Row gap=${6} alignItems="center">
        ${TX(t("最新公告"), { fontSize: 11, fontWeight: 600, textColor: C.MUTED, singleLine: true })}
        ${latest && latest.at ? TX(relTime(latest.at), { fontSize: 11, textColor: C.MUTED, singleLine: true }) : null}
      </Row>
      ${TX(shortText((latest && latest.text) || t("暂无数据"), 90), { fontSize: 12, lineHeight: 1.35, textColor: C.CARD })}
      <Row>
        <Box padding=${[4, 10]} radius=${6} background=${C.CARD} shrink=${0} cursor="pointer" onClick=${openSite}>
          ${TX(t("打开官网"), { fontSize: 11, fontWeight: 600, textColor: C.INK, singleLine: true })}
        </Box>
      </Row>
    </Column>`,
    ...(activity ? { activity } : {}),
  };
}

export function panel() {
  // 分享态：把 Scroll 换成撑到截图高度的 Column，内容溢出渲染即可截全；常规态高度恒定
  const inner = isSharing()
    ? html`<Column fillWidth height=${SHOT_HEIGHT} background=${C.PAPER}>${Body()}</Column>`
    : html`<Scroll grow=${1} basis=${0} fillWidth>${Body()}</Scroll>`;
  return html`<Column width=${W} height=${H} fontSize=${13} textColor=${C.INK} background=${C.PAPER}
    shortcuts=${{ "CmdOrCtrl+R": reload }}>${inner}</Column>`;
}
