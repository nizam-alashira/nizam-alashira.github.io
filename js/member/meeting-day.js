// شاشة يوم اللقاء
import { doc as _doc, getDoc as _getDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { COUNTS, INACTIVE } from "../core/constants.js";
import { DCACHE, PAGE_CACHE, db, doc, getDoc } from "../core/firebase.js";
import { LANG } from "../core/i18n.js";
import { ICONS, topo } from "../core/icons.js";
import { OFF, S, activeYear } from "../core/state.js";
import { $, esc, fmtDay, hmMin, nowHM, t12 } from "../core/utils.js";
import { meetingToday, mtOver } from "../shared/events.js";
import { ymLabel, ymNow } from "../shared/fees.js";
import { fl } from "../shared/foulard.js";
import { cardLine1 } from "../shared/groups.js";
import { TK_DONE, planAxes, tasksOfYear } from "../shared/tasks.js";
import { viewHome } from "./home.js";

// قبل اللقاء: عدّ تنازلي. من 45 دقيقة قبله حتى نهايته: الرمز كبير. بعد تسجيل الحضور: تأكيد ثم التقييم
export let DAYT = null;
export async function dayState() {
  if (INACTIVE.has(S.member?.status)) return null;
  try {
    const mt = await meetingToday(true);
    if (!mt || !/^\d\d:\d\d$/.test(mt.start || "") || OFF(mt.type)) return null;
    let rec = null;
    try {
      const r = await _getDoc(_doc(db, "attendance", mt.id, "records", S.profile.memberNumber));
      if (r.exists()) rec = r.data();
    } catch (e) {}
    const over = mtOver(mt),
      left = hmMin(mt.start) - hmMin(nowHM());
    if (rec && COUNTS.has(rec.status)) return { k: "in", mt, rec, over };
    if (rec || over) return null;
    return { k: left > 45 ? "soon" : "now", mt, left };
  } catch (e) {
    return null;
  }
}
const cdHTML = l => {
  const h = Math.floor(l / 60),
    m = l % 60;
  return (
    (h ? `<div><b>${h}</b><span>${h === 1 || h > 10 ? "ساعة" : h === 2 ? "ساعتان" : "ساعات"}</span></div>` : "") +
    `<div><b>${String(m).padStart(2, "0")}</b><span>دقيقة</span></div>`
  );
};
export function dayHero(D, pl) {
  const m = S.member || {},
    first = (m.name || S.profile.name || "").trim().split(" ")[0],
    num = S.profile.memberNumber,
    card = `<button class="gbtn dcb" id="b-mcard" aria-label="بطاقة العضوية">${ICONS.card}<span>البطاقة</span></button>`,
    ty = D.mt.type || "لقاء",
    who = `<p class="flr dw">${fl(m, 26, "on")}<span>${esc(cardLine1(m))}</span></p>`;
  if (D.k === "soon")
    return `<div class="hero dayh">${topo()}<div class="dtop"><span class="live">${esc(ty)} اليوم</span>${card}</div><h2>${esc(fmtDay(D.mt.date))}</h2>${pl?.title ? `<p data-notr>${esc(pl.title)}</p>` : ""}<div class="cd" id="dy-cd">${cdHTML(D.left)}</div><p>الموعد الساعة <span data-notr>${t12(D.mt.start)}</span></p><button class="gbtn" id="qr-b">${ICONS.scan}<span>رمز الحضور</span></button></div>`;
  if (D.k === "now")
    return `<div class="hero dayh">${topo()}<div class="dtop"><span class="live">${D.left > 0 ? `يبدأ الساعة <span data-notr>${t12(D.mt.start)}</span>` : `<i></i><span>${ty === "نشاط" ? "النشاط الآن" : "اللقاء الآن"}</span>`}</span>${card}</div><button class="qrt dq" id="qr-b" aria-label="تكبير رمز الحضور"><img id="qr" alt="رمز QR لبطاقة العضو ${esc(num)}"></button><h2 data-notr>${esc(m.name || S.profile.name)}</h2>${who}<p dir="ltr">#${esc(num)}</p><p>اعرض هذا الرمز على قائد الحضور</p></div>`;
  return `<div class="hero dayh ok">${topo()}<div class="dtop"><span class="live">${ICONS.check}<span>تم تسجيل حضورك</span></span>${card}</div><h2>${LANG === "en" ? `Thank you for coming, <span data-notr>${esc(first)}</span>` : `شكراً لحضورك يا <span data-notr>${esc(first)}</span>`}</h2>${D.rec.time ? `<p>وصلت الساعة <span data-notr>${t12(D.rec.time)}</span></p>` : ""}<button class="gbtn" id="qr-b">${ICONS.scan}<span>رمز الحضور</span></button></div>`;
}
export const dayProg = pl => {
  const a = planAxes(pl);
  return a.length
    ? `<div class="card"><h3>برنامج اليوم</h3>${a.map((x, i) => `<div class="pg"><b>${i + 1}</b><span data-notr>${esc(x)}</span></div>`).join("")}</div>`
    : "";
};
export async function dayNeed() {
  const box = $("#dy-need");
  if (!box) return;
  try {
    const l = (await tasksOfYear(activeYear())).filter(t => (t.ym || "") > ymNow()).slice(0, 3);
    if (!l.length) return;
    const st = await Promise.all(
      l.map(t =>
        getDoc(doc(db, "tasks", t.id, "status", S.profile.memberNumber))
          .then(d => (d.exists() ? d.data().state : null))
          .catch(() => null),
      ),
    );
    const o = l.filter((_, i) => st[i] !== TK_DONE);
    if (o.length && box.isConnected)
      box.innerHTML = `<div class="card"><h3>المطلوب منك</h3>${o.map(t => `<div class="pg"><div><b data-notr>${esc(t.title)}</b><small class="muted">${ymLabel(t.ym)}</small></div></div>`).join("")}</div>`;
  } catch (e) {}
}
// متابعة هادئة: تحديث العدّاد، والانتقال وحدها لما يُمسح الرمز أو يتغيّر الوقت
export function dayWatch(D) {
  clearInterval(DAYT);
  let n = 0;
  DAYT = setInterval(async () => {
    if (S.tab !== "home" || !document.querySelector(".dayh")) return clearInterval(DAYT);
    if (document.hidden || document.querySelector(".mdl")) return;
    const left = hmMin(D.mt.start) - hmMin(nowHM());
    if (D.k === "soon") {
      const c = $("#dy-cd");
      if (c) c.innerHTML = cdHTML(Math.max(0, left));
      if (left <= 45) {
        clearInterval(DAYT);
        viewHome();
      }
      return;
    }
    if (D.k === "now") {
      if (mtOver(D.mt) || D.left > 0 !== left > 0) {
        clearInterval(DAYT);
        return viewHome();
      }
      if (++n > 90) return;
      try {
        const r = await _getDoc(_doc(db, "attendance", D.mt.id, "records", S.profile.memberNumber));
        if (r.exists() && document.querySelector(".dayh")) {
          clearInterval(DAYT);
          try {
            PAGE_CACHE.clear();
            DCACHE.clear();
          } catch (e) {}
          viewHome();
        }
      } catch (e) {}
      return;
    }
    if (D.k === "in" && !D.over && mtOver(D.mt)) {
      clearInterval(DAYT);
      viewHome();
    }
  }, 15000);
}
