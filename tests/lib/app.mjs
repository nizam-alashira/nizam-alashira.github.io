// يشغّل التطبيق المبني كما هو في متصفح حقيقي، وبدل Firebase قاعدة وهمية (tests/fake)
// كل قراءة وكتابة تُسجَّل، ثم تُفحص بقواعد firestore.rules نفسها
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";
import { check, load } from "./rules.mjs";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const RULES = load(path.join(ROOT, "firestore.rules"));
export const wait = ms => new Promise(r => setTimeout(r, ms));
const NOW = "2027-07-18T18:00:00+03:00";
const CHROME = [process.env.CHROME, "/usr/bin/google-chrome", "/usr/bin/chromium", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "C:/Program Files/Google/Chrome/Application/chrome.exe"].find(p => p && fs.existsSync(p));
const TYPE = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".json": "application/json", ".webmanifest": "application/json" };

const read = u => {
  const f = path.join(ROOT, decodeURIComponent(u));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) return null;
  if (u === "/index.html")
    return fs
      .readFileSync(f, "utf8")
      .replace(/<link[^>]*(?:fonts\.g|gstatic)[^>]*>/g, "")
      .replace('<script src="lib/qrcode.js"></script>', '$&<script src="tests/seed.js"></script><script>window.__PREP?.(window.__DB)</script>');
  if (u === "/app/app.js") {
    const t = fs.readFileSync(f, "utf8"),
      o = t.replace(/https:\/\/www\.gstatic\.com\/firebasejs\/[\d.]+\/firebase-(app|auth|firestore)\.js/g, (_, m) => `/tests/fake/fb-${m === "firestore" ? "fs" : m}.js`);
    if (o === t) throw new Error("لم تُستبدل مكتبات Firebase: الفحص لن يمسّ قاعدة حقيقية");
    return o;
  }
  return fs.readFileSync(f);
};
let srv, browser, base;
export async function start() {
  if (!CHROME) throw new Error("لم أجد متصفح Chrome. حدّد مساره في المتغير CHROME");
  srv = http.createServer((q, r) => {
    const u = new URL(q.url, "http://x").pathname,
      b = u === "/sw.js" ? null : read(u === "/" ? "/index.html" : u);
    r.writeHead(b == null ? 404 : 200, { "content-type": TYPE[path.extname(u === "/" ? "/index.html" : u)] || "text/plain", "cache-control": "no-store" });
    r.end(b ?? "");
  });
  await new Promise(r => srv.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${srv.address().port}/`;
  browser = await puppeteer.launch({ executablePath: CHROME, args: ["--no-sandbox"] });
}
export async function stop() {
  await browser?.close();
  srv?.close();
}

// num: رقم العضو الداخل ("" = بلا دخول). member/prep: تعديل على البيانات الوهمية
export async function open({ num = "0003", roles = [], member = {}, hash = "home", laptop = false, prep = "", lang = "ar", mode = "light", first = false, ios = false } = {}) {
  const ctx = await browser.createBrowserContext(),
    page = await ctx.newPage(),
    errors = [];
  await page.setViewport(laptop ? { width: 1366, height: 768 } : { width: 390, height: 844 });
  page.on("pageerror", e => errors.push(e.message));
  // آيفون من الأيقونة: الصفحة خلف الساعة
  if (ios) {
    await page.evaluateOnNewDocument(() => Object.defineProperty(navigator, "standalone", { get: () => true }));
    await (await page.createCDPSession()).send("Emulation.setSafeAreaInsetsOverride", { insets: { top: 59, bottom: 34 } });
  }
  await page.setRequestInterception(true);
  page.on("request", r => (r.url().startsWith(base) || r.url().startsWith("data:") ? r.continue() : r.abort())); // لا اتصال بالخارج أبداً
  await page.evaluateOnNewDocument(
    (now, num, lang, mode, first) => {
      const D = Date,
        off = D.parse(now) - D.now();
      window.Date = class extends D {
        constructor(...a) {
          a.length ? super(...a) : super(D.now() + off);
        }
        static now() {
          return D.now() + off;
        }
      };
      if (sessionStorage.getItem("t_on")) return;
      sessionStorage.setItem("t_on", "1");
      if (num) localStorage.setItem("t_user", JSON.stringify({ uid: "u1", email: `m${num}@wefaq-rovers.app` }));
      if (num) localStorage.setItem("nz_in", "1");
      localStorage.setItem("nz_lang", lang);
      localStorage.setItem("nz_mode", mode);
      if (!first) ["nz_intro", "nz_inst", "nz-sk1", "nz_tour_" + num].forEach(k => localStorage.setItem(k, "1"));
    },
    NOW, num, lang, mode, first,
  );
  // ما تغيّر قبل إعادة التحميل يبقى بعدها
  await page.evaluateOnNewDocument(`window.__PREP = D => {
    const old = sessionStorage.getItem("t_db");
    if (old) { for (const k in D) delete D[k]; Object.assign(D, JSON.parse(old)); }
    else {
      ${num ? `D["users/u1"] = { memberNumber: "${num}", name: D["members/${num}"].name, roles: ${JSON.stringify(roles)} }; Object.assign(D["members/${num}"], ${JSON.stringify(member)});` : ""}
      ${prep}
    }
    addEventListener("pagehide", () => sessionStorage.setItem("t_db", JSON.stringify(D)));
  }`);
  await page.goto(base + "index.html#" + hash);
  const app = {
    page,
    errors,
    num,
    run: (f, ...a) => page.evaluate(f, ...a),
    text: s => page.$eval(s, e => e.innerText),
    async until(f, what, ...a) {
      await page.waitForFunction(f, { timeout: 9000, polling: 40 }, ...a).catch(() => {
        throw new Error("لم يحدث: " + what + (errors.length ? " | " + errors.join(" | ") : ""));
      });
    },
    ready: () => app.until(() => document.querySelector("#boot").hidden && !document.querySelector(".pwait") && !document.querySelector("#app").classList.contains("hidden"), "فتح الصفحة"),
    async go(h) {
      await page.evaluate(h => (location.hash = h), h);
      await wait(60);
      await app.ready();
      await wait(350);
    },
    async click(s) {
      await app.until(s => document.querySelector(s)?.offsetParent, "ظهور " + s, s);
      await page.$eval(s, e => e.click());
      await wait(120);
    },
    async confirm() {
      await app.until(() => document.querySelector('.mdl [data-a="1"]'), "رسالة التأكيد");
      await page.$eval('.mdl [data-a="1"]', e => e.click());
      await wait(250);
    },
    db: k => page.evaluate(k => JSON.parse(JSON.stringify(window.__DB[k] ?? null)), k),
    // عمليات رفضتها القواعد الحقيقية منذ آخر سؤال
    async denied() {
      const { ops, db } = await page.evaluate(() => JSON.parse(JSON.stringify({ ops: window.__OPS.splice(0), db: window.__DB })));
      const user = await page.evaluate(() => JSON.parse(localStorage.getItem("t_user") || "null"));
      return [...new Set(ops.map(o => [o, check(RULES, db, user?.uid, user?.email, o)]).filter(([, r]) => !r.ok).map(([o, r]) => `${o.op} ${o.path} (${r.why})`))];
    },
    close: () => ctx.close(),
  };
  return app;
}
