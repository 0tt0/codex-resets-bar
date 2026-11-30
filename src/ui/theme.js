// UI 基座：htm 模板、色板、原子组件。展示层只依赖这里与 store 的派生值。

import htm from "https://esm.sh/htm";
import { lucide } from "../icons.js";
import { t } from "../i18n.js";

/** htm → 宿主组件树 { type, props, children } */
export const html = htm.bind((type, props, ...children) => {
  const kids = children.flat(8).filter(c => c !== null && c !== undefined && c !== false)
    .map(c => (typeof c === "string" || typeof c === "number" ? String(c) : c));
  const node = { type, props: props || {} };
  if (kids.length) node.children = kids;
  return node;
});

export const TX = (text, props) => ({ type: "Text", props: { text: String(text ?? ""), ...props } });

/** 奶油纸质色板（单一主题） */
export const C = {
  PAPER: "#fff4dd",
  CARD: "#fffdf7",
  INK: "#26201a",
  ACCENT: "#ff5c2b",
  SUN: "#ffd84d",
  ROSE: "#ffb9cc",
  SKY: "#a5dcff",
  PEACH: "#ffb07a",
  MUTED: "#8a7a63",
  TILE: "#f1e6c8",
  LINE: "#e8d9b0",
  HOVER: "#f3e9cf",
  TODAY: "#b9a883",
  HAIR: "#f0e4c6",
};

export const Icon = (name, size, color, extra) =>
  html`<Icon svg=${lucide(name)} width=${size} height=${size} fontSize=${size} textColor=${color} shrink=${0} ...${extra || {}} />`;

/** 卡片 */
export const card = (children, extra) =>
  html`<Box background=${C.CARD} border=${[1, C.HAIR]} radius=${13} padding=${14} fillWidth shrink=${0} ...${extra || {}}>${children}</Box>`;

/** 图标按钮：悬停变色，busy 时自转 */
export const IconButton = (name, label, onClick, busy) =>
  html`<Column width=${26} height=${26} center radius=${7} shrink=${0} label=${label} tooltip=${label} cursor="pointer"
    hover=${{ background: C.HOVER }} pressed=${{ background: C.TILE }} onClick=${onClick}>
    ${Icon(name, 14, C.INK, busy ? {
      keyframes: { duration: 900, repeat: -1, ease: "linear", frames: [{ at: 0, rotate: 0 }, { at: 1, rotate: 360 }] },
    } : null)}
  </Column>`;

/** 类型徽章：常规重置（橙）/ 备用额度（蜜桃） */
export const TypeBadge = type => {
  const banked = type === "banked";
  return html`<Badge text=${banked ? t("徽章备用") : t("徽章常规")}
    background=${banked ? C.PEACH : C.ACCENT} textColor=${banked ? C.INK : C.CARD}
    fontSize=${10} fontWeight=${600} padding=${[2, 6]} radius=${6} shrink=${0} />`;
};

/** 色块图例 */
export const swatch = (color, label) =>
  html`<Row gap=${4} alignItems="center">
    <Box width=${8} height=${8} radius=${2} background=${color} shrink=${0} />
    ${TX(label, { fontSize: 10, textColor: C.MUTED })}
  </Row>`;
