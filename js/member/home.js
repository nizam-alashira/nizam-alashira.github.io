// تبويب بطاقتي
import { collection, db, doc, getDoc, getDocs, limit, orderBy, query, where } from "../core/firebase.js";
import { ICONS, topo } from "../core/icons.js";
import { go } from "../core/navigation.js";
import { MT, S, activeYear } from "../core/state.js";
import { $, esc, fmtMoney, today, wide } from "../core/utils.js";
import { annFrom, getSeen, myAnnouncements } from "../shared/announcements.js";
import { computeStats } from "../shared/commitment.js";
import { myPayments, myRecords } from "../shared/data.js";
import { meetingToday, mtOver } from "../shared/events.js";
import { feeDue, feeMonthsAll, joinDue, lateOf, paidMonths, ymLabel } from "../shared/fees.js";
import { prevRecs, renderFollow } from "../shared/follow-up.js";
import { rankingShort } from "../shared/rankings.js";
import { fl } from "../shared/foulard.js";
import { cardLine1, cardLine2 } from "../shared/groups.js";
import { TK_DONE, TK_NOT, tasksOfYear } from "../shared/tasks.js";
import { renderMeetingCard } from "./event-cards.js";
import { DAYT, dayHero, dayNeed, dayProg, dayState, dayWatch } from "./meeting-day.js";
import { renderCompRows } from "./competitions.js";
import { renderIvCard } from "./interview.js";
import { drawQR, memberCard } from "./membership-card.js";
import { renderRateCard } from "./rating.js";
import { monthsHTML, ringHTML } from "./record.js";

export async function viewHome() {
  const at = S.renderToken,
    num = S.profile.memberNumber,
    m = S.member || {};
  const [plan, D] = await Promise.all([nextPlan(), dayState()]);
  if (S.renderToken !== at) return;
  const pl = D ? (D.mt.title ? { title: D.mt.title, axes: [] } : plan?.date === D.mt.date ? plan : null) : null;
  clearInterval(DAYT);
  $("#main").innerHTML = D
    ? `${dayHero(D, pl)}<div id="iv-card"></div>${D.k === "in" && D.over ? '<div id="cp-card"></div><div id="rt-card"></div><div id="dy-need"></div><div id="mt-card"></div>' : `${D.k === "in" ? '<div id="cp-card"></div><div id="mt-card"></div><div id="dy-need"></div>' : '<div id="mt-card"></div><div id="cp-card"></div>'}${dayProg(pl)}<div id="rt-card"></div>`}<div id="fu-card"></div><div id="hm-two"></div>`
    : `
  <div class="hero">${topo()}
    <div class="idt"><img src="logo.svg" alt=""><div><b>عشيرة الجوالة</b><small>مجموعة الوفاق الكشفية</small></div><button class="gbtn" id="b-mcard" aria-label="بطاقة العضوية">${ICONS.card}<span>البطاقة</span></button></div>
    <div class="idb"><div><h2>${esc(m.name || S.profile.name)}</h2><p class="sub flr">${fl(m, 24, "on")}<span>${esc(cardLine1(m))}</span></p>${cardLine2(S.profile.roles) ? `<p class="sub">${esc(cardLine2(S.profile.roles))}</p>` : ""}
      <button class="gbtn" data-copy="${esc(num)}" aria-label="نسخ رقم العضوية"><span dir="ltr">#${esc(num)}</span>${ICONS.copy}</button></div>
      <button class="qrt" id="qr-b" aria-label="تكبير رمز الحضور"><img id="qr" alt="رمز QR لبطاقة العضو ${esc(num)}"></button></div>
  </div>
  <div id="iv-card"></div><div id="cp-card"></div><div id="mt-card"></div><div id="fu-card"></div><div id="hm-two"></div><div id="rt-card"></div>
`;
  if ($("#qr")) drawQR($("#qr"), `NZ:${num}`);
  if (D) {
    dayNeed();
    dayWatch(D);
  }
  $("#b-mcard").onclick = () => memberCard(num, m);
  $("#qr-b").onclick = () => {
    const w = document.createElement("div");
    w.className = "mdl center";
    w.innerHTML = `<div class="box qrbig" role="dialog" aria-modal="true" aria-label="رمز الحضور"><h3 data-notr>${esc(m.name || S.profile.name)}</h3><img id="qr2" alt=""><p style="margin:12px 0 0;font-size:15px">اعرض هذا الرمز على قائد الحضور</p><button class="btn block ghost" data-a="0">إغلاق</button></div>`;
    w.onclick = e => {
      if (e.target === w || e.target.dataset?.a) w.remove();
    };
    document.body.append(w);
    drawQR(w.querySelector("#qr2"), `NZ:${num}`);
  };
  if (wide()) deskHome();
  await Promise.allSettled([wide() && deskCards(num, m), renderMeetingCard(plan, D), renderCompRows(), renderIvCard(), renderRateCard(), renderHomeTwo(), renderFollow()]);
}
// اللابتوب: عمود ثانٍ فيه الالتزام والإعلانات وترتيب الرهوط، فيرى العضو وضعه كاملاً بلا تنقّل
function deskHome() {
  const main = $("#main"),
    a = document.createElement("div"),
    b = document.createElement("div");
  a.className = b.className = "hcol";
  a.append(...main.childNodes);
  b.innerHTML = '<div id="hd-rec"></div><div id="hd-ann"></div><div id="hd-rk"></div>';
  main.append(a, b);
}
async function deskCards(num, m) {
  const put = (id, title, view, html) => {
    const e = $(id);
    if (!e || !html) return;
    e.innerHTML = `<div class="card"><div class="between hct"><h3>${title}</h3><button class="lnk" data-to="${view}">${view === "rec" ? "التفاصيل" : "عرض الكل"}</button></div>${html}</div>`;
    e.querySelectorAll("[data-to]").forEach(x => (x.onclick = () => go(x.dataset.to)));
  };
  await Promise.allSettled([
    (async () => {
      const recs = await myRecords(num),
        st = computeStats(recs, m, await prevRecs(num, recs));
      put("#hd-rec", "التزامي هذه السنة", "rec", `<div class="hrec">${ringHTML(st)}<div>${monthsHTML(recs, MT())}</div></div>`);
    })(),
    (async () => {
      const l = (await myAnnouncements()).slice(0, 3),
        seen = new Set(getSeen());
      put(
        "#hd-ann",
        "الإعلانات",
        "ann",
        l.length
          ? `<div class="list">${l.map(a => `<button class="it rowbtn" data-to="ann"><span class="dot ${seen.has(a.id) ? "off" : ""}" aria-hidden="true"></span><span class="grow"><b data-notr>${esc(a.title)}</b><small class="muted" dir="ltr">${esc(annFrom(a))}</small></span>${seen.has(a.id) ? "" : '<span class="badge no">جديد</span>'}</button>`).join("")}</div>`
          : '<p class="muted" style="margin:0">لا إعلانات حالياً.</p>',
      );
    })(),
    (async () => put("#hd-rk", "ترتيب الرهوط", "clan", await rankingShort()))(),
  ]);
}
// مربعان سريعان: التكاليف والرسوم
async function renderHomeTwo() {
  const box = $("#hm-two");
  if (!box) return;
  const num = S.profile.memberNumber,
    m = S.member || {};
  const out = [];
  try {
    const tasks = await tasksOfYear(activeYear());
    if (tasks.length) {
      const st = await Promise.all(
        tasks.map(t =>
          getDoc(doc(db, "tasks", t.id, "status", num))
            .then(d => (d.exists() ? d.data().state : null))
            .catch(() => null),
        ),
      );
      const no = st.filter(x => x === TK_NOT).length,
        wait = st.filter(x => x !== TK_NOT && x !== TK_DONE).length;
      out.push([ICONS.tasks, !no && !wait, no ? `${no} لم أُتمّها` : wait ? `${wait} قيد المتابعة` : "أتممت تكاليفك", "تكاليفي"]);
    }
  } catch (e) {}
  try {
    if (feeDue(m)) {
      const pm = paidMonths(await myPayments(num)),
        late = lateOf(pm).length * (+S.settings.monthlyFee || 0) + (joinDue(m) && !pm.join ? +S.settings.joinFee || 0 : 0),
        last = feeMonthsAll()
          .filter(x => pm.has(x))
          .pop();
      out.push([ICONS.fees, !late, late ? `عليك ${fmtMoney(late)}` : "رسومك مسدّدة", !late && last ? `حتى ${ymLabel(last)}` : "رسومي"]);
    }
  } catch (e) {}
  if (!box.isConnected || !out.length) return;
  box.innerHTML = `<div class="two" ${out.length < 2 ? 'style="grid-template-columns:1fr"' : ""}>${out.map(([i, ok, t, d]) => `<button class="card mini" data-gorec><span class="ci ${ok ? "g" : ""}">${i}</span><b>${esc(t)}</b><small>${esc(d)}</small></button>`).join("")}</div>`;
  box.querySelectorAll("[data-gorec]").forEach(b => (b.onclick = () => go("rec")));
}
async function nextPlan() {
  try {
    const q = query(collection(db, "plan"), where("date", ">=", today()), orderBy("date"), limit(2));
    const [s, t] = await Promise.all([getDocs(q), meetingToday().catch(() => null)]),
      done = t && !t.extra && mtOver(t); // بند اليوم يُتخطّى بعد انتهاء لقائه
    return s.docs.map(d => d.data()).find(p => !(done && p.date === today())) || null;
  } catch (e) {
    return null;
  }
}
export async function myNotes(num) {
  try {
    const q = query(collection(db, "notes"), where("num", "==", num), where("visibility", "==", "member"));
    return (await getDocs(q)).docs.map(d => d.data()).sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  } catch (e) {
    return [];
  }
}
