// Worker 入口：定时刷新 + 拉取式渲染 + 事件。

import { markRead, loading, phase, refresh, reload, state } from "./store.js";
import { notch, panel, tray } from "./ui/panel.js";

export default {
  // env.reason 可能为 "resume"（休眠唤醒后补跑的定时任务），一律照常刷新
  async scheduled(env) {
    await refresh(env);
  },

  render() {
    const notchView = notch();
    return { tray: tray(), panel: panel(), ...(notchView ? { notch: notchView } : {}) };
  },

  event(name, payload) {
    if (!payload) return;
    // 唤醒：电池策略暂停后 / 休眠恢复，立刻补一次（refresh 自带 inflight 去重）
    if (name === "system" && payload.type === "power.resume") {
      void refresh();
      return;
    }
    // 面板展开：算已读；超过 2 分钟未补拉则刷新，避免展示陈旧数据
    if (name === "lifecycle" && payload.type === "expand") {
      markRead();
      if (!loading() && phase() === "ready" && Date.now() - state.lastLoadedAt > 120e3) reload();
    }
  },
};
