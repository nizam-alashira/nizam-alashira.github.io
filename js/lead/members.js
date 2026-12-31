// الأعضاء: القائمة والملف والنموذج
import { splitView } from "../core/split.js";
import { hold } from "../core/page.js";
import { deleteField, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { INACTIVE, LATE_EARLY, MEMBER_STATUS, MONTHS, RANKS, RESERVED } from "../core/constants.js";
import { ask, editSheet, toast } from "../core/dialogs.js";
import {
  addDoc,
  audit,
  collection,
  db,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  updateDoc,
  where,
  writeBatch,
} from "../core/firebase.js";
import { ICONS } from "../core/icons.js";
import { backBtn, buildTabs, go } from "../core/navigation.js";
import { MT, OFF, S, has, isStaff, viewYear } from "../core/state.js";
import { $, activationKey, copyBtn, esc, fmtMoney, normNid, pad4, pct, toEnDigits, today, validNid, statusKey, wide } from "../core/utils.js";
import { alertHTML, computeStats, lastSeen } from "../shared/commitment.js";
import { allMembers, myPayments, myRecords, noteDocs, numInfo, syncMyName } from "../shared/data.js";
import { bindEdu, eduHTML, eduOf, readEdu } from "../shared/education.js";
import { extraHTML, extraStats } from "../shared/extra-participation.js";
import { joinDue, lateOf, lateYears, monthStrip, paidMonths } from "../shared/fees.js";
import { FU, prevRecs } from "../shared/follow-up.js";
import { fl, flOf, flSvg } from "../shared/foulard.js";
import { LEADS, applyRankRoles, cardLine1, leadOf, rankTag } from "../shared/groups.js";
import { updateHonor } from "../shared/honor.js";
import { dmy } from "../shared/interviews.js";
import { nidOf, noNid } from "../shared/national-id.js";
import { exportPdf, pdfBtn } from "../shared/pdf.js";
import { memberPdf, membersPdf } from "../shared/reports-pdf.js";
import { getSkill, skillField } from "../shared/skills.js";
import { activationMsg, waPhone } from "../shared/whatsapp.js";
import { createMember, memberStatus } from "./applications.js";
import { LEAD } from "./registry.js";

// إضافة عضو أو تعديل بياناته (أمين السر)
async function memberForm(edit, list = []) {
  if (edit) edit = { ...edit, nationalId: await nidOf(edit) };
  S.inner = true;
  $("#h-title").textContent = edit ? "تعديل عضو" : "إضافة عضو";
  window.scrollTo(0, 0);
  const f = [
    ["name", "الاسم"],
    ["nationalId", "الرقم الوطني", "nid"],
    ["phone", "رقم الهاتف", "tel"],
    ["dob", "تاريخ الميلاد", "date"],
    ["edu", ""],
    ["city", "مكان السكن"],
    ["skill1", "المهارة الأساسية"],
    ["skill2", "مهارة إضافية"],
  ];
  const used = new Set(list.map(m => m.num));
  const free = Array.from({ length: RESERVED }, (_, i) => pad4(i + 1)).filter(n => !used.has(n));
  const v = k => esc(edit?.[k] || "");
  $("#main").innerHTML = `<h2 class="sec">${edit ? `تعديل بيانات <span dir="ltr">#${edit.num}</span>` : "إضافة عضو"}</h2><div class="card">
  ${!edit ? `<label for="mf-num">رقم العضوية</label><select id="mf-num"><option value="" id="mf-next">رقم جديد تلقائياً (الرقم التالي)</option>${free.map(n => `<option value="${n}">#${n} (محجوز للقيادة)</option>`).join("")}</select>` : ""}
  ${f
    .map(([k, l, t]) =>
      k === "edu"
        ? eduHTML("mf", edit || {})
        : `<label for="mf-${k}">${l}${k === "skill2" ? ' <span class="opt">(اختياري)</span>' : ' <span class="req">*</span>'}</label>${
            k === "skill1" || k === "skill2"
              ? skillField("mf-" + k, edit?.[k] || "", k === "skill1")
              : k === "studyYear"
                ? `<select id="mf-studyYear"><option value="">— اختر —</option>${["الأولى", "الثانية", "الثالثة", "الرابعة", "الخامسة", "خريج"].map(y => `<option value="${y}" ${edit?.studyYear === y ? "selected" : ""}>${y}</option>`).join("")}</select>`
                : `<input id="mf-${k}" ${t && t !== "nid" ? `type="${t}"` : ""} value="${v(k)}" ${t === "tel" || t === "nid" ? 'dir="ltr" inputmode="numeric"' : ""}>`
          }`,
    )
    .join("")}
  <label for="mf-rank">الصفة <span class="req">*</span></label><div class="rhr" style="margin:0"><select id="mf-rank" style="flex:1;width:auto"><option value="">— اختر —</option>${RANKS.map(r => `<option ${edit?.rank === r ? "selected" : ""}>${r}</option>`).join("")}</select><span class="fl" id="mf-fl"></span></div>
  <div id="mf-lw" class="hidden"><label for="mf-lead">تابع لـ <span class="req">*</span></label><select id="mf-lead"><option value="">— اختر —</option>${LEADS.map(l => `<option ${edit && leadOf(edit) === l ? "selected" : ""}>${l}</option>`).join("")}</select></div>
  <div id="mf-rw"><label for="mf-raht">الرهط</label><select id="mf-raht"><option value="">— بدون رهط —</option>${S.settings.rahts.map(r => `<option ${edit?.raht === r ? "selected" : ""}>${esc(r)}</option>`).join("")}</select></div>
  <label for="mf-jd">تاريخ الانضمام للمجموعة</label><input id="mf-jd" type="date" max="${today()}" value="${esc(edit?.joinDate || today())}">
  <p class="muted" style="margin:4px 0 0;font-size:13px">للمستجد تاريخ اليوم. للمستمر اكتب تاريخ انضمامه الحقيقي للمجموعة.</p>
  <label for="mf-status">حالة العضوية</label><select id="mf-status">${MEMBER_STATUS.map(s => `<option ${(edit?.status || "مستجد") === s ? "selected" : ""}>${s}</option>`).join("")}</select>
  <label class="chk"><input type="checkbox" id="mf-join" ${(edit ? joinDue({ ...edit, status: "مستمر", joinFee: edit.joinFee ?? edit.status === "مستجد" }) : true) ? "checked" : ""}> عليه رسوم انتساب (${fmtMoney(+S.settings.joinFee || 0)}، مرة واحدة)</label>
  <button class="btn block" id="mf-save">${edit ? "حفظ التعديلات" : "حفظ وتوليد رقم عضوية"}</button></div>
  ${
    edit
      ? `<div class="card"><h3>حساب الدخول</h3><div class="kv"><span>الحالة</span><b id="mf-acc">…</b></div>
    <p class="muted" style="margin:8px 0 0">إذا نسي العضو كلمة السر: أعد تعيين حسابه، ثم يفعّله من جديد ببياناته ويختار كلمة سر جديدة.</p>
    <button class="btn block ghost" id="mf-reset">إعادة تعيين كلمة السر</button></div>`
      : ""
  }`;
  if (!edit)
    getDoc(doc(db, "meta", "counters"))
      .then(c => {
        const n = pad4(Math.max(RESERVED, c.exists() ? c.data().lastNumber || 0 : 0) + 1);
        const o = $("#mf-next");
        if (o) o.textContent = `رقم جديد تلقائياً: #${n}`;
      })
      .catch(() => {});
  if (edit) {
    numInfo(edit.num).then(i => {
      const e = $("#mf-acc");
      if (e)
        e.innerHTML = !i
          ? '<span class="badge no">غير مفعّل</span>'
          : i.state === "active"
            ? '<span class="badge ok">مفعّل</span>'
            : i.state === "reset"
              ? '<span class="badge wait">بانتظار إعادة التفعيل</span>'
              : '<span class="badge no">غير مفعّل</span>';
    });
    $("#mf-reset").onclick = () => resetAccount(edit);
  }
  bindEdu("mf");
  // الصفة تتحكم بالحقول: «تابع لـ» للقائد فقط، والرائد الأكبر بلا رهط. والفولار يتغيّر مباشرة
  const rankUI = () => {
    const r = $("#mf-rank").value;
    $("#mf-lw").classList.toggle("hidden", r !== "قائد");
    $("#mf-rw").classList.toggle("hidden", r === "رائد أكبر");
    $("#mf-fl").innerHTML = r ? flSvg(flOf({ rank: r, raht: $("#mf-raht").value, lead: $("#mf-lead").value }), 44) : "";
  };
  ["#mf-rank", "#mf-raht", "#mf-lead"].forEach(q => $(q).addEventListener("change", rankUI));
  rankUI();
  $("#mf-status").addEventListener("change", e => {
    if (e.target.value === "مستجد") $("#mf-jd").value = today();
  });
  $("#mf-save").onclick = async () => {
    const data = Object.fromEntries(f.map(([k]) => [k, k === "skill1" || k === "skill2" ? getSkill("mf-" + k) : $("#mf-" + k).value.trim()]));
    data.raht = $("#mf-raht").value;
    data.status = $("#mf-status").value;
    data.rank = $("#mf-rank").value;
    data.joinDate = $("#mf-jd").value || today();
    if (!data.rank) return toast("حدّد صفة العضو: فرد رهط، رائد رهط، رائد أكبر أو قائد");
    data.lead = data.rank === "قائد" ? $("#mf-lead").value : "";
    if (data.rank === "قائد" && !data.lead) return toast("حدّد القائد: مجلس قيادة الجوالة أم قادة المجموعة");
    if (data.rank === "رائد أكبر") data.raht = "";
    data.joinFee = $("#mf-join").checked;
    delete data.edu;
    const ed = readEdu("mf");
    if (ed.err) return toast(ed.err);
    delete ed.err;
    Object.assign(data, ed);
    if (["name", "nationalId", "phone", "dob", "city", "skill1"].some(k => !data[k])) return toast("أكمل كل الحقول الإجبارية");
    if (!validNid(data.nationalId)) return toast("تأكد من الرقم الوطني");
    data.nationalId = normNid(data.nationalId);
    $("#mf-save").disabled = true;
    try {
      if (edit) {
        const oldKey = edit.phone && edit.dob ? await activationKey(edit.num, edit.phone, edit.dob, edit.nationalId) : null;
        const newKey = await activationKey(edit.num, data.phone, data.dob, data.nationalId);
        const b = writeBatch(db);
        b.set(doc(db, "members", edit.num), { ...data, nationalId: deleteField() }, { merge: true });
        b.set(doc(db, "private", edit.num), { nationalId: data.nationalId });
        if (oldKey && oldKey !== newKey) b.delete(doc(db, "activations", oldKey));
        b.set(doc(db, "activations", newKey), { number: edit.num, name: data.name });
        const oldSt = edit.nationalId && edit.dob ? await statusKey(edit.nationalId, edit.dob) : null;
        if (oldSt && oldSt !== (await statusKey(data.nationalId, data.dob))) b.delete(doc(db, "applicationStatus", oldSt));
        await memberStatus(b, edit.num, data);
        if (data.name !== edit.name) {
          try {
            const us = await getDocs(query(collection(db, "users"), where("memberNumber", "==", edit.num)));
            us.docs.forEach(u => b.update(u.ref, { name: data.name }));
          } catch (e) {}
        }
        await b.commit();
        if (data.name !== edit.name) updateHonor().catch(() => {});
        if (edit.num === S.profile.memberNumber) {
          if (data.name !== S.profile.name) syncMyName(S.user.uid, data.name);
          S.profile.name = data.name;
          S.member = { ...S.member, ...noNid(data) };
          applyRankRoles();
          buildTabs();
        }
        audit("تعديل عضو", `${edit.num} ${data.name}`);
        toast("تم الحفظ");
        return go("lead", "members");
      }
      const num = await createMember(data, $("#mf-num").value || null);
      audit("إضافة عضو", `${num} ${data.name}`);
      $("#main").innerHTML =
        `<div class="card" style="text-align:center"><h3>تمت الإضافة</h3><div class="big" style="color:var(--red)" dir="ltr">#${num}${copyBtn(num, "نسخ رقم العضوية")}</div><p>يفعّل العضو حسابه برقم العضوية وهاتفه وتاريخ ميلاده ورقمه الوطني.</p>
        ${waPhone(data.phone) ? `<a class="btn block wasend" style="margin-top:8px" target="_blank" rel="noopener" href="https://wa.me/${waPhone(data.phone)}?text=${encodeURIComponent(activationMsg(data, num))}">${ICONS.wa}إرسال بيانات التفعيل واتساب</a>` : ""}
        <button class="btn block soft" style="margin-top:8px" onclick="window.__go('lead','members')">رجوع للأعضاء</button></div>`;
    } catch (e) {
      $("#mf-save").disabled = false;
      toast("تعذّر الحفظ: " + e.message);
    }
  };
}
// صفحة العضو للقيادة: بياناته وحالته وحضوره ورسومه وملاحظاته بمكان واحد
async function memberProfile(m, list = []) {
  // اللابتوب: الملف بجانب القائمة. الهاتف: صفحة كاملة
  const pane = $("#pane");
  S.openProf = m.num;
  if (pane) {
    $("#mb-list")
      .querySelectorAll("[data-prof]")
      .forEach(b => b.classList.toggle("sel", b.dataset.prof === m.num));
    pane.classList.add("busy");
  } else {
    S.inner = true;
    hold();
    $("#h-title").textContent = m.name;
  }
  const tms = {};
  const [recs, pays, notes, info] = await Promise.all([
    myRecords(m.num, tms),
    myPayments(m.num).catch(() => null),
    (isStaff() || m.num !== S.profile.memberNumber ? getDocs(query(collection(db, "notes"), where("num", "==", m.num))) : noteDocs([m]))
      .then(q => q.docs.map(d => ({ id: d.id, ref: d.ref, ...d.data() })).sort((a, b) => (b.date || "").localeCompare(a.date || "")))
      .catch(() => []),
    numInfo(m.num),
  ]);
  const nid = has("secretary") ? await nidOf(m) : "";
  const st = computeStats(recs, m, await prevRecs(m.num, recs)),
    extra = extraHTML(await extraStats(m.num), "حضر"),
    types = MT();
  // اختار عضواً آخر أو خرج قبل أن تصل البيانات
  if (pane && (!pane.isConnected || S.openProf !== m.num)) return;
  const box = pane || $("#main");
  pane?.classList.remove("busy");
  const acc = !info
    ? '<span class="badge no">غير مفعّل</span>'
    : info.state === "active"
      ? '<span class="badge ok">مفعّل</span>'
      : info.state === "reset"
        ? '<span class="badge wait">بانتظار إعادة التفعيل</span>'
        : '<span class="badge no">غير مفعّل</span>';
  const memb = INACTIVE.has(m.status)
    ? `<span class="badge">${esc(m.status || "")}</span>`
    : `<span class="badge ok">${esc(m.status || "مستمر")}</span>`;
  const cls = s =>
    s === "حاضر" ? "p" : s === "متأخر" || s === "مغادرة مبكرة" || s === LATE_EARLY ? "w" : s === "غائب" ? "l" : s === "غائب بعذر" ? "e" : "";
  const fee = +S.settings.monthlyFee || 0,
    jf = +S.settings.joinFee || 0;
  const pm = pays ? paidMonths(pays) : null,
    late = pm ? lateOf(pm) : [],
    jd = pm && joinDue(m) && !pm.join;
  const wa = waPhone(m.phone);
  const kv = (l, v) => (v ? `<div class="kv"><span>${l}</span><b data-notr>${esc(v)}</b></div>` : "");
  box.innerHTML =
    `<div class="card"><div class="between" style="align-items:flex-start">${fl(m, 52)}<div style="flex:1;min-width:0"><h3 style="margin:0">${esc(m.name)}</h3><div style="margin:4px 0 2px">${rankTag(m, true).replace("margin-inline-start:6px", "")}</div><div class="muted"><span dir="ltr">#${esc(m.num)}</span>${copyBtn(m.num, "نسخ رقم العضوية")}${m.raht ? " · " + esc(m.raht) : ""}</div></div><div style="display:flex;flex-direction:column;gap:6px;align-items:flex-end">${memb}${acc}</div></div>
      ${m.phone ? `<div class="row" style="margin-top:12px"><a class="btn ghost" href="tel:${esc(m.phone)}">اتصال</a>${wa ? `<a class="btn wasend" href="https://wa.me/${wa}" target="_blank" rel="noopener">${ICONS.wa}واتساب</a>` : ""}</div>` : ""}</div>
    <div class="card"><h3>الالتزام ${viewYear()}</h3>
      ${
        st.rate == null
          ? '<p class="muted" style="margin:0">لا توجد لقاءات مسجّلة لهذه السنة بعد.</p>'
          : `<div class="between"><div class="big">${pct(st.rate)}</div><span class="pill r-${st.rating.split(" ")[0]}">${st.rating}</span></div><div class="bar"><i style="width:${st.rate * 100}%"></i></div>
      <p class="muted" style="margin:8px 0 0">حضر <b>${st.ok}</b> من أصل <b>${st.reg}</b></p>
      <div class="kpis"><div class="kpi"><div class="v">${st.c["حاضر"]}</div><div class="l">حضور</div></div><div class="kpi"><div class="v">${st.c["متأخر"]}</div><div class="l">تأخير</div></div><div class="kpi"><div class="v">${st.c["غائب"]}</div><div class="l">غياب</div></div><div class="kpi"><div class="v">${st.c["مغادرة مبكرة"]}</div><div class="l">مغادرة مبكرة</div></div></div>`
      }
      <div class="mstrip big" style="margin-top:12px">${MONTHS.map((n, i) => {
        const r = recs[i + 1];
        return `<i class="${cls(r)}" title="${n}: ${r || types[i]}" style="${OFF(types[i]) ? "opacity:.35" : ""}">${i + 1}</i>`;
      }).join("")}</div>
      <div class="mlg"><span><i style="background:var(--okb)"></i>حاضر</span><span><i style="background:var(--warnb)"></i>متأخر أو غادر</span><span><i style="background:var(--badb)"></i>غائب</span><span><i style="background:var(--line)"></i>بعذر</span></div>
      ${st.alerts.length ? st.alerts.map(a => alertHTML(a, "margin-top:10px")).join("") + (st.alerts.some(a => FU.includes(a.k)) ? `<p class="muted" style="margin:6px 0 0;font-size:13px">${lastSeen(st.last)}</p>` : "") : ""}</div>
    ${extra}
    ${
      pm
        ? `<div class="card"><div class="between"><h3 style="margin:0">الرسوم</h3>${late.length || jd ? `<span class="badge no">عليه ${fmtMoney(late.length * fee + (jd ? jf : 0))}</span>` : '<span class="badge ok">ملتزم</span>'}</div>
      ${monthStrip(pm, false, lateYears(pm))}${jd ? `<p class="muted" style="margin:8px 0 0">+ رسوم الانتساب ${fmtMoney(jf)} غير مدفوعة</p>` : ""}
      <button class="btn block soft" id="pf-fees" style="margin-top:12px">فتح رسومه</button></div>`
        : ""
    }
    <div class="card"><h3>البيانات</h3>${kv("الرقم الوطني", nid)}${kv("الهاتف", m.phone)}${kv("تاريخ الميلاد", m.dob)}${kv("الوضع الدراسي", eduOf(m))}${kv("الجامعة", m.university)}${kv("التخصص", m.major)}${eduOf(m) === "طالب جامعي" ? kv("السنة الدراسية", m.studyYear) : ""}${kv("العمل", m.job)}${kv("السكن", m.city)}${kv("المهارات", [m.skill1, m.skill2].filter(Boolean).join("، "))}${kv("تاريخ الانضمام", m.joinDate)}
      ${has("secretary") ? '<button class="btn block ghost" id="pf-edit" style="margin-top:12px">تعديل البيانات وحالة العضوية</button>' : ""}</div>
    ${pdfBtn("pf-pdf", "تصدير ملف العضو PDF")}
    <div class="card"><h3>ملاحظات القيادة</h3>
      ${notes.length ? `<div class="list">${notes.map(n => `<div class="it"><div class="grow"><span class="pill">${n.visibility === "member" ? "ظاهرة للعضو" : "داخلية"}</span><p style="margin:4px 0" data-notr>${esc(n.text)}</p><div class="muted">${esc(n.date || "")} · ${esc(n.byName || "")}</div></div>${has("admin") || n.by === S.user.uid ? `<button class="edbtn" data-pn="${esc(n.id)}" aria-label="تعديل الملاحظة">${ICONS.edit}</button>` : ""}</div>`).join("")}</div>` : '<p class="muted" style="margin:0">لا ملاحظات.</p>'}
      <label for="pf-nt">ملاحظة جديدة</label><textarea id="pf-nt"></textarea>
      <div class="row" style="margin-top:14px"><select id="pf-nv" aria-label="من يراها؟"><option value="internal">القيادة فقط</option><option value="member">العضو والقيادة</option></select><button class="btn" id="pf-ns">حفظ</button></div></div>`;
  $("#pf-pdf").onclick = e =>
    exportPdf(e.currentTarget, `ملف عضو - ${m.name}`, () =>
      memberPdf(m, {
        acc: { active: "مفعّل", reset: "بانتظار إعادة التفعيل" }[info?.state] || "غير مفعّل",
        data: [
          ["الرقم الوطني", nid],
          ["الهاتف", m.phone],
          ["تاريخ الميلاد", dmy(m.dob)],
          ["الدراسة أو العمل", [eduOf(m), m.university, m.major, m.studyYear, m.job].filter(Boolean).join("، ")],
          ["مكان السكن", m.city],
          ["المهارات", [m.skill1, m.skill2].filter(Boolean).join("، ")],
        ],
        year: viewYear(),
        st,
        months: MONTHS.map((k, i) => [k, recs[i + 1], { p: "ok", w: "wait", l: "bad" }[cls(recs[i + 1])]]).filter(r => r[1]),
        fees: pm && [
          ["الأشهر المتأخرة", late.length ? `${late.length} (${fmtMoney(late.length * fee)})` : "لا يوجد"],
          ["رسوم الانتساب", pm.join ? "مدفوعة" : jd ? `${fmtMoney(jf)} غير مدفوعة` : "لا يوجد"],
          ["المتبقي عليه", fmtMoney(late.length * fee + (jd ? jf : 0))],
        ],
      }),
    );
  $("#pf-fees") &&
    ($("#pf-fees").onclick = () => {
      S.feeFilter = { show: "all", raht: "", q: m.num };
      S.inner = false;
      go("lead", "fees");
    });
  $("#pf-edit") && ($("#pf-edit").onclick = () => memberForm(m, list));
  $("#pf-ns").onclick = async () => {
    const t = $("#pf-nt").value.trim();
    if (!t) return toast("اكتب الملاحظة");
    $("#pf-ns").disabled = true;
    try {
      await addDoc(collection(db, "notes"), {
        num: m.num,
        text: t,
        visibility: $("#pf-nv").value,
        date: today(),
        by: S.user.uid,
        byName: S.profile.name || "",
      });
      toast("تم الحفظ");
      memberProfile(m, list);
    } catch (e) {
      $("#pf-ns").disabled = false;
      toast("تعذّر الحفظ: " + e.message);
    }
  };
  box
    .querySelectorAll("[data-pn]")
    .forEach(
      b =>
        (b.onclick = () => {
          const n = notes.find(x => x.id === b.dataset.pn);
          editSheet({
            title: `ملاحظة على ${m.name}`,
            fields: [
              { k: "text", label: "الملاحظة", type: "textarea", value: n.text },
              {
                k: "visibility",
                label: "من يراها؟",
                type: "select",
                value: n.visibility,
                options: [
                  ["internal", "القيادة فقط (داخلية)"],
                  ["member", "العضو والقيادة"],
                ],
              },
            ],
            onSave: async v => {
              if (!v.text) {
                toast("اكتب الملاحظة");
                return false;
              }
              await updateDoc(n.ref, v);
              toast("تم التعديل");
              memberProfile(m, list);
            },
            onDelete: async () => {
              await deleteDoc(n.ref);
              toast("تم الحذف");
              memberProfile(m, list);
            },
          });
        }),
    );
}
// إعادة تعيين حساب عضو نسي كلمة السر (أمين السر؛ الحسابات القيادية من مدير النظام)
async function resetAccount(m) {
  if (m.num === S.profile.memberNumber) return toast("لا يمكنك إعادة تعيين حسابك من هنا؛ غيّر كلمة السر من «حسابي»");
  const nid = await nidOf(m);
  if (!m.phone || !m.dob || !nid) return toast("أكمل هاتف العضو وتاريخ ميلاده ورقمه الوطني أولاً، فهي ما يفعّل به");
  try {
    const [info, us] = await Promise.all([numInfo(m.num), getDocs(query(collection(db, "users"), where("memberNumber", "==", m.num)))]);
    const roles = [...new Set(us.docs.flatMap(d => d.data().roles || []))];
    const fr = us.docs.map(d => d.data().followRaht).find(Boolean) || "";
    if (roles.length && !has("admin")) return toast("هذا حساب قيادي؛ إعادة تعيينه من مدير النظام");
    if (
      !(await ask(
        `إعادة تعيين حساب ${m.name}؟ سيخرج من كل أجهزته، ويفعّل حسابه من جديد بكلمة سر جديدة.${roles.length ? " أدواره القيادية تبقى كما هي." : ""}`,
        "إعادة التعيين",
      ))
    )
      return;
    const b = writeBatch(db);
    us.docs.forEach(d => b.delete(d.ref));
    b.set(doc(db, "numbers", m.num), {
      state: "reset",
      gen: (info?.gen || 0) + 1,
      keepRoles: has("admin") ? roles : [],
      keepRaht: has("admin") ? fr : "",
      at: serverTimestamp(),
    });
    b.set(doc(db, "activations", await activationKey(m.num, m.phone, m.dob, nid)), { number: m.num, name: m.name });
    await b.commit();
    audit("إعادة تعيين حساب", `${m.num} ${m.name}`);

    const ea = $("#mf-acc");
    if (ea) ea.innerHTML = '<span class="badge wait">بانتظار إعادة التفعيل</span>';
    toast("تمت إعادة التعيين. بلّغ العضو يفعّل حسابه من جديد");
  } catch (e) {
    toast("تعذّرت إعادة التعيين: " + e.message);
  }
}
Object.assign(LEAD, {
  async members() {
    const list = await allMembers();
    const st = {};
    await Promise.all(
      list.map(m =>
        numInfo(m.num).then(i => {
          st[m.num] = i?.state === "active" ? "on" : i?.state === "reset" ? "reset" : "off";
        }),
      ),
    );
    const nOn = list.filter(m => st[m.num] === "on").length;
    let flt = "all";
    $("#main").innerHTML = `${backBtn()}<h2 class="sec">الأعضاء (${list.length})</h2>
  <div class="card"><input id="mb-q" type="search" placeholder="بحث بالاسم أو الرقم">
   <div class="seg" id="mb-f" style="margin-top:10px"><button data-f="all" class="on">الكل (${list.length})</button><button data-f="on">مفعّل (${nOn})</button><button data-f="off">غير مفعّل (${list.length - nOn})</button></div>
   ${has("secretary") && list.length - nOn ? '<button class="btn block wasend" id="mb-rem" style="margin-top:10px">' + ICONS.wa + "تذكير غير المفعّلين</button>" : ""}
   ${has("secretary") ? '<button class="btn block soft" id="mb-add">+ إضافة عضو يدوياً</button>' : ""}</div>
  ${pdfBtn("mb-pdf", "تصدير القائمة PDF")}<div class="card list" id="mb-list"></div>`;
    if (wide()) splitView("اختر عضواً ليظهر ملفه هنا");
    const ACC = {
      on: '<span class="badge ok">مفعّل</span>',
      off: '<span class="badge no">غير مفعّل</span>',
      reset: '<span class="badge wait">بانتظار إعادة التفعيل</span>',
    };
    let shown = [];
    const pick = () => {
      const qq = toEnDigits($("#mb-q").value.trim());
      return list.filter(m => (!qq || m.name.includes(qq) || m.num.includes(qq)) && (flt === "all" || (flt === "on" ? st[m.num] === "on" : st[m.num] !== "on")));
    };
    $("#mb-pdf").onclick = e => {
      const name = $("#mb-q").value.trim() ? "نتيجة البحث" : { all: "كل الأعضاء", on: "المفعّلون", off: "غير المفعّلين" }[flt];
      exportPdf(e.currentTarget, `قائمة الأعضاء - ${name}`, () => membersPdf(shown, name));
    };
    const draw = () => {
      shown = pick();
      $("#mb-pdf").classList.toggle("hidden", !shown.length);
      $("#mb-list").innerHTML =
        shown
          .map(
            m =>
              wide()
                ? `<button class="it rowbtn trow ${S.openProf === m.num ? "sel" : ""}" data-prof="${esc(m.num)}">${fl(m, 26)}<span class="nm"><b>${esc(m.name)}</b><small dir="ltr">#${esc(m.num)}</small></span><span class="muted rl">${esc(m.rank || m.raht ? cardLine1(m) : "—")}</span><span class="muted">${esc(m.status || "")}</span>${ACC[st[m.num]]}</button>`
                : `<button class="it rowbtn" data-prof="${esc(m.num)}">${fl(m, 34)}<div class="grow"><b>${esc(m.name)}</b>${rankTag(m, true)}<div class="muted"><span dir="ltr">#${esc(m.num)}</span>${m.raht ? " · " + esc(m.raht) : ""} · ${esc(m.status || "")}</div><div style="margin-top:4px">${ACC[st[m.num]]}</div></div>${ICONS.chev}</button>`,
          )
          .join("") || '<p class="empty">لا نتائج.</p>';
      $("#mb-list")
        .querySelectorAll("[data-prof]")
        .forEach(
          e =>
            (e.onclick = () =>
              memberProfile(
                list.find(x => x.num === e.dataset.prof),
                list,
              )),
        );
    };
    // جاء من «انتهت الفترة التجريبية»: يُفتح ملف العضو مباشرة
    if (S.profGo) {
      const m = list.find(x => x.num === S.profGo);
      S.profGo = "";
      if (m) setTimeout(() => memberProfile(m, list));
    }
    $("#mb-q").oninput = draw;
    $("#mb-f")
      .querySelectorAll("button")
      .forEach(
        b =>
          (b.onclick = () => {
            flt = b.dataset.f;
            $("#mb-f")
              .querySelectorAll("button")
              .forEach(x => x.classList.toggle("on", x === b));
            draw();
          }),
      );
    draw();
    $("#mb-add") && ($("#mb-add").onclick = () => memberForm(null, list));
    $("#mb-rem") &&
      ($("#mb-rem").onclick = () => {
        const all = list.filter(m => st[m.num] !== "on"),
          l = all.filter(m => waPhone(m.phone));
        if (!l.length) return toast("لا يوجد رقم هاتف لغير المفعّلين");
        const w = document.createElement("div");
        w.className = "mdl center";
        document.body.append(w);
        const close = () => w.remove();
        const q = (i, sent) => {
          if (i >= l.length) {
            w.innerHTML = `<div class="box pop" style="text-align:center"><h3>انتهى</h3><p class="muted" style="font-weight:400">أُرسلت ${sent} من ${l.length} رسالة${all.length > l.length ? `، وتخطّينا ${all.length - l.length} بدون رقم هاتف` : ""}.</p><button class="btn block" data-a="x">إغلاق</button></div>`;
            w.onclick = e => {
              if (e.target.closest?.("[data-a]") || e.target === w) close();
            };
            return;
          }
          const m = l[i],
            text = activationMsg(m, m.num),
            url = `https://wa.me/${waPhone(m.phone)}?text=${encodeURIComponent(text)}`;
          w.innerHTML = `<div class="box pop" role="dialog" aria-modal="true" aria-label="تذكير ${esc(m.name)}"><div class="between"><h3 style="margin:0">${esc(m.name)}</h3><span class="muted">${i + 1} من ${l.length}</span></div>
        <div class="bar" style="margin:10px 0"><i style="width:${(i / l.length) * 100}%"></i></div>
        <div class="prevmsg" data-notr>${esc(text)}</div>
        <a class="btn block wasend" data-a="send" href="${url}" target="_blank" rel="noopener">${ICONS.wa}إرسال لـ ${esc(m.name.split(" ")[0])}</a>
        <div class="row" style="margin-top:8px"><button class="btn ghost" data-a="x">إيقاف</button><button class="btn ghost" data-a="skip">تخطّي</button></div></div>`;
          w.onclick = e => {
            const a = e.target.closest?.("[data-a]")?.dataset.a;
            if (a === "x" || e.target === w) return close();
            if (a === "skip") return q(i + 1, sent);
            if (a === "send") setTimeout(() => q(i + 1, sent + 1), 700);
          };
        };
        q(0, 0);
      });
  },
});
