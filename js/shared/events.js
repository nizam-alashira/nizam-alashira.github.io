// المواعيد: الردود والتسجيل والمقاعد والاحتياط وسجل الردود
import {
  arrayRemove,
  arrayUnion,
  doc as _doc,
  getDoc as _getDoc,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { INACTIVE, MONTHS, RSVP } from "../core/constants.js";
import { collection, db, doc, getDoc, getDocs, limit, orderBy, query, where, writeBatch } from "../core/firebase.js";
import { S, activeYear, monthKey } from "../core/state.js";
import { esc, fmtDay, fmtMoney, nowHM, t12, today } from "../core/utils.js";
import { allMembers, meetingsOf, recordsOf } from "./data.js";

export async function meetingNear(dir) {
  const q =
    dir > 0
      ? query(collection(db, "attendance"), where("date", ">=", today()), orderBy("date"), limit(1))
      : query(collection(db, "attendance"), where("date", "<=", today()), orderBy("date", "desc"), limit(1));
  const s = await getDocs(q);
  return s.empty ? null : { id: s.docs[0].id, ...s.docs[0].data() };
}
// اللقاء القادم فعلاً: لقاء اليوم يُتخطّى بعد انتهائه
export const mtOver = mt => mt.date === today() && !!mt.end && nowHM() >= mt.end;
// كل موعد له طريقة رد واحدة: «سأحضر/سأتأخر/معتذر»، أو «سجّل» لما يحتاج تسجيلاً (reg)
// ترتيب التسجيل محفوظ في q على الموعد كرموز عشوائية بلا أسماء: أول «المقاعد» مشاركون، ومن بعدهم احتياط. فإذا انسحب مشارك دخل التالي وحده
// كل رد يُكتب مع سطر في log بنفس العملية، وقواعد الحماية تمنع رداً بلا سطر وتمنع تعديل السطر
export const REG = "مسجّل",
  UNREG = "منسحب",
  SEATLOG = "المقاعد";
export const rid = () => {
  const a = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  return [...crypto.getRandomValues(new Uint8Array(20))].map(x => a[x % a.length]).join("");
};
const evMs = (d, t) => +new Date(`${d}T${t || "23:59"}:00+03:00`);
export const evTimes = v => ({
  startMs: evMs(v.date, v.start),
  ...(v.reg ? { regEnd: v.deadline && v.deadline < v.date ? evMs(v.deadline, "23:59") : evMs(v.date, v.start) } : {}),
});
export const evStarted = mt => mt.date < today() || (mt.date === today() && !!mt.start && nowHM() >= mt.start);
export const evOver = mt => mt.date < today() || mtOver(mt);
export const evCap = mt => (+mt.seats > 0 ? +mt.seats : Infinity),
  evWait = mt => Math.max(0, (mt.q || []).length - evCap(mt));
export const evLeft = mt => (+mt.seats > 0 ? Math.max(0, +mt.seats - (mt.q || []).length) : null);
// in: مشارك، wait: احتياط بدوره، out: انسحب، "": لم يسجّل
export const evPos = (mt, r) => {
  if (!r) return { k: "" };
  if (r.status !== REG) return { k: r.status === UNREG ? "out" : "" };
  const i = (mt.q || []).indexOf(r.k);
  return i < 0 ? { k: "" } : i < evCap(mt) ? { k: "in", n: i + 1 } : { k: "wait", n: i - evCap(mt) + 1 };
};
export const evRegOpen = mt => !evStarted(mt) && Date.now() <= (mt.regEnd || evMs(mt.date, mt.start));
export const evKind = mt => mt.type || "لقاء";
export async function sendReply(mt, num, d, lead) {
  const l = rid(),
    base = ["attendance", mt.id],
    b = writeBatch(db),
    at = serverTimestamp(),
    note = d.note || "";
  b.set(doc(db, ...base, "rsvp", num), { status: d.status, note, at, l, ...(mt.reg ? { k: d.k, w: !!d.w } : {}) });
  b.set(doc(db, ...base, "log", l), { num, status: d.status, note, at, by: S.user.uid, ...(lead ? { lead: true } : {}) });
  if (mt.reg) b.update(doc(db, ...base), { q: d.status === REG ? arrayUnion(d.k) : arrayRemove(d.k) });
  await b.commit();
}
export const freshEv = async id => {
  const d = await _getDoc(_doc(db, "attendance", id));
  if (!d.exists()) throw new Error("حُذف هذا الموعد");
  return { ...d.data(), id };
};
export async function regMember(mt, num, lead) {
  const f = await freshEv(mt.id),
    left = evLeft(f),
    k = rid().slice(0, 12);
  await sendReply(f, num, { status: REG, k, w: left === 0 }, lead);
  const n = await freshEv(mt.id);
  return [n, evPos(n, { status: REG, k })];
}
export const evErr = v =>
  !v.date || !v.start || !v.end
    ? "حدّد التاريخ ووقت البداية والنهاية"
    : v.end <= v.start
      ? "وقت النهاية يجب أن يكون بعد البداية"
      : v.reg && v.deadline > v.date
        ? "آخر موعد للتسجيل يجب أن يكون قبل الموعد"
        : "";
export const okEvMonth = (d, m, yr, T) => d.startsWith(monthKey(m, yr)) || (T[m - 1] === "مؤتمر" && d.startsWith(monthKey(Math.max(1, m - 1), yr)));
export const evShareText = a =>
  `*${mtName(a)}*\n${fmtDay(a.date)}${a.start ? ` الساعة ${t12(a.start, "", "ar")}` : ""}${a.place ? "\nالمكان: " + a.place : ""}${a.reg ? `\nالرسوم: ${+a.fee ? fmtMoney(a.fee) : "مجاني"}${+a.seats ? `\nالمقاعد: ${a.seats} (باقي ${evLeft(a)})` : ""}\nالتسجيل حتى: ${fmtDay(a.deadline || a.date)}` : ""}${a.details ? "\n\n" + a.details : ""}\n\n${a.reg ? "سجّل" : "أعلن حضورك"} من تطبيق العشيرة ← «بطاقتي»:\n${location.origin}`;
// سجل الردود، ومعه من دخل من الاحتياط: يُستنتج من ترتيب التسجيل والانسحاب
export function logHTML(L, mt, nm, at, only) {
  const q = [],
    out = [];
  let cap = L.some(l => l.status === SEATLOG) ? null : evCap(mt);
  const add = (num, s, t, c, note, lead) => out.push({ num, s, t, c, note, lead });
  L.forEach(l => {
    if (l.status === SEATLOG) {
      const old = cap,
        n = +l.note || Infinity;
      cap = n;
      add("", n === Infinity ? "المقاعد: بلا حد" : `المقاعد: ${n}`, l.t, "");
      if (old != null) {
        q.slice(old, n).forEach(x => add(x, "انتقل من الاحتياط إلى المشاركين", l.t, "g"));
        q.slice(n, old).forEach(x => add(x, "انتقل إلى الاحتياط", l.t, "w"));
      }
      return;
    }
    if (l.status === REG) {
      q.push(l.num);
      add(l.num, q.length > (cap ?? Infinity) ? "سجّل في الاحتياط" : "سجّل", l.t, q.length > (cap ?? Infinity) ? "w" : "g", "", l.lead);
      return;
    }
    if (l.status === UNREG) {
      const i = q.indexOf(l.num),
        c = cap ?? Infinity;
      if (i >= 0) q.splice(i, 1);
      add(l.num, "انسحب", l.t, "b", l.note, l.lead);
      if (i >= 0 && i < c && q.length >= c) add(q[c - 1], "انتقل من الاحتياط إلى المشاركين", l.t, "g");
      return;
    }
    add(l.num, RSVP[l.status] || l.status, l.t, l.status === "حاضر" ? "g" : l.status === "متأخر" ? "w" : "b", l.note, l.lead);
  });
  return out
    .filter(o => !only || o.num === only)
    .reverse()
    .map(
      o =>
        `<div class="lgr"><i class="${o.c}"></i><div class="grow">${o.num && !only ? `<b data-notr>${esc(nm(o.num))}</b>` : ""}<span>${o.s}</span>${o.lead && o.num ? ' <span class="muted">(من القيادة)</span>' : ""}${o.note ? `<small data-notr>${esc(o.note)}</small>` : ""}</div><small class="muted">${at(o.t)}</small></div>`,
    )
    .join("");
}
// لقاء اليوم الجاري أو القادم، وإن انتهت لقاءات اليوم كلها فآخرها
export async function meetingToday(mineOnly) {
  const s = await getDocs(query(collection(db, "attendance"), where("date", ">=", today()), orderBy("date"), limit(6)));
  let l = s.docs
    .map(x => ({ id: x.id, ...x.data() }))
    .filter(x => x.date === today())
    .sort((a, b) => (a.start || "").localeCompare(b.start || ""));
  if (mineOnly) {
    const ok = await Promise.all(
      l.map(async m => {
        if (!m.reg) return true;
        try {
          const r = await getDoc(doc(db, "attendance", m.id, "rsvp", S.profile.memberNumber));
          if (evPos(m, r.exists() ? r.data() : null).k === "in") return true;
          return (await getDoc(doc(db, "attendance", m.id, "records", S.profile.memberNumber))).exists();
        } catch (e) {
          return false;
        }
      }),
    );
    l = l.filter((_, i) => ok[i]);
  }
  return l.find(x => !mtOver(x)) || l[l.length - 1] || null;
}
export async function pendingList() {
  const y = activeYear(),
    l = (await meetingsOf(y)).filter(m => evOver(m) && !m.closed);
  if (!l.length) return l;
  const act = (await allMembers()).filter(x => !INACTIVE.has(x.status));
  const ok = await Promise.all(
    l.map(async m => {
      const r = await recordsOf(m.id).catch(() => ({}));
      return act.filter(x => r[x.num]).length < act.length - evWait(m);
    }),
  );
  return l.filter((_, i) => ok[i]);
}
export const mtName = m => (m.title ? m.title : m.extra ? "لقاء إضافي" : `${m.type || "لقاء"} ${MONTHS[+m.id.slice(5, 7) - 1]}`);
