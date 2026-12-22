// متابعة الغياب ورسائل الاطمئنان
import { INACTIVE } from "../core/constants.js";
import { ICONS } from "../core/icons.js";
import { go } from "../core/navigation.js";
import { S, activeYear, has, myName, viewYear } from "../core/state.js";
import { $, esc } from "../core/utils.js";
import { computeStats, lastSeen, onceN, wentIn } from "./commitment.js";
import { allMembers, monthRecords, myRecords } from "./data.js";
import { fl } from "./foulard.js";
import { waPhone } from "./whatsapp.js";

// من بحاجة إلى متابعة بسبب الغياب: الانقطاع أولاً، ثم المتقطع، ثم الاعتذارات
export const FU = ["cut", "gap", "exc"];
export const fuList = rows =>
  rows
    .map(x => ({ ...x, fu: x.st.alerts.find(a => FU.includes(a.k)) }))
    .filter(x => x.fu)
    .sort((a, b) => FU.indexOf(a.fu.k) - FU.indexOf(b.fu.k) || b.st.run - a.st.run || b.st.c["غائب"] - a.st.c["غائب"]);
// سجلات سنة كاملة للأعضاء، ومعها السنة السابقة فقط إن وُجد من لم يحضر بعد هذه السنة
export async function rowsOf(members, y, upTo = 12) {
  const load = async (yy, n) => {
    const M = await Promise.all(Array.from({ length: n }, (_, i) => monthRecords(i + 1, yy)));
    return {
      M,
      of: num => {
        const r = {};
        M.forEach((mr, i) => {
          if (mr[num]) r[i + 1] = mr[num].status;
        });
        return r;
      },
    };
  };
  const cur = await load(y, upTo);
  let prev = null;
  if (y > (+S.settings.firstYear || 2026) && members.some(m => !INACTIVE.has(m.status) && !wentIn(cur.of(m.num), y)))
    prev = await load(y - 1, 12).catch(() => null);
  return { byMonth: cur.M, rows: members.map(m => ({ ...m, st: computeStats(cur.of(m.num), m, prev?.of(m.num)) })) };
}
export const prevRecs = async (num, recs, y = viewYear()) =>
  y > (+S.settings.firstYear || 2026) && !wentIn(recs, y) ? myRecords(num, null, y - 1) : null;
// رسالة اطمئنان جاهزة، والتوقيع حسب صفة المرسل
function missText(x) {
  const first = (x.name || "").split(" ")[0],
    l = x.st.last,
    mine = (S.profile.roles || []).includes("follower") && S.profile.followRaht && x.raht === S.profile.followRaht;
  const seen = l ? `، وآخر حضور لك كان في شهر ${l.m}${l.y !== activeYear() ? " من سنة " + l.y : ""}` : "";
  const body =
    x.fu.k === "cut"
      ? `اشتقنا إليك في لقاءات العشيرة${seen}.`
      : x.fu.k === "gap"
        ? `لاحظت أنك غبت ${onceN(x.st.c["غائب"])} هذه السنة، ووجودك معنا يفرق.`
        : "وصلتنا اعتذاراتك عن اللقاءات الأخيرة، وأحببت أن أطمئن عليك.";
  return `السلام عليكم ${first}،\nتحية كشفية طيبة\n\n${body}\nأتمنى أن تكون بخير، وإن كان لديك أي ظرف فأنا معك.\nننتظرك في اللقاء القادم.\n\nأخوك،\n${myName()}\n${mine ? `رائد ${S.profile.followRaht} – عشيرة الجوالة` : has("senior") && !has("admin") ? "الرائد الأكبر – عشيرة الجوالة" : "عشيرة الجوالة"}`;
}
export const fuRow = x => {
  const wa = waPhone(x.phone);
  return `<div class="fur ${x.fu.k}">${fl(x, 32)}<div class="grow"><b data-notr>${esc(x.name)}</b><span class="ft">${x.fu.t}</span><small>${lastSeen(x.st.last)}</small></div>${wa ? `<a class="fuw" href="https://wa.me/${wa}?text=${encodeURIComponent(missText(x))}" target="_blank" rel="noopener" aria-label="مراسلة عبر واتساب">${ICONS.wa}</a>` : ""}</div>`;
};
export const fuTitle = n =>
  n === 1 ? "عضو واحد بحاجة إلى متابعة" : n === 2 ? "عضوان بحاجة إلى متابعة" : `${n} ${n <= 10 ? "أعضاء" : "عضواً"} بحاجة إلى متابعة`;
// كرت رائد الرهط في الرئيسية: يظهر فقط إن كان أحد أفراد رهطه بحاجة إلى متابعة
export async function renderFollow() {
  const r = S.profile.followRaht;
  if (!$("#fu-card") || !r || !(S.profile.roles || []).includes("follower")) return;
  try {
    const ms = (await allMembers()).filter(m => m.raht === r && m.num !== S.profile.memberNumber),
      y = activeYear(),
      keep = S.year;
    S.year = y;
    let l;
    try {
      l = fuList((await rowsOf(ms, y, new Date().getMonth() + 1)).rows);
    } finally {
      S.year = keep;
    }
    const box = $("#fu-card");
    if (!box || !l.length) return;
    box.innerHTML = `<div class="card fuc"><h3>${fuTitle(l.length)}</h3>${l.slice(0, 3).map(fuRow).join("")}${l.length > 3 ? '<button class="btn block soft" id="fu-all" style="margin-top:10px">عرض الكل</button>' : ""}</div>`;
    $("#fu-all") && ($("#fu-all").onclick = () => go("lead", "overview"));
  } catch (e) {}
}
