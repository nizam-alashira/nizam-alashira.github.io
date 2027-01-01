// شاشات الدخول والتفعيل والانتساب ومتابعة الطلب
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { emailFor } from "../core/constants.js";
import { ask, msg } from "../core/dialogs.js";
import { PAGE_CACHE, addDoc, auth, collection, db, doc, getDoc, setDoc } from "../core/firebase.js";
import { topo } from "../core/icons.js";
import { goBtn } from "../core/navigation.js";
import { bindRules, pwOk } from "../core/password.js";
import { S } from "../core/state.js";
import { $, activationKey, copyText, dayName, esc, normNid, pad4, statusKey, t12, validNid } from "../core/utils.js";
import { calBtn } from "../shared/calendar.js";
import { numInfo } from "../shared/data.js";
import { bindEdu, eduHTML, readEdu } from "../shared/education.js";
import { getSkill, skillField } from "../shared/skills.js";
import { markNew } from "./welcome.js";

const VIEWS = ["v-login", "v-activate", "v-apply", "v-status", "v-forgot", "v-done"];
// الخروج من أي نموذج بيمسح المكتوب فيه، عشان ما يبيّن للي بعده على نفس الجوال («السابق» بيخلّيه)
function wipeView(v) {
  const r = $("#" + v);
  r.querySelectorAll('.eye[aria-pressed="true"]').forEach(b => b.click());
  r.querySelectorAll("input,select").forEach(x => {
    if (x.type === "checkbox") x.checked = false;
    else x.value = "";
    if (x.id.endsWith("-o")) x.classList.add("hidden");
  });
  if (v === "v-apply") $("#p-eduw").innerHTML = "";
  if (v === "v-activate") {
    $("#a-rules").classList.remove("chk");
    document.querySelectorAll("#a-rules li").forEach(l => l.classList.remove("ok"));
  }
  const m = $("#m-" + v.slice(2));
  if (m && m.innerHTML) m.innerHTML = "";
}
const viewDirty = v => [...document.querySelectorAll(`#${v} input,#${v} select`)].some(x => (x.type === "checkbox" ? x.checked : x.value.trim()));
async function leaveView() {
  const v = VIEWS.find(x => !$("#" + x).classList.contains("hidden"));
  if ((v === "v-activate" || v === "v-apply") && viewDirty(v) && !(await ask("هل تريد الخروج؟ سيُحذف ما كتبته.", "خروج"))) return;
  showView("v-login");
}
function showView(id, num) {
  if (id === "v-apply" && !$("#p-eduw").innerHTML) {
    $("#p-eduw").innerHTML = eduHTML("p");
    bindEdu("p");
  }
  VIEWS.forEach(v => {
    $("#" + v).classList.toggle("hidden", v !== id);
    if (v !== id && v !== "v-login" && !(id === "v-done" && v === "v-status")) wipeView(v);
  });
  $("#auth").classList.toggle("sub", id !== "v-login");
  $("#ah-t").textContent = $("#" + id).dataset.t || "";
  if (id === "v-activate") msg("#m-activate", "");
  if (id === "v-apply") msg("#m-apply", "");
  goStep(id, 0);
  if (num) {
    if (id === "v-activate") $("#a-num").value = num;
    if (id === "v-login") {
      $("#l-num").value = num;
      $("#l-pass").focus();
    }
  }
}
// خطوات التفعيل والانتساب: خطوة واحدة ظاهرة، وكل المكتوب بيضل مكانه
const stepOf = id => [...document.querySelectorAll("#" + id + " .stp")].findIndex(x => !x.classList.contains("hidden"));
function goStep(id, n) {
  const st = [...document.querySelectorAll("#" + id + " .stp")],
    cur = stepOf(id),
    many = st.length > 1;
  st.forEach((x, i) => {
    x.classList.toggle("bk", n < cur);
    x.classList.toggle("hidden", i !== n);
  });
  $("#ah-n").textContent = many ? `خطوة ${n + 1} من ${st.length}` : "";
  $("#ah-s").innerHTML = many ? st.map((_, i) => `<i class="${i <= n ? "on" : ""}"></i>`).join("") : "";
  const m = many && $("#m-" + id.slice(2));
  if (m) st[n].querySelector(".act").before(m);
  window.scrollTo(0, 0);
}
// فحص كل خطوة لحالها: بيرجّع نص الخطأ، أو فاضي إذا كلها تمام
const fv = id => $(id).value.trim();
const STEPCHK = {
  "v-activate": [
    () =>
      !fv("#a-num") || !fv("#a-phone") || !fv("#a-dob") || !fv("#a-nid") ? "أكمل كل الحقول" : !validNid(fv("#a-nid")) ? "تأكد من الرقم الوطني" : "",
  ],
  "v-apply": [
    () =>
      fv("#p-name").split(/\s+/).length < 3 || !fv("#p-phone") || !fv("#p-dob") || !fv("#p-nid")
        ? "أكمل الحقول الإجبارية: الاسم (ثلاثي على الأقل)، الرقم الوطني، الهاتف، تاريخ الميلاد"
        : !validNid(fv("#p-nid"))
          ? "تأكد من الرقم الوطني"
          : "",
    () => readEdu("p").err || (!fv("#p-city") ? "اكتب مكان السكن" : ""),
    () => (!getSkill("p-s1") ? "اختر المهارة الأساسية" : !$("#p-pledge").checked ? "يجب الموافقة على التعهد بصحة المعلومات" : ""),
  ],
};
const chkSteps = (id, upto) => {
  const C = STEPCHK[id];
  for (let i = 0; i < Math.min(C.length, upto + 1); i++) {
    const e = C[i]();
    if (e) {
      if (stepOf(id) !== i) goStep(id, i);
      msg("#m-" + id.slice(2), e);
      return false;
    }
  }
  return true;
};
// بيتأكد إن الرقم مش مفعّل وإن البيانات مطابقة للسجل (بينعمل من الخطوة الأولى، وبينعاد عند التفعيل)
async function actLookup() {
  const num = pad4(fv("#a-num")),
    info = await numInfo(num);
  if (info?.state === "active") {
    msg(
      "#m-activate",
      `حساب <b dir="ltr">#${num}</b> مفعّل مسبقاً. سجّل الدخول، وإذا نسيت كلمة السر راجع أمين السر.${goBtn("v-login", "تسجيل الدخول", num)}`,
    );
    return null;
  }
  const key = await activationKey(num, $("#a-phone").value, $("#a-dob").value, $("#a-nid").value),
    a = await getDoc(doc(db, "activations", key));
  if (!a.exists()) {
    msg(
      "#m-activate",
      info
        ? "البيانات لا تطابق سجل العشيرة لهذا الرقم. تأكد من رقم الهاتف وتاريخ الميلاد والرقم الوطني كما هي في السجل، أو راجع أمين السر."
        : "رقم العضوية غير موجود في سجل العشيرة، أو البيانات غير مطابقة. تأكد من الرقم، أو راجع أمين السر.",
    );
    return null;
  }
  return { num, info, key, a };
}
// عضو مسجّل، قدّم طلباً أو أُضيف مباشرة: رقمه وحالة حسابه والخطوة التالية
async function memberMsg(num) {
  const st = (await numInfo(num))?.state,
    on = st === "active",
    nm = `<br>رقم عضويتك: <b dir="ltr">#${esc(num)}</b><br>`;
  return on
    ? `<div class="msg ok"><span class="badge ok">عضو، وحسابك مفعّل</span><br><span>أنت عضو مسجّل في العشيرة.</span>${nm}<span>ادخل برقم عضويتك وكلمة السر.</span>${goBtn("v-login", "تسجيل الدخول", num)}</div>`
    : `<div class="msg info"><span class="badge wait">${st === "reset" ? "عضو، وحسابك مُعاد تعيينه" : "عضو، وحسابك غير مفعّل"}</span><br><span>أنت عضو مسجّل في العشيرة.</span>${nm}<span>${st === "reset" ? "فعّله من جديد بكلمة سر جديدة." : "فعّل حسابك ببياناتك واختر كلمة سر."}</span>${goBtn("v-activate", "تفعيل حسابي", num)}</div>`;
}
export const doSignOut = async () => {
  if (await ask("تسجيل الخروج من هذا الجهاز؟", "تسجيل الخروج")) {
    history.replaceState(null, "", location.pathname);
    PAGE_CACHE.clear();
    signOut(auth);
  }
};
export const PWR = { len: p => p.length >= 8, up: p => /[A-Z]/.test(p), lo: p => /[a-z]/.test(p), sp: p => /[^A-Za-z0-9]/.test(p) };

// يُستدعى مرة واحدة من main.js بعد تحميل كل الملفات
export function init() {
  document.addEventListener("click", async e => {
    const b = e.target.closest?.("#auth [data-next],#auth [data-prev]");
    if (!b) return;
    const id = b.closest(".vw").id,
      n = stepOf(id),
      m = "#m-" + id.slice(2);
    if (b.hasAttribute("data-prev")) {
      msg(m, "");
      return goStep(id, n - 1);
    }
    if (!chkSteps(id, n)) return;
    if (id === "v-activate") {
      b.disabled = true;
      try {
        if (!(await actLookup())) return;
      } catch (x) {
        return msg(m, "تعذّر الاتصال. تأكد من الإنترنت وحاول مرة أخرى.");
      } finally {
        b.disabled = false;
      }
    }
    if (stepOf(id) !== n || $("#" + id).classList.contains("hidden")) return;
    msg(m, "");
    goStep(id, n + 1);
  });
  document.addEventListener("keydown", e => {
    if (e.key !== "Enter" || e.target.tagName !== "INPUT" || e.target.type === "checkbox") return;
    const s = e.target.closest(".vw .stp");
    if (s) {
      e.preventDefault();
      s.querySelector(".act .btn:not(.ghost)").click();
    }
  });
  // الخطأ بيختفي أول ما يبلّش يعدّل، وبيبيّن لحاله لو كان تحت الشاشة
  ["input", "change"].forEach(t =>
    $("#auth").addEventListener(t, e => {
      const v = e.target.closest(".vw"),
        m = v && $("#m-" + v.id.slice(2));
      if (m && m.innerHTML) m.innerHTML = "";
    }),
  );
  new MutationObserver(ms => {
    const m = ms.map(x => x.target).find(x => x.id?.startsWith("m-") && x.firstChild && x.offsetParent);
    if (m) m.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }).observe($("#auth"), { childList: true, subtree: true });
  $("#ah").insertAdjacentHTML("afterbegin", topo(195, 100, 0.15));
  document.addEventListener("click", e => {
    const b = e.target.closest?.("#auth [data-go]");
    if (b) b.classList.contains("ahk") ? leaveView() : showView(b.dataset.go, b.dataset.num);
  });
  document.addEventListener(
    "click",
    e => {
      const b = e.target.closest?.("[data-copy]");
      if (b) {
        e.preventDefault();
        e.stopPropagation();
        copyText(b.dataset.copy, "تم نسخ رقم العضوية");
      }
    },
    true,
  );
  $("#l-pass").addEventListener("keydown", e => {
    if (e.key === "Enter") $("#b-login").click();
  });
  $("#l-num").addEventListener("keydown", e => {
    if (e.key === "Enter") $("#l-pass").focus();
  });
  $("#b-login").onclick = async () => {
    const num = pad4($("#l-num").value),
      pass = $("#l-pass").value;
    if (!$("#l-num").value || !pass) return msg("#m-login", "أدخل رقم العضوية وكلمة السر");
    $("#b-login").disabled = true;
    const info = await numInfo(num);
    const done = () => {
      $("#b-login").disabled = false;
    };
    if (info?.state === "new") {
      done();
      return msg(
        "#m-login",
        `حسابك رقم <b dir="ltr">#${num}</b> غير مفعّل بعد. فعّله أول مرة ببياناتك، ثم ادخل بكلمة السر التي اخترتها.${goBtn("v-activate", "تفعيل حسابي", num)}`,
      );
    }
    if (info?.state === "reset") {
      done();
      return msg(
        "#m-login",
        `تمت إعادة تعيين حسابك من أمين السر. فعّله من جديد واختر كلمة سر جديدة.${goBtn("v-activate", "تفعيل حسابي من جديد", num)}`,
      );
    }
    try {
      await signInWithEmailAndPassword(auth, emailFor(num, info?.gen || 0), pass);
      msg("#m-login", "");
    } catch (e) {
      if (e.code === "auth/too-many-requests") msg("#m-login", "محاولات خاطئة كثيرة. انتظر قليلاً وحاول مرة أخرى.");
      else if (e.code === "auth/network-request-failed") msg("#m-login", "لا يوجد اتصال بالإنترنت.");
      else if (info) msg("#m-login", "كلمة السر غير صحيحة. إذا نسيتها اضغط «نسيت كلمة السر؟».");
      else msg("#m-login", "رقم العضوية غير موجود أو كلمة السر غير صحيحة. إذا كانت أول مرة، فعّل حسابك أولاً.");
    }
    done();
  };
  $("#b-activate").onclick = async () => {
    if (!chkSteps("v-activate", 0)) return;
    const p1 = $("#a-pass").value,
      p2 = $("#a-pass2").value;
    if (!pwOk(p1)) {
      $("#a-rules").classList.add("chk");
      return msg("#m-activate", "كلمة السر لا تحقق الشروط المطلوبة");
    }
    if (p1 !== p2) return msg("#m-activate", "كلمتا السر غير متطابقتين");
    $("#b-activate").disabled = true;
    try {
      const L = await actLookup();
      if (!L) {
        $("#b-activate").disabled = false;
        return;
      }
      const { num, info, key, a } = L;
      S.activating = true;
      const cred = await createUserWithEmailAndPassword(auth, emailFor(num, info?.gen || 0), p1);
      const u = { memberNumber: num, name: a.data().name || "", roles: info?.keepRoles || [], key, createdAt: serverTimestamp() };
      if (info?.keepRaht) u.followRaht = info.keepRaht;
      await setDoc(doc(db, "users", cred.user.uid), u);
      try {
        await setDoc(doc(db, "numbers", num), { state: "active", at: serverTimestamp() }, { merge: true });
      } catch (e) {}
      markNew(num, info?.gen > 0);
      location.reload();
    } catch (e) {
      $("#b-activate").disabled = false;
      S.activating = false;
      if (e.code === "auth/email-already-in-use")
        msg("#m-activate", "هذا الحساب مفعّل مسبقاً. سجّل الدخول، أو اطلب من أمين السر إعادة تعيين كلمة السر.");
      else msg("#m-activate", "تعذّر التفعيل: " + esc(e.message));
    }
  };
  document.addEventListener("change", e => {
    const sel = e.target.closest?.("select[data-skill]");
    if (!sel) return;
    const o = document.getElementById(sel.id + "-o");
    o.classList.toggle("hidden", sel.value !== "أخرى");
    if (sel.value === "أخرى") o.focus();
  });
  $("#p-s1-box").innerHTML = skillField("p-s1");
  $("#p-s2-box").innerHTML = skillField("p-s2", "", false);
  $("#b-apply").onclick = async () => {
    if (!chkSteps("v-apply", 2)) return;
    const v = fv,
      ed = readEdu("p");
    $("#b-apply").disabled = true;
    try {
      const sk = await statusKey(v("#p-nid"), v("#p-dob"));
      const prev = await getDoc(doc(db, "applicationStatus", sk));
      if (prev.exists() && ["pending", "interview", "waitlist"].includes(prev.data().status)) {
        $("#b-apply").disabled = false;
        return msg("#m-apply", "لديك طلب انتساب مُرسل وهو قيد المراجعة. تابعه من «متابعة طلبي».", true);
      }
      if (prev.exists() && prev.data().status === "approved") {
        $("#b-apply").disabled = false;
        return ($("#m-apply").innerHTML = await memberMsg(prev.data().number));
      }
      await addDoc(collection(db, "applications"), {
        name: v("#p-name").slice(0, 79),
        phone: v("#p-phone").slice(0, 20),
        dob: v("#p-dob"),
        nationalId: normNid(v("#p-nid")),
        eduStatus: ed.eduStatus,
        university: String(ed.university || "").slice(0, 80),
        major: String(ed.major || "").slice(0, 80),
        studyYear: ed.studyYear,
        job: String(ed.job || "").slice(0, 80),
        city: v("#p-city").slice(0, 80),
        skill1: getSkill("p-s1").slice(0, 40),
        skill2: getSkill("p-s2").slice(0, 40),
        statusKey: sk,
        status: "pending",
        createdAt: serverTimestamp(),
      });
      await setDoc(doc(db, "applicationStatus", sk), { status: "pending", at: serverTimestamp() });
      $("#s-nid").value = v("#p-nid");
      $("#s-dob").value = v("#p-dob"); // جاهزة لزر «متابعة طلبي»
      $("#b-apply").disabled = false;
      msg("#m-apply", "");
      showView("v-done");
    } catch (e) {
      $("#b-apply").disabled = false;
      msg("#m-apply", "تعذّر الإرسال: " + esc(e.message));
    }
  };
  $("#b-track").onclick = () => {
    showView("v-status");
    $("#b-status").click();
  };
  $("#b-status").onclick = async () => {
    const nid = $("#s-nid").value,
      dob = $("#s-dob").value;
    if (!nid || !dob) return msg("#m-status", "أدخل الرقم الوطني وتاريخ الميلاد");
    if (!validNid(nid)) return msg("#m-status", "تأكد من الرقم الوطني");
    $("#b-status").disabled = true;
    try {
      const s = await getDoc(doc(db, "applicationStatus", await statusKey(nid, dob)));
      if (!s.exists())
        return msg(
          "#m-status",
          `لا يوجد طلب ولا عضوية بهذه البيانات. تأكد من الرقم الوطني وتاريخ الميلاد.${goBtn("v-apply", "تقديم طلب انتساب")}`,
        );
      const d = s.data();
      if (d.status === "pending")
        return ($("#m-status").innerHTML =
          '<div class="msg info"><span class="badge wait">قيد المراجعة</span><br>طلبك وصل وهو <b>قيد المراجعة</b> عند أمين السر. سيظهر هنا فور اعتماده.</div>');
      if (d.status === "interview" || d.status === "waitlist") {
        const w = d.status === "waitlist",
          step = (k, t, s) => `<li class="${k}"><b>${t}</b><small>${s}</small></li>`,
          L = n => `<span dir="ltr">${esc(n)}</span>`;
        return ($("#m-status").innerHTML = `<div class="msg info trk"><span class="badge wait">${w ? "قائمة الانتظار" : "المقابلة"}</span><ul class="ivtl">${step("d", "وصل الطلب", "راجعه أمين السر")}${
          w
            ? step("d", "المقابلة", "تمّت") + step("n", "قائمة الانتظار", "سنتواصل معك حين يتوفر مكان")
            : step("n", "المقابلة", `<span>${dayName(d.date)}</span> ${L(d.date.split("-").map(Number).reverse().join("/"))} · <span data-notr>${t12(d.start)}</span><br><span data-notr>${esc(d.place)}</span>`) + step("", "القرار", "سيظهر هنا بعد المقابلة")
        }</ul></div>${w ? "" : calBtn({ id: "interview", date: d.date, start: d.start, title: "مقابلة الانتساب", place: d.place })}`);
      }
      if (d.status === "rejected") return msg("#m-status", "نعتذر، لم يُقبل الطلب حالياً. للتفاصيل تواصل مع أمين السر.");
      $("#m-status").innerHTML = await memberMsg(d.number);
    } catch (e) {
      msg("#m-status", "تعذّر الاتصال. تأكد من الإنترنت وحاول مرة أخرى.");
    } finally {
      $("#b-status").disabled = false;
    }
  };
  bindRules("#a-pass", "#a-rules");
}
