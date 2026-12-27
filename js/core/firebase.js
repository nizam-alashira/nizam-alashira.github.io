// الاتصال بقاعدة البيانات، وذاكرة القراءات (تُمسح مع كل تعديل)، وسجل العمليات
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  addDoc as _addDoc,
  collection as _collection,
  deleteDoc as _deleteDoc,
  doc as _doc,
  getDoc as _getDoc,
  getDocs as _getDocs,
  getFirestore,
  increment,
  limit as _limit,
  orderBy as _orderBy,
  query as _query,
  runTransaction as _runTransaction,
  setDoc as _setDoc,
  updateDoc as _updateDoc,
  where as _where,
  writeBatch as _writeBatch,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { FIREBASE_CONFIG } from "../../config.js";
import { queueHonor } from "../shared/honor.js";
import { S, anyRole } from "./state.js";

// أي حفظ أو تعديل أو حذف بيمسح النسخ المحفوظة من الصفحات، عشان ما تنعرض بيانات قديمة بعد التعديل
export var PAGE_CACHE = new Map();
// ذاكرة البيانات: كل قراءة بتنحفظ، وبتنمسح فقط لما يتغيّر «رقم النسخة» (أي تعديل من أي حدا) أو نعدّل إحنا
export const DCACHE = new Map();
let DVER = null,
  DCHECK = 0,
  BUMPT = null,
  CHECKING = false;
// k: مفتاح القراءة في الذاكرة. s: وصفها، لتُطلب نفسها عند الفتح التالي
const tagK = (r, k, s) => {
  try {
    r.__k = k;
    r.__s = s;
  } catch (e) {}
  return r;
};
const keyOf = a => a.map(x => (x && typeof x === "object" ? (x.__k ?? "#") : String(x))).join("/");
export const collection = (...a) => tagK(_collection(...a), keyOf(a.slice(1).length && a[0]?.__k ? a : a.slice(1)));
export const doc = (...a) => tagK(_doc(...a), keyOf(a[0]?.__k ? a : a.slice(1)));
export const where = (f, o, v) => tagK(_where(f, o, v), `w(${f}${o}${JSON.stringify(v)})`, ["w", f, o, v]);
export const orderBy = (f, d) => tagK(_orderBy(f, d), `o(${f},${d || ""})`, d ? ["o", f, d] : ["o", f]);
export const limit = n => tagK(_limit(n), `l(${n})`, ["l", n]);
export const query = (b, ...c) => tagK(_query(b, ...c), b.__k && c.every(x => x.__k) ? b.__k + "?" + c.map(x => x.__k).join("&") : undefined, [...(b.__s || [b.__k]), ...c.map(x => x.__s)]);
const cached = (k, fn) => {
  if (!k) return fn();
  if (DCACHE.has(k)) return DCACHE.get(k);
  const p = fn().catch(e => {
    DCACHE.delete(k);
    throw e;
  });
  DCACHE.set(k, p);
  return p;
};
// فتح أسرع: يُحفظ على الجهاز وصف ما قرأته «بطاقتي» (العناوين فقط، بلا بيانات)،
// فيُطلب كله معاً عند الفتح التالي بدل قراءة تنتظر التي قبلها
let NOTES = null;
const note = (k, s) => k && NOTES?.set(k, s);
export const getDoc = r => {
  note(r?.__k && "d:" + r.__k, [r.__k]);
  return cached(r?.__k && "d:" + r.__k, () => _getDoc(r));
};
export const getDocs = q => {
  note(q?.__k && "q:" + q.__k, ["", ...(q.__s || [q.__k])]);
  return cached(q?.__k && "q:" + q.__k, () => _getDocs(q));
};
const WARM = "nz_warm_",
  MAKE = { w: where, o: orderBy, l: limit };
// num: رقم العضو من حسابه، لأول فتح على الجهاز
export function warmStart(uid, num, day) {
  let l = [["users/" + uid], ["settings/main"], ...(num ? [["members/" + num], ["numbers/" + num], ["", "payments", ["w", "num", "==", num]]] : []), ["settings/comps"], ["", "plan", ["w", "date", ">=", day], ["o", "date"], ["l", 2]]];
  try {
    const s = localStorage.getItem(WARM + uid);
    if (s) l = JSON.parse(s.replaceAll("@day", day));
  } catch (e) {}
  checkVer();
  for (const [p, c, ...q] of l)
    try {
      const x = p ? getDoc(doc(db, ...p.split("/"))) : getDocs(q.length ? query(collection(db, ...c.split("/")), ...q.map(([k, ...a]) => MAKE[k](...a))) : collection(db, ...c.split("/")));
      x.catch(() => {});
    } catch (e) {}
  NOTES = new Map();
}
// save: الصفحة الأولى كانت «بطاقتي»
export function warmEnd(uid, day, save) {
  const l = [...(NOTES?.values() || [])].slice(0, 60);
  NOTES = null;
  try {
    if (save && l.length) localStorage.setItem(WARM + uid, JSON.stringify(l).replaceAll(day, "@day"));
  } catch (e) {}
}
export const warmClear = () => {
  DCACHE.clear();
  DVER = null;
  DCHECK = 0;
  try {
    Object.keys(localStorage).forEach(k => k.startsWith(WARM) && localStorage.removeItem(k));
  } catch (e) {}
};
// هل تغيّر شيء منذ آخر قراءة؟ تمسح الذاكرة وترجع true عند التغيير
export async function checkVer(force) {
  if (!S.user) return false;
  if (!force && Date.now() - DCHECK < 8000) return CHECKING;
  DCHECK = Date.now();
  return (CHECKING = (async () => {
    try {
      const v = (await _getDoc(_doc(db, "meta", "version"))).data()?.v || 0,
        changed = DVER !== null && v !== DVER; // أول مرة: كل ما في الذاكرة قُرئ الآن
      if (changed) DCACHE.clear();
      DVER = v;
      return changed;
    } catch (e) {
      DVER ??= -1; // تعذّر أول تأكد: التأكد التالي يقرأ من جديد
      DCACHE.clear();
      return false;
    } finally {
      CHECKING = false; // قبل اكتمال الوعد: من يسأل بعده لا يرى التغيير نفسه مرتين
    }
  })());
}
const bumpVer = () => {
  clearTimeout(BUMPT);
  BUMPT = setTimeout(() => {
    _setDoc(_doc(db, "meta", "version"), { v: increment(1) }, { merge: true })
      .then(() => {
        DCHECK = 0;
      })
      .catch(() => {});
  }, 400);
};
export const dirty = r => {
  try {
    PAGE_CACHE.clear();
    DCACHE.clear();
    S.savedAt = Date.now();
  } catch (e) {}
  bumpVer();
  return r;
};
const touchesAtt = r => String(r?.path || "").startsWith("attendance/");
export const setDoc = (...a) =>
  _setDoc(...a).then(x => {
    if (touchesAtt(a[0])) queueHonor();
    return dirty(x);
  });
export const addDoc = (...a) => _addDoc(...a).then(dirty);
export const updateDoc = (...a) => _updateDoc(...a).then(dirty);
export const deleteDoc = (...a) =>
  _deleteDoc(...a).then(x => {
    if (touchesAtt(a[0])) queueHonor();
    return dirty(x);
  });
export const runTransaction = (...a) => _runTransaction(...a).then(dirty);
export const writeBatch = db => {
  const b = _writeBatch(db);
  let att = false;
  ["set", "update", "delete"].forEach(k => {
    const f = b[k].bind(b);
    b[k] = (r, ...x) => {
      if (touchesAtt(r)) att = true;
      f(r, ...x);
      return b;
    };
  });
  const c = b.commit.bind(b);
  b.commit = () =>
    c().then(x => {
      if (att) queueHonor();
      return dirty(x);
    });
  return b;
};
if (!FIREBASE_CONFIG.apiKey || FIREBASE_CONFIG.apiKey.startsWith("ضع")) {
  document.getElementById("boot")?.remove();
  document.body.innerHTML =
    '<div style="padding:40px;font-family:Cairo,sans-serif;direction:rtl"><h2>نظام العشيرة</h2><p>لم يُربط الموقع بمشروع Firebase بعد. اتبع الخطوات في ملف SETUP.md ثم ضع الإعدادات في config.js.</p></div>';
  throw new Error("config missing");
}
const app = initializeApp(FIREBASE_CONFIG);
export const auth = getAuth(app);
export const db = getFirestore(app);
export async function audit(action, detail = "") {
  if (!anyRole()) return;
  // سجل العمليات أُلغي بطلب الإدارة: ما بنسجّل شي
}
