// قائمة الحساب وصفحة حسابي
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { doSignOut } from "../auth/screens.js";
import { ROLES } from "../core/constants.js";
import { msg } from "../core/dialogs.js";
import { auth } from "../core/firebase.js";
import { LANG, setLang } from "../core/i18n.js";
import { ICONS } from "../core/icons.js";
import { go, render } from "../core/navigation.js";
import { RULES_HTML, addEyes, bindRules, pwOk } from "../core/password.js";
import { S, initial, myName } from "../core/state.js";
import { applyMode, getMode, paintToggles } from "../core/theme.js";
import { $, esc, isInstalled, isPhone } from "../core/utils.js";
import { eduOf } from "../shared/education.js";
import { fl } from "../shared/foulard.js";
import { subLine } from "../shared/groups.js";
import { nidOf } from "../shared/national-id.js";
import { installSheet } from "./install.js";
import { offerTour, tourKey } from "./tour.js";

const rolesText = () =>
  (S.profile?.roles || [])
    .map(r => ROLES[r]?.t)
    .filter(Boolean)
    .join("، ");
function langSeg() {
  return `<div class="mseg" data-notr><button type="button" data-lang="ar" aria-pressed="${LANG !== "en"}">العربية</button><button type="button" data-lang="en" aria-pressed="${LANG === "en"}">English</button></div>`;
}
function modeSeg() {
  const m = getMode();
  return `<div class="mseg">${[
    ["auto", "تلقائي"],
    ["light", "فاتح"],
    ["dark", "داكن"],
  ]
    .map(([k, t]) => `<button type="button" data-mode="${k}" aria-pressed="${m === k}">${t}</button>`)
    .join("")}</div>`;
}
function openUM() {
  const m = $("#um");
  m.innerHTML = `<div class="umh"><span class="av sm" data-notr>${esc(initial())}</span><span><b>${esc(myName() || "—")}</b><small><span dir="ltr">#${esc(S.profile.memberNumber)}</span>${rolesText() ? " · " + esc(rolesText()) : ""}</small></span>${fl(S.member || {}, 34, "end")}</div>
  <button class="umi" data-um="account" role="menuitem">${ICONS.user}<span>حسابي</span></button>
  <div class="umi lbl">${ICONS.look}<span>المظهر</span></div>${modeSeg()}
  <div class="umi lbl">${ICONS.globe}<span>اللغة</span></div>${langSeg()}
  <button class="umi out" data-um="out" role="menuitem">${ICONS.out}<span>تسجيل الخروج</span></button>
  <p class="sig" style="margin:10px 0 4px"><span>تصميم وتطوير عارف اللبدي</span><span>© 2026 نظام العشيرة</span></p>`;
  m.classList.remove("hidden");
  $("#b-av").setAttribute("aria-expanded", "true");
}
export function closeUM() {
  const m = $("#um");
  if (m && !m.classList.contains("hidden")) {
    m.classList.add("hidden");
    $("#b-av").setAttribute("aria-expanded", "false");
  }
}
export async function viewAccount() {
  const m = S.member || {};
  const at = S.renderToken,
    nid = String(await nidOf(m, S.profile.memberNumber));
  if (S.renderToken !== at) return;
  const row = (k, v, ltr) => (v ? `<div class="kv"><span>${k}</span><b ${ltr ? 'dir="ltr"' : ""}>${esc(v)}</b></div>` : "");
  $("#main").innerHTML = `
  <div class="card"><div class="acc-head"><span class="av" data-notr>${esc(initial())}</span><div style="min-width:0"><p class="nm">${esc(myName() || "—")}</p>
    <div class="muted"><span dir="ltr">#${esc(S.profile.memberNumber)}</span>${subLine(m) ? " · " + subLine(m) : ""}</div></div>${fl(m, 54, "end")}</div>
    ${(S.profile.roles || []).length ? `<div class="chips">${S.profile.roles.map(r => `<span class="pill">${esc(ROLES[r]?.t || r)}</span>`).join("")}</div>` : ""}</div>
  <div class="card"><h3>بياناتي</h3>
    ${row("الرقم الوطني", nid ? "••••••" + nid.slice(-4) : "", true)}${row("رقم الهاتف", m.phone, true)}${row("تاريخ الميلاد", m.dob, true)}
    ${row("الوضع الدراسي", eduOf(m))}${eduOf(m) !== "غير جامعي" ? row("الجامعة", m.university) + row("التخصص", m.major) : ""}${eduOf(m) === "طالب جامعي" ? row("السنة الدراسية", m.studyYear) : ""}${m.job ? row("العمل", m.job) : ""}${row("مكان السكن", m.city)}
    ${row("المهارات", [m.skill1, m.skill2].filter(Boolean).join("، "))}${row("تاريخ الانتساب", m.joinDate, true)}
    <p class="muted" style="margin-top:10px">لتصحيح أي معلومة تواصل مع أمين السر.</p></div>
  <div class="card"><h3>المظهر</h3>${modeSeg().replace('class="mseg"', 'class="mseg" style="padding:0"')}<p class="muted" style="margin:8px 0 0">«تلقائي» يتبع إعداد جهازك.</p></div>
  <div class="card"><h3>اللغة</h3>${langSeg().replace('class="mseg"', 'class="mseg" style="padding:0"')}</div>
  ${!isInstalled() && isPhone() ? `<button class="card lrow instb" id="acc-inst"><span class="ic">${ICONS.phone2}</span><span class="tx"><b>ثبّت التطبيق على هاتفك</b><small>يفتح من أيقونته مباشرة</small></span>${ICONS.chev}</button>` : ""}
  <button class="card lrow instb" id="acc-tour"><span class="ic">${ICONS.lead}</span><span class="tx"><b>جولة في التطبيق</b><small>شرح سريع لأهم الأماكن</small></span>${ICONS.chev}</button>
  <div class="card"><h3>تغيير كلمة السر</h3>
    <label for="cp-old">كلمة السر الحالية</label><input id="cp-old" type="password" dir="ltr" autocomplete="current-password">
    <label for="cp-new">كلمة السر الجديدة</label><input id="cp-new" type="password" dir="ltr" autocomplete="new-password">
    <ul class="pr" id="cp-rules">${RULES_HTML}</ul>
    <label for="cp-new2">تأكيد كلمة السر الجديدة</label><input id="cp-new2" type="password" dir="ltr" autocomplete="new-password">
    <button class="btn block" id="cp-save">تغيير كلمة السر</button><div id="m-cp"></div></div>
  <button class="btn block ghost" id="acc-out">${ICONS.out.replace("<svg", '<svg class="ico"')} تسجيل الخروج</button>
  <p class="sig"><span>تصميم وتطوير عارف اللبدي</span><span>© 2026 نظام العشيرة</span></p>`;
  addEyes($("#main"));
  bindRules("#cp-new", "#cp-rules");
  $("#acc-out").onclick = doSignOut;
  $("#acc-inst") && ($("#acc-inst").onclick = installSheet);
  $("#acc-tour").onclick = () => {
    try {
      localStorage.removeItem(tourKey());
    } catch (e) {}
    go("home");
    setTimeout(offerTour, 900);
  };
  $("#cp-save").onclick = async () => {
    const o = $("#cp-old").value,
      n = $("#cp-new").value,
      n2 = $("#cp-new2").value;
    if (!o) return msg("#m-cp", "اكتب كلمة السر الحالية");
    if (!pwOk(n)) {
      $("#cp-rules").classList.add("chk");
      return msg("#m-cp", "كلمة السر الجديدة لا تحقق الشروط");
    }
    if (n !== n2) return msg("#m-cp", "كلمتا السر غير متطابقتين");
    $("#cp-save").disabled = true;
    try {
      await reauthenticateWithCredential(auth.currentUser, EmailAuthProvider.credential(auth.currentUser.email, o));
      await updatePassword(auth.currentUser, n);
      msg("#m-cp", "تم تغيير كلمة السر", true);
      ["#cp-old", "#cp-new", "#cp-new2"].forEach(x => ($(x).value = ""));
    } catch (e) {
      msg(
        "#m-cp",
        e.code === "auth/invalid-credential" || e.code === "auth/wrong-password" ? "كلمة السر الحالية غير صحيحة" : "تعذّر التغيير: " + esc(e.message),
      );
    }
    $("#cp-save").disabled = false;
  };
}

// يُستدعى مرة واحدة من main.js بعد تحميل كل الملفات
export function init() {
  document.addEventListener(
    "click",
    e => {
      const t = e.target;
      if (t.closest?.("#b-av")) {
        $("#um").classList.contains("hidden") ? openUM() : closeUM();
        return;
      }
      const lg = t.closest?.("[data-lang]");
      if (lg) {
        setLang(lg.dataset.lang);
        paintToggles();
        if (S.user && !$("#app").classList.contains("hidden")) {
          const o = !$("#um").classList.contains("hidden");
          render();
          if (o) openUM();
        }
        return;
      }
      const md = t.closest?.("[data-mode]");
      if (md) {
        applyMode(md.dataset.mode);
        paintToggles();
        return;
      }
      const um = t.closest?.("[data-um]");
      if (um) {
        closeUM();
        if (um.dataset.um === "account") go("account");
        else doSignOut();
        return;
      }
      if (!t.closest?.("#um")) closeUM();
    },
    true,
  );
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") closeUM();
  });
}
