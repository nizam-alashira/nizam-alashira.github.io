// لوحة القيادة على اللابتوب: الأرقام، وما يحتاج متابعة، واللقاء القادم، والتزام الرهوط، ورسوم الشهر
import { INACTIVE } from "../core/constants.js";
import { collection, db, doc, getDoc, getDocs, limit, orderBy, query } from "../core/firebase.js";
import { ICONS } from "../core/icons.js";
import { go } from "../core/navigation.js";
import { sideBadge } from "../core/sidebar.js";
import { S, activeYear, has, isStaff, typesFor } from "../core/state.js";
import { $, dayTile, esc, fmtDay, fmtMoney, pct } from "../core/utils.js";
import { monthRates } from "../shared/charts.js";
import { activatedCount, allMembers, payDocs } from "../shared/data.js";
import { meetingNear, mtName, pendingList } from "../shared/events.js";
import { feeDue, joinDue, lateOf, paidMonths, ymLabel, ymNow } from "../shared/fees.js";
import { fuList, fuTitle, rowsOf } from "../shared/follow-up.js";
import { flG, rahtBar } from "../shared/foulard.js";
import { appsTodo } from "../shared/interviews.js";
import { backfillStatus } from "./applications.js";

// الرسوم والغياب يحتاجان قراءة سجلات كثيرة: تُحسب مرة كل ربع ساعة، وتبقى أرقامها فقط على الجهاز
const KEY = "nz_dash",
  TTL = 15 * 60e3;
async function heavy(members, money) {
  const id = S.user.uid + (S.profile.followRaht || "");
  try {
    const c = JSON.parse(localStorage.getItem(KEY) || "null");
    if (c?.id === id && c.mon && Date.now() - c.t < TTL && !(S.savedAt > c.t && Date.now() - c.t > 60e3)) return c;
  } catch (e) {}
  const act = members.filter(m => !INACTIVE.has(m.status)),
    out = { id, t: Date.now(), fee: null, fu: null, mon: null };
  await Promise.allSettled([
    (async () => {
      if (!money) return;
      const by = {},
        fee = +S.settings.monthlyFee || 0,
        jf = +S.settings.joinFee || 0,
        now = ymNow(),
        due = members.filter(m => feeDue(m) > 0);
      const pays = (await payDocs(members)).docs.map(d => d.data());
      pays.forEach(p => (by[p.num] = by[p.num] || []).push(p));
      const f = { n: 0, sum: 0, paid: 0, all: due.length, got: 0 };
      const nums = new Set(due.map(m => m.num));
      due.forEach(m => {
        const pm = paidMonths(by[m.num]),
          o = lateOf(pm).length * fee + (joinDue(m) && !pm.join ? jf : 0);
        if (o > 0) f.n++;
        f.sum += o;
        if (pm.has(now)) f.paid++;
      });
      f.got = pays.filter(p => nums.has(p.num) && String(p.date || "").startsWith(now)).reduce((a, p) => a + (+p.amount || 0), 0);
      out.fee = f;
    })(),
    (async () => {
      const { rows, byMonth } = await rowsOf(act, activeYear(), new Date().getMonth() + 1);
      out.fu = fuList(rows).length;
      out.mon = monthRates(new Set(act.map(m => m.num)), byMonth, typesFor(activeYear())).map(x => [x.v, !!x.conf]);
    })(),
  ]);
  try {
    if (out.fu != null && (out.fee || !money)) localStorage.setItem(KEY, JSON.stringify(out));
  } catch (e) {}
  return out;
}
const card = (title, view, link, html) =>
  `<div class="card"><div class="between hct"><h3>${title}</h3><button class="lnk" data-to="${view}">${link}</button></div>${html}</div>`;

// آخر حركات الصندوق. رسوم العضو في اليوم نفسه بسطر واحد
async function lastMoves() {
  const out = [],
    by = {};
  (await getDocs(query(collection(db, "fund"), orderBy("date", "desc"), limit(30)))).docs.forEach(d => {
    const r = d.data(),
      k = r.source === "fees" && r.num + "|" + r.date;
    if (k && by[k]) {
      by[k].amount += +r.amount || 0;
      by[k].item = `رسوم – ${r.name || "#" + r.num}`;
      return;
    }
    out.push({ ...r, amount: +r.amount || 0 });
    if (k) by[k] = out[out.length - 1];
  });
  return out.slice(0, 4);
}
export async function viewDash() {
  const at = S.renderToken,
    money = has("finance") || has("senior") || !!S.profile.followRaht,
    members = await allMembers(),
    none = () => null;
  if (has("secretary")) backfillStatus().catch(() => {});
  const [on, apps, pend, H, mt, rk, moves] = await Promise.all([
    activatedCount(members).catch(none),
    has("secretary") ? appsTodo(members).catch(none) : null,
    has("attendance") ? pendingList().catch(none) : null,
    heavy(members, money).catch(() => ({})),
    meetingNear(1).catch(none),
    isStaff() ? getDoc(doc(db, "council", "rankings")).catch(none) : null,
    has("finance") ? lastMoves().catch(none) : null,
  ]);
  const act = members.filter(m => !INACTIVE.has(m.status)),
    rs =
      mt && (has("attendance") || has("training"))
        ? await getDocs(collection(db, "attendance", mt.id, "rsvp")).then(s => Object.fromEntries(s.docs.map(d => [d.id, d.data()])), none)
        : null;
  if (S.renderToken !== at) return;
  sideBadge("lead/apps", apps?.all || 0);
  sideBadge("lead/attendance", pend?.length || 0);
  const f = H.fee,
    kpi = (v, l) => `<div class="kpi"><div class="v">${v}</div><div class="l">${l}</div></div>`;
  const need = [
    apps?.news && ["apps", ICONS.apps, apps.news === 1 ? "طلب انتساب جديد" : `${apps.news} طلبات انتساب جديدة`, "بانتظار المراجعة", "مراجعة"],
    apps?.ready && ["apps", ICONS.apps, apps.ready === 1 ? "قرار مقابلة جاهز" : `قرارات مقابلات جاهزة: ${apps.ready}`, "بانتظار إكمال الطلب", "فتح"],
    apps?.trial && ["apps", ICONS.user, `انتهت الفترة التجريبية: ${apps.trial}`, "بانتظار التثبيت", "مراجعة"],
    ...(pend || []).slice(0, 2).map(m => ["attendance", ICONS.attendance, `<span data-notr>${esc(mtName(m))}</span>`, "بانتظار تأكيد الحضور", "فتح"]),
    f?.n && ["fees", ICONS.fees, f.n === 1 ? "عضو واحد متأخر بالرسوم" : f.n === 2 ? "عضوان متأخران بالرسوم" : `${f.n} ${f.n <= 10 ? "أعضاء متأخرون" : "عضواً متأخراً"} بالرسوم`, `المجموع ${fmtMoney(f.sum)}`, "مطالبة"],
    H.fu && ["overview", ICONS.overview, fuTitle(H.fu), "انقطاع أو غياب متكرر", "متابعة"],
  ].filter(Boolean);
  const n = k => act.filter(m => rs[m.num]?.status === k).length;
  const ranks = rk?.exists?.() && rk.data().year === activeYear() ? (rk.data().attend || []).filter(x => x.v != null) : [];
  $("#main").innerHTML = `<div class="kpis dk4">${kpi(members.length, "الأعضاء المضافون")}${on == null ? "" : kpi(on, "الحسابات المفعّلة")}${f ? kpi(fmtMoney(f.got), "المحصّل هذا الشهر") + kpi(fmtMoney(f.sum), "المتأخر الكلي") : ""}</div>
  <div class="hcol">
    <div class="card"><h3>يحتاج متابعتك</h3>${
      need.length
        ? `<div class="list">${need.map(([v, i, t, s, b]) => `<button class="it rowbtn" data-to="lead/${v}"><span class="ci">${i}</span><span class="grow"><b>${t}</b><small class="muted">${s}</small></span><span class="go">${b}</span></button>`).join("")}</div>`
        : '<p class="muted" style="margin:0">كل شيء مكتمل. لا يوجد ما يحتاج متابعة الآن.</p>'
    }</div>
    ${
      mt
        ? card(
            "الموعد القادم",
            has("attendance") || has("training") || has("finance") ? "lead/meetings" : "home",
            "التفاصيل",
            `<div class="it nxt">${dayTile(mt.date)}<div class="grow"><b ${mt.title ? "data-notr" : ""}>${esc(mtName(mt))}</b><small class="muted"><span>${esc(fmtDay(mt.date))}</span>${mt.start ? ` · <span dir="ltr">${esc(mt.start)}${mt.end ? " – " + esc(mt.end) : ""}</span>` : ""}</small></div></div>${
              rs && !mt.reg
                ? `<div class="rs4"><div><b>${n("حاضر")}</b><span>سيحضر</span></div><div><b>${n("متأخر")}</b><span>سيتأخر</span></div><div><b>${n("معتذر")}</b><span>معتذر</span></div><div><b>${act.filter(m => !rs[m.num]).length}</b><span>لم يرد</span></div></div>`
                : ""
            }`,
          )
        : ""
    }
    ${
      moves?.length
        ? card(
            "آخر حركات الصندوق",
            "lead/fund",
            "الصندوق",
            `<div class="mvs">${moves.map(r => `<div><span class="ci ${r.type === "in" ? "g" : ""}">${r.type === "in" ? ICONS.down : ICONS.up}</span><span class="grow"><b data-notr>${esc(r.item || "—")}</b><small class="muted" dir="ltr">${esc(r.date || "")}</small></span><b class="am ${r.type === "in" ? "in" : ""}" dir="ltr">${r.type === "in" ? "+" : "−"}${+r.amount.toFixed(2)}</b></div>`).join("")}</div>`,
          )
        : ""
    }
  </div>
  <div class="hcol">
    ${ranks.length ? card("التزام الرهوط بالحضور", "lead/overview", "المتابعة", `<div class="dbars">${ranks.map(x => `<div>${flG(x.k, 24)}<b data-notr>${esc(x.k)}</b><span class="bar"><i style="width:${Math.round(x.v * 100)}%;background:${rahtBar(x.k)}"></i></span><b dir="ltr">${pct(x.v)}</b></div>`).join("")}</div>`) : ""}
    ${
      f?.all
        ? card(
            `رسوم ${ymLabel(ymNow())}`,
            "lead/fees",
            "الرسوم",
            `<div class="between"><b class="bigt">${f.paid} من ${f.all}</b><span class="muted">دفعوا رسوم الشهر</span></div><span class="bar" style="display:block;margin-top:10px"><i style="width:${Math.round((f.paid / f.all) * 100)}%;background:var(--ok)"></i></span>`,
          )
        : ""
    }
    ${
      H.mon?.some(([v]) => v != null)
        ? card(
            "نسبة الالتزام شهرياً",
            "lead/overview",
            "المتابعة",
            `<div class="mch" role="img" aria-label="نسبة الالتزام لكل شهر">${Array.from({ length: 12 }, (_, i) => {
              const [v, conf] = H.mon[i] || [null];
              return `<div class="${v == null ? "na" : conf ? "cf" : ""}"><span dir="ltr">${v == null ? "" : Math.round(v * 100) + "<u>%</u>"}</span><i style="--v:${v || 0}"></i><b>${i + 1}</b></div>`;
            }).join("")}</div>`,
          )
        : ""
    }
  </div>`;
  $("#main")
    .querySelectorAll("[data-to]")
    .forEach(b => (b.onclick = () => go(...b.dataset.to.split("/"))));
}
