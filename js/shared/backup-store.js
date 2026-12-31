// النسخ الاحتياطي: القراءة والحفظ والاسترجاع
import {
  Timestamp,
  collection as _collection,
  deleteDoc as _deleteDoc,
  doc as _doc,
  getDoc as _getDoc,
  getDocs as _getDocs,
  orderBy as _orderBy,
  query as _query,
  runTransaction as _runTransaction,
  serverTimestamp,
  setDoc as _setDoc,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { ask, toast } from "../core/dialogs.js";
import { audit, db, dirty } from "../core/firebase.js";
import { S, activeYear } from "../core/state.js";
import { $, esc, fmtMoney, isoLocal, today } from "../core/utils.js";
import { annUntil } from "./announcements.js";
import { ymLabel } from "./fees.js";
import { noNid } from "./national-id.js";

// النسخة محفوظة كنص (بنفس صيغة ملفات درايف) في backups/{id}/parts. السكربت الشهري يكتبها، والتطبيق يقرأها ويسترجع منها
export const BK_KEEP = 3,
  BK_PART = 300000;
const BK_SECS = [
  ["members", "الأعضاء", ["members", "private"]],
  ["money", "الرسوم والصندوق", ["payments", "fund"]],
  [
    "attendance",
    "اللقاءات والحضور",
    ["attendance", "attendance/records", "attendance/rsvp", "attendance/ratings", "attendance/log", "attendance/fees", "attendance/ledger"],
  ],
  ["activities", "الأنشطة (قديم)", ["activities", "activities/regs", "activities/ledger"]],
  ["plan", "الخطة والتكاليف", ["plan", "tasks", "tasks/status"]],
  ["custody", "العهدة", ["assets", "loans"]],
  ["comps", "المسابقات", ["comps", "comps/fills", "comps/rates", "comps/flags", "comps/joins", "comps/pts", "comps/priv", "comps/log"]],
  ["interviews", "المقابلات", ["interviews", "interviews/evals"]],
  ["notes", "الملاحظات", ["notes"]],
  ["ann", "الإعلانات", ["announcements"]],
];
const bkKind = p =>
  p
    .split("/")
    .filter((_, i) => i % 2 === 0)
    .join("/");
const bkRef = p => _doc(db, ...p.split("/"));
export const bkTime = t => (t?.toDate ? `${isoLocal(t.toDate())} ${t.toDate().toTimeString().slice(0, 5)}` : "");
function bkEnc(v) {
  if (v == null) return { nullValue: null };
  if (typeof v === "string") return { stringValue: v };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (v.toDate) return { timestampValue: v.toDate().toISOString() };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(bkEnc) } };
  return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, bkEnc(x)])) } };
}
function bkDec(v) {
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return +v.integerValue;
  if ("doubleValue" in v) return +v.doubleValue;
  if ("booleanValue" in v) return v.booleanValue;
  if ("timestampValue" in v) return Timestamp.fromDate(new Date(v.timestampValue));
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(bkDec);
  if ("mapValue" in v) return bkObj(v.mapValue.fields);
  return null;
}
const bkObj = f => Object.fromEntries(Object.entries(f || {}).map(([k, v]) => [k, bkDec(v)]));
// قراءة مباشرة من قاعدة البيانات (بدون الذاكرة) لأقسام محددة
async function bkRead(kinds) {
  const out = [],
    K = new Set(kinds),
    top = [...new Set(kinds.map(k => k.split("/")[0]))];
  const col = async (...p) => {
    const q = await _getDocs(_collection(db, ...p));
    return q.docs.map(d => {
      const o = { path: [...p, d.id].join("/"), data: d.data() };
      if (K.has(bkKind(o.path))) out.push(o);
      return d.id;
    });
  };
  for (const t of top) {
    let ids = await col(t);
    const subs = kinds.filter(k => k.startsWith(t + "/")).map(k => k.split("/")[1]);
    if (!subs.length) continue;
    // سجلات الحضور قد توجد لشهر بلا موعد محفوظ
    if (t === "attendance") {
      const y1 = Math.max(new Date().getFullYear(), activeYear()),
        a = [];
      for (let y = 2026; y <= y1; y++) for (let m = y === 2026 ? 12 : 1; m <= 12; m++) a.push(`${y}-${String(m).padStart(2, "0")}`);
      ids = [...new Set([...ids, ...a])];
    }
    await Promise.all(ids.flatMap(id => subs.map(x => col(t, id, x))));
  }
  return out;
}
export async function listBackups() {
  const q = await _getDocs(_query(_collection(db, "backups"), _orderBy("at", "desc")));
  return q.docs.map(d => ({ id: d.id, ...d.data() }));
}
export async function saveBackup() {
  const kinds = [...BK_SECS.flatMap(s => s[2]), "numbers", "activations"],
    docs = await bkRead(kinds);
  if (!docs.some(d => bkKind(d.path) === "members")) throw new Error("لم تُقرأ بيانات الأعضاء");
  const txt = JSON.stringify(docs.map(d => ({ path: d.path, fields: bkEnc(d.data).mapValue.fields }))),
    n = Math.ceil(txt.length / BK_PART);
  const now = new Date(),
    id = now.toISOString().replace(/\D/g, "").slice(0, 14);
  for (let i = 0; i < n; i++) await _setDoc(_doc(db, "backups", id, "parts", String(i)), { data: txt.slice(i * BK_PART, (i + 1) * BK_PART) });
  await _setDoc(_doc(db, "backups", id), {
    name: `نسخة يدوية ${now.getDate()}/${now.getMonth() + 1}/${now.getFullYear()}`,
    at: serverTimestamp(),
    parts: n,
    count: docs.length,
  });
  // آخر 3 نسخ فقط
  for (const b of (await listBackups()).slice(BK_KEEP)) {
    for (let i = 0; i < (b.parts || 0); i++) await _deleteDoc(_doc(db, "backups", b.id, "parts", String(i)));
    await _deleteDoc(_doc(db, "backups", b.id));
  }
}
async function loadBackup(b) {
  const ps = await Promise.all(Array.from({ length: b.parts }, (_, i) => _getDoc(_doc(db, "backups", b.id, "parts", String(i)))));
  if (ps.some(p => !p.exists())) throw new Error("النسخة غير مكتملة");
  const docs = JSON.parse(ps.map(p => p.data().data).join(""));
  if (docs.length !== b.count) throw new Error("النسخة غير مكتملة");
  // النسخ القديمة فيها الرقم الوطني داخل بيانات العضو: يُفصل إلى مكانه المحمي
  return docs.flatMap(d => {
    const x = bkObj(d.fields),
      n = /^members\/([^/]+)$/.exec(d.path);
    return n && x.nationalId
      ? [
          { path: d.path, data: noNid(x) },
          { path: "private/" + n[1], data: { nationalId: x.nationalId } },
        ]
      : [{ path: d.path, data: x }];
  });
}
// الموجود في النسخة وغير موجود الآن، كل عنصر مع توابعه
function bkMissing(old, now, secs) {
  const all = new Map(old.map(d => [d.path, d])),
    secOf = {};
  BK_SECS.forEach(s => {
    if (secs.includes(s[0])) s[2].forEach(k => (secOf[k] = s[0]));
  });
  const items = new Map(),
    kids = [];
  old.forEach(d => {
    const k = bkKind(d.path),
      p = d.path.split("/");
    if (!secOf[k] || now.has(d.path)) return;
    if (k === "announcements" && annUntil(d.data) < today()) return;
    const up =
      p[0] === "private"
        ? "members/" + p[1]
        : p.length > 2 && p[0] !== "attendance"
          ? p.slice(0, 2).join("/")
          : p[0] === "fund" && p[1].startsWith("fee-")
            ? "payments/" + p[1].slice(4)
            : null;
    if (up && !now.has(up) && (all.has(up) || p.length > 2)) return kids.push([up, d]);
    items.set(d.path, { key: d.path, sec: secOf[k], label: bkLabel(d, all), docs: [d] });
  });
  kids.forEach(([u, d]) => items.get(u)?.docs.push(d));
  // العضو يرجع مع رقمه ومفتاح تفعيله
  old.forEach(d => {
    const p = d.path.split("/"),
      m = p[0] === "numbers" ? p[1] : p[0] === "activations" ? d.data.number : null;
    if (m && items.has("members/" + m)) items.get("members/" + m).docs.push(d);
  });
  return [...items.values()];
}
function bkLabel(d, all) {
  const p = d.path.split("/"),
    k = bkKind(d.path),
    x = d.data,
    id = p[p.length - 1],
    par = all.get(p.slice(0, 2).join("/"))?.data || {};
  const who = n => {
      const m = all.get("members/" + n)?.data;
      return m ? `${m.name} #${n}` : `#${n}`;
    },
    mo = v => (/^\d{4}-\d{2}/.test(v || "") ? ymLabel(v.slice(0, 7)) : ""),
    mt = () => {
      const m = all.get("attendance/" + p[1])?.data;
      return m?.title ? `«${m.title}»` : mo(p[1]);
    },
    jd = n => fmtMoney(n);
  const L = {
    members: () => who(id),
    private: () => `الرقم الوطني – ${who(id)}`,
    payments: () => `دفعة ${who(x.num)} – ${x.type === "join" ? "رسوم انتساب" : mo(x.ym || x.date)} – ${jd(x.amount)}`,
    fund: () => `${x.type === "in" ? "وارد" : "صادر"}: ${x.item} – ${jd(x.amount)}`,
    attendance: () => `موعد لقاء ${mt()}`,
    "attendance/records": () => `حضور ${mt()} – ${who(id)}: ${x.status}`,
    "attendance/rsvp": () => `إحصاء ${mt()} – ${who(id)}`,
    "attendance/log": () => `سجل رد ${mt()} – ${x.num ? who(x.num) : "المقاعد"}: ${x.status}`,
    "attendance/fees": () => `رسوم ${mt()} – ${who(id)} – ${jd(x.amount)}`,
    "attendance/ledger": () => `${mt()} – ${x.note} – ${jd(x.amount)}`,
    "attendance/ratings": () => `تقييم ${mt()} – ${who(id)}`,
    activities: () => `نشاط: ${x.title}`,
    "activities/regs": () => `تسجيل ${who(id)} في ${par.title || ""}`,
    "activities/ledger": () => `${par.title || ""} – ${x.note} – ${jd(x.amount)}`,
    plan: () => `خطة ${mo(x.ym)}: ${x.title}`,
    tasks: () => `تكليف: ${x.title}`,
    "tasks/status": () => `حالة تكليف ${par.title || ""} – ${who(id)}`,
    assets: () => `أداة: ${x.name}`,
    loans: () => `عهدة ${x.assetName} عند ${x.name}`,
    comps: () => `مسابقة: ${x.name}`,
    "comps/fills": () => `إجابات ${par.name || ""} – ${who(x.num)}`,
    "comps/rates": () => `تقييم ${par.name || ""} – ${who(x.num)}`,
    "comps/flags": () => `استثناء ${par.name || ""} – ${who(id)}`,
    "comps/joins": () => `انضمام ${par.name || ""} – ${who(id)}`,
    "comps/pts": () => `نقاط يوم في ${par.name || ""}`,
    "comps/priv": () => `بيانات ${par.name || ""}`,
    "comps/log": () => `سجل ${par.name || ""}: ${x.t}`,
    interviews: () => `مقابلة ${x.name} – طلب رقم ${x.no}`,
    "interviews/evals": () => `تقييم مقابلة ${par.name || ""} – ${who(id)}`,
    notes: () => `ملاحظة على ${who(x.num)}: ${String(x.text || "").slice(0, 60)}`,
    announcements: () => `إعلان: ${x.title}`,
  };
  return (L[k] || (() => d.path))();
}
async function bkRestore(items) {
  // داخل عملية واحدة: لا يُكتب السجل إلا إذا كان غير موجود الآن، فلا يُستبدل أي شيء
  let n = 0;
  const groups = [[]];
  items.forEach(i => {
    let g = groups[groups.length - 1];
    if (g.length && g.length + i.docs.length > 200) groups.push((g = []));
    g.push(...i.docs);
  });
  for (const g of groups)
    n += await _runTransaction(db, async t => {
      const cur = await Promise.all(g.map(d => t.get(bkRef(d.path))));
      let c = 0;
      g.forEach((d, i) => {
        if (!cur[i].exists()) {
          t.set(bkRef(d.path), d.data);
          c++;
        }
      });
      return c;
    });
  dirty();
  return n;
}
export async function openBackup(b) {
  S.inner = true;
  $("#h-title").textContent = b.name; // زر الرجوع في الأعلى يعود إلى قائمة النسخ
  $("#main").innerHTML =
    `<div class="card"><h3>ماذا تريد أن تسترجع؟</h3>${BK_SECS.map(s => `<label class="chk"><input type="checkbox" data-bs="${s[0]}" checked> ${s[1]}</label>`).join("")}
   <button class="btn block" id="bk-show" style="margin-top:12px">عرض المحذوف</button></div><div id="bk-res"></div>`;
  const res = $("#bk-res");
  document.querySelectorAll("[data-bs]").forEach(x => (x.onchange = () => (res.innerHTML = "")));
  $("#bk-show").onclick = async e => {
    const secs = [...document.querySelectorAll("[data-bs]:checked")].map(x => x.dataset.bs);
    if (!secs.length) return toast("اختر قسماً واحداً على الأقل");
    const btn = e.target;
    btn.disabled = true;
    res.innerHTML = '<div class="card"><p class="empty">جارٍ المقارنة…</p></div>';
    try {
      const kinds = BK_SECS.filter(s => secs.includes(s[0])).flatMap(s => s[2]),
        [old, cur] = await Promise.all([loadBackup(b), bkRead(kinds)]);
      const items = bkMissing(old, new Set(cur.map(d => d.path)), secs);
      if (!res.isConnected) return;
      if (!items.length) {
        res.innerHTML = '<div class="card"><p class="empty">لا يوجد شيء محذوف. كل ما في النسخة موجود الآن.</p></div>';
        return;
      }
      res.innerHTML = `<div class="card"><h3>راجع القائمة</h3><p class="muted" style="margin:0 0 8px;font-size:14px">أزل العلامة عمّا حُذف عمداً.</p>
        ${BK_SECS.map(s => {
          const l = items.filter(i => i.sec === s[0]);
          return l.length
            ? `<p class="grp">${s[1]} <span class="muted">(${l.length})</span></p>` +
                l
                  .map(i => `<label class="chk"><input type="checkbox" data-bi="${items.indexOf(i)}" checked> <span>${esc(i.label)}</span></label>`)
                  .join("")
            : "";
        }).join("")}
        <button class="btn block" id="bk-go" style="margin-top:12px"></button></div>`;
      const sel = () => [...res.querySelectorAll("[data-bi]:checked")].map(x => items[+x.dataset.bi]),
        go = $("#bk-go"),
        cnt = () => {
          const n = sel().length;
          go.textContent = `استرجاع المحدد (${n})`;
          go.disabled = !n;
        };
      res.querySelectorAll("[data-bi]").forEach(x => (x.onchange = cnt));
      cnt();
      go.onclick = async () => {
        const l = sel();
        if (!(await ask(`استرجاع ${l.length} من العناصر المحذوفة؟ لن يتغيّر أي شيء موجود.`, "استرجاع", false))) return;
        go.disabled = true;
        go.textContent = "جارٍ الاسترجاع…";
        try {
          await bkRestore(l);
          audit("استرجاع من نسخة", `${b.name}: ${l.length}`);
          res.innerHTML = `<div class="card"><h3>تم الاسترجاع (${l.length})</h3><div class="list">${l.map(i => `<div class="it"><div class="grow">${esc(i.label)}</div></div>`).join("")}</div></div>`;
          toast("تم الاسترجاع");
        } catch (x) {
          cnt();
          toast("تعذّر الاسترجاع: " + x.message);
        }
      };
    } catch (x) {
      res.innerHTML = "";
      toast("تعذّرت قراءة النسخة: " + x.message);
    } finally {
      btn.disabled = false;
    }
  };
}
