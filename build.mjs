// 构建：esbuild 打包 src/main.js（format=esm，第三方库运行时从 esm.sh 引入），注入 .bar 模板写出 codex-resets.bar。
//   node build.mjs         构建
//   node build.mjs --check 校验仓库内 codex-resets.bar：XML 良构、CDATA 语法、apis 与调用点审计、构建新鲜度
import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, statSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CODEX_ICON } from "./src/brand.js";

const OUT = "codex-resets.bar";
const VERSION = "0.5.1";

// <script apis> 的唯一来源：声明必须覆盖调用点，且不留未用声明（由 auditApis 校验）。
// shell = $metrix.openURL / openPath / showItemInFolder / beep；app = $metrix.system("app.…")。
const APIS = ["screenshot", "clipboard", "shell", "notification", "app", "localStorage"];

async function bundle() {
  const result = await build({
    entryPoints: ["src/main.js"],
    bundle: true,
    format: "esm",
    target: "es2022",
    write: false,
    logLevel: "silent",
    // 第三方库运行时从 esm.sh 引入，构建期保持为 import 语句
    external: ["https://*"],
  });
  const js = result.outputFiles[0].text.trimEnd();
  if (js.includes("]]>")) throw new Error("esbuild 产物包含 CDATA 结束符 ]]>，无法嵌入 .bar");
  if (/\brequire\s*\(/.test(js)) throw new Error("esbuild 产物包含 require()，应为纯 ESM");
  return js;
}

// .bar 模板：根元素全部属性 + permissions + inputs + docs + script CDATA。
// 与 v0.2.0 保持一致：无 XML 声明，直接以 <bar> 开头。script 为构建产物，源码在 src/，请勿手改此文件。
// description/docs/inputs 默认英文，<locale lang="zh-Hans"> 提供简体中文（0.2.0–0.3.3 旧宿主忽略 locale，显示默认）。
const template = js => `<bar protocol-version="0"
     id="codex-resets"
     title="Codex Resets"
     version="${VERSION}"
     license="Apache-2.0"
     category="ai"
     refresh="2m"
     keep-alive="true"
     placements="menubar"
     open-mode="flyout"
     pause-on-battery="true"
     notch="true"
     description="Track Codex quota resets and get notified when a new announcement drops."
     homepage="https://github.com/0tt0/codex-resets-bar"
     icon="${CODEX_ICON}">

  <locale lang="zh-Hans" description="追踪 Codex 额度重置公告，新公告即提醒" />

  <permissions>
    <network origin="https://esm.sh" />
    <network origin="https://codex-resets.com" />
  </permissions>

  <inputs>
    <input name="notifyEnabled"
           type="bool"
           default="true"
           label="New reset alerts"
           help="Send a system notification when a new reset announcement appears; turn off for silent alerts.">
      <locale lang="zh-Hans" label="新重置提醒" help="检测到新的额度重置公告时发送系统通知；关闭后通知不发声。" />
    </input>
  </inputs>

  <docs><![CDATA[Data comes from the public codex-resets.com API and is checked every 2 minutes; a system notification fires when a new announcement appears (sound can be turned off in settings). The panel shows the latest 3 announcements and a four-month reset calendar; the menubar shows only days since the last reset; see codex-resets.com for the full archive. The interface language follows your Metrix.Bar display language.]]><locale lang="zh-Hans"><![CDATA[数据来自 codex-resets.com 公开 API，每 2 分钟检查一次，出现新公告时发系统通知（可在设置关闭声音）。面板展示最近 3 条公告与近 4 个月重置日历，菜单栏只显示距上次重置的天数，完整归档见官网。界面语言跟随 Metrix.Bar 显示语言。]]></locale></docs>

  <script apis="${APIS.join(" ")}"><![CDATA[
${js}
  ]]></script>
</bar>
`;

// 从 .bar 提取 CDATA 脚本（校验用）
function extractScript(src) {
  const m = src.match(/<script[^>]*><!\[CDATA\[([\s\S]*?)\]\]><\/script>/);
  if (!m) throw new Error("script CDATA not found");
  return m[1];
}

function validate(path) {
  const src = readFileSync(path, "utf8");
  // XML 良构的最低限度结构断言（无 XML 解析器依赖；与 v0.2.0 一致，无 XML 声明）
  if (!/^\s*<bar\b/.test(src)) throw new Error("bar 根元素开头异常");
  if (!src.trimEnd().endsWith("</bar>")) throw new Error("bar 根元素未闭合");
  const opens = (src.match(/<bar\b/g) || []).length, closes = (src.match(/<\/bar>/g) || []).length;
  if (opens !== 1 || closes !== 1) throw new Error("bar 根元素数量异常");
  const cdataOpens = (src.match(/<!\[CDATA\[/g) || []).length;
  const cdataCloses = (src.match(/\]\]>/g) || []).length;
  if (cdataOpens !== cdataCloses) throw new Error("CDATA 定界符数量不配对");
  // node --check（提取 CDATA 为 .mjs）
  const js = extractScript(src);
  const dir = mkdtempSync(join(tmpdir(), "bar-check-"));
  const file = join(dir, "script.mjs");
  writeFileSync(file, js);
  execFileSync(process.execPath, ["--check", file], { stdio: "pipe" });
  return js;
}

// apis 与调用点审计：按 src/ 调用点推导所需 apis，与 <script apis> 声明取差集。
// 缺声明 → 失败并打印位置；声明未用 → 仅提示（不失败）。
// METRIX_CORE 是不声明能力、也不委派能力的入口；其余入口必须登记能力映射。
const METRIX_CORE = ["invalidate", "caniuse"];
const METRIX_API_BY_ROOT = {
  panel: "screenshot",           // $metrix.panel.screenshot（含 $metrix.panel && … 守卫）
  notify: "notification",        // $metrix.notify
  toast: "notification",         // $metrix.toast
  openURL: "shell",              // shell-apis：openURL / openPath / showItemInFolder / beep
  openPath: "shell",
  showItemInFolder: "shell",
  beep: "shell",
  shell: "shell",                // $metrix.shell.*
  app: "app",                    // $metrix.app.*
};
// $metrix.system("<prefix>.…") 按命令前缀定能力；能力型命令不能再当“无需声明”。
const SYSTEM_API_BY_PREFIX = {
  app: "app",
  shell: "shell",
  power: "battery",
  battery: "battery",
  metrics: "metrics",
  calendar: "calendar",
  network: "metrics",
};
const SYSTEM_LITERAL = /\$metrix\.system\(\s*(["'`])([^"'`]*)\1/;
const WEB_API_CALLS = [
  { api: "notification", what: "new Notification", pattern: /\bnew\s+Notification\b/ },
  { api: "clipboard", what: "navigator.clipboard", pattern: /\bnavigator\.clipboard\b/ },
  { api: "caches", what: "globalThis.caches", pattern: /\bglobalThis\.caches\b/ },
  { api: "localStorage", what: "localStorage", pattern: /\b(?:globalThis\.)?localStorage\b/ },
  { api: null, what: "matchMedia", pattern: /\bmatchMedia\s*\(/ },
];

function walk(dir) {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

function auditApis() {
  const files = walk("src").filter(f => f.endsWith(".js"));
  const hits = [];   // { api, file, line, what }
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    // 跨行链式调用（`$metrix\n  .openPath(p)`）先拼平，否则单行正则拿不到 `.名字`
    const flat = text.replace(/\n\s*\./g, ".");
    const lineAt = index => flat.slice(0, index).split("\n").length;

    // 计算属性 / 解构别名静态判断不了，直接失败（假阴性比误报危险）
    if (/\$metrix\s*\[/.test(flat)) throw new Error(`${file} 使用了 $metrix[…] 计算属性，无法静态判断所需 apis`);
    if (/[}\]]\s*=\s*\$metrix\b/.test(flat)) throw new Error(`${file} 把 $metrix 解构/别名了，无法静态判断所需 apis`);

    // $metrix.system("prefix.command")：逐个调用向后看窗口取字面量，
    // 不再对整行 match（一行两个调用时，后一个的字面量会给前一个的动态调用背书）
    for (const m of flat.matchAll(/\$metrix\s*\.\s*system\s*\(/g)) {
      const window = flat.slice(m.index, m.index + 90);
      const literal = window.match(/^\$metrix\s*\.\s*system\s*\(\s*(["'`])([A-Za-z][\w.]*)\1/);
      if (!literal) {
        throw new Error(`${file}:${lineAt(m.index)} 无法静态判断 $metrix.system(...) 需要哪个 apis，请传入 "prefix.command" 字面量`);
      }
      const command = literal[2];
      const prefix = command.split(".")[0];
      const api = SYSTEM_API_BY_PREFIX[prefix];
      if (!api) {
        throw new Error(`${file}:${lineAt(m.index)} $metrix.system("${command}") 的前缀 "${prefix}" 未登记，请先在 build.mjs 的 SYSTEM_API_BY_PREFIX 里登记它需要的 apis`);
      }
      hits.push({ api, file, line: lineAt(m.index), what: `$metrix.system("${command}")` });
    }

    for (const m of flat.matchAll(/\$metrix\s*((?:\.[A-Za-z_$][\w$]*)+)/g)) {
      const chain = m[1].replace(/\s+/g, "");
      const name = chain.slice(1);
      if (name === "system") continue; // 上面已按命令前缀判定
      // 链式（如 panel.screenshot）按最长已登记前缀解析，未登记再按首段解析
      const root = name in METRIX_API_BY_ROOT ? name : name.split(".")[0];
      if (root in METRIX_API_BY_ROOT) hits.push({ api: METRIX_API_BY_ROOT[root], file, line: lineAt(m.index), what: `$metrix.${name}` });
      else if (!METRIX_CORE.includes(root)) {
        throw new Error(`${file}:${lineAt(m.index)} 未登记的 $metrix.${name}，请在 build.mjs 的 METRIX_API_BY_ROOT / METRIX_CORE 里登记它需要的 apis`);
      }
    }

    text.split("\n").forEach((line, index) => {
      for (const rule of WEB_API_CALLS) {
        if (rule.pattern.test(line)) hits.push({ api: rule.api, file, line: index + 1, what: rule.what });
      }
    });
  }
  const required = [...new Set(hits.filter(h => h.api).map(h => h.api))];
  const missing = required.filter(api => !APIS.includes(api));
  if (missing.length) {
    const detail = hits.filter(h => missing.includes(h.api))
      .map(h => `  ${h.api} ← ${h.file}:${h.line}  ${h.what}`).join("\n");
    throw new Error(`apis 声明缺少：${missing.join(" ")}（${OUT} 里 <script apis> 当前为 "${APIS.join(" ")}"）\n${detail}`);
  }
  const unused = APIS.filter(api => !required.includes(api));
  if (unused.length) console.log(`提示：apis 声明未用（不失败）：${unused.join(" ")}`);
  const calls = hits.filter(h => h.api).length;
  const noApi = hits.filter(h => !h.api).length;
  console.log(`审计通过：apis="${APIS.join(" ")}" 覆盖 ${calls} 处需声明调用点（另有 ${noApi} 处核心/标准 API 无需声明；扫描 ${files.length} 个源文件）`);
  // 每个 apis 对应的调用点都打出来，便于复核哪一行在要求哪个能力
  for (const api of required) {
    const sites = [...new Set(hits.filter(h => h.api === api).map(h => `${h.file}:${h.line} ${h.what}`))];
    console.log(`  ${api} ← ${sites.join(", ")}`);
  }
}

if (process.argv.includes("--check")) {
  const current = readFileSync(OUT, "utf8");
  validate(OUT);                                   // 良构 + 语法
  auditApis();                                     // apis 与调用点一致
  const fresh = await bundle();
  const expected = template(fresh);
  if (current !== expected) {
    throw new Error("codex-resets.bar 与 src/ 构建结果不一致，请重跑 node build.mjs");
  }
  console.log(`check 通过：XML 良构、CDATA 语法有效、第三方库保持 esm.sh 运行时 import、与 src/ 构建一致（${VERSION}）`);
} else {
  const js = await bundle();
  writeFileSync(OUT, template(js));
  validate(OUT);
  console.log(`构建完成：${OUT}（脚本 ${js.split("\n").length} 行，第三方库运行时从 esm.sh 引入）`);
}
