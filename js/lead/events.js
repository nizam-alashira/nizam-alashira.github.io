// اللقاءات والأنشطة: الإضافة وصفحة الموعد
import { doc as _doc, getDoc as _getDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { INACTIVE, MONTHS, RSVP } from "../core/constants.js";
import { ask, editSheet, toast } from "../core/dialogs.js";
import { addDoc, audit, collection, db, deleteDoc, doc, getDocs, setDoc, updateDoc, writeBatch } from "../core/firebase.js";
import { ICONS } from "../core/icons.js";
import { TITLES } from "../core/navigation.js";
import { MT, MTYPES, OFF, S, activeYear, has, monthKey, typesFor, viewYear, yearPick } from "../core/state.js";
import { $, dayName, dayTile, esc, fmtDay, fmtMoney, isoLocal, today } from "../core/utils.js";
import { allMembers, meetingsOf } from "../shared/data.js";
import {
  SEATLOG,
  UNREG,
  evCap,
  evErr,
  evKind,
  evLeft,
  evOver,
  evPos,
  evRegOpen,
  evShareText,
  evStarted,
  evTimes,
  evWait,
  freshEv,
  logHTML,
  mtName,
  okEvMonth,
  regMember,
  rid,
  sendReply,
} from "../shared/events.js";
import { fl, flTitle } from "../shared/foulard.js";
import { waPhone } from "../shared/whatsapp.js";
import { LEAD } from "./registry.js";

Object.assign(LEAD, {
  async meetings() {
    const canAtt = has("attendance"),
      can = canAtt || has("training"),
      canType = has("admin"),
      yr = viewYear(),
      T = MT(),
      L = await meetingsOf(yr);
    const mainOf = m => L.find(d => d.id === monthKey(m, yr)),
      free = T.map((t, i) => i + 1).filter(m => !OFF(T[m - 1]) && !mainOf(m));
    const row =
      d => `<button class="it rowbtn mtr" data-op="${esc(d.id)}">${dayTile(d.date)}<div class="grow"><b ${d.title ? "data-notr" : ""}>${esc(mtName(d))}</b><small class="muted"><span>${esc(evKind(d))}</span> · <span>${esc(dayName(d.date))}</span>${d.start ? ` · <span dir="ltr">${esc(d.start)}</span>` : ""}</small>
    ${d.extra || d.reg ? `<div class="mtb">${d.reg ? `<span class="badge ${evLeft(d) === 0 ? "wait" : "ok"}">${+d.seats ? `${Math.min(+d.seats, (d.q || []).length)} من ${+d.seats} مقعد` : `${(d.q || []).length} مسجّل`}</span>${evWait(d) ? `<span class="badge wait">احتياط ${evWait(d)}</span>` : ""}` : ""}${d.extra ? '<span class="rk rk-x" style="margin:0">إضافي · لا يُحتسب</span>' : ""}</div>` : ""}</div>${ICONS.chev}</button>`;
    const up = L.filter(d => !evOver(d)),
      past = L.filter(evOver).reverse();
    $("#main").innerHTML = `${yearPick()}
  ${can ? `<button class="btn block" id="mt-new" style="margin-bottom:14px">${ICONS.plus ? ICONS.plus.replace("<svg", '<svg class="ico"') : ""} إضافة موعد</button><div id="mt-form"></div>` : ""}
  ${up.length ? `<p class="grp">القادمة</p><div class="card list">${up.map(row).join("")}</div>` : ""}${past.length ? `<p class="grp">السابقة</p><div class="card list">${past.map(row).join("")}</div>` : ""}
  ${L.length ? "" : `<p class="empty">لا توجد مواعيد مضافة لسنة ${yr}.</p>`}
  ${
    canType
      ? `<div class="card"><details class="more" style="margin:0;border:0;padding:0"><summary>نوع كل شهر</summary><p class="muted" style="margin:0 0 10px;font-size:13px">إذا أُلغيت فعالية شهر أو تحوّل لقاء إلى نشاط، غيّره من هنا. الشهر الملغى لا يُحتسب في الالتزام.</p>
    <div class="mtgrid">${MONTHS.map((x, i) => `<label class="mtc"><span>${x}</span><select data-mtt="${i}" aria-label="نوع ${x}">${MTYPES.map(t => `<option ${T[i] === t ? "selected" : ""}>${t}</option>`).join("")}</select></label>`).join("")}</div></details></div>`
      : ""
  }`;
    $("#main")
      .querySelectorAll("[data-op]")
      .forEach(b => (b.onclick = () => LEAD.eventOpen(b.dataset.op)));
    $("#main")
      .querySelectorAll("[data-mtt]")
      .forEach(
        sel =>
          (sel.onchange = async () => {
            const i = +sel.dataset.mtt,
              old = T[i],
              nt = sel.value,
              d = mainOf(i + 1);
            if (
              OFF(nt) &&
              d &&
              !(await ask(
                `${MONTHS[i]} فيه لقاء محدد بتاريخ ${d.date}. إذا أصبح «${nt}» لن يُحتسب في الالتزام (تبقى السجلات محفوظة). هل تتابع؟`,
                `تحويله لـ ${nt}`,
              ))
            ) {
              sel.value = old;
              return;
            }
            const arr = [...typesFor(yr)];
            arr[i] = nt;
            try {
              const mt = { ...(S.settings.monthTypesByYear || {}), [yr]: arr };
              await setDoc(doc(db, "settings", "main"), { monthTypesByYear: mt }, { merge: true });
              if (d && !OFF(nt)) await updateDoc(doc(db, "attendance", d.id), { type: nt });
              S.settings.monthTypesByYear = mt;
              toast(`${MONTHS[i]} أصبح: ${nt}`);
              LEAD.meetings();
            } catch (e) {
              sel.value = old;
              toast("تعذّر الحفظ: " + e.message);
            }
          }),
      );
    if (can)
      $("#mt-new").onclick = () => {
        const f = $("#mt-form");
        if (f.innerHTML) {
          f.innerHTML = "";
          return;
        }
        LEAD.eventForm(f, { yr, T, free, canAtt });
      };
  },
  eventForm(box, { yr, T, free, canAtt }) {
    let kind = free.length ? "m" : "x",
      ty = "لقاء",
      reg = !canAtt,
      touched = false;
    box.innerHTML = `<div class="card"><h3>موعد جديد</h3><div class="seg two" data-g="kind"><button data-k="m">أساسي</button><button data-k="x">إضافي</button></div><p class="muted" id="ef-h" style="margin:8px 0 0;font-size:13px"></p>
    <div id="ef-mw"><label for="ef-m">الشهر</label><select id="ef-m">${free.map(m => `<option value="${m}">${MONTHS[m - 1]} – ${T[m - 1]}</option>`).join("")}</select></div>
    <div id="ef-yw" style="margin-top:12px"><div class="seg two" data-g="ty"><button data-k="لقاء">لقاء</button><button data-k="نشاط">نشاط</button></div></div>
    <label for="ef-t"><span>اسم الموعد</span> <span class="req" id="ef-rq">*</span><span class="opt" id="ef-op">(اختياري)</span></label><input id="ef-t" maxlength="60" placeholder="مثال: إفطار رمضاني">
    <label for="ef-d">التاريخ</label><input id="ef-d" type="date">
    <div class="row"><div><label for="ef-s">البداية</label><input id="ef-s" type="time" value="${esc(S.settings.defaultStart)}"></div><div><label for="ef-e">النهاية</label><input id="ef-e" type="time" value="${esc(S.settings.defaultEnd || "19:00")}"></div></div>
    <div class="row"><div><label for="ef-p">المكان <span class="opt">(اختياري)</span></label><input id="ef-p" maxlength="80"></div><div><label for="ef-g">مهلة التأخير (دقائق)</label><input id="ef-g" type="number" min="0" max="60" value="${+(S.settings.grace ?? 10)}"></div></div>
    <label for="ef-x">التفاصيل <span class="opt">(اختياري)</span></label><textarea id="ef-x" maxlength="1000" style="min-height:64px"></textarea>
    <label class="chk swl"><input type="checkbox" id="ef-r" ${canAtt ? "" : "checked disabled"}><span><b>يحتاج تسجيل</b><small class="muted">يسجّل العضو اسمه، وتُحسب المقاعد والاحتياط.</small></span></label>
    <div id="ef-rw"><div class="row"><div><label for="ef-f">الرسوم (د.أ)</label><input id="ef-f" type="number" min="0" step="0.5" value="0" inputmode="decimal"></div><div><label for="ef-n">المقاعد <span class="opt">(0 = بلا حد)</span></label><input id="ef-n" type="number" min="0" value="0" inputmode="numeric"></div></div>
      <label for="ef-l">آخر موعد للتسجيل <span class="opt">(اختياري)</span></label><input id="ef-l" type="date"></div>
    <button class="btn block" id="ef-save" style="margin-top:14px">إضافة الموعد</button></div>`;
    const q = s => box.querySelector(s),
      typeNow = () => (kind === "m" ? T[+q("#ef-m").value - 1] || "لقاء" : ty);
    const ui = () => {
      if (!touched && canAtt) reg = typeNow() === "نشاط";
      box.querySelectorAll('[data-g="kind"] button').forEach(b => b.classList.toggle("on", b.dataset.k === kind));
      box.querySelectorAll('[data-g="ty"] button').forEach(b => b.classList.toggle("on", b.dataset.k === ty));
      q("#ef-mw").classList.toggle("hidden", kind === "x");
      q("#ef-yw").classList.toggle("hidden", kind !== "x");
      q("#ef-rq").classList.toggle("hidden", kind !== "x");
      q("#ef-op").classList.toggle("hidden", kind === "x");
      q("#ef-r").checked = reg;
      q("#ef-rw").classList.toggle("hidden", !reg);
      q("#ef-h").textContent =
        kind === "x" ? "ينعكس على «المشاركة الإضافية» فقط، ولا يُحتسب في الالتزام." : "موعد واحد لكل شهر، ويُحتسب في الالتزام والترتيب.";
    };
    const day = () => {
      const m = +q("#ef-m").value,
        k = monthKey(m, yr);
      if (kind === "m" && m && !okEvMonth(q("#ef-d").value || "", m, yr, T)) q("#ef-d").value = today().startsWith(k) ? today() : k + "-01";
    };
    const cm = new Date().getMonth() + 1;
    if (yr === activeYear() && free.includes(cm)) q("#ef-m").value = cm;
    q("#ef-d").value = yr === activeYear() ? today() : yr + "-01-01";
    day();
    ui();
    q("#ef-m").onchange = () => {
      day();
      ui();
    };
    q("#ef-r").onchange = e => {
      reg = e.target.checked;
      touched = true;
      ui();
    };
    box.querySelectorAll("[data-g] button").forEach(
      b =>
        (b.onclick = () => {
          if (b.parentNode.dataset.g === "ty") ty = b.dataset.k;
          else {
            if (b.dataset.k === "m" && !free.length) return toast("كل الأشهر لها موعد أساسي");
            kind = b.dataset.k;
            day();
          }
          ui();
        }),
    );
    q("#ef-save").onclick = async e => {
      const m = +q("#ef-m").value,
        v = {
          date: q("#ef-d").value,
          start: q("#ef-s").value,
          end: q("#ef-e").value,
          grace: Math.min(60, Math.max(0, Math.round(+q("#ef-g").value) || 0)),
          type: typeNow(),
        },
        t = q("#ef-t").value.trim(),
        pl = q("#ef-p").value.trim(),
        x = q("#ef-x").value.trim();
      if (t) v.title = t;
      if (pl) v.place = pl;
      if (x) v.details = x;
      if (kind === "x") v.extra = true;
      if (reg)
        Object.assign(v, {
          reg: true,
          q: [],
          fee: Math.max(0, +q("#ef-f").value || 0),
          seats: Math.max(0, Math.floor(+q("#ef-n").value || 0)),
          deadline: q("#ef-l").value || v.date,
        });
      const er =
        evErr(v) ||
        (kind === "x" && !t ? "اكتب اسم الموعد" : "") ||
        (kind === "m" && !okEvMonth(v.date, m, yr, T) ? "التاريخ ليس في هذا الشهر" : "") ||
        (kind === "x" && !v.date.startsWith(yr + "-") ? `التاريخ ليس في سنة ${yr}` : "");
      if (er) return toast(er);
      const id = kind === "m" ? monthKey(m, yr) : `${v.date.slice(0, 7)}-x${Date.now().toString(36)}`;
      e.target.disabled = true;
      try {
        if (kind === "m" && (await _getDoc(_doc(db, "attendance", id))).exists()) throw new Error("لهذا الشهر موعد أساسي");
        const b = writeBatch(db);
        b.set(doc(db, "attendance", id), { ...v, ...evTimes(v) });
        if (reg)
          b.set(doc(db, "attendance", id, "log", rid()), {
            num: "",
            status: SEATLOG,
            note: String(v.seats),
            at: serverTimestamp(),
            by: S.user.uid,
            lead: true,
          });
        await b.commit();
        audit("موعد لقاء", `${id} ${v.date} ${v.start}`);
        toast("تمت الإضافة، وصار الموعد ظاهراً للأعضاء");
        LEAD.eventOpen(id);
      } catch (err) {
        e.target.disabled = false;
        toast("تعذّر الحفظ: " + err.message);
      }
    };
  },
  // صفحة الموعد: الأسماء، المالية، سجل الردود، والتقييمات
  async eventOpen(id) {
    S.inner = true;
    window.scrollTo(0, 0);
    $("#main").innerHTML = '<div class="sk"><i></i><i class="s"></i><i></i></div>';
    const canAtt = has("attendance"),
      canMoney = has("training") || has("finance"),
      sub = k =>
        getDocs(collection(db, "attendance", id, k))
          .then(s => s.docs.map(d => ({ id: d.id, ref: d.ref, ...d.data() })))
          .catch(() => []);
    let mt;
    try {
      mt = await freshEv(id);
    } catch (e) {
      S.inner = false;
      toast(e.message);
      return LEAD.meetings();
    }
    const canEdit = canAtt || (has("training") && !!mt.reg);
    const [mem, rv, log, rt, fees, ledger] = await Promise.all([
      allMembers(),
      sub("rsvp"),
      canAtt || has("training") ? sub("log") : [],
      sub("ratings"),
      canMoney ? sub("fees") : [],
      canMoney ? sub("ledger") : [],
    ]);
    if (S.sub !== "meetings") return;
    $("#h-title").textContent = mtName(mt);
    const yr = +id.slice(0, 4),
      T = typesFor(yr);
    const ms = mem.filter(x => !INACTIVE.has(x.status)),
      by = Object.fromEntries(rv.map(r => [r.id, r])),
      nm = n => mem.find(x => x.num === n)?.name || "عضو",
      feeOf = Object.fromEntries(fees.map(f => [f.id, f]));
    const tm = t => (t?.toDate ? +t.toDate() : 0),
      L = log.map(l => ({ ...l, t: tm(l.at) })).sort((a, b) => a.t - b.t || (a.status === SEATLOG ? -1 : b.status === SEATLOG ? 1 : 0)),
      mineLog = n => L.filter(l => l.num === n),
      at = t => {
        const d = new Date(t);
        return `${fmtDay(isoLocal(d))} <span dir="ltr">${d.toTimeString().slice(0, 5)}</span>`;
      };
    const reload = () => LEAD.eventOpen(id),
      started = evStarted(mt),
      closed = !!mt.moneyClosed;
    const income = fees.reduce((a, f) => a + (+f.amount || 0), 0) + ledger.filter(l => l.type === "in").reduce((a, l) => a + (+l.amount || 0), 0),
      expense = ledger.filter(l => l.type === "out").reduce((a, l) => a + (+l.amount || 0), 0),
      bal = income - expense;
    let G;
    const P = x => evPos(mt, by[x.num]);
    if (mt.reg) {
      const s = k => ms.filter(x => P(x).k === k).sort((a, b) => (P(a).n || 0) - (P(b).n || 0));
      G = [
        ["المشاركون", s("in"), "in"],
        ["الاحتياط", s("wait"), "wait"],
        ["انسحبوا", s("out"), "out"],
        ["لم يسجّلوا", s(""), ""],
      ];
    } else {
      const s = k => ms.filter(x => by[x.num]?.status === k);
      G = [
        ["سيحضر", s("حاضر"), "حاضر"],
        ["سيتأخر", s("متأخر"), "متأخر"],
        ["معتذر", s("معتذر"), "معتذر"],
        ["لم يرد", ms.filter(x => !RSVP[by[x.num]?.status]), ""],
      ];
    }
    const chg = n => {
      const c = mineLog(n).length - 1;
      return c < 1 ? "" : c === 1 ? "غيّر رده مرة" : c === 2 ? "غيّر رده مرتين" : `غيّر رده ${c} ${c <= 10 ? "مرات" : "مرة"}`;
    };
    const row = (x, k) => {
      const r = by[x.num],
        c = chg(x.num),
        wa = waPhone(x.phone),
        f = feeOf[x.num],
        up = k === "in" && r?.w,
        msg = up && !started ? `السلام عليكم ${x.name.split(" ")[0]}،\nصار لك مقعد في «${mtName(mt)}» يوم ${fmtDay(mt.date)}. ننتظرك.` : "";
      return `<div class="am"><div class="am1">${fl(x, 34)}<div class="grow"><b data-notr>${k === "wait" || (k === "in" && +mt.seats) ? `<span class="muted">${P(x).n}.</span> ` : ""}${esc(x.name)}</b><small>${esc(flTitle(x))}${r?.at?.toDate ? ` · ${at(tm(r.at))}` : ""}</small></div></div>
      ${up || c || r?.note || (wa && (!k || k === "wait")) || (k === "in" && (canEdit || canMoney)) || (k === "wait" && canEdit) ? `<div class="am2">${up ? '<span class="ach g">دخل من الاحتياط</span>' : ""}${c ? `<button class="ach lgb" data-lgm="${esc(x.num)}">${c}</button>` : ""}<span class="amc">${wa && (up || !k || k === "wait") ? `<a class="cpbtn wab" href="https://wa.me/${wa}${msg ? "?text=" + encodeURIComponent(msg) : ""}" target="_blank" rel="noopener" aria-label="واتساب">${ICONS.wa}</a>` : ""}${canMoney && !closed && k === "in" && +mt.fee ? `<label class="chk pdc"><input type="checkbox" data-pay="${esc(x.num)}" ${f ? "checked" : ""}> دفع</label>` : ""}${canEdit && mt.reg && (k === "in" || k === "wait") && !f ? `<button class="lnk rmx" data-rm="${esc(x.num)}" aria-label="إلغاء تسجيل ${esc(x.name)}">إلغاء</button>` : ""}</span>${r?.note ? `<span class="amn" data-notr>${esc(r.note)}</span>` : ""}</div>` : ""}</div>`;
    };
    const avg = rt.length ? rt.reduce((a, r) => a + (+r.stars || 0), 0) / rt.length : null,
      stars = v =>
        `<span class="stars sm">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= Math.round(v) ? "on" : ""}">${ICONS.star}</i>`).join("")}</span>`;
    $("#main").innerHTML =
      `<div class="card"><div class="mt">${dayTile(mt.date)}<div class="grow"><h3 ${mt.title ? "data-notr" : ""}>${esc(mtName(mt))}</h3><span class="muted"><span>${esc(evKind(mt))}</span> · ${esc(fmtDay(mt.date))}${mt.start ? ` · <span dir="ltr">${esc(mt.start)}${mt.end ? " – " + esc(mt.end) : ""}</span>` : ""}</span></div></div>
      <div class="chips" style="margin-top:12px"><span class="rvt">${mt.extra ? "إضافي · لا يُحتسب" : "أساسي · يُحتسب"}</span>${mt.reg ? `<span class="rvt">${+mt.fee ? fmtMoney(mt.fee) : "مجاني"}</span><span class="rvt">${+mt.seats ? `${Math.min(+mt.seats, (mt.q || []).length)} من ${+mt.seats} مقعد` : "بلا حد للمقاعد"}</span>` : ""}</div>
      ${mt.place ? `<div class="evs"><span class="evi">${ICONS.pin}<span data-notr>${esc(mt.place)}</span></span></div>` : ""}${mt.details ? `<p class="evd" data-notr>${esc(mt.details)}</p>` : ""}${mt.reg ? `<p class="muted" style="margin:10px 0 0">${evRegOpen(mt) ? `التسجيل حتى ${esc(fmtDay(mt.deadline || mt.date))}` : "انتهى التسجيل."}</p>` : ""}
      <div class="row" style="margin-top:14px">${canEdit ? `<button class="btn soft" id="ev-ed">تعديل الموعد</button>` : ""}${!started ? `<a class="btn wasend" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(evShareText(mt))}">${ICONS.wa}مشاركة</a>` : ""}</div></div>
    ${mt.noRsvp ? "" : `<div class="tally" style="margin-bottom:14px">${G.map(([t, l], i) => `<div class="${["t-ok", "t-wa", "t-no", ""][i]}"><b>${l.length}</b><span>${t}</span></div>`).join("")}</div>`}
    ${
      canMoney && mt.reg && (+mt.fee || ledger.length || fees.length)
        ? `<div class="card"><h3>مالية الموعد</h3><div class="kpis k3"><div class="kpi"><div class="v">${fmtMoney(income)}</div><div class="l">الوارد</div></div><div class="kpi"><div class="v">${fmtMoney(expense)}</div><div class="l">المصاريف</div></div><div class="kpi"><div class="v" style="color:${bal < 0 ? "var(--bad)" : "inherit"}">${fmtMoney(bal)}</div><div class="l">${bal < 0 ? "عجز" : "الرصيد"}</div></div></div>
      <p class="muted" style="margin:8px 0 0;font-size:13px">دفع ${fees.length} من ${G[0][1].length} مشاركين. لا ينعكس على صندوق العشيرة إلا عند الإغلاق.</p>
      ${
        ledger.length
          ? `<div class="list" style="margin-top:8px">${ledger
              .sort((a, b) => (a.date || "").localeCompare(b.date || ""))
              .map(
                l =>
                  `<button class="it rowbtn" data-lg="${esc(l.id)}"><div class="grow"><span data-notr>${esc(l.note || "")}</span><div class="muted" style="font-size:13px" dir="ltr">${esc(l.date)}</div></div><b style="color:${l.type === "out" ? "var(--bad)" : "var(--ok)"}">${l.type === "out" ? "−" : "+"}${fmtMoney(l.amount)}</b></button>`,
              )
              .join("")}</div>`
          : ""
      }
      ${closed ? `<p class="muted" style="margin:10px 0 0;font-size:13px">أُغلق بتاريخ <span dir="ltr">${esc(mt.moneyClosedAt || "")}</span>: ${mt.result > 0 ? "أُضيف الفائض إلى الصندوق" : mt.result < 0 ? "غُطّي العجز من الصندوق" : "بدون فرق"}.</p>` : `<div class="row" style="margin-top:10px"><button class="btn soft" data-addl="out">+ مصروف</button><button class="btn soft" data-addl="in">+ وارد آخر</button></div>${!started ? '<p class="muted" style="margin:10px 0 0;font-size:13px">تُغلق المالية بعد الموعد.</p>' : has("finance") ? `<button class="btn block" id="ev-close" style="margin-top:10px">${bal > 0 ? "إغلاق المالية وتحويل الفائض للصندوق" : bal < 0 ? "إغلاق المالية وتغطية العجز من الصندوق" : "إغلاق المالية"}</button>` : '<p class="muted" style="margin:10px 0 0;font-size:13px">الإغلاق والتحويل إلى الصندوق من مهام قائد المالية.</p>'}`}</div>`
        : ""
    }
    ${mt.noRsvp ? "" : G.map(([t, l, k]) => (l.length || k === "in" ? `<div class="card"><details class="more evg" ${k && k !== "out" ? "open" : ""}><summary><span>${t}</span> <span class="muted">(${l.length})</span></summary>${l.length ? l.map(x => row(x, k)).join("") : '<p class="empty" style="margin:8px 0">لم يسجّل أحد بعد.</p>'}${k === "in" && canEdit && !closed ? '<button class="btn block soft" id="ev-add" style="margin-top:12px">+ تسجيل عضو</button>' : ""}</details></div>` : "")).join("")}
    ${(canAtt || has("training")) && !mt.noRsvp ? `<div class="card"><details class="more evg"><summary><span>سجل الردود</span> <span class="muted">(${L.filter(l => l.num).length})</span></summary><p class="muted" style="margin:0 0 6px;font-size:13px">كل رد وتغيير بوقته، ولا يمكن تعديله.</p>${logHTML(L, mt, nm, at) || '<p class="empty" style="margin:8px 0">لا ردود بعد.</p>'}</details></div>` : ""}
    ${
      avg != null
        ? `<div class="card"><details class="more evg"><summary><span>التقييمات</span> <span class="muted">(${rt.length})</span> ${stars(avg)} <b style="font-size:14px">${avg.toFixed(1)}</b></summary>${rt
            .sort((a, b) => b.stars - a.stars || a.id.localeCompare(b.id))
            .map(
              r =>
                `<div class="note"><div class="between"><b data-notr>${esc(nm(r.id))}</b>${stars(r.stars)}</div>${r.comment ? `<p data-notr style="margin-top:4px">${esc(r.comment)}</p>` : '<p class="muted" style="margin:2px 0 0">بدون ملاحظة</p>'}</div>`,
            )
            .join("")}</details></div>`
        : ""
    }`;
    const M = $("#main"),
      $$ = (s, f) => M.querySelectorAll(s).forEach(f),
      base = ["attendance", id];
    $$(
      "[data-lgm]",
      b =>
        (b.onclick = () => {
          const n = b.dataset.lgm,
            w = document.createElement("div");
          w.className = "mdl center";
          w.innerHTML = `<div class="box pop" role="dialog" aria-modal="true" aria-label="سجل الردود"><h3 data-notr>${esc(nm(n))}</h3>${logHTML(L, mt, nm, at, n)}<button class="btn block ghost" data-a="x" style="margin-top:14px">إغلاق</button></div>`;
          w.onclick = e => {
            if (e.target === w || e.target.dataset?.a) w.remove();
          };
          document.body.append(w);
        }),
    );
    $("#ev-ed") &&
      ($("#ev-ed").onclick = () => {
        const has0 = rv.length > 0,
          money = fees.length || ledger.length;
        editSheet({
          title: "تعديل الموعد",
          fields: [
            { k: "title", label: mt.extra ? "اسم الموعد" : "اسم الموعد (اختياري)", value: mt.title || "" },
            ...(mt.extra ? [{ k: "type", label: "النوع", type: "select", value: evKind(mt), options: ["لقاء", "نشاط"] }] : []),
            { k: "date", label: "التاريخ", type: "date", value: mt.date },
            { k: "start", label: "البداية", type: "time", value: mt.start || S.settings.defaultStart },
            { k: "end", label: "النهاية", type: "time", value: mt.end || S.settings.defaultEnd || "19:00" },
            { k: "grace", label: "مهلة التأخير (دقائق)", type: "number", value: mt.grace ?? S.settings.grace ?? 10 },
            { k: "place", label: "المكان", value: mt.place || "" },
            { k: "details", label: "التفاصيل", type: "textarea", value: mt.details || "" },
            ...(!has0 && canAtt && !mt.noRsvp
              ? [
                  {
                    k: "reg",
                    label: "يحتاج تسجيل",
                    type: "select",
                    value: mt.reg ? "1" : "",
                    options: [
                      ["", "لا"],
                      ["1", "نعم"],
                    ],
                  },
                ]
              : []),
            ...(mt.reg
              ? [
                  { k: "fee", label: "الرسوم (د.أ)", type: "number", value: mt.fee || 0 },
                  { k: "seats", label: "المقاعد (0 = بلا حد)", type: "number", value: mt.seats || 0 },
                  { k: "deadline", label: "آخر موعد للتسجيل", type: "date", value: mt.deadline || mt.date },
                ]
              : []),
          ],
          onSave: async v => {
            const reg = "reg" in v ? v.reg === "1" : !!mt.reg;
            v.grace = Math.min(60, Math.max(0, Math.round(v.grace) || 0));
            v.reg = reg;
            if (reg) {
              v.fee = Math.max(0, +(v.fee ?? 0) || 0);
              v.seats = Math.max(0, Math.floor(+(v.seats ?? 0) || 0));
              v.deadline = v.deadline || v.date;
              if (v.deadline === mt.date || v.deadline > v.date) v.deadline = v.date;
              v.q = mt.q || [];
            }
            const er =
              evErr(v) ||
              (mt.extra && !v.title ? "اكتب اسم الموعد" : "") ||
              (mt.extra
                ? v.date.startsWith(yr + "-")
                  ? ""
                  : `التاريخ ليس في سنة ${yr}`
                : okEvMonth(v.date, +id.slice(5, 7), yr, T)
                  ? ""
                  : "التاريخ ليس في هذا الشهر");
            if (er) {
              toast(er);
              return false;
            }
            delete v.q;
            if (reg && !mt.reg) v.q = [];
            const cap = v.seats || Infinity,
              n = (mt.q || []).length;
            if (
              reg &&
              cap < Math.min(n, evCap(mt)) &&
              !(await ask(`المقاعد الجديدة أقل من عدد المشاركين. سينتقل آخر ${Math.min(n, evCap(mt)) - cap} منهم إلى الاحتياط. هل تتابع؟`, "متابعة"))
            )
              return false;
            const b = writeBatch(db);
            b.update(doc(db, ...base), { ...v, ...evTimes(v) });
            if (reg && (!mt.reg || v.seats !== (+mt.seats || 0)))
              b.set(doc(db, ...base, "log", rid()), {
                num: "",
                status: SEATLOG,
                note: String(v.seats),
                at: serverTimestamp(),
                by: S.user.uid,
                lead: true,
              });
            await b.commit();
            audit("تعديل موعد", `${id} ${v.date} ${v.start}`);
            toast("تم تعديل الموعد");
            reload();
          },
          delLabel: "حذف الموعد",
          note: money ? "لا يمكن حذفه لوجود حركات مالية. احذف الحركات أولاً." : "",
          onDelete: money
            ? null
            : async () => {
                const [rec, ...r] = await Promise.all(
                  ["records", "rsvp", "ratings", "log"].map(c => getDocs(collection(db, ...base, c)).catch(() => ({ docs: [], size: 0 }))),
                );
                if (rec.docs.length && !canAtt) throw new Error("سُجّل فيه حضور، فحذفه من مهام قائد الحضور");
                const parts = [
                  [rec, "تسجيل حضور"],
                  [r[0], "رد"],
                  [r[1], "تقييم"],
                ]
                  .filter(([q]) => q.docs.length)
                  .map(([q, t]) => `${q.docs.length} ${t}`);
                if (parts.length && !(await ask(`مع الموعد سيُحذف: ${parts.join("، ")}. متأكد؟`, "حذف الكل"))) return;
                // الموعد أولاً: قواعد الحماية لا تسمح بحذف سجل موعد ما زال موجوداً
                const refs = [doc(db, ...base), ...[rec, ...r].flatMap(q => q.docs.map(d => doc(db, ...d.ref.path.split("/"))))];
                for (let i = 0; i < refs.length; i += 400) {
                  const b = writeBatch(db);
                  refs.slice(i, i + 400).forEach(x => b.delete(x));
                  await b.commit();
                }
                audit("حذف موعد", `${id} ${mt.date}`);
                toast("تم حذف الموعد");
                S.inner = false;
                $("#h-title").textContent = TITLES.meetings;
                LEAD.meetings();
              },
        });
      });
    $("#ev-add") &&
      ($("#ev-add").onclick = () => {
        const l = [...G[2][1], ...G[3][1]];
        if (!l.length) return toast("كل الأعضاء مسجّلون");
        editSheet({
          title: "تسجيل عضو",
          fields: [{ k: "num", label: "العضو", type: "select", value: "", options: l.map(m => [m.num, `${m.name} #${m.num}`]) }],
          onSave: async v => {
            const [, p] = await regMember(mt, v.num, true);
            toast(p.k === "wait" ? `أُضيف إلى الاحتياط، ودوره ${p.n}` : "تم التسجيل");
            reload();
          },
        });
      });
    $$(
      "[data-rm]",
      b =>
        (b.onclick = () => {
          const n = b.dataset.rm;
          editSheet({
            title: `إلغاء تسجيل ${nm(n)}`,
            okLabel: "إلغاء التسجيل",
            fields: [{ k: "note", label: "السبب", value: "" }],
            onSave: async v => {
              if (!v.note) {
                toast("اكتب السبب");
                return false;
              }
              await sendReply(mt, n, { status: UNREG, note: v.note.slice(0, 150), k: by[n].k, w: false }, true);
              toast("أُلغي التسجيل");
              reload();
            },
          });
        }),
    );
    $$(
      "[data-pay]",
      c =>
        (c.onchange = async () => {
          const n = c.dataset.pay,
            r = doc(db, ...base, "fees", n);
          try {
            if (c.checked) await setDoc(r, { amount: +mt.fee || 0, date: today(), by: S.user.uid, byName: S.profile.name || "" });
            else {
              if (!(await ask(`إلغاء دفعة ${nm(n)}؟`, "إلغاء الدفعة"))) {
                c.checked = true;
                return;
              }
              await deleteDoc(r);
            }
            reload();
          } catch (e) {
            c.checked = !c.checked;
            toast("تعذّر الحفظ: " + e.message);
          }
        }),
    );
    $$(
      "[data-addl]",
      b =>
        (b.onclick = () => {
          const t = b.dataset.addl;
          editSheet({
            title: t === "out" ? "مصروف على الموعد" : "وارد آخر للموعد",
            fields: [
              { k: "amount", label: "المبلغ", type: "number", value: "" },
              { k: "note", label: "البند", value: "" },
              { k: "date", label: "التاريخ", type: "date", value: today() },
            ],
            onSave: async v => {
              if (!(+v.amount > 0) || !v.note) {
                toast("أدخل المبلغ والبند");
                return false;
              }
              await addDoc(collection(db, ...base, "ledger"), {
                type: t,
                amount: +v.amount,
                note: v.note,
                date: v.date || today(),
                by: S.user.uid,
                byName: S.profile.name || "",
              });
              toast("تمت الإضافة");
              reload();
            },
          });
        }),
    );
    $$(
      "[data-lg]",
      b =>
        (b.onclick = () => {
          if (closed) return;
          const l = ledger.find(x => x.id === b.dataset.lg),
            r = doc(db, ...base, "ledger", l.id);
          editSheet({
            title: "تعديل حركة",
            fields: [
              { k: "amount", label: "المبلغ", type: "number", value: l.amount },
              { k: "note", label: "البند", value: l.note || "" },
              { k: "date", label: "التاريخ", type: "date", value: l.date },
            ],
            onSave: async v => {
              if (!(+v.amount > 0) || !v.note) {
                toast("أدخل المبلغ والبند");
                return false;
              }
              await updateDoc(r, { ...v, amount: +v.amount });
              toast("تم التعديل");
              reload();
            },
            onDelete: async () => {
              await deleteDoc(r);
              toast("تم الحذف");
              reload();
            },
          });
        }),
    );
    $("#ev-close") &&
      ($("#ev-close").onclick = async e => {
        if (
          !(await ask(
            `إغلاق مالية «${mtName(mt)}»؟ ${bal > 0 ? `الفائض ${fmtMoney(bal)} سيُضاف إلى صندوق العشيرة كوارد.` : bal < 0 ? `العجز ${fmtMoney(-bal)} سيُخصم من صندوق العشيرة كمصروف.` : "لا يوجد فرق مالي."} وبعدها لا يمكن تعديل ماليته.`,
            "إغلاق",
          ))
        )
          return;
        e.target.disabled = true;
        try {
          const b = writeBatch(db);
          if (bal)
            b.set(doc(db, "fund", rid()), {
              type: bal > 0 ? "in" : "out",
              amount: Math.abs(bal),
              item: bal > 0 ? `فائض: ${mtName(mt)}` : `تغطية عجز: ${mtName(mt)}`,
              date: today(),
              ref: "",
              source: "activity",
              activityId: id,
              by: S.user.uid,
              byName: S.profile.name || "",
              createdAt: serverTimestamp(),
            });
          b.update(doc(db, ...base), { moneyClosed: true, moneyClosedAt: today(), result: bal });
          await b.commit();
          toast("أُغلقت مالية الموعد");
          reload();
        } catch (x) {
          e.target.disabled = false;
          toast("تعذّر الإغلاق: " + x.message);
        }
      });
  },
});
