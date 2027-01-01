// أدوات عامة بلا علاقة بقسم معيّن: نصوص، تواريخ، أرقام، نسخ ومشاركة
import { MONTHS } from "./constants.js";
import { toast } from "./dialogs.js";
import { LANG } from "./i18n.js";
import { ICONS } from "./icons.js";

export const $ = s => document.querySelector(s);
// الأرقام العربية (٠١٢٣…) والفارسية بتتحوّل لأرقام إنجليزية مباشرة وقت الكتابة أو اللصق
export const toEnDigits = v =>
  String(v)
    .replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632)
    .replace(/[۰-۹]/g, d => d.charCodeAt(0) - 1776)
    .replace(/٫/g, ".")
    .replace(/٬/g, "");
export const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const pad4 = n => toEnDigits(n).replace(/\D/g, "").padStart(4, "0").slice(-4);
const normPhone = p =>
  toEnDigits(p || "")
    .replace(/\D/g, "")
    .slice(-9);
export const fmtMoney = v => `${(+v || 0).toLocaleString("en-US", { maximumFractionDigits: 2 })} د.أ`;
export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}; // بتوقيت الجهاز
async function sha(text) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
}
export const normNid = n => toEnDigits(n || "").replace(/\D/g, "");
export const validNid = n => /^\d{6,14}$/.test(normNid(n));
// مفتاح التفعيل = بصمة (رقم العضوية | آخر 9 أرقام من الهاتف | تاريخ الميلاد | الرقم الوطني)
export const activationKey = (num, phone, dob, nid) => sha(`${pad4(num)}|${normPhone(phone)}|${dob}|${normNid(nid)}`);
export const statusKey = (nid, dob) => sha(`${normNid(nid)}|${dob}`);
export const pct = v => (v == null ? "—" : Math.round(v * 100) + "%");
export async function copyText(t, msg = "تم النسخ") {
  try {
    await navigator.clipboard.writeText(t);
  } catch (e) {
    const a = document.createElement("textarea");
    a.value = t;
    document.body.append(a);
    a.select();
    try {
      document.execCommand("copy");
    } catch (_) {}
    a.remove();
  }
  toast(msg, true);
}
export const copyBtn = (t, label) => `<button class="cpbtn" data-copy="${esc(t)}" aria-label="${label || "نسخ"}">${ICONS.copy}</button>`;
// شاشة لابتوب أو تابلت بالعرض: قائمة جانبية وتفاصيل بجانب القوائم
export const WIDE = matchMedia("(min-width:1000px)");
export const wide = () => WIDE.matches;
export const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
// عدّ الأرقام الكبيرة، أول مرة تُفتح فيها الصفحة فقط
export function countUp(root) {
  if (calm()) return;
  root.querySelectorAll("[data-cu]").forEach(e => {
    const v = +e.dataset.cu,
      dec = +(e.dataset.dec || 0),
      suf = e.dataset.suf || "",
      t0 = performance.now(),
      D = 1000;
    const f = t => {
      if (!e.isConnected) return;
      const k = Math.min(1, (t - t0) / D),
        q = 1 - Math.pow(1 - k, 3);
      e.textContent = (v * q).toFixed(dec) + suf;
      if (k < 1) requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  });
}
export const greet = () => (new Date().getHours() < 12 ? "صباح الخير" : "مساء الخير");
export const fmtDay = d => {
  try {
    const x = new Date(d + "T12:00");
    return LANG === "en"
      ? x.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })
      : `${x.toLocaleDateString("ar-EG", { weekday: "long" })} ${x.getDate()}/${x.getMonth() + 1}`;
  } catch (e) {
    return d;
  }
};
export const dayName = d => {
  try {
    return new Date(d + "T12:00").toLocaleDateString(LANG === "en" ? "en-GB" : "ar-EG", { weekday: "long" });
  } catch (e) {
    return "";
  }
};
export const daysTo = d => {
  const n = Math.round((new Date(d + "T12:00") - new Date(today() + "T12:00")) / 864e5);
  return n <= 0 ? "اليوم" : n === 1 ? "غداً" : n === 2 ? "بعد يومين" : n <= 10 ? `بعد ${n} أيام` : `بعد ${n} يوماً`;
};
export const dayTile = d => `<div class="day"><b>${+d.slice(8)}</b><span>${MONTHS[+d.slice(5, 7) - 1]}</span></div>`;
export const nowHM = () => new Date().toTimeString().slice(0, 5);
export const hmMin = t => {
  const [h, m] = String(t).split(":").map(Number);
  return h * 60 + m;
};
// الوقت كما يقرأه الناس: 5:00 مساءً بدل 17:00 (التخزين يبقى بنظام 24)
const AP = h => (h < 12 ? (h ? "صباحاً" : "ليلاً") : h === 12 ? "ظهراً" : "مساءً");
export const t12 = (t, to, lang = LANG) => {
  const p = v => /^(\d\d?):(\d\d)/.exec(v || ""),
    a = p(t),
    b = p(to);
  if (!a) return "";
  const n = m => `${m[1] % 12 || 12}:${m[2]}`,
    w = m => (lang === "en" ? (+m[1] < 12 ? "AM" : "PM") : AP(+m[1])),
    one = m => `${n(m)}\u00a0${w(m)}`;
  return !b ? one(a) : `${w(a) === w(b) ? n(a) : one(a)} – ${one(b)}`;
};
export const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
// اسم مختصر (الأول + العائلة) لما يظهر لعموم الأعضاء
export const shortName = n => {
  const p = String(n || "")
    .trim()
    .split(/\s+/);
  return p.length > 2 ? `${p[0]} ${p[p.length - 1]}` : p.join(" ");
};
export const daysSince = d => Math.floor((new Date(today()) - new Date(d || today())) / 864e5);
// كل إعلان إله مدة: من تاريخ لتاريخ، والتلقائي أسبوع من يوم النشر. بعدها بيختفي وبينحذف
export const addDaysISO = (d, n) => {
  const x = new Date((d || today()) + "T12:00");
  x.setDate(x.getDate() + n);
  return x.toISOString().slice(0, 10);
};
// بتطلع لحالها مرة وحدة على الجوال إذا التطبيق مش مثبّت، وبعدها بتضل موجودة في «حسابي»
export const isInstalled = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
export const isPhone = () => isIOS() || /Android/i.test(navigator.userAgent);
export async function shareImage(url, name, title) {
  const blob = await (await fetch(url)).blob(),
    file = new File([blob], name, { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
      return;
    } catch (e) {
      if (e.name === "AbortError") return;
    }
  }
  const l = document.createElement("a");
  l.href = url;
  l.download = name;
  document.body.append(l);
  l.click();
  l.remove();
}
export const isoLocal = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
// تصغير الصورة على الجهاز قبل حفظها مع الإعلان (بدون خدمة تخزين مدفوعة)
export function compressImage(file, max = 1100, q = 0.72) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * s);
      c.height = Math.round(img.height * s);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      let d = c.toDataURL("image/jpeg", q);
      if (d.length > 280000) d = c.toDataURL("image/jpeg", 0.5);
      URL.revokeObjectURL(img.src);
      res(d);
    };
    img.onerror = () => rej(new Error("تعذّرت قراءة الصورة"));
    img.src = URL.createObjectURL(file);
  });
}
