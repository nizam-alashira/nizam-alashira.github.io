// التقرير الشهري
import { NEEDLE } from "../core/navigation.js";
import { COUNTS, INACTIVE, LATE_EARLY, STATUSES } from "../core/constants.js";
import { toast } from "../core/dialogs.js";
import { collection, db, doc, getDoc, getDocs, orderBy, query } from "../core/firebase.js";
import { ICONS, topo } from "../core/icons.js";
import { OFF, S, has, monthKey, typesFor } from "../core/state.js";
import { $, esc, fmtMoney, pct, shareImage, today } from "../core/utils.js";
import { allMembers, meetingsOf, monthRecords, recordsOf } from "../shared/data.js";
import { mtName } from "../shared/events.js";
import { feeDue, feeMonthsAll, paidMonths, ymLabel, ymNow } from "../shared/fees.js";
import { flDraw, flG, flGroup, rahtBar, rahtColor } from "../shared/foulard.js";
import { groupKey } from "../shared/groups.js";
import { TK_DONE, tasksOfYear } from "../shared/tasks.js";
import { exportPdf, pdfBtn } from "../shared/pdf.js";
import { reportPdf } from "../shared/reports-pdf.js";
import { LEAD } from "./registry.js";

// كل قسم بيطلع بس للي إله صلاحية يقرأه: الرسوم للمالية والرائد الأكبر، والصندوق للمالية
async function reportData(ym) {
  const y = +ym.slice(0, 4),
    mo = +ym.slice(5),
    type = typesFor(y)[mo - 1],
    R = { ym, type, off: OFF(type) };
  const all = await allMembers(),
    act = all.filter(m => !INACTIVE.has(m.status));
  R.members = act.length;
  R.fresh = all.filter(m => (m.joinDate || "").startsWith(ym)).length;
  const nums = new Set(act.map(m => m.num));
  const sum = recs => {
    const c = {};
    STATUSES.forEach(k => (c[k] = 0));
    let n = 0,
      ok = 0;
    Object.entries(recs).forEach(([k, r]) => {
      if (!nums.has(k) || c[r.status] == null) return;
      c[r.status]++;
      n++;
      if (COUNTS.has(r.status)) ok++;
    });
    return { c, n, ok, v: n ? ok / n : null };
  };
  const recs = await monthRecords(mo, y);
  R.att = sum(recs);
  let py = y,
    pm = mo - 1;
  if (!pm) {
    pm = 12;
    py--;
  }
  const pt = typesFor(py)[pm - 1];
  if (type !== "مؤتمر" && pt !== "مؤتمر" && !OFF(pt) && R.att.n)
    try {
      R.prev = sum(await monthRecords(pm, py)).v;
    } catch (e) {}
  R.rahts = (S.settings.rahts || [])
    .map(k => {
      let n = 0,
        ok = 0;
      act.forEach(m => {
        const r = groupKey(m) === k && recs[m.num];
        if (r && STATUSES.includes(r.status)) {
          n++;
          if (COUNTS.has(r.status)) ok++;
        }
      });
      return { k, v: n ? ok / n : null };
    })
    .filter(x => x.v != null)
    .sort((a, b) => b.v - a.v);
  try {
    const d = await getDoc(doc(db, "attendance", ym));
    if (d.exists()) R.date = d.data().date || "";
  } catch (e) {}
  try {
    const q = await getDocs(collection(db, "attendance", ym, "ratings")),
      st = q.docs.map(d => +d.data().stars).filter(Boolean);
    if (st.length) R.stars = { v: st.reduce((a, b) => a + b, 0) / st.length, n: st.length };
  } catch (e) {}
  try {
    const tk = (await tasksOfYear(y)).filter(t => t.ym === ym);
    if (tk.length) {
      const mk = await Promise.all(
        tk.map(t =>
          getDocs(collection(db, "tasks", t.id, "status")).then(q => q.docs.filter(d => nums.has(d.id) && d.data().state === TK_DONE).length),
        ),
      );
      R.tasks = { n: tk.length, v: act.length ? mk.reduce((a, b) => a + b, 0) / (tk.length * act.length) : 0 };
    }
  } catch (e) {}
  try {
    const l = (await meetingsOf(y)).filter(m => m.extra && m.id.startsWith(ym));
    R.ex = (await Promise.all(l.map(async m => ({ t: mtName(m), ...sum(await recordsOf(m.id)) })))).filter(x => x.n);
  } catch (e) {
    R.ex = [];
  }
  if (has("finance") || has("senior"))
    try {
      const by = {};
      let got = 0;
      (await getDocs(collection(db, "payments"))).docs.forEach(d => {
        const p = d.data();
        if ((p.date || "").startsWith(ym)) got += +p.amount || 0;
        if ((p.date || "").slice(0, 7) <= ym) (by[p.num] || (by[p.num] = [])).push(p);
      });
      const due = act.filter(m => feeDue(m)),
        fee = +S.settings.monthlyFee || 0,
        fm = feeMonthsAll().filter(x => x <= ym);
      let paid = 0,
        late = 0,
        lateN = 0;
      due.forEach(m => {
        const pm = paidMonths(by[m.num]),
          l = fm.filter(x => !pm.has(x)).length;
        if (pm.has(ym)) paid++;
        if (l) {
          late += l * fee;
          lateN++;
        }
      });
      R.fees = { got, paid, due: due.length, late, lateN };
    } catch (e) {}
  if (has("finance"))
    try {
      let open = 0,
        tin = 0,
        tout = 0;
      (await getDocs(query(collection(db, "fund"), orderBy("date", "desc")))).docs.forEach(d => {
        const r = d.data(),
          a = +r.amount || 0,
          k = (r.date || "").slice(0, 7);
        if (k < ym) open += r.type === "in" ? a : -a;
        else if (k === ym) {
          if (r.type === "in") tin += a;
          else tout += a;
        }
      });
      R.fund = { open, tin, tout, end: open + tin - tout };
    } catch (e) {}
  return R;
}
const repN = v => String(+(+v || 0).toFixed(2));
// نفس الأقسام للصفحة وللصورة
function reportRows(R) {
  const o = [];
  if (R.fees)
    o.push([
      "الرسوم",
      [
        ["المحصّل خلال الشهر", fmtMoney(R.fees.got)],
        ["دفعوا رسوم الشهر", `${R.fees.paid} من ${R.fees.due}`],
        ["المتأخر حتى نهاية الشهر", R.fees.late ? `${fmtMoney(R.fees.late)} على ${R.fees.lateN}` : "لا يوجد"],
      ],
    ]);
  if (R.fund)
    o.push([
      "الصندوق",
      [
        ["رصيد أول الشهر", fmtMoney(R.fund.open)],
        ["الوارد", fmtMoney(R.fund.tin)],
        ["الصادر", fmtMoney(R.fund.tout)],
        ["رصيد آخر الشهر", fmtMoney(R.fund.end), 1],
      ],
    ]);
  const g = [
    ["الأعضاء المستمرون", String(R.members)],
    ["انضموا هذا الشهر", String(R.fresh)],
  ];
  if (R.stars) g.push(["تقييم اللقاء", `${repN(R.stars.v.toFixed(1))} من 5`]);
  if (R.tasks) g.push(["إتمام التكاليف", pct(R.tasks.v)]);
  o.push(["العشيرة", g]);
  if (R.ex?.length) {
    const n = R.ex.reduce((a, x) => a + x.n, 0),
      ok = R.ex.reduce((a, x) => a + x.ok, 0);
    o.push(["المشاركة الإضافية", [...R.ex.map(x => [x.t, `${x.ok} من ${x.n}`]), ["نسبة المشاركة", pct(ok / n), 1]]]);
  }
  return o;
}
const repTiles = R => [
  ["حضروا", R.att.c["حاضر"] + R.att.c["مغادرة مبكرة"]],
  ["تأخروا", R.att.c["متأخر"] + (R.att.c[LATE_EARLY] || 0)],
  ["بعذر", R.att.c["غائب بعذر"]],
  ["غابوا", R.att.c["غائب"]],
];
const repDelta = R => (R.prev == null || R.att.v == null ? "" : `الشهر السابق: ${pct(R.prev)}`);
async function reportImage(R) {
  const W = 1080,
    F = "'IBM Plex Sans Arabic',Tahoma,sans-serif",
    rows = reportRows(R),
    P = 56;
  try {
    await Promise.all([700, 600, 500].map(w => document.fonts.load(`${w} 40px ${F}`)));
  } catch (e) {}
  const logo = await new Promise(r => {
    const i = new Image();
    i.onload = () => r(i);
    i.onerror = () => r(null);
    i.src = "logo.svg";
  });
  const heroH = R.att.n ? 600 : 330,
    rh = R.rahts.length ? 110 + R.rahts.length * 62 + 34 : 0,
    H = heroH + 34 + (rh ? rh + 28 : 0) + rows.reduce((a, [, l]) => a + 96 + l.length * 62 + 22 + 28, 0) + 84;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const x = c.getContext("2d");
  x.direction = "rtl";
  x.textBaseline = "alphabetic";
  const rr = (X, Y, w, h, r) => {
    x.beginPath();
    x.moveTo(X + r, Y);
    x.arcTo(X + w, Y, X + w, Y + h, r);
    x.arcTo(X + w, Y + h, X, Y + h, r);
    x.arcTo(X, Y + h, X, Y, r);
    x.arcTo(X, Y, X + w, Y, r);
    x.closePath();
  };
  const T = (t, X, Y, sz, w, col, al = "right") => {
    x.font = `${w} ${sz}px ${F}`;
    x.fillStyle = col;
    x.textAlign = al;
    x.fillText(t, X, Y);
  };
  x.fillStyle = "#F8F5F4";
  x.fillRect(0, 0, W, H);
  x.save();
  x.beginPath();
  x.moveTo(0, 0);
  x.lineTo(W, 0);
  x.lineTo(W, heroH - 56);
  x.arcTo(W, heroH, W - 56, heroH, 56);
  x.arcTo(0, heroH, 0, heroH - 56, 56);
  x.closePath();
  x.clip();
  const g = x.createLinearGradient(0, 0, W * 0.8, heroH);
  g.addColorStop(0, "#D3203A");
  g.addColorStop(0.52, "#8E0E22");
  g.addColorStop(1, "#3B0A13");
  x.fillStyle = g;
  x.fillRect(0, 0, W, heroH);
  x.strokeStyle = "rgba(255,255,255,.12)";
  x.lineWidth = 2.4;
  for (let k = 1; k <= 13; k++) {
    x.beginPath();
    for (let d = 0; d <= 360; d += 5) {
      const t = (d * Math.PI) / 180,
        q = k * 80 * (1 + 0.16 * Math.sin(3 * t + k * 0.35) + 0.08 * Math.cos(5 * t - k * 0.2));
      x.lineTo(180 + q * Math.cos(t), 90 + q * Math.sin(t) * 0.78);
    }
    x.stroke();
  }
  x.restore();
  if (logo) x.drawImage(logo, W - P - 96, 50, 96, 96);
  T("التقرير الشهري", W - P - 120, 96, 42, 700, "#fff");
  T("عشيرة الجوالة · مجموعة الوفاق الكشفية", W - P - 120, 138, 25, 500, "#FFD9DE");
  T(ymLabel(R.ym), W - P, 232, 46, 700, "#fff");
  T([R.type, R.date].filter(Boolean).join(" · "), W - P, 276, 27, 500, "#FFD9DE");
  if (R.att.n) {
    x.direction = "ltr";
    T(pct(R.att.v), P, 250, 104, 700, "#fff", "left");
    x.direction = "rtl";
    T(repDelta(R) || "نسبة الحضور", P, 300, 25, 500, "#FFD9DE", "left");
    const w = (W - 2 * P - 3 * 20) / 4;
    repTiles(R).forEach(([l, v], i) => {
      const X = W - P - w - i * (w + 20);
      x.fillStyle = "rgba(255,255,255,.14)";
      rr(X, 370, w, 170, 30);
      x.fill();
      T(String(v), X + w / 2, 460, 62, 700, "#fff", "center");
      T(l, X + w / 2, 508, 27, 500, "#FFD9DE", "center");
    });
  }
  let Y = heroH + 34;
  const card = (h, t) => {
    x.fillStyle = "#fff";
    x.strokeStyle = "#EFE7E5";
    x.lineWidth = 2;
    rr(P - 16, Y, W - 2 * P + 32, h, 38);
    x.fill();
    x.stroke();
    T(t, W - P - 20, Y + 62, 33, 700, "#1D1416");
  };
  if (rh) {
    card(rh, "الحضور حسب الرهط");
    R.rahts.forEach((r, i) => {
      const y = Y + 124 + i * 62;
      flDraw(x, flGroup(r.k), W - P - 60, y - 29, 40);
      T(r.k, W - P - 74, y, 28, 500, "#1D1416");
      x.fillStyle = "#EFE6E4";
      rr(P + 130, y - 22, W - 2 * P - 420, 24, 12);
      x.fill();
      const bw = (W - 2 * P - 420) * r.v;
      if (bw > 24) {
        x.fillStyle = rahtColor(r.k);
        rr(P + 130 + (W - 2 * P - 420) - bw, y - 22, bw, 24, 12);
        x.fill();
      }
      x.direction = "ltr";
      T(pct(r.v), P + 20, y, 28, 700, "#1D1416", "left");
      x.direction = "rtl";
    });
    Y += rh + 28;
  }
  rows.forEach(([t, l]) => {
    const h = 96 + l.length * 62 + 22;
    card(h, t);
    l.forEach(([k, v, b], i) => {
      const y = Y + 126 + i * 62;
      if (i) {
        x.strokeStyle = "#F1EAE8";
        x.beginPath();
        x.moveTo(P + 20, y - 41);
        x.lineTo(W - P - 20, y - 41);
        x.stroke();
      }
      x.font = `500 28px ${F}`;
      let kk = k;
      while (x.measureText(kk).width > 600 && kk.length > 8) kk = kk.slice(0, -2);
      if (kk !== k) kk += "…";
      T(kk, W - P - 20, y, 28, 500, b ? "#1D1416" : "#75676A");
      T(v, P + 20, y, 30, 700, b ? "#C2162F" : "#1D1416", "left");
    });
    Y += h + 28;
  });
  T(`نظام العشيرة · ${today()}`, W / 2, H - 40, 23, 500, "#75676A", "center");
  return c.toDataURL("image/png");
}
Object.assign(LEAD, {
  async report() {
    const st = S.settings.feeStart || "2026-12",
      now = ymNow(),
      l = [];
    let [y, m] = st.split("-").map(Number);
    for (;;) {
      const k = monthKey(m, y);
      if (k > now) break;
      l.unshift(k);
      if (++m > 12) {
        m = 1;
        y++;
      }
    }
    if (!l.length) l.push(now);
    $("#main").innerHTML =
      `<div class="ypick"><label for="rp-m">الشهر</label><select id="rp-m" style="max-width:190px">${l.map(k => `<option value="${k}">${ymLabel(k)}</option>`).join("")}</select></div><div id="rp"></div>`;
    let token = 0;
    const draw = async () => {
      const t = ++token,
        box = $("#rp"),
        ym = $("#rp-m").value;
      box.innerHTML = `<div class="cload" role="status" aria-label="جارٍ التجهيز">${NEEDLE}</div>`;
      const R = await reportData(ym);
      if (t !== token || !box.isConnected) return;
      const A = R.att,
        dl = repDelta(R);
      box.innerHTML = `<div class="hero">${topo(60, 20, 0.11)}<div class="rph"><div><h2>${ymLabel(ym)}</h2><small><span>${esc(R.type)}</span>${R.date ? ` · <span dir="ltr">${esc(R.date)}</span>` : ""}</small></div>${A.n ? `<b dir="ltr">${pct(A.v)}</b>` : ""}</div>
      ${
        A.n
          ? `<small>${dl || "نسبة الحضور"}</small><div class="qk rpk">${repTiles(R)
              .map(([k, v]) => `<div><b>${v}</b><span>${k}</span></div>`)
              .join("")}</div>`
          : `<small>${R.off ? "لا لقاء في هذا الشهر." : "لم يُسجَّل حضور هذا الشهر بعد."}</small>`
      }</div>
    <button class="btn block" id="rp-sh" style="margin:0 0 14px">${ICONS.share.replace("<svg", '<svg class="ico"')} مشاركة التقرير صورة</button>${pdfBtn("rp-pdf")}
    ${R.rahts.length ? `<div class="card"><h3>الحضور حسب الرهط</h3><div class="hbars">${R.rahts.map(r => `<div class="r fr"><span class="flr">${flG(r.k, 24)}<span>${esc(r.k)}</span></span><div class="t"><i style="width:${r.v * 100}%;background:${rahtBar(r.k)}"></i></div><b>${pct(r.v)}</b></div>`).join("")}</div></div>` : ""}
    ${reportRows(R)
      .map(
        ([t, rows]) =>
          `<div class="card"><h3>${t}</h3>${rows.map(([k, v, b]) => `<div class="kv"><span>${esc(k)}</span><b ${b ? 'style="color:var(--red)"' : ""}>${esc(v)}</b></div>`).join("")}</div>`,
      )
      .join("")}
    <p class="muted" style="text-align:center;font-size:13px">التقرير أرقام فقط، بدون أسماء.</p>`;
      $("#rp-pdf").onclick = e => exportPdf(e.currentTarget, `التقرير الشهري - ${ymLabel(ym)}`, () => reportPdf(R, ymLabel(ym), repTiles(R), reportRows(R)));
      $("#rp-sh").onclick = async e => {
        const b = e.currentTarget;
        b.disabled = true;
        try {
          const url = await reportImage(R);
          const w = document.createElement("div");
          w.className = "mdl center";
          w.innerHTML = `<div class="box mcard rpi" role="dialog" aria-modal="true" aria-label="التقرير الشهري"><div class="rps"><img src="${url}" alt="تقرير ${ymLabel(ym)}"></div><button class="btn block" data-a="s">مشاركة أو حفظ</button><button class="btn block ghost" data-a="x" style="margin-top:8px">إغلاق</button></div>`;
          w.onclick = ev => {
            const a = ev.target.dataset?.a;
            if (a === "s") shareImage(url, `report-${ym}.png`, "التقرير الشهري");
            else if (a === "x" || ev.target === w) w.remove();
          };
          document.body.append(w);
        } catch (x) {
          toast("تعذّر إنشاء الصورة");
        }
        b.disabled = false;
      };
    };
    $("#rp-m").onchange = draw;
    await draw();
  },
});
