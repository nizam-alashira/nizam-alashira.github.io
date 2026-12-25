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
const tagK = (r, k) => {
  try {
    r.__k = k;
  } catch (e) {}
  return r;
};
const keyOf = a => a.map(x => (x && typeof x === "object" ? (x.__k ?? "#") : String(x))).join("/");
export const collection = (...a) => tagK(_collection(...a), keyOf(a.slice(1).length && a[0]?.__k ? a : a.slice(1)));
export const doc = (...a) => tagK(_doc(...a), keyOf(a[0]?.__k ? a : a.slice(1)));
export const where = (f, o, v) => tagK(_where(f, o, v), `w(${f}${o}${JSON.stringify(v)})`);
export const orderBy = (f, d) => tagK(_orderBy(f, d), `o(${f},${d || ""})`);
export const limit = n => tagK(_limit(n), `l(${n})`);
export const query = (b, ...c) => tagK(_query(b, ...c), b.__k && c.every(x => x.__k) ? b.__k + "?" + c.map(x => x.__k).join("&") : undefined);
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
export const getDoc = r => cached(r?.__k && "d:" + r.__k, () => _getDoc(r));
export const getDocs = q => cached(q?.__k && "q:" + q.__k, () => _getDocs(q));
// هل تغيّر شيء منذ آخر قراءة؟ تمسح الذاكرة وترجع true عند التغيير
export async function checkVer(force) {
  if (!S.user) return false;
  if (!force && Date.now() - DCHECK < 8000) return CHECKING;
  DCHECK = Date.now();
  return (CHECKING = (async () => {
    try {
      const v = (await _getDoc(_doc(db, "meta", "version"))).data()?.v || 0,
        changed = v !== DVER;
      if (changed) DCACHE.clear();
      DVER = v;
      return changed;
    } catch (e) {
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
