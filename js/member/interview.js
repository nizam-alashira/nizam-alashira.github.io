// مقابلة الانتساب عند اللجنة: بطاقة «بطاقتي»، والإجابات، والتقييم، والقرار
import { arrayRemove, arrayUnion, collection as _collection, doc as _doc, getDoc as _getDoc, getDocs as _getDocs, onSnapshot, serverTimestamp, updateDoc as _updateDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { ask, toast } from "../core/dialogs.js";
import { audit, db, doc, updateDoc, writeBatch } from "../core/firebase.js";
import { ICONS } from "../core/icons.js";
import { go } from "../core/navigation.js";
import { S, has } from "../core/state.js";
import { $, dayName, esc, t12 } from "../core/utils.js";
import { evalPdf, sumPdf } from "../shared/interview-pdf.js";
import { IV_C, IV_K, IV_N, IV_Q, IV_R, IV_S, avgOf, dayGap, dmy, ivAllIn, ivDecided, myInterviews, n1, sumOf } from "../shared/interviews.js";
import { exportPdf } from "../shared/pdf.js";

const me = () => S.profile.memberNumber,
  ltr = t => `<span dir="ltr">${esc(t)}</span>`,
  nm = (v, n) => `<span data-notr>${esc(v.names[n] || "#" + n)}</span>`;
export const ivMeta = l => `<div class="ivm">${l.filter(Boolean).map(([k, t]) => `<span>${ICONS[k]}<span>${t}</span></span>`).join("")}</div>`;
const store = {
  get: k => {
    try {
      return JSON.parse(localStorage.getItem(k) || "null");
    } catch (e) {
      return null;
    }
  },
  set: (k, v) => {
    try {
      v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v));
    } catch (e) {}
  },
};

// «بطاقتي»: مقابلاتك المفتوحة، وما المطلوب منك فيها
export async function renderIvCard() {
  const box = $("#iv-card");
  if (!box) return;
  let l = [];
  try {
    l = await myInterviews();
  } catch (e) {}
  l = l.filter(v => !ivDecided(v));
  if (!box.isConnected) return;
  box.innerHTML = l
    .map(v => {
      const n = dayGap(v.date),
        mine = v.done.includes(me()),
        need = !mine ? (n > 0 ? "" : "بانتظار تقييمك") : !ivAllIn(v) ? "سلّمت تقييمك" : v.dec ? (v.dec.ok.includes(me()) ? "وافقت على القرار" : "بانتظار موافقتك على القرار") : "بانتظار قرار اللجنة";
      return `<div class="card ivc"><div class="between"><h3>لديك مقابلة انتساب</h3><span class="badge ${n === 0 ? "no" : n > 0 ? "wait" : ""}">${n === 0 ? "اليوم" : n === 1 ? "غداً" : esc(dmy(v.date))}</span></div>
      <p class="ivn" data-notr>${esc(v.name)}</p>${ivMeta([
        ["cal", `<span>${dayName(v.date)}</span> ${ltr(dmy(v.date))}`],
        ["clock", `<span data-notr>${t12(v.start)}</span>`],
        ["pin", `<span data-notr>${esc(v.place)}</span>`],
        v.scribe === me() && ["edit", "أنت الكاتب"],
      ])}${need ? `<p class="ivneed">${need}</p>` : ""}<button class="btn block" data-iv="${esc(v.id)}">فتح المقابلة</button></div>`;
    })
    .join("");
  box.querySelectorAll("[data-iv]").forEach(b => (b.onclick = () => go("clan", "iv_" + b.dataset.iv)));
}

export async function viewInterview(sub) {
  const id = sub.slice(3),
    hash = location.hash,
    ref = _doc(db, "interviews", id),
    sec = has("secretary");
  $("#h-title").textContent = "مقابلة انتساب";
  const gone = () => ($("#main").innerHTML = '<p class="empty">هذه المقابلة غير متاحة. ربما أُغلق الطلب أو تغيّرت اللجنة.</p>');
  let v = null,
    evals = {},
    root = null,
    tab = S.ivTab?.id === id ? S.ivTab.tab : "", // تبقى الصفحة على القسم نفسه بعد أي تحديث
    saving = 0,
    dirty = false;
  const on = () => v.open.includes(me()),
    sent = () => v.done.includes(me()),
    scribe = () => on() && v.scribe === me() && !v.dec;
  // ما كتبه الكاتب يُحفظ على الجهاز أيضاً حتى يصل، فلا يضيع بانقطاع الإنترنت
  const AK = "nz_iva_" + id,
    MK = `nz_ive_${id}_${me()}`;
  let ans = null;
  const loadEvals = async () => {
    if (on() && !sent()) {
      const d = await _getDoc(_doc(db, "interviews", id, "evals", me())).catch(() => null);
      evals = d?.exists() ? { [me()]: d.data() } : {};
      return;
    }
    const s = await _getDocs(_collection(db, "interviews", id, "evals"));
    evals = Object.fromEntries(s.docs.filter(d => d.data().sub && v.panel.includes(d.id)).map(d => [d.id, d.data()]));
  };
  const flush = async () => {
    clearTimeout(saving);
    if (!dirty) return;
    dirty = false;
    const st = $("#iv-st");
    if (st) st.textContent = "يُحفظ…";
    try {
      await _updateDoc(ref, { ans });
      if (!dirty) store.set(AK, null);
      if ($("#iv-st")) $("#iv-st").textContent = "حُفظ";
    } catch (e) {
      dirty = true;
      if ($("#iv-st")) $("#iv-st").textContent = "لم يُحفظ بعد. تأكد من الإنترنت";
      saving = setTimeout(flush, 5000);
    }
  };

  const ansHTML = () => {
    let k = 0;
    const w = scribe();
    return `${
      w
        ? '<div class="card ivtip"><p>رحّب به وعرّفه بالعشيرة أولاً (3 دقائق). اكتب الإجابات باختصار، ولا يلزم أن تكتب في كل سؤال.</p><span class="muted" id="iv-st" role="status">يُحفظ وحده</span></div>'
        : `<p class="muted ivsc">${on() ? "الكاتب" : "كتب الإجابات"}: ${nm(v, v.scribe)}</p>`
    }${IV_Q.map(
      ([t, m, l]) =>
        `<div class="card"><div class="between"><h3>${t}</h3>${on() ? `<span class="muted">${m} دقائق</span>` : ""}</div>${l
          .map(q => {
            const i = k++;
            return `<div class="ivq"><label ${w ? `for="iq-${i}"` : ""}><i>${i + 1}</i><span>${q}</span></label>${w ? `<textarea id="iq-${i}" data-q="${i}" rows="2" maxlength="600" placeholder="اختياري">${esc(ans[i])}</textarea>` : v.ans[i] ? `<p data-notr>${esc(v.ans[i])}</p>` : '<p class="muted">—</p>'}</div>`;
          })
          .join("")}</div>`,
    ).join("")}`;
  };
  const evHTML = (e, ro) =>
    `<div class="card"><h3>التقييم</h3>${ro ? "" : '<p class="muted ivh">1 ضعيف، 2 مقبول، 3 جيد، 4 جيد جداً، 5 ممتاز. قلة الخبرة الكشفية لا تنقص العلامة.</p>'}${IV_C.map(
      ([t, d], i) =>
        `<div class="ivr"><b>${t}</b><small>${d}</small><div class="ivs" role="radiogroup" aria-label="${t}">${[1, 2, 3, 4, 5].map(n => `<button role="radio" aria-checked="${e.m[i] === n}" data-c="${i}" data-n="${n}" ${ro ? "disabled" : ""}>${n}</button>`).join("")}</div></div>`,
    ).join("")}<div class="ivt"><span>المجموع</span><b dir="ltr" id="iv-sum">${sumOf(e.m)} / 25</b></div></div>
    <div class="card"><h3>التوصية</h3>${
      ro
        ? `<p><span class="badge ${IV_K[e.rec]}">${IV_R[e.rec]}</span></p>${[["سبب التوصية", e.why], ["أبرز نقاط القوة", e.plus], ["نقاط تحتاج متابعة", e.minus]].map(([k, t]) => (t ? `<div class="ivq"><label>${k}</label><p data-notr>${esc(t)}</p></div>` : "")).join("")}`
        : `<div class="ivrec" role="radiogroup" aria-label="التوصية">${Object.entries(IV_R).map(([k, t]) => `<button role="radio" aria-checked="${e.rec === k}" data-rec="${k}">${t}</button>`).join("")}</div>
    <label for="ie-why">سبب التوصية</label><textarea id="ie-why" data-f="why" rows="2" maxlength="600">${esc(e.why)}</textarea>
    <label for="ie-plus">أبرز نقاط القوة <span class="opt">(اختياري)</span></label><textarea id="ie-plus" data-f="plus" rows="1" maxlength="600">${esc(e.plus)}</textarea>
    <label for="ie-minus">نقاط تحتاج متابعة <span class="opt">(اختياري)</span></label><textarea id="ie-minus" data-f="minus" rows="1" maxlength="600">${esc(e.minus)}</textarea>`
    }</div>${ro ? '<p class="empty ivend">سلّمت تقييمك. إذا أردت تعديله فاطلب من أمين السر أن يعيده إليك.</p>' : '<button class="btn block" id="ie-go">تسليم التقييم</button><p class="muted ivend">بعد التسليم لا يتغيّر، وترى تقييم الباقين.</p>'}`;
  const decHTML = () => {
    const got = v.panel.filter(n => evals[n]),
      all = ivAllIn(v) && got.length === v.panel.length,
      fin = ivDecided(v);
    if (on() && !sent())
      return `<div class="card"><h3>قرار اللجنة</h3><p>سلّم تقييمك أولاً لترى تقييم الباقين.</p><p class="muted">سلّم <b>${v.done.length}</b> من <b>${v.panel.length}</b></p></div>`;
    const E = got.map(n => evals[n]);
    const pdf = n => `<button class="btn ghost ivp" data-pdf="${esc(n)}" aria-label="تصدير PDF">${ICONS.report}<span>PDF</span></button>`;
    return `${
      E.length
        ? `<div class="card"><div class="ivt top"><span>${all ? "معدل اللجنة" : "المعدل حتى الآن"}</span><b dir="ltr">${n1(avgOf(E))} / 25</b></div>${IV_C.map(([t], i) => {
            const a = E.reduce((s, e) => s + e.m[i], 0) / E.length;
            return `<div class="ivb"><span>${t}</span><b>${n1(a)}</b><u><i style="width:${a * 20}%"></i></u></div>`;
          }).join("")}</div>`
        : ""
    }<div class="card"><h3>تقييم اللجنة</h3>${v.panel
      .map(n => {
        const e = evals[n];
        return `<div class="ivv"><div class="between"><b>${nm(v, n)}</b>${e ? `<span class="ivw"><b dir="ltr">${sumOf(e.m)} / 25</b><span class="badge ${IV_K[e.rec]}">${IV_S[e.rec]}</span></span>` : '<span class="badge">لم يسلّم بعد</span>'}</div>${
          e
            ? `<p data-notr>${esc(e.why)}</p>${e.plus ? `<p class="muted"><span>نقاط القوة</span>: <span data-notr>${esc(e.plus)}</span></p>` : ""}${e.minus ? `<p class="muted"><span>تحتاج متابعة</span>: <span data-notr>${esc(e.minus)}</span></p>` : ""}<div class="ivx">${pdf(n)}${sec && v.state === "open" && !v.dec ? `<button class="btn ghost ivp" data-back="${esc(n)}">إعادة للتعديل</button>` : ""}</div>`
            : ""
        }</div>`;
      })
      .join("")}</div>
    ${all ? `<div class="card"><h3>قرار اللجنة</h3>${v.dec ? decided(fin) : on() ? choose() : '<p class="muted">سلّم الجميع. بانتظار أن تسجّل اللجنة قرارها.</p>'}</div><button class="btn block ghost" id="iv-pdf">${ICONS.report.replace("<svg", '<svg class="ico"')} تصدير ملخص اللجنة PDF</button>` : ""}
    ${sec && fin && v.state === "open" ? '<button class="btn block" id="iv-next" style="margin-top:10px">إكمال الطلب</button>' : ""}`;
  };
  const choose = () =>
    `<p class="muted ivh">بعد نقاشكم، يسجّل أحدكم القرار ثم يوافق عليه الباقون.</p><div class="ivrec" role="radiogroup" aria-label="قرار اللجنة">${Object.entries(IV_R)
      .map(([k, t]) => `<button role="radio" aria-checked="false" data-dec="${k}">${t}</button>`)
      .join("")}</div><label for="iv-note">ملاحظة <span class="opt">(اختياري)</span></label><textarea id="iv-note" rows="1" maxlength="300"></textarea><button class="btn block" id="iv-dec" disabled>تسجيل القرار</button>`;
  const decided = fin =>
    `<p><span class="badge ${IV_K[v.dec.v]}">${IV_R[v.dec.v]}</span></p>${v.dec.note ? `<p data-notr>${esc(v.dec.note)}</p>` : ""}<ul class="ivok">${v.panel
      .map(n => {
        const y = v.dec.ok.includes(n);
        return `<li class="${y ? "y" : ""}">${y ? ICONS.check : ICONS.clock}${nm(v, n)}<small>${n === v.dec.by ? "سجّل القرار" : y ? "وافق" : "بانتظار موافقته"}</small></li>`;
      })
      .join("")}</ul>${
      fin
        ? v.state === "open"
          ? `<p class="muted">القرار نهائي. ${sec ? "أكمل الطلب من الزر في الأسفل." : "يكمل أمين السر الطلب ويبلّغ المتقدم."}</p>`
          : ""
        : on()
          ? `${v.dec.ok.includes(me()) ? "" : '<button class="btn block" id="iv-ok">أوافق على القرار</button>'}<button class="btn block ghost" id="iv-re" style="margin-top:10px">تغيير القرار</button>`
          : ""
    }`;

  const draft = () => {
    const d = store.get(MK) || evals[me()] || {};
    return { m: Array.from({ length: 5 }, (_, i) => +d.m?.[i] || 0), rec: d.rec || "", why: d.why || "", plus: d.plus || "", minus: d.minus || "" };
  };
  const busy = async (b, f) => {
    if (b) b.disabled = true;
    try {
      await f();
    } catch (e) {
      toast("تعذّر الحفظ. تأكد من الإنترنت وحاول مرة أخرى");
      if (b?.isConnected) b.disabled = false;
    }
  };
  const bind = {
    ans(b) {
      if (!scribe()) return;
      b.querySelectorAll("[data-q]").forEach(t => {
        const fit = () => ((t.style.height = "auto"), (t.style.height = t.scrollHeight + 2 + "px"));
        fit();
        t.oninput = () => {
          fit();
          ans[+t.dataset.q] = t.value;
          dirty = true;
          store.set(AK, ans);
          clearTimeout(saving);
          saving = setTimeout(flush, 900);
        };
        t.onblur = flush;
      });
    },
    mine(b) {
      if (sent()) return;
      const e = draft(),
        keep = () => store.set(MK, e);
      b.querySelectorAll("[data-n]").forEach(
        x =>
          (x.onclick = () => {
            e.m[+x.dataset.c] = +x.dataset.n;
            x.parentNode.querySelectorAll("button").forEach(y => y.setAttribute("aria-checked", y === x));
            $("#iv-sum").textContent = `${sumOf(e.m)} / 25`;
            keep();
          }),
      );
      b.querySelectorAll("[data-rec]").forEach(
        x =>
          (x.onclick = () => {
            e.rec = x.dataset.rec;
            b.querySelectorAll("[data-rec]").forEach(y => y.setAttribute("aria-checked", y === x));
            keep();
          }),
      );
      b.querySelectorAll("[data-f]").forEach(x => (x.oninput = () => ((e[x.dataset.f] = x.value), keep())));
      $("#ie-go").onclick = async ev => {
        const miss = e.m.findIndex(n => !n);
        if (miss >= 0) return toast(`اختر علامة ${IV_C[miss][0]}`);
        if (!e.rec) return toast("اختر التوصية");
        if (!e.why.trim()) return toast("اكتب سبب التوصية");
        if (!(await ask("تسليم التقييم؟ لا يمكنك تعديله بعد التسليم.", "تسليم"))) return;
        await busy(ev.target, async () => {
          tab = "dec"; // يفتح القرار مع وصول التسليم
          const w = writeBatch(db);
          w.set(doc(db, "interviews", id, "evals", me()), { m: e.m, rec: e.rec, why: e.why.trim(), plus: e.plus.trim(), minus: e.minus.trim(), sub: true, at: serverTimestamp() });
          w.update(doc(db, "interviews", id), { done: arrayUnion(me()) });
          await w.commit().catch(x => {
            tab = "mine";
            throw x;
          });
          store.set(MK, null);
          toast("سُلّم التقييم", true);
        });
      };
    },
    dec(b) {
      let pick = "";
      b.querySelectorAll("[data-dec]").forEach(
        x =>
          (x.onclick = () => {
            pick = x.dataset.dec;
            b.querySelectorAll("[data-dec]").forEach(y => y.setAttribute("aria-checked", y === x));
            $("#iv-dec").disabled = false;
          }),
      );
      const set = (q, f) => $(q) && ($(q).onclick = f);
      const R = () => doc(db, "interviews", id);
      set("#iv-dec", ev => busy(ev.target, () => updateDoc(R(), { dec: { v: pick, by: me(), ok: [me()], note: $("#iv-note").value.trim() } })));
      set("#iv-ok", ev => busy(ev.target, () => updateDoc(R(), { "dec.ok": arrayUnion(me()) })));
      set("#iv-re", () => {
        const c = $("#iv-re").closest(".card");
        c.innerHTML = `<h3>تغيير القرار</h3>${choose()}`;
        bind.dec(b);
      });
      set("#iv-next", () => go("lead", "apps"));
      set("#iv-pdf", ev => exportPdf(ev.currentTarget, `ملخص مقابلة - ${v.name}`, () => sumPdf(v, evals)));
      b.querySelectorAll("[data-pdf]").forEach(x => (x.onclick = () => exportPdf(x, `تقييم مقابلة - ${v.name} - ${v.names[x.dataset.pdf]}`, () => evalPdf(v, x.dataset.pdf, evals[x.dataset.pdf]))));
      b.querySelectorAll("[data-back]").forEach(
        x =>
          (x.onclick = async () => {
            const n = x.dataset.back;
            if (!(await ask(`إعادة التقييم إلى ${v.names[n]} ليعدّله؟`, "إعادة"))) return;
            await busy(x, async () => {
              const w = writeBatch(db);
              w.update(doc(db, "interviews", id, "evals", n), { sub: false });
              w.update(R(), { done: arrayRemove(n) });
              await w.commit();
              audit("إعادة تقييم مقابلة", `طلب رقم ${v.no}: ${v.names[n]}`);
            });
          }),
      );
    },
  };
  const draw = () => {
    const b = $("#iv-b");
    if (!b) return;
    S.ivTab = { id, tab };
    root.querySelectorAll("[data-t]").forEach(x => x.classList.toggle("on", x.dataset.t === tab));
    b.innerHTML = tab === "ans" ? ansHTML() : tab === "mine" ? evHTML(sent() ? evals[me()] || draft() : draft(), sent()) : decHTML();
    bind[tab](b);
  };
  const shell = () => {
    const T = on() ? [["ans", "الإجابات"], ["mine", "تقييمي"], ["dec", "القرار"]] : [["dec", "القرار"], ["ans", "الإجابات"]];
    if (!T.some(([k]) => k === tab)) tab = !on() || sent() ? "dec" : v.scribe === me() ? "ans" : "mine";
    $("#main").innerHTML = `<div class="ivw0"><div class="card"><h3 data-notr>${esc(v.name)}</h3>${ivMeta([
      v.age && ["user", `<span>${v.age}</span> <span>سنة</span>`],
      ["apps", `<span>طلب رقم</span> <span>${v.no}</span>`],
      ["cal", `${ltr(dmy(v.date))} · <span data-notr>${t12(v.start)}</span>`],
      ["pin", `<span data-notr>${esc(v.place)}</span>`],
    ])}${v.edu ? `<p class="muted">${esc(v.edu)}</p>` : ""}${v.skills ? `<p class="muted"><span>المهارات</span>: ${esc(v.skills)}</p>` : ""}<div class="seg ivtabs" style="grid-template-columns:repeat(${T.length},1fr)">${T.map(([k, t]) => `<button data-t="${k}">${t}</button>`).join("")}</div></div><div id="iv-b"></div></div>`;
    root = $("#main");
    root.querySelectorAll("[data-t]").forEach(
      x =>
        (x.onclick = () => {
          flush();
          tab = x.dataset.t;
          draw();
        }),
    );
    draw();
  };
  // تحديث حي: يرى كل مقيّم الإجابات ومن سلّم والقرار فور حدوثها
  await new Promise(res => {
    let q = Promise.resolve();
    const stop = onSnapshot(
      ref,
      d => {
        q = q
          .then(async () => {
            if (location.hash !== hash || (root && !root.isConnected)) {
              stop();
              return res();
            }
            if (!d.exists()) {
              stop();
              gone();
              return res();
            }
            const was = v,
              wasOn = was && on();
            v = { ans: Array(IV_N).fill(""), ...d.data(), id };
            ans ||= store.get(AK) || [...v.ans];
            const moved = !was || JSON.stringify([was.done, was.dec, was.state, was.scribe]) !== JSON.stringify([v.done, v.dec, v.state, v.scribe]);
            if (moved) await loadEvals();
            if (location.hash !== hash) return res();
            if (!was || wasOn !== on() || was.scribe !== v.scribe || JSON.stringify([was.date, was.start, was.place]) !== JSON.stringify([v.date, v.start, v.place])) shell();
            else if (tab === "ans" ? !scribe() || was.dec !== v.dec && moved : moved && !(tab === "mine" && !sent() && !was.done.includes(me()))) draw();
            res();
          })
          .catch(() => {
            if (!root) gone();
            res();
          });
      },
      () => {
        gone();
        res();
      },
    );
  });
}
