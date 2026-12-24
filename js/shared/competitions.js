// المسابقات: القراءة والحفظ والنشر، والنصوص المشتركة بين صفحات العضو والإدارة
import {
  collection as _collection,
  getDoc as _getDoc,
  getDocs as _getDocs,
  query as _query,
  runTransaction as _runTransaction,
  updateDoc as _updateDoc,
  where as _where,
  writeBatch as _writeBatch,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { collection, db, doc, getDoc, getDocs, query, where, writeBatch } from "../core/firebase.js";
import { S, myName } from "../core/state.js";
import { esc } from "../core/utils.js";
import { dayPts, dnNow, isoOf, lastClosed, parseA, peopleOf, PLAY_STATUS, publish, verAt, wdOf } from "./comp-core.js";
import { numInfo } from "./data.js";

export const CTYPES = { yes: "تم أو لم يتم", num: "عدد", one: "اختيار إجابة واحدة", list: "اختيار أكثر من إجابة", text: "نص" };
export const WDAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
export const RK0 = { on: true, me: false, pts: true, names: true, day: true, week: true, month: false, all: false, ind: true, raht: false, top: 5 };
export const cid = () => {
  const a = "abcdefghijkmnpqrstuvwxyz23456789",
    r = crypto.getRandomValues(new Uint8Array(12));
  return [...r].map(x => a[x % a.length]).join("");
};
const n2 = v => (+v || 0).toLocaleString("en-US", { maximumFractionDigits: 2 });
export const num = n2;
export const dm = dn => {
  const d = isoOf(dn);
  return `${+d.slice(8)}/${+d.slice(5, 7)}`;
};
export const dayOf = dn => `${WDAYS[wdOf(dn)]} ${dm(dn)}`;
export const lenOf = c => c.td - c.fd + 1;
export const daysTxt = n => (n === 1 ? "يوم واحد" : n === 2 ? "يومان" : n <= 10 ? `${n} أيام` : `${n} يوماً`);
export const ptsTxt = n => (n === 1 ? "نقطة واحدة" : n === 2 ? "نقطتان" : Number.isInteger(n) && n > 2 && n <= 10 ? `${n} نقاط` : `${n2(n)} نقطة`);
export const ORD = ["", "الأول", "الثاني", "الثالث", "الرابع", "الخامس", "السادس", "السابع", "الثامن", "التاسع", "العاشر"];
export const placeTxt = p => ORD[p] || `المركز ${p}`;
// المرحلة: قبل البداية، جارية، انتهت بانتظار الإعلان، أُعلنت نتائجها
export const phase = c => (c.done ? "done" : dnNow() < c.fd ? "soon" : lastClosed(c) >= c.td ? "over" : "live");
export const phaseTxt = c => {
  const p = phase(c),
    d = Math.min(Math.max(dnNow(), c.fd), c.td) - c.fd + 1;
  return p === "done" ? "أُعلنت النتائج" : p === "soon" ? `تبدأ ${dm(c.fd)} · ${daysTxt(lenOf(c))}` : p === "over" ? "انتهت" : `اليوم ${d} من ${lenOf(c)}`;
};
export const whenTxt = k =>
  k.once ? `${dayOf(k.once)} فقط` : k.w && k.w.length && k.w.length < 7 ? k.w.slice().sort().map(d => WDAYS[d]).join("، ") : "كل يوم";
export const critDesc = k =>
  k.k === "yes"
    ? "تم"
    : k.k === "num"
      ? `<span dir="ltr">${n2(k.p)}</span> <span>لكل</span> ${k.u ? `<span data-notr>${esc(k.u)}</span>` : "<span>وحدة</span>"} · <span>حتى ${n2(k.mx)}</span>`
      : k.k === "text"
        ? k.m === "rate"
          ? "نص يقيّمه المدير"
          : "نص"
        : k.o.map(o => `<span data-notr>${esc(o.t)} ${n2(o.p)}</span>`).join(" · ");

// ---------- القراءة ----------
export const cref = (id, ...p) => doc(db, "comps", id, ...p);
const rows = s => s.docs.map(d => ({ ...d.data(), id: d.id }));
export async function compsOn() {
  try {
    return (await getDoc(doc(db, "settings", "comps"))).data()?.on === true;
  } catch (e) {
    return false;
  }
}
const byDate = l => l.sort((a, b) => b.fd - a.fd || String(a.name).localeCompare(String(b.name)));
// ما يظهر للعضو: القسم ظاهر، والمسابقة ظاهرة، وليس مستثنى. me: in مشارك، opt يمكنه الانضمام، late فاته الانضمام
export async function myComps() {
  if (!(await compsOn())) return [];
  const l = rows(await getDocs(query(collection(db, "comps"), where("vis", "==", true)))),
    me = S.profile.memberNumber;
  const ok = PLAY_STATUS.includes(S.member?.status);
  const out = await Promise.all(
    l.map(async c => {
      const [f, j] = await Promise.all([
        getDoc(cref(c.id, "flags", me)).catch(() => null),
        c.join === "opt" ? getDoc(cref(c.id, "joins", me)).catch(() => null) : null,
      ]);
      c.flag = f?.exists?.() ? f.data().k : "";
      if (!ok || c.flag === "out") return null;
      c.me = c.join !== "opt" || j?.exists?.() ? "in" : c.done || lastClosed(c) >= c.td ? "late" : "opt";
      return c;
    }),
  );
  return byDate(out.filter(Boolean));
}
// إجابات يوم واحد لعضو: تُقرأ من الخادم مباشرة، ولا تمر بذاكرة الصفحات
export async function fillOf(id, dn, n = S.profile.memberNumber) {
  const [f, r] = await Promise.all([_getDoc(cref(id, "fills", `${dn}_${n}`)), _getDoc(cref(id, "rates", `${dn}_${n}`))]);
  return { a: f.exists() ? parseA(f.data().a) : null, r: r.exists() ? parseA(r.data().r) : {} };
}
// الحفظ داخل عملية واحدة: تفشل فوراً بلا إنترنت بدل أن تُحفظ لاحقاً بعد الإغلاق
export async function saveFill(id, dn, a) {
  if (navigator.onLine === false) throw new Error("لا يوجد اتصال بالإنترنت");
  const n = S.profile.memberNumber;
  await _runTransaction(db, async t => {
    t.set(cref(id, "fills", `${dn}_${n}`), { num: n, dn, a: JSON.stringify(a), at: serverTimestamp() });
  });
}
// آخر ترتيب أُعلن: إذا تأخر الحساب عن يومه يظهر الذي قبله
export async function readRank(c, dn) {
  const me = S.profile.memberNumber,
    get = async (...p) => {
      try {
        const d = await _getDoc(cref(c.id, ...p));
        return d.exists() ? d.data() : null;
      } catch (e) {
        return null;
      }
    };
  for (const x of c.done ? ["final"] : [dn, dn - 1]) {
    if (x !== "final" && x < c.fd) break;
    const [rank, mine] = await Promise.all([c.rk?.on || x === "final" ? get("rank", String(x)) : null, get("mine", `${x}_${me}`)]);
    if (rank || mine) return { rank, mine, dn: rank?.dn ?? mine.dn };
  }
  return null;
}

// ---------- الإدارة ----------
export async function allComps() {
  return byDate(rows(await getDocs(collection(db, "comps"))).filter(c => c.st !== "del"));
}
export async function compMembers() {
  return (await getDocs(collection(db, "members"))).docs.map(d => ({ num: d.id, ...d.data() })).sort((a, b) => a.num.localeCompare(b.num));
}
// كل ما يحتاجه المدير عن المشاركين
export async function compPeople(c) {
  const [members, fl, jo] = await Promise.all([compMembers(), getDocs(collection(db, "comps", c.id, "flags")), getDocs(collection(db, "comps", c.id, "joins"))]);
  const playable = members.filter(m => PLAY_STATUS.includes(m.status)),
    st = await Promise.all(playable.map(m => numInfo(m.num)));
  const active = new Set(playable.filter((m, i) => st[i]?.state === "active").map(m => m.num)),
    flags = Object.fromEntries(fl.docs.map(d => [d.id, d.data()])),
    joins = new Set(jo.docs.map(d => d.id));
  return { members, active, flags, joins, people: peopleOf(c, members, active, flags, joins) };
}
const dayDocs = async (id, k, dn) => {
  const q = _collection(db, "comps", id, k);
  return (await _getDocs(dn == null ? q : _query(q, _where("dn", "==", dn)))).docs.map(d => d.data());
};
export async function dayFills(id, dn) {
  const [f, r] = await Promise.all([dayDocs(id, "fills", dn), dayDocs(id, "rates", dn)]);
  return { fills: Object.fromEntries(f.map(x => [x.num, { ...x, a: parseA(x.a) }])), rates: Object.fromEntries(r.map(x => [x.num, parseA(x.r)])) };
}
export async function allPts(id) {
  return Object.fromEntries((await dayDocs(id, "pts")).map(x => [x.dn, x.p || {}]));
}
// سطر في سجل المسابقة، يُحفظ مع التعديل نفسه في عملية واحدة
export function logTo(b, id, t, note = "", n = "") {
  const l = cid();
  b.set(cref(id, "log", l), { t, note: String(note).slice(0, 300), num: n, by: S.user.uid, byName: myName(), at: serverTimestamp() });
  return l;
}
export async function saveComp(c, patch, t, note) {
  Object.assign(c, patch);
  if ("st" in patch || "show" in patch) patch.vis = c.vis = c.st === "live" && c.show !== false;
  const b = writeBatch(db);
  b.update(cref(c.id), patch);
  if (t) logTo(b, c.id, t, note);
  await b.commit();
}
const commitAll = async ops => {
  for (let i = 0; i < ops.length; i += 400) {
    const b = _writeBatch(db);
    ops.slice(i, i + 400).forEach(([r, v]) => (v === null ? b.delete(r) : b.set(r, v)));
    await b.commit();
  }
};
// يحسب نقاط الأيام المغلقة وينشر آخر ترتيب. السكربت اليومي يعمل الشيء نفسه لوحده،
// وهذه للتعديلات الفورية، ولو تأخر السكربت. recalc: أيام يُعاد حسابها، أو "all"
export async function syncComp(c, { recalc = [], force = false } = {}) {
  if (c.st !== "live") return false;
  const lc = lastClosed(c),
    state = await _getDoc(cref(c.id, "priv", "state")).catch(() => null);
  if (lc < c.fd) return false;
  if (!force && !recalc.length && (state?.data?.()?.dn ?? -1) >= lc) return false;
  const { people } = await compPeople(c),
    pts = await allPts(c.id),
    ops = [];
  const need = [];
  for (let d = c.fd; d <= lc; d++) if (recalc === "all" || recalc.includes(d) || !pts[d]) need.push(d);
  const src = need.length > 8 ? await Promise.all([dayDocs(c.id, "fills"), dayDocs(c.id, "rates")]) : null;
  for (const d of need) {
    const [f, r] = src ? src.map(l => l.filter(x => x.dn === d)) : await Promise.all([dayDocs(c.id, "fills", d), dayDocs(c.id, "rates", d)]);
    const rt = Object.fromEntries(r.map(x => [x.num, parseA(x.r)]));
    pts[d] = Object.fromEntries(f.map(x => [x.num, dayPts(c, d, parseA(x.a), rt[x.num])]));
    ops.push([cref(c.id, "pts", String(d)), { dn: d, p: pts[d], at: serverTimestamp() }]);
  }
  const keep = [lc, lc - 1].filter(d => d >= c.fd),
    jobs = keep.map(d => publish(c, d, people, pts));
  if (c.done) jobs.push(publish({ ...c, rk: { ...c.rk, on: true } }, c.td, people, pts, true));
  const live = new Set();
  jobs.forEach(j => {
    if (j.rank) (live.add("rank/" + j.id), ops.push([cref(c.id, "rank", j.id), j.rank]));
    for (const n in j.mine) (live.add(`mine/${j.id}_${n}`), ops.push([cref(c.id, "mine", `${j.id}_${n}`), j.mine[n]]));
  });
  // ما لم يعد مسموحاً أو صار قديماً يُحذف، فلا يبقى في قاعدة البيانات ما أخفته الإدارة
  for (const k of ["rank", "mine"])
    (await _getDocs(_collection(db, "comps", c.id, k))).docs.forEach(d => live.has(`${k}/${d.id}`) || ops.push([cref(c.id, k, d.id), null]));
  ops.push([cref(c.id, "priv", "state"), { dn: lc, at: serverTimestamp() }]);
  await commitAll(ops);
  if (c.cnt !== people.length) {
    c.cnt = people.length;
    await _updateDoc(cref(c.id), { cnt: c.cnt });
  }
  return true;
}
// أول يوم لم تُغلق تعبئته: منه يبدأ «من اليوم وبعده»
export const nextDay = c => Math.max(c.fd, lastClosed(c) + 1);
export const started = c => c.st === "live" && dnNow() >= c.fd;
// تعديل معيار أو إضافته أو حذفه (def = null). all: في كل الأيام، وإلا من اليوم وبعده
export function withCrit(c, id, def, all) {
  const vers = JSON.parse(JSON.stringify(c.vers || [])).sort((a, b) => a.from - b.from),
    n = nextDay(c);
  if (!vers.length) vers.push({ from: c.fd, crit: [] });
  if (!all && !vers.some(v => v.from === n)) {
    vers.push({ from: n, crit: JSON.parse(JSON.stringify(verAt({ ...c, vers }, n).crit)) });
    vers.sort((a, b) => a.from - b.from);
  }
  vers
    .filter(v => all || v.from >= n)
    .forEach(v => {
      const i = v.crit.findIndex(k => k.i === id);
      if (!def) i >= 0 && v.crit.splice(i, 1);
      else if (i >= 0) v.crit[i] = def;
      else v.crit.push(def);
    });
  return vers;
}
// الحذف النهائي: تُخفى أولاً، ثم تُحذف توابعها، ثم هي
export async function dropComp(c) {
  await saveComp(c, { st: "del" });
  const ops = [];
  for (const k of ["fills", "rates", "flags", "joins", "rank", "mine", "pts", "priv", "log"])
    (await _getDocs(_collection(db, "comps", c.id, k))).docs.forEach(d => ops.push([cref(c.id, k, d.id), null]));
  await commitAll(ops);
  const b = writeBatch(db);
  b.delete(cref(c.id));
  await b.commit();
}
