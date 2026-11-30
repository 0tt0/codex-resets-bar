// 取数与归一：/status 与 /resets 两个端点，字段缺失一律归一成安全值。

import { ofetch } from "https://esm.sh/ofetch";
import { destr } from "https://esm.sh/destr";
import { API } from "./constants.js";
import { t } from "./i18n.js";

const num = value => (Number.isFinite(value) ? value : null);

const reset = raw => {
  if (!raw || typeof raw !== "object") return null;
  const item = {
    id: String(raw.id || ""),
    type: raw.reset_type === "banked" ? "banked" : "regular",
    at: String(raw.announced_at || ""),
    text: String(raw.text || ""),
    url: String((raw.source && raw.source.url) || ""),
  };
  return item.id || item.at || item.text ? item : null;
};

const status = body => {
  const data = (body && body.data) || {};
  const stats = data.stats || {};
  return {
    latest: reset(data.latest_reset),
    scheduled: reset(data.scheduled_reset),
    watch: reset(data.active_watch),
    total: num(Number(stats.total)),
    lastResetAt: String(stats.last_reset_at || ""),
    daysSinceLast: num(Number(stats.days_since_last)),
    avgIntervalDays: num(Number(stats.avg_interval_days)),
  };
};

/** 取 JSON；非 2xx 与解析失败都抛同一条用户可读错误 */
async function get(path) {
  let text;
  try {
    text = await ofetch(`${API}${path}`, { responseType: "text", retry: 0, timeout: 10000 });
  } catch (e) {
    throw new Error(t("网络错误", (e && e.status) || ""));
  }
  const body = destr(text);
  if (!body || typeof body !== "object") throw new Error(t("格式错误"));
  return body;
}

/** 一次取全：状态 + 全部公告 */
export async function fetchAll() {
  const [st, list] = await Promise.all([get("/status"), get("/resets?limit=100")]);
  const rows = Array.isArray(list && list.data) ? list.data.map(reset).filter(Boolean) : [];
  return { status: status(st), resets: rows };
}
