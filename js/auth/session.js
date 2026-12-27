// بدء الجلسة والخروج، والتحديث الحي لبيانات العضو
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { doc as _doc, onSnapshot, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { updateBadges } from "../core/badges.js";
import { DEFAULT_SETTINGS } from "../core/constants.js";
import {
  DCACHE,
  warmClear,
  warmEnd,
  warmStart,
  PAGE_CACHE,
  audit,
  auth,
  collection,
  db,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
} from "../core/firebase.js";
import { buildTabs, go, render } from "../core/navigation.js";
import { S, activeYear, anyRole, has, initial, isStaff } from "../core/state.js";
import { applyMode, getMode } from "../core/theme.js";
import { $, today } from "../core/utils.js";
import { popAnnouncements } from "../member/announcements.js";
import { offerInstall } from "../member/install.js";
import { warmRecord } from "../member/record.js";
import { offerTour } from "../member/tour.js";
import { annState } from "../shared/announcements.js";
import { numInfo, syncMyName } from "../shared/data.js";
import { applyRankRoles } from "../shared/groups.js";
import { updateHonor, warmHonor } from "../shared/honor.js";
import { moveNids } from "../shared/national-id.js";
import { computeRankings, warmRankings } from "../shared/rankings.js";
import { welcome } from "./welcome.js";

// نهاية شاشة التحميل (js/boot.js)، ثم لون شريط الهاتف حسب الصفحة الظاهرة
const hideBoot = kind => window.__boot?.end(kind).then(() => applyMode(getMode()));
// بيانات العضو وصفته وأدواره وألوان الرهوط تتحدّث على شاشته لحظة تعديلها، من أي جهاز
let LIVE = [];
const typing = () => S.inner || S.hold || !!document.querySelector(".mdl,.tour") || /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName || "");
function liveRender() {
  if ($("#app").classList.contains("hidden")) return;
  if (typing()) {
    S.stale = true;
    return;
  }
  S.stale = false;
  if (["home", "account", "clan"].includes(S.tab) || (S.tab === "lead" && !S.sub)) {
    render({ quiet: true });
  }
}
function watchMe() {
  LIVE.forEach(f => f());
  LIVE = [];
  const num = S.profile.memberNumber,
    off = () => {};
  const same = (a, b) =>
    JSON.stringify(a, (k, v) => (v?.seconds !== undefined ? v.seconds : v)) ===
    JSON.stringify(b, (k, v) => (v?.seconds !== undefined ? v.seconds : v));
  const upd = () => {
    const b = JSON.stringify([S.profile.roles, S.profile.followRaht]);
    return b;
  };
  const done = before => {
    applyRankRoles();
    try {
      PAGE_CACHE.clear();
      ["d:members/" + num, "d:settings/main", "d:users/" + S.user.uid].forEach(k => DCACHE.delete(k));
    } catch (e) {}
    $("#b-av").textContent = initial();
    if (upd() !== before) {
      buildTabs();
      if (S.tab === "lead" && !anyRole()) return go("home");
    }
    liveRender();
  };
  LIVE.push(
    onSnapshot(
      _doc(db, "members", num),
      d => {
        if (!d.exists() || same(d.data(), S.member)) return;
        const b = upd();
        S.member = d.data();
        if (S.member.name) S.profile.name = S.member.name;
        done(b);
      },
      off,
    ),
  );
  LIVE.push(
    onSnapshot(
      _doc(db, "settings", "main"),
      d => {
        if (!d.exists()) return;
        const n = { ...DEFAULT_SETTINGS, ...d.data() };
        if (same(n, S.settings)) return;
        const b = upd();
        S.settings = n;
        done(b);
      },
      off,
    ),
  );
  let roles = null;
  LIVE.push(
    onSnapshot(
      _doc(db, "users", S.user.uid),
      d => {
        if (!d.exists()) return;
        const r = JSON.stringify(d.data().roles || []);
        if (roles === null || r === roles) {
          roles = r;
          return;
        }
        roles = r;
        const b = upd();
        S.profile.roles = d.data().roles || [];
        done(b);
      },
      off,
    ),
  );
}
// تنظيف تلقائي: حذف صور الإعلانات الأقدم من المدة المحددة (يشتغل عند قائد الإعلام مرة باليوم)
async function cleanOldImages() {
  if (!has("media")) return;
  // الإعلانات اللي انتهى مدتها بتنحذف من قاعدة البيانات
  try {
    const s = await getDocs(collection(db, "announcements"));
    for (const d of s.docs) {
      if (annState(d.data()) === "over") await deleteDoc(d.ref);
    }
  } catch (e) {}
  const days = +(S.settings.imageDays ?? 90);
  if (!days) return;
  const k = "nz_imgclean";
  try {
    if (localStorage.getItem(k) === today()) return;
    localStorage.setItem(k, today());
  } catch (e) {}
  const cut = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);
  try {
    const s = await getDocs(collection(db, "announcements"));
    let n = 0;
    for (const d of s.docs) {
      const a = d.data();
      if ((a.images || []).length && (a.date || "9999") < cut) {
        await updateDoc(d.ref, { images: [], imagesRemoved: true });
        n++;
      }
    }
    if (n) audit("تنظيف صور الإعلانات", `${n} إعلان أقدم من ${days} يوم`);
  } catch (e) {}
}
// الأدوار والصفة ممكن تتغيّر من جهاز ثاني: بنتأكد منها كل ما تنفتح صفحة القيادة
export async function refreshMyRoles() {
  try {
    const [u, m] = await Promise.all([getDoc(doc(db, "users", S.user.uid)), getDoc(doc(db, "members", S.profile.memberNumber))]);
    const before = JSON.stringify([S.profile.roles, S.profile.followRaht]);
    if (u.exists()) S.profile.roles = u.data().roles || [];
    if (m.exists()) S.member = m.data();
    applyRankRoles();
    if (JSON.stringify([S.profile.roles, S.profile.followRaht]) !== before) {
      buildTabs();
      if (!anyRole()) return go("home");
      if (S.tab === "lead") render();
    }
  } catch (e) {}
}

// يُستدعى مرة واحدة من main.js بعد تحميل كل الملفات
export function init() {
  setTimeout(() => hideBoot("none"), 15000); // أمان: لا تبقى شاشة التحميل للأبد لو انقطع الاتصال
  onAuthStateChanged(auth, async user => {
    if (!user) {
      warmClear();
      LIVE.forEach(f => f());
      LIVE = [];
      $("#app").classList.add("hidden");
      $("#auth").classList.remove("hidden");
      applyMode(getMode());
      hideBoot("login");
      return;
    }
    if (S.activating) return; // أثناء التفعيل: ننتظر إنشاء ملف المستخدم ثم نعيد التحميل
    S.user = user;
    const opened = $("#auth").classList.contains("hidden") ? null : window.__boot?.start();
    warmStart(user.uid, /^m(\d+)/.exec(user.email || "")?.[1], today());
    let p;
    try {
      p = await getDoc(doc(db, "users", user.uid));
    } catch (e) {
      // انقطع الاتصال بعد كلمة السر: نرجع لصفحة الدخول
      if (opened) hideBoot("login");
      throw e;
    }
    if (!p.exists()) {
      await signOut(auth);
      return;
    }
    S.profile = p.data();
    try {
      const st = await getDoc(doc(db, "settings", "main"));
      if (st.exists()) S.settings = { ...DEFAULT_SETTINGS, ...st.data() };
    } catch (e) {}
    try {
      const m = await getDoc(doc(db, "members", S.profile.memberNumber));
      S.member = m.exists() ? m.data() : { name: S.profile.name };
    } catch (e) {
      S.member = { name: S.profile.name };
    }
    applyRankRoles();
    if (S.member.name && S.member.name !== S.profile.name) {
      S.profile.name = S.member.name;
      syncMyName(user.uid, S.member.name);
    }
    await opened;
    $("#auth").classList.add("hidden");
    $("#app").classList.remove("hidden");
    applyMode(getMode());
    $("#b-av").textContent = initial();
    buildTabs();
    const atHome = /^#?(home)?$/.test(location.hash),
      shown = render();
    const full = Promise.resolve(S.work).then(
      () => warmEnd(user.uid, today(), atHome && S.tab === "home"),
      () => warmEnd(),
    );
    const hello = await welcome(S.profile.memberNumber, S.member).catch(() => null);
    if (hello) applyMode(getMode());
    // البوصلة تنتظر حتى تكتمل الصفحة الأولى
    else shown.then(() => hideBoot("app"));
    watchMe();
    // تأكيد حالة الحساب «مفعّل» (للحسابات القديمة قبل إضافة الحالة)
    numInfo(S.profile.memberNumber).then(i => {
      if (i?.state !== "active")
        setDoc(doc(db, "numbers", S.profile.memberNumber), { state: "active", at: serverTimestamp() }, { merge: true }).catch(() => {});
    });
    setTimeout(popAnnouncements, 600);
    // باقي التبويبات تُجهَّز في الخلفية لتفتح فوراً
    Promise.all([shown, full]).then(() => setTimeout(() => Promise.allSettled([warmRecord(), warmRankings(), warmHonor()]), 1200));
    // الجولة والتثبيت بعد إغلاق شاشة الترحيب
    (hello?.done || Promise.resolve()).then(() => {
      setTimeout(offerTour, 1300);
      setTimeout(offerInstall, 2500);
    });
    setTimeout(moveNids, 3500);
    setTimeout(updateBadges, 1500);
    setTimeout(cleanOldImages, 4000);
    setTimeout(updateHonor, 6000);
    setTimeout(() => {
      try {
        const k = "rkDone:" + today();
        if (isStaff() && localStorage.getItem(k) !== "1") {
          computeRankings(activeYear(), true)
            .then(() => localStorage.setItem(k, "1"))
            .catch(() => {});
        }
      } catch (e) {}
    }, 9000);
  });
}
