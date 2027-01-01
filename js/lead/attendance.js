// الحضور والغياب: المسح والتسجيل والتأكيد
import { hold } from "../core/page.js";
import { serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { COUNTS, INACTIVE, LATE_EARLY, RSVP, STATUSES } from "../core/constants.js";
import { ask, toast } from "../core/dialogs.js";
import { audit, collection, db, deleteDoc, doc, getDocs, setDoc, writeBatch } from "../core/firebase.js";
import { ICONS } from "../core/icons.js";
import { go } from "../core/navigation.js";
import { S, has, viewYear, yearPick } from "../core/state.js";
import { $, dayName, dayTile, esc, fmtDay, pad4, t12, toEnDigits, today } from "../core/utils.js";
import { allMembers, meetingsOf, recordsOf } from "../shared/data.js";
import { evKind, evOver, evPos, evWait, mtName } from "../shared/events.js";
import { fl, flG, flTitle } from "../shared/foulard.js";
import { groupByRaht, groupKey, groupOpts } from "../shared/groups.js";
import { exportPdf, pdfBtn } from "../shared/pdf.js";
import { attendancePdf } from "../shared/reports-pdf.js";
import { LEAD } from "./registry.js";

Object.assign(LEAD, {
  async attendance() {
    const y = viewYear(),
      can = has("attendance");
    $("#main").innerHTML = `${yearPick()}<div id="al"></div>`;
    const [mts, mem] = await Promise.all([meetingsOf(y), allMembers()]),
      act = mem.filter(x => !INACTIVE.has(x.status)),
      box = $("#al");
    if (!box) return;
    if (!mts.length) {
      box.innerHTML = `<div class="card" style="text-align:center"><p class="muted" style="margin:4px 0 12px">لا توجد مواعيد مضافة لسنة ${y}.</p><button class="btn block" id="al-add">إضافة موعد</button></div>`;
      $("#al-add").onclick = () => go("lead", "meetings");
      return;
    }
    // عدد المسجّلين لكل موعد. من بقي في الاحتياط لا يُحسب عليه الموعد
    const cnt = {};
    await Promise.all(
      mts
        .filter(m => m.date <= today())
        .map(async m => {
          const r = await recordsOf(m.id).catch(() => ({}));
          cnt[m.id] = act.filter(x => r[x.num]).length;
        }),
    );
    if (!box.isConnected) return;
    const row = (m, now) =>
      `<button class="it rowbtn mtr ${now ? "now" : ""}" data-mt="${esc(m.id)}">${dayTile(m.date)}<div class="grow"><b ${m.title ? "data-notr" : ""}>${esc(mtName(m))}</b><small class="muted"><span>${esc(evKind(m))}</span> · <span>${esc(dayName(m.date))}</span></small><div class="mtb">${m.date > today() ? '<span class="badge">قادم</span>' : (tot => `<span class="badge ${m.closed || cnt[m.id] >= tot ? "ok" : "wait"}">سُجّل ${cnt[m.id]} من ${tot}</span>${evOver(m) && !m.closed && cnt[m.id] < tot ? '<span class="badge no">بانتظار التأكيد</span>' : ""}`)(Math.max(cnt[m.id], act.length - evWait(m)))}${m.extra ? '<span class="rk rk-x" style="margin:0">إضافي · لا يُحتسب</span>' : ""}</div></div>${ICONS.chev}</button>`;
    const now = mts.filter(m => m.date === today()),
      rest = mts.filter(m => m.date !== today());
    box.innerHTML = `${now.length ? `<p class="grp">موعد اليوم</p><div class="card list">${now.map(m => row(m, 1)).join("")}</div>` : ""}${rest.length ? `${now.length ? '<p class="grp">باقي المواعيد</p>' : ""}<div class="card list">${rest.map(m => row(m)).join("")}</div>` : ""}
    <p class="muted" style="text-align:center;font-size:13px;margin:4px 0 0">تُضاف المواعيد وتُعدَّل من صفحة <button class="lnk" id="al-go" style="display:inline;min-height:0">اللقاءات والأنشطة</button></p>`;
    $("#al-go").onclick = () => go("lead", "meetings");
    box.querySelectorAll("[data-mt]").forEach(
      b =>
        (b.onclick = () =>
          LEAD.attOpen(
            mts.find(m => m.id === b.dataset.mt),
            act,
          )),
    );
  },
  // جلسة لقاء واحد: المسح والإحصاء وقائمة الأعضاء. الموعد للعرض فقط، ويُعدَّل من صفحة اللقاءات
  async attOpen(mt, members) {
    S.inner = true;
    hold();
    $("#h-title").textContent = mtName(mt);
    const [r1, r2] = await Promise.all([recordsOf(mt.id), getDocs(collection(db, "attendance", mt.id, "rsvp")).catch(() => null)]),
      recs = r1,
      rsvp = {};
    r2?.docs.forEach(d => (rsvp[d.id] = d.data()));
    const mins = t => {
        const [h, m] = String(t).split(":").map(Number);
        return h * 60 + m;
      },
      hm = n => `${String(Math.floor(n / 60) % 24).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`,
      start = mt.start || S.settings.defaultStart,
      end = mt.end || "",
      cut = hm(mins(start) + Math.max(0, +(mt.grace ?? S.settings.grace ?? 10))),
      live = mt.date === today(),
      future = mt.date > today(),
      has = !mt.noRsvp;
    $("#main").innerHTML =
      `<div class="card ath"><div class="mt">${dayTile(mt.date)}<div class="grow"><h3 ${mt.title ? "data-notr" : ""}>${esc(mtName(mt))}</h3><span class="muted"><span>${esc(evKind(mt))}</span> · ${esc(fmtDay(mt.date))}</span></div>${mt.extra ? '<span class="rk rk-x">لا يُحتسب</span>' : ""}</div>
      <div class="sess"><div><span class="muted">البداية</span><b data-notr>${t12(start)}</b></div><div><span class="muted">متأخر بعد</span><b data-notr>${t12(cut)}</b></div><div><span class="muted">النهاية</span><b data-notr>${t12(end) || "—"}</b></div></div>
      ${
        live
          ? `<div class="seg two" id="at-mode" style="margin-top:14px"><button data-md="in" class="on">الوصول</button><button data-md="out">المغادرة</button></div>
      <button class="btn block" id="at-scan">${ICONS.scan} بدء المسح</button><div id="reader" class="hidden" style="margin-top:12px"></div><div id="at-last"></div>`
          : `<p class="msg info" style="margin:14px 0 0">${future ? "المسح يُفتح يوم الموعد." : "انتهى يوم الموعد، والتسجيل يدوي من القائمة."}</p>`
      }</div>
    ${has ? `<div class="card"><h3>${mt.reg ? "التسجيل" : "ما أعلنه الأعضاء"}</h3><div class="tally" id="at-tally"></div></div>` : ""}
    ${future ? "" : pdfBtn("at-pdf", "تصدير كشف الحضور PDF")}<div class="card"><div class="between"><h3 style="margin:0">الأعضاء</h3><span class="muted" id="at-count"></span></div>
      <input id="at-q" type="search" placeholder="بحث بالاسم أو رقم العضوية" autocomplete="off" style="margin-top:10px">
      <div class="row" style="margin-top:8px"><select id="at-show" aria-label="عرض"></select><select id="at-raht" aria-label="المجموعة">${groupOpts(members)}</select></div>
      <div id="at-list" style="margin-top:8px"></div>
      ${future ? "" : '<button class="btn block ghost" id="at-close">تأكيد الموعد: تسجيل من لم يحضر</button>'}</div>`;
    const pos = x => evPos(mt, rsvp[x.num]),
      RG = { in: ["مسجّل", "حاضر"], wait: ["احتياط", "متأخر"], out: ["انسحب", "معتذر"], "": ["لم يسجّل", ""] };
    const now = () => new Date().toTimeString().slice(0, 5),
      isIn = x => COUNTS.has(recs[x.num]?.status),
      isOut = x => /^غائب/.test(recs[x.num]?.status || ""),
      isEarly = s => s === "مغادرة مبكرة" || s === LATE_EARLY,
      isLate = s => s === "متأخر" || s === LATE_EARLY;
    const dur = n =>
      n === 1
        ? "دقيقة"
        : n === 2
          ? "دقيقتين"
          : n <= 10
            ? `${n} دقائق`
            : n < 60
              ? `${n} دقيقة`
              : `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")} ساعة`;
    $("#at-show").value = "all";
    let show = "all";
    let shown = [];
    const draw = () => {
      $("#at-count").textContent = `سُجّل ${members.filter(x => recs[x.num]).length} من ${members.length}`;
      const c = k => members.filter(x => rsvp[x.num]?.status === k).length;
      if (has && mt.reg) {
        const k = v => members.filter(x => pos(x).k === v).length;
        $("#at-tally").innerHTML =
          `<div class="t-ok"><b>${k("in")}</b><span>مسجّل</span></div><div class="t-wa"><b>${k("wait")}</b><span>احتياط</span></div><div class="t-no"><b>${k("out")}</b><span>انسحب</span></div><div><b>${k("")}</b><span>لم يسجّل</span></div>`;
      } else if (has)
        $("#at-tally").innerHTML =
          `<div class="t-ok"><b>${c("حاضر")}</b><span>سيحضر</span></div><div class="t-wa"><b>${c("متأخر")}</b><span>سيتأخر</span></div><div class="t-no"><b>${c("معتذر")}</b><span>معتذر</span></div><div><b>${members.filter(x => !rsvp[x.num]).length}</b><span>لم يرد</span></div>`;
      const q = toEnDigits($("#at-q").value).trim().toLowerCase(),
        rf = $("#at-raht").value,
        G = members.filter(x => !rf || groupKey(x) === rf);
      const V = [
        ["all", "كل الحالات", () => true],
        ["todo", "لم يُسجَّلوا", x => !recs[x.num]],
        ["in", "حضروا", isIn],
        ["late", "تأخروا", x => isLate(recs[x.num]?.status)],
        ["early", "غادروا مبكراً", x => isEarly(recs[x.num]?.status)],
        ["out", "غابوا", isOut],
        ...(mt.reg
          ? [
              ["reg", "المسجّلون", x => pos(x).k === "in"],
              ["wait", "الاحتياط", x => pos(x).k === "wait"],
            ]
          : has
            ? [["exc", "أعلنوا اعتذاراً", x => rsvp[x.num]?.status === "معتذر"]]
            : []),
      ];
      $("#at-show").innerHTML = V.map(
        ([k, t, f]) => `<option value="${k}" ${k === show ? "selected" : ""}>${t} (${G.filter(f).length})</option>`,
      ).join("");
      const l = G.filter(x => (q ? x.name.toLowerCase().includes(q) || x.num.includes(q.replace(/^#/, "")) : V.find(v => v[0] === show)[2](x)));
      shown = l;
      $("#at-pdf")?.classList.toggle("hidden", !l.length);
      const row = x => {
        const rc = recs[x.num] || {},
          rv = rsvp[x.num],
          s = rc.status || "",
          ch = [];
        if (COUNTS.has(s) && rc.time)
          ch.push(
            `<span class="ach ${isLate(s) ? "w" : "g"}"><span>وصل</span> <b data-notr>${t12(rc.time)}</b>${isLate(s) && mins(rc.time) > mins(start) ? ` <span>· تأخر ${dur(mins(rc.time) - mins(start))}</span>` : ""}</span>`,
          );
        if (rc.leave)
          ch.push(
            `<span class="ach ${isEarly(s) ? "w" : "g"}"><span>غادر</span> <b data-notr>${t12(rc.leave)}</b>${isEarly(s) && end && mins(rc.leave) < mins(end) ? ` <span>· قبل النهاية بـ ${dur(mins(end) - mins(rc.leave))}</span>` : ""}</span>`,
          );
        if (mt.reg) {
          const [t, c] = RG[pos(x).k];
          ch.push(`<span class="rvt ${c}">${t}</span>`);
        } else if (!s && has)
          ch.push(RSVP[rv?.status] ? `<span class="rvt ${rv.status}">أعلن: ${RSVP[rv.status]}</span>` : '<span class="rvt">لم يرد</span>');
        const note = rc.excuse || (!s || /^غائب/.test(s) ? rv?.note : "") || "";
        return `<div class="am"><div class="am1">${fl(x, 34)}<div class="grow"><b data-notr>${esc(x.name)}</b><small>${esc(flTitle(x))} · <span dir="ltr">#${esc(x.num)}</span></small></div>
        <button class="amb ${s ? "st-" + s.split(" ")[0] : ""}" data-ar="${esc(x.num)}" ${future ? "disabled" : ""} aria-label="حالة ${esc(x.name)}">${s ? (s === LATE_EARLY ? "متأخر + غادر" : s) : future ? "—" : "تسجيل"}</button></div>
        ${ch.length || note ? `<div class="am2">${ch.join("")}${note ? `<span class="amn" data-notr>${esc(note)}</span>` : ""}</div>` : ""}</div>`;
      };
      $("#at-list").innerHTML = !l.length
        ? `<p class="empty" style="margin:8px 0">${q ? "لا نتائج." : show === "todo" ? "كل الأعضاء مسجّلون" : "لا أحد."}</p>`
        : q || rf
          ? l.map(row).join("")
          : Object.entries(groupByRaht(l))
              .filter(([, a]) => a.length)
              .map(([k, a]) => {
                const all = members.filter(x => groupKey(x) === k);
                return `<p class="agh">${flG(k, 24)}<span>${esc(k)}</span><small>سُجّل ${all.filter(x => recs[x.num]).length} من ${all.length}</small></p>${a.map(row).join("")}`;
              })
              .join("");
      $("#at-list")
        .querySelectorAll("[data-ar]")
        .forEach(b => (b.onclick = () => edit(b.dataset.ar)));
    };
    $("#at-pdf") &&
      ($("#at-pdf").onclick = e => {
        const g = [$("#at-raht").value, show !== "all" && $("#at-show").selectedOptions[0].textContent.replace(/ \(\d+\)$/, "")].filter(Boolean).join("، ") || "كل الأعضاء";
        exportPdf(e.currentTarget, `كشف حضور - ${mtName(mt)}`, () =>
          attendancePdf(
            { name: mtName(mt), date: mt.date, start, end },
            shown.map(x => {
              const rc = recs[x.num] || {};
              return { m: x, st: rc.status === LATE_EARLY ? "متأخر + غادر مبكراً" : rc.status || "", time: rc.time, leave: rc.leave, note: rc.excuse };
            }),
            g,
          ),
        );
      });
    const ref = n => doc(db, "attendance", mt.id, "records", n);
    const save = async (n, d) => {
      const rec = { status: d.status, by: S.user.uid, at: serverTimestamp() };
      ["time", "leave", "excuse"].forEach(k => {
        if (d[k]) rec[k] = d[k];
      });
      await setDoc(ref(n), d.status === LATE_EARLY ? { ...rec, status: "متأخر", early: true } : rec);
      recs[n] = { ...d };
      draw();
      audit("حضور", `${n} ${mt.id} ${d.status}`);
    };
    // التسجيل اليدوي: الحالة أولاً، ثم الأوقات التي تلزمها
    function edit(n) {
      const x = members.find(m => m.num === n),
        rc = recs[n] || {},
        w = document.createElement("div");
      let st = rc.status || "";
      w.className = "mdl center";
      w.innerHTML = `<div class="box pop" role="dialog" aria-modal="true" aria-label="تسجيل الحضور"><h3 class="flr">${fl(x, 34)}<span data-notr>${esc(x.name)}</span></h3>
      <div class="stg">${STATUSES.map(s => `<button type="button" data-s="${s}">${s}</button>`).join("")}</div>
      <div class="row" style="align-items:flex-end"><div id="e-tw"><label for="e-t">وقت الوصول</label><input id="e-t" type="time" value="${esc(rc.time || "")}"></div><div id="e-lw"><label for="e-l">وقت المغادرة</label><input id="e-l" type="time" value="${esc(rc.leave || "")}"></div></div>
      <div id="e-xw"><label for="e-x">العذر أو ملاحظة <span class="opt">(اختياري)</span></label><input id="e-x" maxlength="150" value="${esc(rc.excuse || (!rc.status && rsvp[n]?.note) || "")}"></div>
      <div class="row" style="margin-top:14px">${rc.status ? '<button class="btn danger" data-a="del">مسح التسجيل</button>' : '<button class="btn ghost" data-a="x">إلغاء</button>'}<button class="btn" data-a="ok">حفظ</button></div>${rc.status ? '<button class="btn block ghost" data-a="x" style="margin-top:8px">إلغاء</button>' : ""}</div>`;
      const ui = () => {
        w.querySelectorAll("[data-s]").forEach(b => b.classList.toggle("on", b.dataset.s === st));
        const c = COUNTS.has(st);
        w.querySelector("#e-tw").classList.toggle("hidden", !c);
        w.querySelector("#e-lw").classList.toggle("hidden", !c);
      };
      w.onclick = async e => {
        const s = e.target.closest?.("[data-s]")?.dataset.s,
          a = e.target.closest?.("[data-a]")?.dataset.a,
          T = w.querySelector("#e-t"),
          L = w.querySelector("#e-l");
        if (s) {
          st = s;
          if (live) {
            if (COUNTS.has(s) && !T.value) T.value = now();
            if (isEarly(s) && !L.value) L.value = now();
          }
          return ui();
        }
        if (e.target === w || a === "x") return w.remove();
        if (a === "del") {
          if (!(await ask("مسح تسجيل هذا العضو؟", "مسح"))) return;
          await deleteDoc(ref(n));
          delete recs[n];
          audit("حذف حضور", `${mt.id} ${n}`);
          w.remove();
          draw();
          return toast("تم مسح التسجيل");
        }
        if (a === "ok") {
          if (!st) return toast("اختر الحالة");
          const c = COUNTS.has(st),
            t = c ? T.value : "",
            v = c ? L.value : "";
          if (isEarly(st) && !v && !mt.noRsvp) return toast("اكتب وقت المغادرة");
          if (t && v && v <= t) return toast("وقت المغادرة يجب أن يكون بعد الوصول");
          try {
            await save(n, { status: st, time: t, leave: v, excuse: w.querySelector("#e-x").value.trim() });
            w.remove();
            toast("تم الحفظ");
          } catch (err) {
            toast("تعذّر الحفظ: " + err.message);
          }
        }
      };
      document.body.append(w);
      ui();
    }
    // من لم يُسجَّل: غائب، ومن اعتذر أو انسحب بسبب: غائب بعذر. الاحتياط ومن انضم بعد الموعد لا يُحسب عليهم
    $("#at-close") &&
      ($("#at-close").onclick = async () => {
        const un = members.filter(x => !recs[x.num]),
          wait = mt.reg ? un.filter(x => pos(x).k === "wait") : [],
          late = un.filter(x => (x.joinDate || "") > mt.date && !wait.includes(x)),
          left = un.filter(x => !wait.includes(x) && !late.includes(x)),
          isExc = x => (mt.reg ? pos(x).k === "out" && !!rsvp[x.num]?.note : rsvp[x.num]?.status === "معتذر"),
          exc = left.filter(isExc).length;
        if (!left.length && mt.closed) return toast("الموعد مؤكّد");
        const skip = [wait.length && `${wait.length} في الاحتياط`, late.length && `${late.length} انضموا بعد الموعد`].filter(Boolean).join("، ");
        if (
          !(await ask(
            `${left.length ? `تسجيل ${left.length} عضو لم يُسجَّل حضورهم: ${exc} «غائب بعذر» و${left.length - exc} «غائب».` : "كل الأعضاء مسجّلون. تأكيد الموعد؟"}${skip ? ` لا يُحسب على: ${skip}.` : ""}`,
            "تأكيد",
            false,
          ))
        )
          return;
        const b = writeBatch(db);
        left.forEach(x => {
          const st = isExc(x) ? "غائب بعذر" : "غائب",
            r = { status: st, by: S.user.uid, at: serverTimestamp() };
          if (st === "غائب بعذر" && rsvp[x.num].note) r.excuse = rsvp[x.num].note;
          b.set(ref(x.num), r);
          recs[x.num] = { status: st, excuse: r.excuse || "" };
        });
        b.update(doc(db, "attendance", mt.id), { closed: true });
        await b.commit();
        mt.closed = true;
        audit("تأكيد لقاء", `${mt.id}: ${left.length}`);
        toast("تم تأكيد الموعد");
        draw();
      });
    $("#at-q").addEventListener("input", draw);
    $("#at-raht").addEventListener("change", draw);
    $("#at-show").addEventListener("change", e => {
      show = e.target.value;
      draw();
    });
    draw();
    if (!live) return;
    // ---------- المسح: مرة واحدة للوصول ومرة واحدة للمغادرة، وما بعدها يدوي فقط ----------
    let mode = "in",
      scanner = null;
    const last = h => {
      const e = $("#at-last");
      if (e) e.innerHTML = h;
    };
    $("#at-mode")
      .querySelectorAll("button")
      .forEach(
        b =>
          (b.onclick = () => {
            mode = b.dataset.md;
            last("");
            $("#at-mode")
              .querySelectorAll("button")
              .forEach(x => x.classList.toggle("on", x === b));
          }),
      );
    const stop = async () => {
      if (scanner) {
        await scanner.stop().catch(() => {});
        scanner = null;
      }
      const r = $("#reader");
      if (r) {
        r.classList.add("hidden");
        $("#at-scan").innerHTML = `${ICONS.scan} بدء المسح`;
      }
    };
    $("#at-scan").onclick = async () => {
      if (scanner) return stop();
      if (mt.date !== today()) return toast("المسح يُفتح يوم الموعد");
      $("#reader").classList.remove("hidden");
      $("#at-scan").innerHTML = "إيقاف المسح";
      scanner = new Html5Qrcode("reader");
      let lc = "",
        la = 0,
        busy = false;
      const big = (x, s, t, w) => {
        last(
          `<div class="scanok ${w ? "late" : ""}">${fl(x, 46, "on")}<b data-notr>${esc(x.name)}</b><span>${s} · <span dir="ltr">${t}</span></span></div>`,
        );
        if (navigator.vibrate) navigator.vibrate(w ? [60, 60, 60] : 80);
      };
      const done = (x, t) => last(`<p class="msg info"><b data-notr>${esc(x.name)}</b> · ${t}</p>`);
      await scanner
        .start({ facingMode: "environment" }, { fps: 10, qrbox: 220 }, async txt => {
          if (!document.body.contains($("#reader"))) return stop();
          if (busy || !txt.startsWith("NZ:")) return;
          const n = pad4(txt.slice(3)),
            t0 = Date.now();
          if (n + mode === lc && t0 - la < 4000) return;
          lc = n + mode;
          la = t0;
          const x = members.find(m => m.num === n);
          if (!x) return last(`<p class="msg err">#${n} غير موجود في القائمة</p>`);
          const rc = recs[n] || {},
            t = now();
          busy = true;
          try {
            if (mode === "in") {
              if (COUNTS.has(rc.status)) return done(x, `مسجّل مسبقاً${rc.time ? ` <span data-notr>${t12(rc.time)}</span>` : ""}`);
              const st = t > cut ? "متأخر" : "حاضر";
              await save(n, { status: st, time: t });
              return big(x, st, t, st === "متأخر");
            }
            if (!COUNTS.has(rc.status)) return last(`<p class="msg err"><b data-notr>${esc(x.name)}</b> · سجّل وصوله أولاً</p>`);
            if (rc.leave) return done(x, `مغادرته مسجّلة <span data-notr>${t12(rc.leave)}</span>`);
            const early = !!end && t < end,
              st = !early ? rc.status : isLate(rc.status) ? LATE_EARLY : "مغادرة مبكرة";
            await save(n, { ...rc, status: st, leave: t });
            big(x, early ? "مغادرة مبكرة" : "غادر بعد النهاية", t, early);
          } catch (e) {
            last(`<p class="msg err">تعذّر الحفظ: ${esc(e.message)}</p>`);
          } finally {
            busy = false;
          }
        })
        .catch(e => {
          stop();
          last(`<p class="msg err">تعذّر فتح الكاميرا: ${esc(e)}</p>`);
        });
    };
  },
});
