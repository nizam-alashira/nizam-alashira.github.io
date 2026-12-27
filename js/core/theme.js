// المظهر: تلقائي وفاتح وداكن
import { LANG, setLang, startI18n } from "./i18n.js";
import { addEyes } from "./password.js";

export function applyMode(m) {
  const r = document.documentElement;
  if (m === "light" || m === "dark") r.dataset.m = m;
  else delete r.dataset.m;
  try {
    localStorage.setItem("nz_mode", m || "auto");
  } catch (e) {}
  paintTop();
}
// المكان خلف الساعة والبطارية (أندرويد والمتصفح) بلون أعلى الشاشة الظاهرة نفسه، فتبدو الخلفية واحدة
// الآيفون من الأيقونة: الصفحة نفسها تُرسم خلف الساعة (css/fullscreen.css)
const RED = [178, 25, 48], // --top
  LIGHT = [248, 245, 244],
  DARK = [15, 11, 12]; // --bg
const SHADE = [18, 8, 10, 0.68]; // تعتيم الجولة
function paintTop() {
  const shown = q => {
    const e = document.querySelector(q);
    return !!e && !e.hidden && !e.classList.contains("hidden");
  };
  const boot = shown("#boot"),
    red = boot || shown("#auth") || shown(".wl");
  let c = red ? RED : isDark() ? DARK : LIGHT;
  // نافذة مفتوحة: يغمق معها
  if (!boot)
    document.querySelectorAll("body > .mdl, body > .tour").forEach(e => {
      const [r, g, b, a = 1] = e.matches(".tour") ? SHADE : (getComputedStyle(e).backgroundColor.match(/[\d.]+/g) || [0, 0, 0, 0]).map(Number);
      c = c.map((v, k) => v * (1 - a) + [r, g, b][k] * a);
    });
  const hex = "#" + c.map(v => Math.round(v).toString(16).padStart(2, "0")).join(""),
    meta = document.querySelector('meta[name="theme-color"]');
  if (meta && meta.content !== hex) meta.content = hex;
}
export const getMode = () => {
  try {
    return localStorage.getItem("nz_mode") || "auto";
  } catch (e) {
    return "auto";
  }
};
// أزرار صفحة الدخول: اللغة والوضع الداكن (بدون إعادة تحميل)
const SUN =
  '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
const MOON = '<svg viewBox="0 0 24 24"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
const isDark = () => {
  const m = getMode();
  return m === "dark" || (m !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
};
export function paintToggles() {
  document.querySelectorAll("[data-lang-toggle]").forEach(b => (b.textContent = LANG === "en" ? "العربية" : "English"));
  document.querySelectorAll("[data-theme-toggle]").forEach(b => (b.innerHTML = isDark() ? SUN : MOON));
  document.querySelectorAll("[data-lang]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.lang === LANG)));
  document.querySelectorAll("[data-mode]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.mode === getMode())));
}

// يُستدعى مرة واحدة من main.js بعد تحميل كل الملفات
export function init() {
  applyMode(getMode());
  new MutationObserver(paintTop).observe(document.body, { childList: true });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", paintTop);
  startI18n();
  addEyes();
  document.querySelectorAll("[data-lang-toggle]").forEach(b => (b.onclick = () => setLang(LANG === "en" ? "ar" : "en")));
  document.querySelectorAll("[data-theme-toggle]").forEach(
    b =>
      (b.onclick = () => {
        applyMode(isDark() ? "light" : "dark");
        paintToggles();
      }),
  );
  document.addEventListener("langchange", paintToggles);
  paintToggles();
}
