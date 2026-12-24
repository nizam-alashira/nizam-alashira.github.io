// المسابقات: الوقت والنقاط والترتيب. حساب فقط، بلا قراءة ولا كتابة ولا استيراد،
// لأن السكربت اليومي (Apps Script) يستعمل نسخة مطابقة من هذا الملف.

// اليوم رقم صحيح (عدد الأيام منذ 1970)، والساعة دقائق من منتصف الليل، وكلاهما بتوقيت عمّان مهما كان توقيت الجهاز
export const DAY = 864e5;
const AMMAN = 108e5;
export const dnOf = iso => Math.round(Date.parse(iso + "T00:00:00Z") / DAY);
export const isoOf = dn => new Date(dn * DAY).toISOString().slice(0, 10);
export const dnNow = (t = Date.now()) => Math.floor((t + AMMAN) / DAY);
export const wdOf = dn => (dn + 4) % 7; // 0 = الأحد
export const hm = m => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

// وقت التعبئة ليوم معيّن. إذا كان الإغلاق قبل البداية فهو في اليوم التالي، ويُحسب لليوم الذي بدأ فيه
export const winOf = (c, dn) => {
  const z = dn * DAY - AMMAN;
  return { a: z + c.o * 6e4, b: z + (c.cl <= c.o ? c.cl + 1440 : c.cl) * 6e4 };
};
// وقت إعلان الترتيب: أول مرة تأتي فيها ساعة الإعلان من اليوم التالي بعد الإغلاق
export const annOf = (c, dn) => {
  let t = (dn + 1) * DAY - AMMAN + c.an * 6e4;
  while (t < winOf(c, dn).b) t += DAY;
  return t;
};
// اليوم المفتوح للتعبئة الآن، أو null
export const openDay = (c, t = Date.now()) => {
  const d = dnNow(t);
  for (const x of [d, d - 1]) {
    const w = winOf(c, x);
    if (x >= c.fd && x <= c.td && t >= w.a && t < w.b) return x;
  }
  return null;
};
const lastBy = (c, t, end) => {
  let d = Math.min(c.td, dnNow(t));
  while (d >= c.fd && end(d) > t) d--;
  return d; // fd - 1 يعني لا يوجد
};
export const lastClosed = (c, t = Date.now()) => lastBy(c, t, d => winOf(c, d).b);
export const lastAnn = (c, t = Date.now()) => lastBy(c, t, d => annOf(c, d));

// المعايير: كل تعديل «من اليوم وبعده» يضيف نسخة جديدة تبدأ من يومها، فتبقى نقاط الأيام السابقة كما هي
export const verAt = (c, dn) => {
  const v = (c.vers || []).slice().sort((a, b) => a.from - b.from);
  return v.filter(x => x.from <= dn).pop() || v[0] || { from: c.fd, crit: [] };
};
export const dueOn = (k, dn) => (k.once ? k.once === dn : !k.w || !k.w.length || k.w.includes(wdOf(dn)));
export const critsOn = (c, dn) => verAt(c, dn).crit.filter(k => dueOn(k, dn));
const r2 = n => Math.round(n * 100) / 100;
export const critMax = k =>
  r2(k.k === "num" ? k.p * k.mx : k.k === "one" ? Math.max(0, ...k.o.map(o => o.p)) : k.k === "list" ? k.o.reduce((a, o) => a + o.p, 0) : k.p);
export const answered = (k, v) => v !== undefined && v !== null && (k.k === "text" ? String(v).trim() !== "" : k.k === "list" ? Array.isArray(v) : true);
export const critPts = (k, v, rate) => {
  if (!answered(k, v)) return 0;
  if (k.k === "yes") return v ? k.p : 0;
  if (k.k === "num") return r2(Math.min(Math.max(0, +v || 0), k.mx) * k.p);
  if (k.k === "one") return k.o.find(o => o.i === v)?.p || 0;
  if (k.k === "list") return r2(k.o.filter(o => v.includes(o.i)).reduce((a, o) => a + o.p, 0));
  return k.m === "rate" ? Math.min(Math.max(0, +rate || 0), k.p) : k.p;
};
export const dayMax = (c, dn) => r2(critsOn(c, dn).reduce((a, k) => a + critMax(k), 0));
export const dayPts = (c, dn, a, r) => r2(critsOn(c, dn).reduce((s, k) => s + critPts(k, (a || {})[k.i], (r || {})[k.i]), 0));
export const parseA = s => {
  try {
    const o = JSON.parse(s || "{}");
    return o && typeof o === "object" ? o : {};
  } catch (e) {
    return {};
  }
};

// من يشارك: الحساب مفعّل، والحالة مستمر أو مستجد، وغير مستثنى، ومنضم إذا كانت اختيارية
export const PLAY_STATUS = ["مستمر", "مستجد"];
export const peopleOf = (c, members, active, flags, joins) =>
  members
    .filter(m => PLAY_STATUS.includes(m.status) && active.has(m.num) && flags[m.num]?.k !== "out" && (c.join !== "opt" || joins.has(m.num)))
    .map(m => ({ num: m.num, name: m.name || "", raht: m.raht || "", off: flags[m.num]?.k === "norank" }));

// بداية كل فترة تنتهي في اليوم dn. الأسبوع من السبت إلى الجمعة
export const PERIODS = ["day", "week", "month", "all"];
export const spanOf = (c, p, dn) =>
  Math.max(c.fd, p === "day" ? dn : p === "week" ? dn - ((wdOf(dn) + 1) % 7) : p === "month" ? dnOf(isoOf(dn).slice(0, 8) + "01") : c.fd);
// ترتيب تنازلي، ومن تعادلا لهما المركز نفسه
const placed = l => {
  l.sort((a, b) => b.v - a.v || String(a.k).localeCompare(String(b.k)));
  l.forEach((x, i) => (x.p = i && l[i - 1].v === x.v ? l[i - 1].p : i + 1));
  return l;
};
export const totals = (people, pts, from, to) => {
  const t = Object.fromEntries(people.map(m => [m.num, 0]));
  for (let d = from; d <= to; d++) for (const n in pts[d] || {}) if (n in t) t[n] += pts[d][n];
  for (const n in t) t[n] = r2(t[n]);
  return t;
};
export const standings = (people, pts, from, to) => {
  const t = totals(people, pts, from, to),
    inn = people.filter(m => !m.off),
    g = {};
  inn.forEach(m => m.raht && (g[m.raht] = g[m.raht] || []).push(t[m.num]));
  return {
    t,
    ind: placed(inn.map(m => ({ k: m.num, name: m.name, raht: m.raht, v: t[m.num] }))),
    raht: placed(Object.keys(g).map(k => ({ k, v: Math.round((g[k].reduce((a, v) => a + v, 0) / g[k].length) * 10) / 10 }))),
  };
};
const short = n => {
  const p = String(n || "").trim().split(/\s+/);
  return p.length > 2 ? `${p[0]} ${p[p.length - 1]}` : p.join(" ");
};
// ما يُنشر للأعضاء بعد إغلاق اليوم dn: فيه ما سمحت به الإدارة فقط. pub يمنع قراءته قبل وقت الإعلان
// rank: الترتيب للجميع. mine: لكل عضو نقاطه ومركزه، يقرؤها هو وحده
export const publish = (c, dn, people, pts, final) => {
  const r = c.rk || {},
    pub = final ? 0 : annOf(c, dn),
    id = final ? "final" : String(dn),
    list = final ? ["all"] : PERIODS.filter(p => r[p]),
    cut = l => l.filter(x => !r.top || (x.p <= r.top && x.v > 0)), // من نقاطه صفر ليس من الأوائل
    rank = { dn, pub, per: {} },
    mine = Object.fromEntries(people.map(m => [m.num, { num: m.num, dn, pub, per: {} }]));
  (final ? list : ["day", ...list.filter(p => p !== "day")]).forEach(p => {
    const s = standings(people, pts, spanOf(c, p, dn), dn);
    if (list.includes(p)) {
      const o = {};
      if (r.ind) o.ind = cut(s.ind).map(x => (r.names ? { p: x.p, n: short(x.name), r: x.raht, v: x.v } : { p: x.p, v: x.v }));
      if (r.raht) o.raht = cut(s.raht).map(x => ({ p: x.p, n: x.k, v: x.v }));
      rank.per[p] = o;
    }
    const at = Object.fromEntries(s.ind.map(x => [x.k, x.p]));
    people.forEach(m => {
      const o = {};
      if (r.pts) o.v = s.t[m.num];
      if (r.me && r.on && list.includes(p) && at[m.num]) Object.assign(o, { p: at[m.num], n: s.ind.length });
      mine[m.num].per[p] = o;
    });
  });
  return { id, rank: r.on ? rank : null, mine };
};
