// المسابقات: الإدارة. القائمة، الإنشاء، المعايير، عرض الترتيب، المشاركون، المتابعة، السجل
import { hold } from "../core/page.js";
import { serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { ask, toast } from "../core/dialogs.js";
import { collection, db, doc, getDoc, getDocs, setDoc, writeBatch } from "../core/firebase.js";
import { ICONS } from "../core/icons.js";
import { S } from "../core/state.js";
import { $, copyText, esc, fmtDay, isoLocal, t12 } from "../core/utils.js";
import { PERIODS, PLAY_STATUS, answered, critMax, critsOn, dayMax, dayPts, dnNow, dnOf, hm, isoOf, lastClosed, openDay, spanOf, standings, verAt } from "../shared/comp-core.js";
import { bindFill, fillForm } from "../shared/comp-form.js";
import {
  CTYPES,
  RK0,
  WDAYS,
  allComps,
  allPts,
  cid,
  compPeople,
  compsOn,
  cref,
  dayFills,
  dayOf,
  daysTxt,
  dm,
  dropComp,
  lenOf,
  logTo,
  nextDay,
  num,
  phase,
  phaseTxt,
  ptsTxt,
  saveComp,
  started,
  syncComp,
  whenTxt,
  withCrit,
} from "../shared/competitions.js";
import { groupKey, groupOpts } from "../shared/groups.js";
import { waPhone } from "../shared/whatsapp.js";
import { rankRow } from "../member/competitions.js";
import { LEAD } from "./registry.js";

const tg = (k, on, l) => `<button class="tg" role="switch" aria-checked="${!!on}" data-tg="${k}" aria-label="${esc(l)}"></button>`;
const sw = (k, on, t, s = "") => `<div class="ln"><div><b>${t}</b>${s ? `<span class="mu">${s}</span>` : ""}</div>${tg(k, on, t)}</div>`;
const nav = (k, t, s, v = "") => `<button class="ln" data-nav="${k}"><div><b>${t}</b><span class="mu">${s}</span></div>${v ? `<span class="v">${v}</span>` : ""}${ICONS.chev}</button>`;
const ST = { soon: ["", "لم تبدأ"], live: ["on", "جارية"], over: ["rd", "بانتظار الإعلان"], done: ["", "منتهية"] };
const stPill = c => {
  const [k, t] = c.st === "draft" ? ["", "مسودة"] : ST[phase(c)];
  return `<span class="pt ${k}">${t}</span>`;
};
const err = e => toast(e.code === "permission-denied" ? "غير مسموح بهذا التعديل" : "تعذّر الحفظ: " + e.message);
// صفحة داخلية: زر الرجوع في الأعلى يعود إلى back
function page(title, html, back, raw = false) {
  S.inner = true;
  S.backFn = back;
  $("#h-title").textContent = title;
  $("#h-title").toggleAttribute("data-notr", raw);
  $("#main").innerHTML = `<div class="cpz">${html}</div>`;
  window.scrollTo(0, 0);
  return $("#main");
}
// البيانات في الطريق: الصفحة الحالية تبقى حتى تصل
const wait = (t, back) => {
  hold();
  S.inner = true;
  S.backFn = back;
  $("#h-title").textContent = t;
};
const here = () => S.tab === "lead" && S.sub === "comps";
const toggles = (root, fn) =>
  root.querySelectorAll("[data-tg]").forEach(
    b =>
      (b.onclick = async () => {
        const on = b.getAttribute("aria-checked") !== "true";
        b.setAttribute("aria-checked", on);
        b.disabled = true;
        try {
          if ((await fn(b.dataset.tg, on)) === false) b.setAttribute("aria-checked", !on);
        } catch (e) {
          b.setAttribute("aria-checked", !on);
          err(e);
        }
        b.disabled = false;
      }),
  );
const seg = (box, get, set) =>
  box.querySelectorAll("button").forEach(
    b =>
      (b.onclick = () => {
        set(b.dataset.k);
        box.querySelectorAll("button").forEach(x => x.classList.toggle("on", x.dataset.k === String(get())));
      }),
  );
// النقاط الجديدة على أي أيام؟ يُسأل فقط إذا بدأت المسابقة
function askScope(c) {
  if (!started(c)) return Promise.resolve("all");
  return new Promise(res => {
    const w = document.createElement("div");
    w.className = "mdl center";
    w.innerHTML = `<div class="box pop" role="dialog" aria-modal="true"><h3>على أي أيام يُحسب التغيير؟</h3><p class="muted" style="margin:0 0 12px;font-size:14px;font-weight:400">«كل الأيام» يعيد حساب المسابقة من أولها، وقد يغيّر الترتيب.</p>
      <button class="btn block" data-a="now">من اليوم وبعده</button><button class="btn block soft" data-a="all" style="margin-top:8px">كل الأيام</button><button class="btn block ghost" data-a="" style="margin-top:8px">إلغاء</button></div>`;
    w.onclick = e => {
      const a = e.target.dataset?.a;
      if (a !== undefined || e.target === w) {
        w.remove();
        res(a || null);
      }
    };
    document.body.append(w);
  });
}
// النشر بعد كل تعديل يؤثر على الترتيب: واحد في كل مرة، وآخر طلب لا يضيع
const Q = {};
function republish(c, o = {}) {
  const q = (Q[c.id] = Q[c.id] || { p: Promise.resolve() });
  q.p = q.p.then(() => syncComp(c, { force: true, ...o })).catch(e => toast("تعذّر تحديث الترتيب: " + e.message));
  return q.p;
}
const loadC = async id => (await allComps()).find(c => c.id === id);

Object.assign(LEAD, {
  async comps() {
    S.backFn = null;
    const [on, l] = await Promise.all([compsOn(), allComps()]);
    if (!here()) return;
    const card = c =>
      `<button class="card cpk ${c.st === "draft" || c.done ? "old" : ""}" data-op="${esc(c.id)}"><span class="i">${ICONS.trophy}</span><span class="t"><b data-notr>${esc(c.name)}</b><small><span dir="ltr">${dm(c.fd)} – ${dm(c.td)}</span> · <span>${c.join === "opt" ? "انضمام اختياري" : "انضمام تلقائي"}</span>${c.st === "live" && c.show === false ? " · <span>مخفية</span>" : ""}</small></span>${stPill(c)}</button>`;
    const G = [
      ["الحالية", l.filter(c => c.st === "live" && !c.done)],
      ["المسودات", l.filter(c => c.st === "draft")],
      ["السابقة", l.filter(c => c.st === "live" && c.done)],
    ];
    $("#main").innerHTML = `<div class="cpz"><div class="card">${sw("on", on, "إظهار المسابقات للأعضاء", "إذا أُطفئ يختفي القسم كله وتتوقف التعبئة")}</div>
      <button class="btn block" id="cn" style="margin-bottom:14px">${ICONS.plus.replace("<svg", '<svg class="ico"')} مسابقة جديدة</button>
      ${G.map(([t, a]) => (a.length ? `<p class="grp">${t}</p>${a.map(card).join("")}` : "")).join("")}${l.length ? "" : '<p class="empty">لا توجد مسابقات بعد.</p>'}</div>`;
    toggles($("#main"), async (k, v) => {
      await setDoc(doc(db, "settings", "comps"), { on: v });
      toast(v ? "القسم ظاهر للأعضاء" : "القسم مخفي عن الأعضاء", true);
    });
    $("#cn").onclick = () => infoPage(null, l);
    $("#main")
      .querySelectorAll("[data-op]")
      .forEach(b => (b.onclick = () => openComp(b.dataset.op)));
    // إذا تأخر السكربت اليومي، يُحسب الترتيب عند فتح الصفحة
    l.filter(c => c.st === "live" && !c.done).forEach(c => syncComp(c).catch(() => {}));
  },
});

async function openComp(id) {
  const back = () => LEAD.comps();
  wait("المسابقة", back);
  const c = await loadC(id);
  if (!here()) return;
  if (!c) return LEAD.comps();
  const crit = verAt(c, nextDay(c)).crit,
    p = c.st === "draft" ? "draft" : phase(c),
    act = c.st === "live" && p !== "soon";
  const root = page(
    c.name,
    `<div class="card"><div class="hd"><span class="ic ${p === "live" ? "" : "d"}">${ICONS.trophy}</span><div><h3 data-notr>${esc(c.name)}</h3><span class="mu">${c.st === "draft" ? "لا يراها الأعضاء حتى تنشرها" : phaseTxt(c)}</span></div>${stPill(c)}</div></div>
    ${p === "over" ? '<button class="btn block" id="c-ann" style="margin-bottom:14px">إعلان النتائج</button>' : ""}
    ${act ? `<div class="card">${nav("day", "متابعة التعبئة", "من عبّأ ومن لا، والتقييم والتصحيح")}${nav("table", "النقاط والترتيب", "الترتيب الكامل، للإدارة فقط")}</div>` : ""}
    <div class="card">${nav("info", "المعلومات والمواعيد", `<span dir="ltr">${dm(c.fd)} – ${dm(c.td)}</span> · <span data-notr>${t12(hm(c.o), hm(c.cl))}</span>`)}
      ${nav("crit", "الأقسام والمعايير", crit.length ? `<span>${crit.length === 1 ? "معيار واحد" : crit.length === 2 ? "معياران" : `${crit.length} ${crit.length <= 10 ? "معايير" : "معياراً"}`}</span> · <span>حتى ${num(dayMax(c, nextDay(c)))} في اليوم</span>` : "لا توجد معايير بعد")}
      ${nav("rank", "عرض الترتيب للأعضاء", c.rk?.on ? "ظاهر" : "مخفي")}
      ${nav("people", "المشاركون والاستثناء", c.join === "opt" ? "انضمام اختياري" : "انضمام تلقائي")}</div>
    <div class="card">${c.st === "live" ? sw("show", c.show !== false, "ظاهرة للأعضاء", "إخفاؤها يوقف التعبئة أيضاً") : ""}${sw("home", c.home !== false, "إظهار في «بطاقتي»", "سطر التعبئة تحت بطاقة العضوية")}</div>
    ${c.st === "draft" ? '<button class="btn block" id="c-pub" style="margin-bottom:14px">نشر المسابقة</button>' : ""}
    <div class="card">${nav("log", "سجل التعديلات", "كل تعديل ومن عمله ومتى")}</div>
    <div class="row">${c.done ? '<button class="btn ghost" id="c-un">إلغاء الإعلان</button>' : ""}<button class="btn danger" id="c-del">حذف المسابقة</button></div>`,
    back,
    true,
  );
  const again = () => openComp(id),
    P = { day: () => dayPage(c), table: () => tablePage(c), info: () => infoPage(c), crit: () => critPage(c), rank: () => rankPage(c), people: () => peoplePage(c), log: () => logPage(c) };
  root.querySelectorAll("[data-nav]").forEach(b => (b.onclick = () => P[b.dataset.nav]()));
  toggles(root, async (k, v) => {
    await saveComp(c, { [k]: v }, k === "show" ? (v ? "إظهار المسابقة" : "إخفاء المسابقة") : v ? "إظهار في بطاقتي" : "إخفاء من بطاقتي");
  });
  if ($("#c-pub"))
    $("#c-pub").onclick = async () => {
      if (!crit.length) return toast("أضف معياراً واحداً على الأقل قبل النشر");
      if (c.fd < dnNow()) return toast("تاريخ البداية مضى. عدّله من «المعلومات والمواعيد»");
      const vis = await compsOn();
      if (
        !(await ask(
          vis ? "بعد النشر تظهر المسابقة لكل المشاركين. هل تنشرها؟" : "قسم المسابقات مخفي عن الأعضاء الآن، فلن تظهر حتى تشغّله من صفحة المسابقات. هل تنشرها؟",
          "نشر",
          false,
        ))
      )
        return;
      try {
        await saveComp(c, { st: "live", show: true }, "نشر المسابقة");
        const { people } = await compPeople(c);
        await saveComp(c, { cnt: people.length });
        toast("نُشرت المسابقة", true);
        again();
      } catch (e) {
        err(e);
      }
    };
  if ($("#c-ann"))
    $("#c-ann").onclick = async e => {
      const n = await pendingRates(c).catch(() => 0);
      if (
        !(await ask(
          `${n ? `هناك ${n === 1 ? "إجابة واحدة" : `${n} إجابات`} بانتظار تقييمك، ونقاطها الآن صفر. ` : ""}ستظهر النتائج النهائية لكل المشاركين. هل تعلنها؟`,
          "إعلان النتائج",
          false,
        ))
      )
        return;
      e.target.disabled = true;
      try {
        await saveComp(c, { done: true, doneAt: Date.now() }, "إعلان النتائج");
        await republish(c);
        toast("أُعلنت النتائج", true);
      } catch (x) {
        err(x);
      }
      again();
    };
  if ($("#c-un"))
    $("#c-un").onclick = async () => {
      if (!(await ask("تختفي النتائج النهائية عن الأعضاء حتى تعلنها من جديد. هل تتابع؟", "إلغاء الإعلان"))) return;
      try {
        await saveComp(c, { done: false, doneAt: 0 }, "إلغاء إعلان النتائج");
        await republish(c);
      } catch (e) {
        err(e);
      }
      again();
    };
  $("#c-del").onclick = async () => {
    if (!(await ask(`حذف «${c.name}» مع كل إجاباتها ونقاطها نهائياً؟ لا يمكن التراجع.`, "حذف"))) return;
    if (c.st === "live" && !(await ask("هذه مسابقة منشورة، وفيها نقاط الأعضاء. هل أنت متأكد من حذفها؟", "نعم، احذفها"))) return;
    try {
      await dropComp(c);
      toast("حُذفت المسابقة", true);
    } catch (e) {
      err(e);
    }
    LEAD.comps();
  };
}
async function pendingRates(c) {
  const { fills, rates } = await allDays(c);
  let k = 0;
  for (const f of fills) k += critsOn(c, f.dn).filter(x => x.k === "text" && x.m === "rate" && answered(x, f.a[x.i]) && rates[`${f.dn}_${f.num}`]?.[x.i] === undefined).length;
  return k;
}
async function allDays(c) {
  const [f, r] = await Promise.all([getDocs(collection(db, "comps", c.id, "fills")), getDocs(collection(db, "comps", c.id, "rates"))]);
  const P = s => {
    try {
      return JSON.parse(s || "{}");
    } catch (e) {
      return {};
    }
  };
  return { fills: f.docs.map(d => ({ ...d.data(), a: P(d.data().a) })), rates: Object.fromEntries(r.docs.map(d => [d.id, P(d.data().r)])) };
}

// ---------- المعلومات والمواعيد ----------
function infoPage(c, list = []) {
  const nw = !c,
    lock = c && c.st === "live" && dnNow() >= c.fd,
    v = c || { name: "", about: "", terms: "", fd: dnNow() + 1, td: dnNow() + 30, o: 1080, cl: 1410, an: 480, join: "auto", showPts: true };
  let join = v.join;
  const back = () => (nw ? LEAD.comps() : openComp(c.id));
  const root = page(
    nw ? "مسابقة جديدة" : "المعلومات والمواعيد",
    `${nw && list.length ? `<div class="card"><label for="ci-c" style="margin-top:0">البداية</label><select id="ci-c"><option value="">من الصفر</option>${list.map(x => `<option value="${esc(x.id)}">نسخ من: ${esc(x.name)}</option>`).join("")}</select></div>` : ""}
    <div class="card"><label for="ci-n" style="margin-top:0">اسم المسابقة</label><input id="ci-n" maxlength="60" value="${esc(v.name)}" placeholder="مثال: تحدي رمضان">
      <div class="row"><div><label for="ci-f">من تاريخ</label><input id="ci-f" type="date" value="${isoOf(v.fd)}" ${lock ? "disabled" : ""}></div><div><label for="ci-t">إلى تاريخ</label><input id="ci-t" type="date" value="${isoOf(v.td)}"></div></div>
      <p class="mu" id="ci-l" style="margin:8px 0 0"></p>
      <div class="row"><div><label for="ci-o">تبدأ التعبئة</label><input id="ci-o" type="time" value="${hm(v.o)}"></div><div><label for="ci-e">تُغلق</label><input id="ci-e" type="time" value="${hm(v.cl)}"></div></div>
      <p class="mu" id="ci-w" style="margin:8px 0 0"></p>
      <label for="ci-a">إعلان الترتيب، في اليوم التالي</label><input id="ci-a" type="time" value="${hm(v.an)}"></div>
    <div class="card"><label for="ci-b" style="margin-top:0"><span>نبذة</span> <span class="opt">(تظهر للعضو)</span></label><textarea id="ci-b" maxlength="600">${esc(v.about || "")}</textarea>
      <label for="ci-r"><span>شروط إضافية</span> <span class="opt">(كل شرط في سطر)</span></label><textarea id="ci-r" maxlength="1500">${esc(v.terms || "")}</textarea>
      <div style="margin-top:8px">${sw("showPts", v.showPts !== false, "إظهار توزيع النقاط", "نقاط كل معيار في صفحة المسابقة والتعبئة")}</div></div>
    <div class="card"><h3 style="margin-bottom:10px">الانضمام</h3><div class="sgx" style="--n:2;margin:0" id="ci-j"><button data-k="auto" class="${join !== "opt" ? "on" : ""}">تلقائي للجميع</button><button data-k="opt" class="${join === "opt" ? "on" : ""}">اختياري</button></div><p class="mu" id="ci-jt" style="margin:9px 0 0"></p></div>
    <button class="btn block" id="ci-s">${nw ? "التالي: الأقسام والمعايير" : "حفظ"}</button>`,
    back,
  );
  let showPts = v.showPts !== false;
  toggles(root, (k, on) => ((showPts = on), true));
  const T = s => {
      const [h, m] = ($(s).value || "").split(":").map(Number);
      return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null;
    },
    ui = () => {
      const f = dnOf($("#ci-f").value),
        t = dnOf($("#ci-t").value),
        o = T("#ci-o"),
        e = T("#ci-e");
      $("#ci-l").textContent = t >= f ? `المدة ${daysTxt(t - f + 1)}` : "";
      $("#ci-w").textContent = o == null || e == null ? "" : e === o ? "التعبئة مفتوحة 24 ساعة، وتُحسب لليوم الذي بدأت فيه." : e < o ? "تُغلق في اليوم التالي، وتُحسب لليوم الذي بدأت فيه." : "لليوم نفسه فقط، ولا تعبئة بعد الإغلاق.";
      $("#ci-jt").textContent = join === "opt" ? "تظهر للكل، وينضم من يريد. لا يمكن للعضو الانسحاب." : "كل عضو مستمر أو مستجد يشارك تلقائياً، مهما كان دوره، والجدد من يوم انضمامهم.";
    };
  ["#ci-f", "#ci-t", "#ci-o", "#ci-e"].forEach(s => ($(s).onchange = ui));
  seg($("#ci-j"), () => join, k => ((join = k), ui()));
  ui();
  if ($("#ci-c"))
    $("#ci-c").onchange = () => {
      const x = list.find(y => y.id === $("#ci-c").value);
      if (!x) return;
      if (!$("#ci-n").value) $("#ci-n").value = x.name;
      $("#ci-b").value = x.about || "";
      $("#ci-r").value = x.terms || "";
      $("#ci-o").value = hm(x.o);
      $("#ci-e").value = hm(x.cl);
      $("#ci-a").value = hm(x.an);
      $("#ci-t").value = isoOf(dnOf($("#ci-f").value) + lenOf(x) - 1);
      ui();
    };
  $("#ci-s").onclick = async e => {
    const o = {
      name: $("#ci-n").value.trim(),
      about: $("#ci-b").value.trim(),
      terms: $("#ci-r").value.trim(),
      fd: lock ? c.fd : dnOf($("#ci-f").value),
      td: dnOf($("#ci-t").value),
      o: T("#ci-o"),
      cl: T("#ci-e"),
      an: T("#ci-a"),
      join,
      showPts,
    };
    const er = !o.name
      ? "اكتب اسم المسابقة"
      : !Number.isFinite(o.fd) || !Number.isFinite(o.td)
        ? "اختر تاريخ البداية والنهاية"
        : o.td < o.fd
          ? "تاريخ النهاية قبل البداية"
          : o.td - o.fd > 365
            ? "أطول مدة للمسابقة سنة واحدة"
            : !lock && o.fd < dnNow()
              ? "تاريخ البداية مضى"
              : lock && o.td < lastClosed(c)
                ? `لا يمكن أن تنتهي قبل ${dm(lastClosed(c))}، لأن أيامها حُسبت`
                : o.o == null || o.cl == null || o.an == null
                  ? "اختر أوقات التعبئة والإعلان"
                  : "";
    if (er) return toast(er);
    e.target.disabled = true;
    try {
      if (nw) {
        const src = list.find(x => x.id === $("#ci-c")?.value),
          id = cid(),
          b = writeBatch(db);
        // النسخ يأخذ الأقسام والمعايير وإعدادات العرض فقط، بلا إجابات ولا مشاركين
        const crit = src ? verAt(src, src.td).crit.map(k => (k.once ? { ...k, once: 0 } : k)) : [];
        b.set(cref(id), {
          ...o,
          st: "draft",
          show: true,
          vis: false,
          home: true,
          done: false,
          rk: { ...RK0, ...(src?.rk || {}) },
          secs: src ? src.secs || [] : [],
          vers: [{ from: o.fd, crit }],
          trash: [],
          by: S.user.uid,
          at: serverTimestamp(),
        });
        logTo(b, id, "إنشاء المسابقة", src ? `نسخ من: ${src.name}` : "");
        await b.commit();
        return critPage(await loadC(id));
      }
      const ch = [
        o.name !== c.name && "الاسم",
        (o.fd !== c.fd || o.td !== c.td) && `المدة: ${dm(o.fd)} – ${dm(o.td)}`,
        (o.o !== c.o || o.cl !== c.cl) && `وقت التعبئة: ${t12(hm(o.o), hm(o.cl), "ar")}`,
        o.an !== c.an && `وقت الإعلان: ${t12(hm(o.an), "", "ar")}`,
        o.join !== c.join && `الانضمام: ${o.join === "opt" ? "اختياري" : "تلقائي"}`,
      ].filter(Boolean);
      if (!started(c) && (c.vers || []).length === 1) o.vers = [{ ...c.vers[0], from: o.fd }];
      await saveComp(c, o, "تعديل المعلومات", ch.join("، "));
      if (started(c)) republish(c);
      toast("تم الحفظ", true);
      openComp(c.id);
    } catch (x) {
      e.target.disabled = false;
      err(x);
    }
  };
}

// ---------- الأقسام والمعايير ----------
function critPage(c) {
  const n = nextDay(c),
    crit = verAt(c, n).crit,
    secs = c.secs || [];
  const root = page(
    "الأقسام والمعايير",
    `<p class="mu" style="margin:0 4px 6px">أعلى نقاط ممكنة في اليوم: <b>${num(dayMax(c, n))}</b></p>
    ${secs
      .map(s => {
        const l = crit.filter(k => k.s === s.i);
        return `<div class="sec"><button class="lnk" data-sec="${esc(s.i)}" aria-label="تعديل القسم"><span data-notr>${esc(s.t)}</span> ${ICONS.edit}</button><small>${ptsTxt(l.reduce((a, k) => a + critMax(k), 0))}</small></div><div class="card">${l
          .map(
            k =>
              `<button class="ln" data-crit="${esc(k.i)}"><div><b data-notr>${esc(k.t)}</b><span class="mu"><span>${CTYPES[k.k]}</span> · <span>${k.once === 0 ? "اختر يومه" : whenTxt(k)}</span></span></div><span class="v">${k.k === "yes" || (k.k === "text" && k.m !== "rate") ? "" : "حتى "}${num(critMax(k))}</span>${ICONS.chev}</button>`,
          )
          .join("")}<button class="btn block soft sm" data-add="${esc(s.i)}" style="margin-top:12px">+ معيار</button></div>`;
      })
      .join("")}
    <button class="btn block ${secs.length ? "ghost" : ""}" id="cs-n">+ قسم جديد</button>
    ${(c.trash || []).length ? `<details class="more" style="margin-top:14px"><summary>معايير محذوفة (${c.trash.length})</summary><div class="card">${c.trash.map((k, i) => `<div class="ln"><div><b data-notr>${esc(k.t)}</b><span class="mu">${CTYPES[k.k]}</span></div><button class="btn sm soft" data-rs="${i}">استرجاع</button></div>`).join("")}</div></details>` : ""}`,
    () => openComp(c.id),
  );
  const again = () => critPage(c);
  $("#cs-n").onclick = () => secSheet(c, null, again);
  root.querySelectorAll("[data-sec]").forEach(b => (b.onclick = () => secSheet(c, b.dataset.sec, again)));
  root.querySelectorAll("[data-add]").forEach(b => (b.onclick = () => critEdit(c, null, b.dataset.add)));
  root.querySelectorAll("[data-crit]").forEach(b => (b.onclick = () => critEdit(c, crit.find(k => k.i === b.dataset.crit))));
  root.querySelectorAll("[data-rs]").forEach(
    b =>
      (b.onclick = async () => {
        const k = c.trash[+b.dataset.rs],
          sc = await askScope(c);
        if (!sc) return;
        const patch = { vers: withCrit(c, k.i, k, sc === "all"), trash: c.trash.filter(x => x !== k) };
        if (!secs.some(s => s.i === k.s)) patch.secs = [...secs, { i: k.s, t: k.sn || "قسم" }];
        await applyCrit(c, patch, "استرجاع معيار", k.t, sc).then(again, err);
      }),
  );
}
async function applyCrit(c, patch, t, note, sc) {
  await saveComp(c, patch, t, `${note}${started(c) ? ` (${sc === "all" ? "كل الأيام" : `من ${dm(nextDay(c))} وبعده`})` : ""}`);
  if (sc === "all" && started(c)) {
    toast("جارٍ إعادة حساب النقاط…");
    await republish(c, { recalc: "all" });
  }
  toast("تم الحفظ", true);
}
function secSheet(c, id, done) {
  const s = (c.secs || []).find(x => x.i === id),
    ix = (c.secs || []).indexOf(s),
    w = document.createElement("div");
  w.className = "mdl center";
  w.innerHTML = `<div class="box pop" role="dialog" aria-modal="true"><h3>${s ? "تعديل القسم" : "قسم جديد"}</h3><label for="sx" style="margin-top:0">اسم القسم</label><input id="sx" maxlength="40" value="${esc(s?.t || "")}" placeholder="مثال: الصلاة">
    <div class="row" style="margin-top:14px"><button class="btn ghost" data-a="x">إلغاء</button><button class="btn" data-a="ok">حفظ</button></div>
    ${s ? `<div class="row" style="margin-top:8px">${ix > 0 ? '<button class="btn soft" data-a="up">نقل لأعلى</button>' : ""}<button class="btn danger" data-a="del">حذف القسم</button></div>` : ""}</div>`;
  w.onclick = async e => {
    const a = e.target.closest?.("[data-a]")?.dataset.a;
    if (e.target === w || a === "x") return w.remove();
    if (!a) return;
    try {
      const secs = [...(c.secs || [])];
      if (a === "ok") {
        const t = w.querySelector("#sx").value.trim();
        if (!t) return toast("اكتب اسم القسم");
        if (s) secs[ix] = { ...s, t };
        else secs.push({ i: cid(), t });
        w.remove();
        await saveComp(c, { secs }, s ? "تعديل قسم" : "إضافة قسم", t);
      } else if (a === "up") {
        [secs[ix - 1], secs[ix]] = [secs[ix], secs[ix - 1]];
        w.remove();
        await saveComp(c, { secs });
      } else {
        w.remove();
        const l = verAt(c, nextDay(c)).crit.filter(k => k.s === id);
        if (!(await ask(l.length ? `حذف قسم «${s.t}» مع كل معاييره؟ يمكنك استرجاع المعايير لاحقاً.` : `حذف قسم «${s.t}»؟`, "حذف"))) return;
        const sc = l.length ? await askScope(c) : "all";
        if (!sc) return;
        let vers = c.vers;
        l.forEach(k => (vers = withCrit({ ...c, vers }, k.i, null, sc === "all")));
        const used = vers.some(v => v.crit.some(k => k.s === id));
        await applyCrit(c, { vers, secs: used ? secs : secs.filter(x => x.i !== id), trash: [...(c.trash || []), ...l.map(k => ({ ...k, sn: s.t }))] }, "حذف قسم", s.t, sc);
      }
      done();
    } catch (x) {
      err(x);
    }
  };
  document.body.append(w);
  w.querySelector("#sx").focus();
}
// شرح كل نوع تحت القائمة
const CEX = { yes: "يختار العضو تم أو لم يتم، مثل: التراويح", num: "يكتب العضو عدداً وتُحسب نقاط كل وحدة، مثل: عدد الصفحات", one: "يختار العضو إجابة واحدة فقط، مثل: الفجر جماعة أو منفرداً", list: "يختار العضو كل ما ينطبق وتُجمع نقاطه، مثل: الصلوات الخمس", text: "يكتب العضو نصاً، مثل: خاطرة من القراءة" };
function critEdit(c, k0, sec) {
  const nw = !k0,
    k = k0 ? JSON.parse(JSON.stringify(k0)) : { i: cid(), s: sec, t: "", k: "yes", p: 10 };
  let when = k.once !== undefined ? "once" : k.w?.length ? "w" : "all";
  if (!k.o) k.o = [];
  const back = () => critPage(c),
    list = verAt(c, nextDay(c)).crit.filter(x => x.s === k.s),
    ix = list.findIndex(x => x.i === k.i);
  const root = page(
    nw ? "معيار جديد" : "تعديل معيار",
    `<div class="card"><label for="ce-t" style="margin-top:0">المعيار</label><input id="ce-t" maxlength="80" value="${esc(k.t)}" placeholder="مثال: صلاة الفجر">
      <label for="ce-k">طريقة التعبئة</label><select id="ce-k">${Object.entries(CTYPES)
        .map(([x, t]) => `<option value="${x}" ${k.k === x ? "selected" : ""}>${t}</option>`)
        .join("")}</select><p class="mu" id="ce-kh" style="margin:8px 0 0"></p><div id="ce-f"></div></div>
    <div class="card"><h3 style="margin-bottom:10px">يُطلب في</h3><div class="sgx" id="ce-w" style="--n:3;margin:0"><button data-k="all" class="${when === "all" ? "on" : ""}">كل يوم</button><button data-k="w" class="${when === "w" ? "on" : ""}">أيام معيّنة</button><button data-k="once" class="${when === "once" ? "on" : ""}">يوم واحد</button></div><div id="ce-d"></div></div>
    <button class="btn block" id="ce-s">حفظ</button>${nw ? "" : `<div class="row" style="margin-top:10px">${ix > 0 ? '<button class="btn ghost" id="ce-u">نقل لأعلى</button>' : ""}<button class="btn danger" id="ce-x">حذف المعيار</button></div>`}`,
    back,
  );
  const N = (id, l, v, ph = "") => `<div><label for="${id}">${l}</label><input id="${id}" type="number" inputmode="decimal" min="0" step="0.5" value="${v ?? ""}" placeholder="${ph}"></div>`;
  const F = () => {
    const b = $("#ce-f");
    $("#ce-kh").textContent = CEX[k.k];
    if (k.k === "yes") b.innerHTML = N("ce-p", "النقاط", k.p);
    else if (k.k === "num")
      b.innerHTML = `<label for="ce-n"><span>الوحدة</span> <span class="opt">(اختياري)</span></label><input id="ce-n" maxlength="20" value="${esc(k.u || "")}" placeholder="مثال: صفحة"><div class="row">${N("ce-p", "نقاط كل وحدة", k.p)}${N("ce-m", "أعلى عدد يُحسب", k.mx ?? 20)}</div><p class="mu" id="ce-h" style="margin:8px 0 0"></p>`;
    else if (k.k === "text")
      b.innerHTML = `<label>كيف تُحسب؟</label><div class="sgx" style="--n:2;margin:0" id="ce-g"><button data-k="rate" class="${k.m !== "fix" ? "on" : ""}">يقيّمها المدير</button><button data-k="fix" class="${k.m === "fix" ? "on" : ""}">نقاط ثابتة</button></div>${N("ce-p", k.m === "fix" ? "النقاط لمن كتب" : "أعلى نقاط", k.p)}`;
    else {
      while (k.o.length < 2) k.o.push({ i: cid().slice(0, 6), t: "", p: k.o.length ? 5 : 10 });
      b.innerHTML = `<label>الخيارات ونقاطها</label>${k.o.map((o, i) => `<div class="opr"><input data-ot="${i}" maxlength="40" value="${esc(o.t)}" placeholder="${k.k === "one" ? "مثال: جماعة" : "مثال: الظهر"}" aria-label="النص"><input data-op="${i}" type="number" inputmode="decimal" min="0" step="0.5" value="${o.p}" aria-label="النقاط"><button data-od="${i}" aria-label="حذف">${ICONS.x}</button></div>`).join("")}<button class="btn sm soft block" id="ce-o" style="margin-top:10px">+ خيار</button>`;
      b.querySelectorAll("[data-ot]").forEach(e => (e.oninput = () => (k.o[+e.dataset.ot].t = e.value)));
      b.querySelectorAll("[data-op]").forEach(e => (e.oninput = () => (k.o[+e.dataset.op].p = Math.max(0, +e.value || 0))));
      b.querySelectorAll("[data-od]").forEach(
        e =>
          (e.onclick = () => {
            if (k.o.length <= 2) return toast("يلزم اثنان على الأقل");
            k.o.splice(+e.dataset.od, 1);
            F();
          }),
      );
      $("#ce-o").onclick = () => {
        if (k.o.length >= 20) return toast("الحد الأعلى 20");
        k.o.push({ i: cid().slice(0, 6), t: "", p: 5 });
        F();
      };
      return;
    }
    if ($("#ce-g")) seg($("#ce-g"), () => (k.m === "fix" ? "fix" : "rate"), x => ((k.m = x), rd(), F()));
    const rd = () => {
        k.p = Math.max(0, +$("#ce-p").value || 0);
        if (k.k === "num") {
          k.mx = Math.max(0, +$("#ce-m").value || 0);
          k.u = $("#ce-n").value.trim();
          $("#ce-h").textContent = `أعلى نقاط من هذا المعيار: ${num(k.p * k.mx)}`;
        }
      };
    b.querySelectorAll("input").forEach(e => (e.oninput = rd));
    rd();
  };
  const D = () => {
    const b = $("#ce-d");
    if (when === "all") b.innerHTML = "";
    else if (when === "w") {
      k.w = k.w || [];
      b.innerHTML = `<div class="dy">${WDAYS.map((d, i) => `<button data-w="${i}" class="${k.w.includes(i) ? "on" : ""}" aria-pressed="${k.w.includes(i)}">${d}</button>`).join("")}</div>`;
      b.querySelectorAll("[data-w]").forEach(
        e =>
          (e.onclick = () => {
            const i = +e.dataset.w;
            k.w = k.w.includes(i) ? k.w.filter(x => x !== i) : [...k.w, i];
            e.classList.toggle("on");
            e.setAttribute("aria-pressed", k.w.includes(i));
          }),
      );
    } else b.innerHTML = `<label for="ce-1">التاريخ</label><input id="ce-1" type="date" min="${isoOf(c.fd)}" max="${isoOf(c.td)}" value="${k.once ? isoOf(k.once) : ""}">`;
  };
  $("#ce-k").onchange = e => ((k.k = e.target.value), F());
  seg($("#ce-w"), () => when, x => ((when = x), D()));
  F();
  D();
  $("#ce-s").onclick = async e => {
    k.t = $("#ce-t").value.trim();
    const o = { i: k.i, s: k.s, t: k.t, k: k.k };
    if (["yes", "num", "text"].includes(k.k)) o.p = k.p;
    if (k.k === "num") Object.assign(o, { mx: k.mx, u: k.u || "" });
    if (k.k === "text") o.m = k.m === "fix" ? "fix" : "rate";
    if (k.k === "one" || k.k === "list") o.o = k.o.map(x => ({ i: x.i, t: x.t.trim(), p: +x.p || 0 }));
    if (when === "w") o.w = k.w || [];
    if (when === "once") o.once = $("#ce-1").value ? dnOf($("#ce-1").value) : 0;
    const er = !o.t
      ? "اكتب اسم المعيار"
      : o.o && o.o.some(x => !x.t)
        ? "اكتب نص كل خيار"
        : !(critMax(o) > 0)
          ? "النقاط يجب أن تكون أكثر من صفر"
          : when === "w" && !o.w.length
            ? "اختر يوماً واحداً على الأقل"
            : when === "once" && !(o.once >= c.fd && o.once <= c.td)
              ? "اختر تاريخاً ضمن مدة المسابقة"
              : "";
    if (er) return toast(er);
    const sc = await askScope(c);
    if (!sc) return;
    e.target.disabled = true;
    try {
      let vers;
      // تغيير طريقة التعبئة يجعله معياراً جديداً، لأن الإجابات القديمة لا تناسبه
      if (k0 && k0.k !== o.k) {
        o.i = cid();
        vers = withCrit(c, k0.i, null, sc === "all");
        vers = withCrit({ ...c, vers }, o.i, o, sc === "all");
      } else vers = withCrit(c, o.i, o, sc === "all");
      const was = k0 && critMax(k0) !== critMax(o) ? `، من ${num(critMax(k0))} إلى ${num(critMax(o))}` : "";
      await applyCrit(c, { vers }, nw ? "إضافة معيار" : "تعديل معيار", o.t + was, sc);
      back();
    } catch (x) {
      e.target.disabled = false;
      err(x);
    }
  };
  if ($("#ce-x"))
    $("#ce-x").onclick = async () => {
      if (!(await ask(`حذف معيار «${k0.t}»؟ تبقى إجاباته محفوظة ويمكنك استرجاعه.`, "حذف"))) return;
      const sc = await askScope(c);
      if (!sc) return;
      const sn = (c.secs || []).find(s => s.i === k0.s)?.t || "";
      await applyCrit(c, { vers: withCrit(c, k0.i, null, sc === "all"), trash: [...(c.trash || []), { ...k0, sn }] }, "حذف معيار", k0.t, sc).then(back, err);
    };
  if ($("#ce-u"))
    $("#ce-u").onclick = async () => {
      const up = list[ix - 1].i,
        vers = JSON.parse(JSON.stringify(c.vers));
      vers.forEach(v => {
        const a = v.crit.findIndex(x => x.i === up),
          b = v.crit.findIndex(x => x.i === k0.i);
        if (a >= 0 && b > a) [v.crit[a], v.crit[b]] = [v.crit[b], v.crit[a]];
      });
      await saveComp(c, { vers }).then(back, err);
    };
}

// ---------- عرض الترتيب للأعضاء ----------
function rankPage(c) {
  const r = (c.rk = { ...RK0, ...(c.rk || {}) }),
    L = { on: "صفحة الترتيب", me: "العضو يرى ترتيبه", pts: "العضو يرى مجموع نقاطه", names: "الأسماء", day: "يومي", week: "أسبوعي", month: "شهري", all: "المسابقة كاملة", ind: "الأفراد", raht: "الرهوط" };
  const root = page(
    "عرض الترتيب للأعضاء",
    `<div class="card">${sw("on", r.on, "إظهار صفحة الترتيب", "تُفتح للأعضاء أو تُخفى كلها")}${sw("me", r.me, "العضو يرى ترتيبه", "مثال: الثالث من 11")}${sw("pts", r.pts, "العضو يرى مجموع نقاطه")}${sw("names", r.names, "إظهار الأسماء", "بدونها تظهر النقاط فقط")}</div>
    <div class="card"><h3>الفترات المتاحة للعضو</h3>${sw("day", r.day, "يومي")}${sw("week", r.week, "أسبوعي", "من السبت إلى الجمعة")}${sw("month", r.month, "شهري")}${sw("all", r.all, "المسابقة كاملة", "المجموع منذ البداية")}</div>
    <div class="card"><h3>الترتيب حسب</h3>${sw("ind", r.ind, "الأفراد")}${sw("raht", r.raht, "الرهوط", "بمعدل نقاط العضو")}</div>
    <div class="card"><h3 style="margin-bottom:10px">كم يظهر؟</h3><div class="sgx" style="--n:4;margin:0" id="rk-t">${[3, 5, 10, 0].map(n => `<button data-k="${n}" class="${r.top === n ? "on" : ""}">${n ? `أول ${n}` : "الكل"}</button>`).join("")}</div></div>
    <p class="mu" style="margin:0 4px">النتائج النهائية تظهر عند إعلانها، حسب «الأفراد» و«الرهوط» و«الأسماء» والعدد هنا.</p>`,
    () => openComp(c.id),
  );
  const put = async (k, v) => {
    const rk = { ...c.rk, [k]: v };
    if (!rk.ind && !rk.raht) return toast("اختر الأفراد أو الرهوط على الأقل"), false;
    if (!PERIODS.some(p => rk[p])) return toast("اختر فترة واحدة على الأقل"), false;
    await saveComp(c, { rk }, "عرض الترتيب", k === "top" ? `العدد: ${v ? `أول ${v}` : "الكل"}` : `${L[k]}: ${v ? "إظهار" : "إخفاء"}`);
    if (started(c)) republish(c);
    if (k === "me" && !v && rk.names && rk.on) toast("من يظهر اسمه في القائمة يعرف ترتيبه منها");
  };
  toggles(root, put);
  seg($("#rk-t"), () => c.rk.top, k => put("top", +k).catch(err));
}

// ---------- المشاركون والاستثناء ----------
const FL = { "": "مشارك", norank: "خارج الترتيب", out: "مستثنى" };
async function peoplePage(c) {
  const back = () => openComp(c.id);
  wait("المشاركون والاستثناء", back);
  const [d, w] = await Promise.all([compPeople(c), getDoc(cref(c.id, "priv", "why")).catch(() => null)]);
  if (!here()) return;
  const why = w?.exists?.() ? w.data() : {};
  const stOf = m =>
    !PLAY_STATUS.includes(m.status)
      ? ["auto", m.status || "بلا حالة", "مستثنى تلقائياً"]
      : d.flags[m.num]?.k === "out"
        ? ["out", "مستثنى", why[m.num] || ""]
        : !d.active.has(m.num)
          ? ["auto", "لم يفعّل حسابه", "يشارك تلقائياً بعد التفعيل"]
          : c.join === "opt" && !d.joins.has(m.num)
            ? ["no", "لم ينضم", ""]
            : d.flags[m.num]?.k === "norank"
              ? ["norank", "خارج الترتيب", why[m.num] || ""]
              : ["", "مشارك", ""];
  const cnt = k => d.members.filter(m => stOf(m)[0] === k).length;
  let g = "";
  const root = page(
    "المشاركون والاستثناء",
    `<div class="k3"><div><b>${cnt("") + cnt("norank")}</b><span>يشارك</span></div><div><b>${cnt("out")}</b><span>مستثنى</span></div><div><b>${cnt("auto")}</b><span>مستثنى تلقائياً</span></div></div>
    <div class="card"><p class="mu" style="margin:0"><b>مستثنى:</b> <span>لا تظهر له المسابقة أبداً.</span><br><b>خارج الترتيب:</b> <span>يعبّئ ويرى نقاطه، ولا يظهر في الترتيب ولا يُحسب مع رهطه.</span></p></div>
    <div class="card"><label for="pp-g" style="margin-top:0">المجموعة</label><select id="pp-g">${groupOpts(d.members)}</select><button class="btn sm soft block hidden" id="pp-b" style="margin-top:10px">تغيير المجموعة كلها</button>
      <div id="pp-l" style="margin-top:6px"></div></div>`,
    back,
  );
  const shown = () => d.members.filter(m => !g || groupKey(m) === g);
  const set = async (ms, k, reason) => {
    const b = writeBatch(db),
      nx = { ...why };
    ms.forEach(m => {
      if (k) b.set(cref(c.id, "flags", m.num), { k, at: serverTimestamp() });
      else b.delete(cref(c.id, "flags", m.num));
      if (k && reason) nx[m.num] = reason;
      else delete nx[m.num];
      logTo(b, c.id, FL[k], reason, m.num);
    });
    b.set(cref(c.id, "priv", "why"), nx);
    await b.commit();
    republish(c);
    toast("تم الحفظ", true);
    peoplePage(c);
  };
  const sheet = (ms, title) => {
    const w = document.createElement("div"),
      cur = ms.length === 1 ? d.flags[ms[0].num]?.k || "" : "out";
    let k = cur;
    w.className = "mdl center";
    w.innerHTML = `<div class="box pop cpz" role="dialog" aria-modal="true"><h3 data-notr>${esc(title)}</h3><div class="op" id="fs">${Object.entries(FL)
      .map(([x, t]) => `<button data-k="${x}" class="${x === cur ? "on" : ""}">${t}</button>`)
      .join("")}</div><label for="fy"><span>السبب</span> <span class="opt">(اختياري، للإدارة فقط)</span></label><input id="fy" maxlength="120" value="${esc(ms.length === 1 ? why[ms[0].num] || "" : "")}">
      <div class="row" style="margin-top:14px"><button class="btn ghost" data-a="x">إلغاء</button><button class="btn" data-a="ok">حفظ</button></div></div>`;
    seg(w.querySelector("#fs"), () => k, x => (k = x));
    w.addEventListener("click", e => {
      const a = e.target.dataset?.a;
      if (e.target === w || a === "x") w.remove();
      if (a === "ok") {
        const y = w.querySelector("#fy").value.trim();
        w.remove();
        set(ms, k, y).catch(err);
      }
    });
    document.body.append(w);
  };
  const draw = () => {
    $("#pp-b").classList.toggle("hidden", !g);
    $("#pp-l").innerHTML =
      shown()
        .map(m => {
          const [k, t, s] = stOf(m);
          return `<button class="ln" data-m="${esc(m.num)}" ${PLAY_STATUS.includes(m.status) ? "" : "disabled"}><div><b data-notr>${esc(m.name)}</b><span class="mu">${m.raht ? `<span data-notr>${esc(m.raht)}</span>` : ""}${s ? `${m.raht ? " · " : ""}<span ${k === "auto" ? "" : "data-notr"}>${esc(s)}</span>` : ""}</span></div><span class="pt ${k === "" ? "on" : k === "out" ? "rd" : ""}">${esc(t)}</span></button>`;
        })
        .join("") || '<p class="mu">لا أحد في هذه المجموعة.</p>';
    root.querySelectorAll("[data-m]").forEach(b => (b.onclick = () => sheet([d.members.find(m => m.num === b.dataset.m)], d.members.find(m => m.num === b.dataset.m).name)));
  };
  $("#pp-g").onchange = e => ((g = e.target.value), draw());
  $("#pp-b").onclick = () => {
    const l = shown().filter(m => PLAY_STATUS.includes(m.status));
    if (!l.length) return toast("لا أحد في هذه المجموعة");
    if (l.length > 200) return toast("المجموعة كبيرة جداً");
    sheet(l, `${g} (${l.length})`);
  };
  draw();
}

// ---------- متابعة التعبئة ----------
async function dayPage(c, dn) {
  const back = () => openComp(c.id),
    od = openDay(c),
    lc = lastClosed(c);
  dn = dn ?? od ?? Math.max(c.fd, lc);
  wait("متابعة التعبئة", back);
  const [d, x] = await Promise.all([compPeople(c), dayFills(c.id, dn)]);
  if (!here()) return;
  const due = critsOn(c, dn),
    rt = due.filter(k => k.k === "text" && k.m === "rate"),
    nm = n => d.members.find(m => m.num === n)?.name || "عضو",
    did = d.people.filter(p => x.fills[p.num]),
    not = d.people.filter(p => !x.fills[p.num]),
    pend = did.filter(p => rt.some(k => answered(k, x.fills[p.num].a[k.i]) && x.rates[p.num]?.[k.i] === undefined)),
    me = S.profile.memberNumber,
    open = dn === od;
  const days = [];
  for (let i = Math.min(c.td, dnNow()); i >= c.fd; i--) days.push(i);
  const phone = n => waPhone(d.members.find(m => m.num === n)?.phone),
    msg = p => `السلام عليكم${p ? ` ${p.name.split(" ")[0]}` : ""}،\nتذكير بتعبئة «${c.name}» لليوم قبل الساعة ${t12(hm(c.cl), "", "ar")}.\n${location.origin}`;
  const root = page(
    "متابعة التعبئة",
    `<div class="card"><label for="dp" style="margin-top:0">اليوم</label><select id="dp">${days.map(i => `<option value="${i}" ${i === dn ? "selected" : ""}>${dayOf(i)}${i === dnNow() ? " (اليوم)" : ""}</option>`).join("")}</select></div>
    <div class="k3"><div><b>${did.length}</b><span>عبّأ</span></div><div><b>${not.length}</b><span>لم يعبّئ</span></div><div><b>${pend.length}</b><span>بانتظار تقييمك</span></div></div>
    ${pend.length ? `<div class="card"><h3>بانتظار تقييمك</h3>${pend.map(p => `<button class="ln" data-u="${esc(p.num)}"><div><b data-notr>${esc(p.name)}</b><span class="mu one" data-notr>${esc(String(x.fills[p.num].a[rt.find(k => answered(k, x.fills[p.num].a[k.i])).i]).slice(0, 60))}</span></div>${p.num === me ? '<span class="mu">يقيّمها مدير آخر</span>' : ""}${ICONS.chev}</button>`).join("")}</div>` : ""}
    ${
      not.length
        ? `<div class="card"><div class="cfx"><h3>لم يعبّئوا${open ? " بعد" : ""}</h3>${open ? '<button class="btn sm soft" id="d-all">تذكير الكل</button>' : ""}</div>${not
            .map(
              p =>
                `<div class="ln"><button class="lnk grow" data-u="${esc(p.num)}"><b data-notr>${esc(p.name)}</b><span class="mu" data-notr>${esc(p.raht)}</span></button>${open && phone(p.num) ? `<a class="cpbtn wab" target="_blank" rel="noopener" href="https://wa.me/${phone(p.num)}?text=${encodeURIComponent(msg(p))}" aria-label="تذكير عبر واتساب">${ICONS.wa}</a>` : ""}</div>`,
            )
            .join("")}</div>`
        : ""
    }
    ${did.length ? `<div class="card"><h3>عبّؤوا</h3>${did.map(p => `<button class="ln" data-u="${esc(p.num)}"><div><b data-notr>${esc(p.name)}</b><span class="mu">${x.fills[p.num].by ? "صُحّحت من الإدارة" : due.every(k => answered(k, x.fills[p.num].a[k.i])) ? "أكمل" : "لم يكمل"}</span></div><span class="v">${num(dayPts(c, dn, x.fills[p.num].a, x.rates[p.num]))}</span>${ICONS.chev}</button>`).join("")}</div>` : ""}`,
    back,
  );
  $("#dp").onchange = e => dayPage(c, +e.target.value);
  if ($("#d-all")) $("#d-all").onclick = () => copyText(msg(), "نُسخت رسالة التذكير، الصقها في مجموعة العشيرة");
  root.querySelectorAll("[data-u]").forEach(b => (b.onclick = () => onePage(c, dn, b.dataset.u, nm(b.dataset.u), x)));
}
// إجابات عضو في يوم: التقييم في أي وقت، والتصحيح بعد الإغلاق فقط، ولا أحد يعدّل لنفسه
function onePage(c, dn, n, name, x) {
  const mine = n === S.profile.memberNumber,
    closed = dn <= lastClosed(c),
    f = x.fills[n],
    st = { a: { ...(f?.a || {}) }, r: { ...(x.rates[n] || {}) } },
    can = !mine && closed,
    canRate = !mine && !!f,
    a0 = JSON.stringify(st.a),
    r0 = JSON.stringify(st.r);
  const root = page(
    name,
    `<div class="meh"><div><small>${dayOf(dn)}</small><b id="o-p"></b><small>من ${num(dayMax(c, dn))}</small></div></div>
    <p class="mu" style="margin:0 4px">${mine ? "لا يمكنك تقييم إجاباتك أو تصحيحها بنفسك." : closed ? "تصحيحك يُحفظ باسمك في سجل التعديلات." : "التعبئة ما زالت مفتوحة. التصحيح بعد الإغلاق."}</p>
    <form id="o-f">${fillForm(c, dn, st, { ro: !can, rate: canRate })}</form>${can || canRate ? '<div class="svb"><button class="btn block" id="o-s" disabled>حفظ</button></div>' : ""}`,
    () => dayPage(c, dn),
    true,
  );
  $("#o-f").onsubmit = e => e.preventDefault();
  bindFill($("#o-f"), c, dn, st, (p, ch) => {
    $("#o-p").textContent = ptsTxt(p);
    if (ch && $("#o-s")) $("#o-s").disabled = false;
  });
  if ($("#o-s"))
    $("#o-s").onclick = async e => {
      e.target.disabled = true;
      try {
        const b = writeBatch(db),
          key = `${dn}_${n}`;
        if (JSON.stringify(st.a) !== a0) {
          const l = logTo(b, c.id, "تصحيح إجابات", dayOf(dn), n);
          b.set(cref(c.id, "fills", key), { num: n, dn, a: JSON.stringify(st.a), at: serverTimestamp(), by: S.user.uid, l });
        }
        if (JSON.stringify(st.r) !== r0) {
          const l = logTo(
            b,
            c.id,
            "تقييم",
            `${dayOf(dn)}: ${critsOn(c, dn)
              .filter(k => st.r[k.i] !== undefined)
              .map(k => `${k.t} ${num(st.r[k.i])}`)
              .join("، ")}`,
            n,
          );
          b.set(cref(c.id, "rates", key), { num: n, dn, r: JSON.stringify(st.r), at: serverTimestamp(), by: S.user.uid, l });
        }
        await b.commit();
        if (closed) await republish(c, { recalc: [dn] });
        toast("تم الحفظ", true);
        dayPage(c, dn);
      } catch (x) {
        e.target.disabled = false;
        err(x);
      }
    };
}

// ---------- النقاط والترتيب الكامل ----------
async function tablePage(c) {
  const back = () => openComp(c.id);
  wait("النقاط والترتيب", back);
  await syncComp(c).catch(() => {});
  const [d, pts] = await Promise.all([compPeople(c), allPts(c.id)]);
  if (!here()) return;
  const lc = lastClosed(c),
    PT = { day: "يومي", week: "أسبوعي", month: "شهري", all: "الكل" };
  if (lc < c.fd) return page("النقاط والترتيب", '<p class="empty">يظهر الترتيب بعد إغلاق أول يوم.</p>', back);
  let p = "all",
    g = "ind",
    dn = lc;
  const draw = () => {
    const s = standings(d.people, pts, spanOf(c, p, dn), dn),
      off = d.people.filter(m => m.off),
      root = page(
        "النقاط والترتيب",
        `<div class="sgx" style="--n:4">${Object.entries(PT)
          .map(([k, t]) => `<button data-p="${k}" class="${k === p ? "on" : ""}">${t}</button>`)
          .join("")}</div>
        <div class="sgx" style="--n:2"><button data-g="ind" class="${g === "ind" ? "on" : ""}">الأفراد</button><button data-g="raht" class="${g === "raht" ? "on" : ""}">الرهوط</button></div>
        <div class="card"><label for="tb-d" style="margin-top:0">حتى يوم</label><select id="tb-d">${Array.from({ length: lc - c.fd + 1 }, (_, i) => lc - i)
          .map(i => `<option value="${i}" ${i === dn ? "selected" : ""}>${dayOf(i)}</option>`)
          .join("")}</select></div>
        <div class="card">${(g === "ind" ? s.ind.map(x => rankRow({ p: x.p, n: x.name, r: x.raht, v: x.v }, false, x.raht)) : s.raht.map(x => rankRow({ p: x.p, n: x.k, v: x.v }, false, "معدل العضو"))).join("") || '<p class="mu">لا توجد نقاط بعد.</p>'}</div>
        ${g === "ind" && off.length ? `<div class="card"><h3>خارج الترتيب</h3>${off.map(m => `<div class="ln"><div><b data-notr>${esc(m.name)}</b></div><span class="v">${num(s.t[m.num])}</span></div>`).join("")}</div>` : ""}`,
        back,
      );
    root.querySelectorAll("[data-p]").forEach(b => (b.onclick = () => ((p = b.dataset.p), draw())));
    root.querySelectorAll("[data-g]").forEach(b => (b.onclick = () => ((g = b.dataset.g), draw())));
    $("#tb-d").onchange = e => ((dn = +e.target.value), draw());
  };
  draw();
}

// ---------- سجل التعديلات ----------
async function logPage(c) {
  const back = () => openComp(c.id);
  wait("سجل التعديلات", back);
  const [q, mem] = await Promise.all([getDocs(collection(db, "comps", c.id, "log")), getDocs(collection(db, "members"))]);
  if (!here()) return;
  const nm = Object.fromEntries(mem.docs.map(d => [d.id, d.data().name])),
    l = q.docs.map(d => ({ ...d.data(), t0: d.data().at?.toDate ? +d.data().at.toDate() : 0 })).sort((a, b) => b.t0 - a.t0);
  let n = 40;
  const draw = () => {
    page(
      "سجل التعديلات",
      l.length
        ? `<div class="card">${l
            .slice(0, n)
            .map(x => {
              const d = new Date(x.t0);
              return `<div class="ln"><div><b><span>${esc(x.t)}</span>${x.num ? `: <span data-notr>${esc(nm[x.num] || "#" + x.num)}</span>` : ""}</b>${x.note ? `<span class="mu" data-notr>${esc(x.note)}</span><br>` : ""}<span class="mu"><span data-notr>${esc(x.byName || "")}</span> · ${fmtDay(isoLocal(d))} <span dir="ltr">${d.toTimeString().slice(0, 5)}</span></span></div></div>`;
            })
            .join("")}</div>${l.length > n ? '<button class="btn block ghost" id="lg-m">عرض المزيد</button>' : ""}`
        : '<p class="empty">لا توجد تعديلات بعد.</p>',
      back,
    );
    if ($("#lg-m")) $("#lg-m").onclick = () => ((n += 60), draw());
  };
  draw();
}
