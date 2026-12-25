// ترتيب الرهوط
import { doc as _doc, setDoc as _setDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { INACTIVE } from "../core/constants.js";
import { DCACHE, collection, db, doc, getDoc, getDocs } from "../core/firebase.js";
import { ICONS } from "../core/icons.js";
import { S, activeYear, isStaff } from "../core/state.js";
import { $, esc, pct, today } from "../core/utils.js";
import { computeStats } from "./commitment.js";
import { allMembers, monthRecords } from "./data.js";
import { feeMonths, joinDue, paidMonths, ymNow } from "./fees.js";
import { flG, rahtBar } from "./foulard.js";
import { groupKey, isRahtGroup } from "./groups.js";
import { TK_DONE, tasksOfYear } from "./tasks.js";

// ثلاث قوائم: الأكثر التزاماً بالحضور، الأكثر إتماماً للتكاليف، الأكثر تحصيلاً للرسوم. للأعضاء ترتيب بس، ولمجلس القيادة مع النسب
const RK_LISTS = [
  ["attend", "الأكثر التزاماً بالحضور"],
  ["tasks", "الأكثر إتماماً للتكاليف"],
  ["fees", "الأكثر تحصيلاً للرسوم"],
];
export async function computeRankings(y, save) {
  const members = (await allMembers()).filter(m => !INACTIVE.has(m.status) && isRahtGroup(groupKey(m)));
  const rahts = (S.settings.rahts || []).filter(r => members.some(m => groupKey(m) === r));
  const out = {};
  try {
    const prevY = S.year;
    S.year = y;
    const recs = await Promise.all(Array.from({ length: 12 }, (_, i) => monthRecords(i + 1, y)));
    const st = {};
    members.forEach(m => {
      const r = {};
      recs.forEach((mr, i) => {
        if (mr[m.num]) r[i + 1] = mr[m.num].status;
      });
      st[m.num] = computeStats(r, m);
    });
    S.year = prevY;
    out.attend = rahts.map(k => {
      const l = members.filter(m => groupKey(m) === k);
      const ok = l.reduce((a, m) => a + (st[m.num].ok || 0), 0),
        reg = l.reduce((a, m) => a + (st[m.num].reg || 0), 0);
      return { k, v: reg ? ok / reg : null };
    });
  } catch (e) {}
  try {
    const tasks = await tasksOfYear(y);
    if (tasks.length) {
      const marks = await Promise.all(
        tasks.map(t =>
          getDocs(collection(db, "tasks", t.id, "status")).then(q => {
            const o = {};
            q.docs.forEach(d => (o[d.id] = d.data().state));
            return o;
          }),
        ),
      );
      out.tasks = rahts.map(k => {
        const l = members.filter(m => groupKey(m) === k);
        const tot = tasks.length * l.length;
        const done = marks.reduce((a, o) => a + l.filter(m => o[m.num] === TK_DONE).length, 0);
        return { k, v: tot ? done / tot : null };
      });
    }
  } catch (e) {}
  try {
    const q = await getDocs(collection(db, "payments"));
    const by = {};
    q.docs.forEach(d => {
      const p = d.data();
      (by[p.num] || (by[p.num] = [])).push(p);
    });
    const fee = +S.settings.monthlyFee || 0,
      jf = +S.settings.joinFee || 0,
      months = feeMonths(y).filter(ym => ym <= ymNow());
    out.fees = rahts.map(k => {
      let due = 0,
        got = 0;
      members
        .filter(m => groupKey(m) === k)
        .forEach(m => {
          const pm = paidMonths(by[m.num]);
          due += months.length * fee;
          got += months.filter(x => pm.has(x)).length * fee;
          if ((m.joinDate || "").startsWith(y + "-") && (joinDue(m) || pm.join)) {
            due += jf;
            if (pm.join) got += jf;
          }
        });
      return { k, v: due ? got / due : null };
    });
  } catch (e) {}
  Object.keys(out).forEach(key => {
    out[key] = out[key].filter(x => x.v != null).sort((a, b) => b.v - a.v);
  });
  if (save) {
    const pub = { year: y, updated: today() },
      cn = { year: y, updated: today() };
    Object.entries(out).forEach(([key, l]) => {
      pub[key] = l.map(x => x.k);
      cn[key] = l.map(x => ({ k: x.k, v: x.v }));
    });
    try {
      await _setDoc(_doc(db, "public", "rankings"), pub, { merge: true });
      await _setDoc(_doc(db, "council", "rankings"), cn, { merge: true });
      DCACHE.delete("d:public/rankings");
      DCACHE.delete("d:council/rankings");
    } catch (e) {}
  }
  return out;
}
// أول ترتيب متوفر، للوحة العضو على اللابتوب
export async function rankingShort() {
  const d = await getDoc(doc(db, "public", "rankings"));
  if (!d.exists() || d.data().year !== activeYear()) return "";
  const [k, t] = RK_LISTS.find(([x]) => (d.data()[x] || []).length) || [];
  return k ? `<p class="muted" style="margin:-6px 0 6px">${t}</p>${rkList(d.data()[k].slice(0, 5), isRahtGroup(groupKey(S.member)) ? S.member.raht : "")}` : "";
}
const rkList = (names, mine, vals) =>
  names.length
    ? `<ol class="rkl">${names.map((n, i) => `<li class="${n === mine ? "me" : ""}"><span class="rkn">${i === 0 ? ICONS.trophy : i + 1}</span>${flG(n, 28)}<span class="grow">${esc(n)}${n === mine ? ' <span class="muted">(رهطك)</span>' : ""}</span>${vals ? `<b>${pct(vals[i])}</b>` : ""}${vals && vals[i] != null ? `<i class="rkb"><i style="width:${Math.round(vals[i] * 100)}%;background:${rahtBar(n)}"></i></i>` : ""}</li>`).join("")}</ol>`
    : '<p class="muted" style="margin:0;font-size:13px">لا توجد بيانات كافية بعد.</p>';
export const warmRankings = () => Promise.all([getDoc(doc(db, "public", "rankings")), isStaff() && getDoc(doc(db, "council", "rankings"))]);
export async function renderRankings() {
  const box = $("#rk-card");
  if (!box) return;
  let r = null,
    vals = null;
  try {
    const d = await getDoc(doc(db, "public", "rankings"));
    if (d.exists() && d.data().year === activeYear()) r = d.data();
  } catch (e) {}
  if (r && isStaff()) {
    try {
      const c = await getDoc(doc(db, "council", "rankings"));
      if (c.exists() && c.data().year === r.year) vals = c.data();
    } catch (e) {}
  }
  const has = r && RK_LISTS.some(([k]) => (r[k] || []).length);
  if (!has) {
    box.innerHTML = `<div class="card"><h3><span class="ii">${ICONS.trophy}</span>ترتيب الرهوط</h3><p class="muted" style="margin:0 0 8px">يبدأ ظهور ترتيب الرهوط بعد أول لقاء يُسجَّل فيه الحضور. تتنافس الرهوط على:</p>
    <ul class="rkc">${RK_LISTS.map(([, t]) => `<li>${t}</li>`).join("")}</ul></div>`;
    return;
  }
  const mine = isRahtGroup(groupKey(S.member)) ? S.member.raht : "";
  const vOf = (k, names) => (vals && Array.isArray(vals[k]) ? names.map(n => vals[k].find(x => x.k === n)?.v ?? null) : null);
  box.innerHTML = `<div class="card"><h3><span class="ii">${ICONS.trophy}</span>ترتيب الرهوط ${esc(r.year)}</h3>${vals ? '<p class="muted" style="margin:-4px 0 6px;font-size:13px">النسب ظاهرة لمجلس القيادة فقط.</p>' : ""}
    ${RK_LISTS.map(([k, t]) => ((r[k] || []).length ? `<p class="grp" style="margin:12px 0 6px">${t}</p>${rkList(r[k], mine, vOf(k, r[k]))}` : "")).join("")}</div>`;
}
