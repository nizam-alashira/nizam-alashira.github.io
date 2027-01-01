// المسابقات عند العضو: سطر «بطاقتي»، والقائمة في «العشيرة»، والتعبئة، وعن المسابقة، والترتيب
import { serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { ask, toast } from "../core/dialogs.js";
import { setDoc } from "../core/firebase.js";
import { ICONS } from "../core/icons.js";
import { go, render } from "../core/navigation.js";
import { S } from "../core/state.js";
import { $, dayName, esc, t12 } from "../core/utils.js";
import { DAY, annOf, answered, critMax, critsOn, dayMax, dayPts, dnNow, hm, isoOf, lastAnn, lastClosed, openDay, spanOf, verAt, winOf } from "../shared/comp-core.js";
import { bindFill, fillForm } from "../shared/comp-form.js";
import { cref, critDesc, dayOf, daysTxt, dm, fillOf, lenOf, myComps, num, phase, phaseTxt, placeTxt, ptsTxt, readRank, saveFill, whenTxt } from "../shared/competitions.js";

const row = (c, sub, k, btn, act) =>
  `<div class="cr ${k}"><button class="crb" data-open="${esc(c.id)}"><span class="i">${k === "ok" ? ICONS.check : ICONS.trophy}</span><span class="t"><b data-notr>${esc(c.name)}</b><small>${sub}</small></span></button>${
    btn ? `<button class="cgo ${k ? "g" : ""}" data-act="${act}" data-id="${esc(c.id)}">${btn}</button>` : ""
  }</div>`;
const T = m => `<span data-notr>${t12(hm(m))}</span>`;
// حالة التعبئة الآن. today: يوم له وقت لم يبدأ أو أُغلق
async function rowOf(c) {
  const now = Date.now();
  if (c.done) return now - (c.doneAt || 0) < 3 * DAY ? row(c, "أُعلنت النتائج النهائية", "", "عرض", "cr") : "";
  if (c.me === "late") return "";
  if (c.me === "opt") return row(c, `<span>مسابقة اختيارية</span> · <span>${c.fd > dnNow() ? `تبدأ ${dm(c.fd)}` : phaseTxt(c)}</span>`, "", "انضم", "join");
  const od = openDay(c),
    dn = od ?? Math.min(dnNow(), c.td);
  if (dn < c.fd) return "";
  if (od == null && dnNow() > c.td) return "";
  const list = critsOn(c, dn);
  if (!list.length) return row(c, "لا شيء مطلوب اليوم", "off");
  if (od == null && now < winOf(c, dn).a) return row(c, `<span>تبدأ التعبئة</span> ${T(c.o)}`, "off");
  let f = { a: null, r: {} };
  try {
    f = await fillOf(c.id, dn);
  } catch (e) {}
  const n = list.filter(k => answered(k, f.a?.[k.i])).length,
    p = c.rk?.pts ? ` · <span>${ptsTxt(dayPts(c, dn, f.a, f.r))}</span>` : "";
  if (od == null) return f.a ? row(c, `<span>أُغلقت تعبئة اليوم</span>${p}`, "off", "عرض", "cf") : row(c, "أُغلقت تعبئة اليوم", "off");
  const shut = `<span>تُغلق</span> ${T(c.cl)}`;
  if (n >= list.length) return row(c, `<span>اكتملت اليوم</span>${p}`, "ok", "تعديل", "cf");
  return row(c, `<span>${n ? `أكملت ${n} من ${list.length}` : "لم تبدأ بعد"}</span> · ${shut}`, "", n ? "أكمل" : "عبّئ", "cf");
}
const bindRows = root => {
  root.querySelectorAll("[data-open]").forEach(b => (b.onclick = () => go("clan", "ca_" + b.dataset.open)));
  root.querySelectorAll("[data-act]").forEach(
    b =>
      (b.onclick = () => {
        if (b.dataset.act === "join") return go("clan", "ca_" + b.dataset.id);
        go("clan", `${b.dataset.act}_${b.dataset.id}`);
      }),
  );
};
// «بطاقتي»: بطاقة واحدة فيها سطر لكل مسابقة سمحت الإدارة بإظهارها هنا
export async function renderCompRows() {
  const box = $("#cp-card");
  if (!box) return;
  let h = [];
  try {
    h = (await Promise.all((await myComps()).filter(c => c.home !== false).map(c => rowOf(c).catch(() => "")))).filter(Boolean);
  } catch (e) {}
  if (!box.isConnected) return;
  box.innerHTML = h.length ? `<div class="card cw">${h.join("")}</div>` : "";
  bindRows(box);
}
// «العشيرة»: كل المسابقات الظاهرة
export async function renderCompList() {
  const box = $("#cp-list");
  if (!box) return 0;
  let l = [];
  try {
    l = await myComps();
  } catch (e) {}
  if (!box.isConnected || !l.length) return 0;
  const card = c =>
    `<button class="card cpk ${phase(c) === "done" || phase(c) === "over" ? "old" : ""}" data-open="${esc(c.id)}"><span class="i">${ICONS.trophy}</span><span class="t"><b data-notr>${esc(c.name)}</b><small>${phaseTxt(c)}</small></span>${
      c.me === "in" ? '<span class="pt on">مشارك</span>' : c.me === "opt" ? '<span class="pt rd">انضم</span>' : ""
    }${ICONS.chev}</button>`;
  const now = l.filter(c => !["done"].includes(phase(c))),
    old = l.filter(c => phase(c) === "done");
  box.innerHTML = `<p class="grp">المسابقات</p>${now.map(card).join("")}${old.length ? (now.length ? `<details class="more cpold"><summary>مسابقات سابقة</summary>${old.map(card).join("")}</details>` : old.map(card).join("")) : ""}`;
  bindRows(box);
  return l.length;
}
const gone = () => ($("#main").innerHTML = '<p class="empty">هذه المسابقة غير متاحة الآن.</p>');
const title = t => ($("#h-title").textContent = t);

// صفحات المسابقة: ca عن المسابقة، cf التعبئة، cr الترتيب
export async function viewComp(sub) {
  const [v, id] = sub.split("_"),
    hash = location.hash,
    c = (await myComps()).find(x => x.id === id);
  if (location.hash !== hash) return;
  title({ ca: "عن المسابقة", cf: "تعبئة اليوم", cr: "ترتيب المسابقة" }[v] || "المسابقات");
  if (!c) return gone();
  return { ca: viewAbout, cf: viewFill, cr: viewRank }[v]?.(c, hash);
}

const ln = (t, v, s = "") => `<div class="ln"><div><b>${t}</b>${s ? `<span class="mu">${s}</span>` : ""}</div><span class="v">${v}</span></div>`;
// آلية النقاط: تُبنى من المعايير نفسها، فلا تختلف عنها أبداً
export function pointsHTML(c, dn) {
  const list = verAt(c, dn).crit;
  return `<div class="sec">كيف تُحسب النقاط؟ <small>${c.showPts === false ? "" : `حتى ${num(dayMax(c, dn))} في اليوم`}</small></div>${(c.secs || [])
    .map(s => [s, list.filter(k => k.s === s.i)])
    .filter(([, l]) => l.length)
    .map(
      ([s, l]) =>
        `<div class="card"><div class="cfx"><h3 data-notr>${esc(s.t)}</h3>${c.showPts === false ? "" : `<span class="pt on">${num(l.reduce((a, k) => a + critMax(k), 0))}</span>`}</div>${l
          .map(k => {
            const w = whenTxt(k),
              d = c.showPts === false ? "" : k.k === "yes" ? "" : `<span>${critDesc(k)}</span>`;
            return `<div class="ln"><div><b data-notr>${esc(k.t)}</b><span class="mu">${[`<span>${w}</span>`, d].filter(Boolean).join(" · ")}</span></div>${c.showPts === false ? "" : `<span class="v">${k.k === "yes" || (k.k === "text" && k.m !== "rate") ? "" : "حتى "}${num(critMax(k))}</span>`}</div>`;
          })
          .join("")}</div>`,
    )
    .join("")}`;
}
async function viewAbout(c, hash) {
  const p = phase(c),
    dn = Math.min(Math.max(openDay(c) ?? dnNow(), c.fd), c.td),
    canRank = c.done || (c.rk?.on && lastAnn(c) >= c.fd) || (c.rk?.pts && lastAnn(c) >= c.fd);
  const r = c.me === "in" ? await rowOf(c).catch(() => "") : "";
  if (location.hash !== hash) return;
  $("#main").innerHTML = `<div class="cpz">
    <div class="card"><div class="hd"><span class="ic">${ICONS.trophy}</span><div><h3 data-notr>${esc(c.name)}</h3><span class="mu">${phaseTxt(c)}</span></div></div>${c.about ? `<p class="ab" data-notr>${esc(c.about)}</p>` : ""}
      ${c.me === "opt" ? '<button class="btn block" id="cj" style="margin-top:14px">انضم</button><p class="mu ctr">بعد الانضمام لا يمكنك الانسحاب</p>' : c.me === "late" ? '<p class="mu" style="margin:10px 0 0">لم تشارك في هذه المسابقة.</p>' : ""}</div>
    ${r && p !== "done" ? `<div class="card cw">${r}</div>` : ""}
    ${canRank ? `<button class="btn block soft" id="crk" style="margin-bottom:14px"><span class="ii">${ICONS.trophy}</span>${c.done ? "النتائج النهائية" : c.rk?.on ? "الترتيب" : "نقاطي"}</button>` : ""}
    <div class="card">${ln("المدة", `<span dir="ltr">${dm(c.fd)} – ${dm(c.td)}</span> · ${daysTxt(lenOf(c))}`)}${ln("وقت التعبئة", `<span data-notr>${t12(hm(c.o), hm(c.cl))}</span>`, c.cl <= c.o ? "تُغلق في اليوم التالي" : "")}${
      c.rk?.on ? ln("إعلان الترتيب", T(c.an), "كل يوم، لليوم السابق") : ""
    }${c.cnt ? ln("المشاركون", c.cnt) : ""}</div>
    ${pointsHTML(c, dn)}
    <div class="card"><h3>شروط المسابقة</h3><ul class="tr"><li>التعبئة لليوم نفسه فقط، ولا تعبئة بعد الإغلاق.</li><li>يمكنك التعديل حتى وقت الإغلاق.</li><li>اليوم الذي لا تعبّئه نقاطه صفر.</li>${(c.terms || "")
      .split("\n")
      .map(x => x.trim())
      .filter(Boolean)
      .map(x => `<li data-notr>${esc(x)}</li>`)
      .join("")}</ul></div></div>`;
  const root = $("#main");
  bindRows(root);
  root.querySelectorAll("[data-open]").forEach(b => (b.onclick = null));
  if ($("#crk")) $("#crk").onclick = () => go("clan", "cr_" + c.id);
  if ($("#cj"))
    $("#cj").onclick = async e => {
      if (!(await ask("بعد الانضمام لا يمكنك الانسحاب من المسابقة. هل تنضم؟", "انضم", false))) return;
      e.target.disabled = true;
      try {
        await setDoc(cref(c.id, "joins", S.profile.memberNumber), { at: serverTimestamp() });
        toast("انضممت إلى المسابقة", true);
        viewComp("ca_" + c.id);
      } catch (err) {
        e.target.disabled = false;
        toast("تعذّر الانضمام: " + err.message);
      }
    };
}

let CLK = null;
async function viewFill(c, hash) {
  clearInterval(CLK);
  S.guard = S.unsaved = null;
  if (c.me !== "in" || c.done) return gone();
  const od = openDay(c),
    dn = od ?? Math.min(dnNow(), lastClosed(c));
  if (dn < c.fd) {
    $("#main").innerHTML = `<p class="empty"><span>لم يبدأ وقت التعبئة بعد.</span></p>`;
    return;
  }
  const f = await fillOf(c.id, dn);
  if (location.hash !== hash) return;
  if (od == null && !f.a) {
    $("#main").innerHTML = '<p class="empty">أُغلقت التعبئة لهذا اليوم.</p>';
    return;
  }
  const st = { a: { ...(f.a || {}) }, r: f.r },
    ro = od == null,
    showPts = c.showPts !== false;
  $("#main").innerHTML = `<div class="cpz ${showPts ? "" : "nopts"}"><div class="meh"><div><small>${dayOf(dn)}</small><b id="cp-p"></b><small>${showPts ? `من ${num(dayMax(c, dn))} ممكنة اليوم` : ""}</small></div><div class="e"><small>${ro ? "الحالة" : "يُغلق بعد"}</small><b id="cp-t" ${ro ? "" : 'dir="ltr"'}>${ro ? "مغلقة" : ""}</b><small>${ro ? "" : T(c.cl)}</small></div></div>
    <form id="cp-f">${fillForm(c, dn, st, { ro })}</form>${ro ? "" : '<div class="svb"><button class="btn block" id="cp-s">حفظ</button></div>'}</div>`;
  const btn = $("#cp-s");
  let dirty = false,
    busy = false;
  const lab = () => {
    if (!btn) return;
    btn.disabled = busy || !dirty;
    btn.textContent = busy ? "جارٍ الحفظ…" : !dirty && f.a ? "محفوظ" : "حفظ";
  };
  $("#cp-f").onsubmit = e => e.preventDefault();
  bindFill($("#cp-f"), c, dn, st, (p, ch) => {
    $("#cp-p").textContent = showPts ? ptsTxt(p) : c.name;
    if (ch) dirty = true;
    lab();
  });
  if (ro) return;
  S.hold = true; // لا تُعاد الصفحة أثناء التعبئة عند أي تحديث حي
  const end = winOf(c, dn).b,
    tick = () => {
      if (S.asking) return;
      if (!$("#cp-t") || location.hash !== hash) return clearInterval(CLK);
      const l = Math.floor((end - Date.now()) / 1000);
      if (l <= 0) {
        clearInterval(CLK);
        toast("أُغلقت التعبئة لهذا اليوم");
        return viewFill(c, hash);
      }
      const h = Math.floor(l / 3600);
      $("#cp-t").textContent = h ? `${h}:${String(Math.floor((l % 3600) / 60)).padStart(2, "0")}` : `${Math.floor(l / 60)}:${String(l % 60).padStart(2, "0")}`;
    };
  tick();
  CLK = setInterval(tick, 1000);
  // الحفظ بالزر فقط. يرجع true إذا حُفظ
  const save = async () => {
    if (busy || !dirty) return !dirty;
    busy = true;
    lab();
    let ok = true;
    try {
      await saveFill(c.id, dn, st.a);
      f.a = { ...st.a };
      dirty = false;
      toast("تم الحفظ. يمكنك التعديل حتى وقت الإغلاق", true);
    } catch (e) {
      ok = false;
      toast(e.code === "permission-denied" ? "لم يُحفظ: وقت التعبئة مغلق أو لست ضمن المشاركين" : "لم يُحفظ. تحقق من الإنترنت ثم حاول مرة أخرى");
    }
    busy = false;
    lab();
    return ok;
  };
  btn.onclick = save;
  // الخروج قبل الحفظ: يُسأل أولاً، والصفحة باقية كما هي حتى يختار
  const at = history.state?.n || 0;
  S.guard = () => {
    if (location.hash === hash) return true; // عاد إلى الصفحة نفسها بعد «البقاء»
    if (!dirty) return false;
    if (S.asking) return true;
    S.asking = true;
    const w = document.createElement("div");
    w.className = "mdl center";
    w.innerHTML = `<div class="box pop" role="dialog" aria-modal="true"><h3>لديك تعديلات غير محفوظة</h3><button class="btn block" data-a="save">حفظ</button><button class="btn block soft" data-a="leave" style="margin-top:8px">خروج بدون حفظ</button><button class="btn block ghost" data-a="" style="margin-top:8px">البقاء في الصفحة</button></div>`;
    w.onclick = async e => {
      const a = e.target.dataset?.a;
      if (a === undefined && e.target !== w) return;
      w.remove();
      const out = a === "leave" || (a === "save" && (await save()));
      S.asking = false;
      if (out) render();
      else if (location.hash !== hash) (history.state?.n || Infinity) < at ? history.forward() : history.back();
    };
    document.body.append(w);
    return true;
  };
  S.unsaved = () => dirty;
}

const PT = { day: "يومي", week: "أسبوعي", month: "شهري", all: "الكل" };
const spanTxt = (c, p, dn) => {
  const a = spanOf(c, p, dn);
  return p === "day" ? dayOf(dn) : a === dn ? dayOf(dn) : `<span>من ${dm(a)} إلى ${dm(dn)}</span>`;
};
export const rankRow = (x, me, sub) =>
  `<div class="rkr ${me ? "me" : ""}"><span class="n g${x.p}">${x.p}</span><div>${x.n ? `<b data-notr>${esc(x.n)}</b>` : `<b>${placeTxt(x.p)}</b>`}${sub ? `<div class="mu" ${x.r ? "data-notr" : ""}>${esc(sub)}</div>` : ""}</div><span class="p">${num(x.v)}</span></div>`;
async function viewRank(c, hash) {
  const la = lastAnn(c),
    d = c.done || la >= c.fd ? await readRank(c, la) : null;
  if (location.hash !== hash) return;
  if (!d) {
    $("#main").innerHTML = `<p class="empty">${c.rk?.on || c.done ? "لم يُعلن الترتيب بعد." : "الترتيب غير ظاهر الآن."}</p>`;
    return;
  }
  const per = d.rank ? Object.keys(PT).filter(p => d.rank.per[p]) : Object.keys(PT).filter(p => d.mine?.per[p]);
  let p = per[0],
    g = null;
  const draw = () => {
    const R = d.rank?.per[p] || {},
      M = d.mine?.per[p] || {},
      gs = ["ind", "raht"].filter(k => R[k]);
    if (!gs.includes(g)) g = gs[0];
    const L = R[g] || [],
      top = c.rk?.top;
    $("#main").innerHTML = `<div class="cpz">${per.length > 1 ? `<div class="sgx" style="--n:${per.length}">${per.map(x => `<button data-p="${x}" class="${x === p ? "on" : ""}">${PT[x]}</button>`).join("")}</div>` : ""}
      ${
        M.v !== undefined || M.p
          ? `<div class="meh">${M.p ? `<div><small>ترتيبك</small><b>${placeTxt(M.p)}</b><small>من ${M.n}</small></div>` : ""}${M.v !== undefined ? `<div class="${M.p ? "e" : ""}"><small>نقاطك</small><b>${num(M.v)}</b><small>${spanTxt(c, p, d.dn)}</small></div>` : ""}</div>`
          : ""
      }
      ${gs.length > 1 ? `<div class="sgx" style="--n:2"><button data-g="ind" class="${g === "ind" ? "on" : ""}">الأفراد</button><button data-g="raht" class="${g === "raht" ? "on" : ""}">الرهوط</button></div>` : ""}
      ${
        g
          ? `<div class="card"><div class="cfx"><h3>${g === "raht" ? "ترتيب الرهوط" : top && L.length >= top ? `أول ${top}` : "الترتيب"}</h3><span class="mu">${spanTxt(c, p, d.dn)}</span></div>${L.length ? L.map(x => rankRow(x, g === "ind" && M.p === x.p && M.v === x.v && L.filter(y => y.p === x.p).length === 1, g === "raht" ? "معدل العضو" : x.r)).join("") : '<p class="mu">لا توجد نقاط بعد.</p>'}</div>`
          : ""
      }
      <p class="mu ctr">${c.done ? "النتائج النهائية" : `<span>آخر إعلان</span>: ${dayName(isoOf(Math.floor((annOf(c, d.dn) + 108e5) / DAY)))} ${T(c.an)}`}</p></div>`;
    $("#main")
      .querySelectorAll("[data-p]")
      .forEach(b => (b.onclick = () => ((p = b.dataset.p), draw())));
    $("#main")
      .querySelectorAll("[data-g]")
      .forEach(b => (b.onclick = () => ((g = b.dataset.g), draw())));
  };
  draw();
}
