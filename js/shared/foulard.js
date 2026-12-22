// الفولار: الألوان والرسم
import { S } from "../core/state.js";
import { COUNCIL, GROUP_LEADERS, LEADS, NO_RAHT, leadOf } from "./groups.js";

// أحمر للعشيرة، والخط بلون الرهط. حلقة العضو بلون رهطه، وحلقة الرائد فضية. القيادة: فولار أسود
export const FL_FAM = [
  [
    "أزرق غامق",
    [
      ["كحلي", "#1B2D5B"],
      ["نيلي", "#3F3D94"],
      ["أزرق ملكي", "#1F57B8"],
      ["أزرق جينز", "#4A74A6"],
      ["أزرق كهربائي", "#0A6CFF"],
    ],
  ],
  [
    "أزرق فاتح",
    [
      ["لازوردي", "#2F86D6"],
      ["سماوي", "#4597CF"],
      ["أزرق ضبابي", "#7F9DB9"],
      ["أزرق ثلجي", "#8CC4DE"],
    ],
  ],
  [
    "تركوازي",
    [
      ["بترولي", "#1E5062"],
      ["تركواز غامق", "#0B7F86"],
      ["مرجان أزرق", "#0EA5B5"],
      ["فيروزي فاتح", "#27C2B0"],
    ],
  ],
  [
    "أخضر",
    [
      ["أخضر غابة", "#14482B"],
      ["أخضر", "#386331"],
      ["زيتي", "#5C6628"],
      ["زمردي", "#0F9D6B"],
      ["أخضر عشبي", "#2E9E3F"],
      ["أخضر نعناعي", "#7CCFA0"],
    ],
  ],
  [
    "أخضر مزرقّ",
    [
      ["صنوبري", "#0B5F4E"],
      ["يشمي", "#2F9180"],
      ["مريمي", "#7FA99B"],
    ],
  ],
  [
    "أخضر مصفرّ",
    [
      ["أخضر تفاحي", "#85A01C"],
      ["زيتوني فاتح", "#9A9A3A"],
      ["فستقي", "#A9C46C"],
      ["ليموني", "#B8C21E"],
    ],
  ],
  [
    "أصفر",
    [
      ["خردلي", "#C2880A"],
      ["عسلي", "#DDA63A"],
      ["أصفر", "#F0C20C"],
      ["أصفر فاقع", "#FFE12E"],
    ],
  ],
  [
    "برتقالي",
    [
      ["كهرماني", "#F08C00"],
      ["برتقالي فاتح", "#FF9F2E"],
      ["مشمشي", "#F5A55A"],
    ],
  ],
  [
    "بنّي",
    [
      ["بني قهوة", "#523628"],
      ["طيني", "#7D6A5A"],
      ["جملي", "#A67C52"],
    ],
  ],
  [
    "رملي وصحراوي",
    [
      ["صخري", "#A89F8D"],
      ["رملي", "#C6A873"],
      ["قمحي", "#DEC48F"],
      ["عاجي", "#E9DFC8"],
    ],
  ],
  [
    "كاكي وعسكري",
    [
      ["عسكري", "#5A5638"],
      ["كاكي", "#8F8450"],
      ["ترابي", "#A8966A"],
    ],
  ],
  [
    "رمادي",
    [
      ["أردوازي", "#46586B"],
      ["رمادي فولاذي", "#61707C"],
      ["رصاصي", "#7E8487"],
    ],
  ],
  [
    "بنفسجي غامق",
    [
      ["باذنجاني", "#43225A"],
      ["بنفسجي ملكي", "#5A2D91"],
      ["أرجواني غامق", "#8A1F7A"],
      ["بنفسجي دخاني", "#6B5B86"],
    ],
  ],
];
export const FL_COLORS = FL_FAM.flatMap(([f, l]) => l.map(([n, h]) => [n, h, f]));
const FL_DEF = ["#1B2D5B", "#0EA5B5", "#386331", "#F0C20C", "#A67C52"];
// الفرق بين لونين كما تراه العين (OKLab)
const okLab = h => {
  const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)),
    l = Math.cbrt(0.4122214708 * c[0] + 0.5363325363 * c[1] + 0.0514459929 * c[2]),
    m = Math.cbrt(0.2119034982 * c[0] + 0.6806995451 * c[1] + 0.1073969566 * c[2]),
    s = Math.cbrt(0.0883024619 * c[0] + 0.2817188376 * c[1] + 0.6299787005 * c[2]);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
};
const flFar = (a, b) => {
  const x = okLab(a),
    y = okLab(b);
  return 100 * Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
};
const flFam = h => FL_COLORS.find(c => c[1].toLowerCase() === h.toLowerCase())?.[2];
// هل يتعارض اللون مع ألوان رهوط أخرى؟ اللون نفسه، أو من عائلته، أو قريب منه. used: [[الرهط، اللون]]
export function flClash(h, used) {
  const f = flFam(h);
  let r = null;
  for (const [n, c] of used) {
    if (c.toLowerCase() === h.toLowerCase()) return ["same", n];
    if (f && flFam(c) === f) r = r?.[0] === "fam" ? r : ["fam", n];
    else if (!r && flFar(h, c) < 10) r = ["near", n];
  }
  return r;
}
export const rahtBar = k => {
  const c = rahtColor(k),
    v = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)),
    l = (v[0] * 299 + v[1] * 587 + v[2] * 114) / 1000;
  return l >= 105 ? c : `light-dark(${c},hsl(from ${c} h calc(s * .75) 52%))`;
};
export const flName = c => FL_COLORS.find(([, h]) => h.toLowerCase() === String(c).toLowerCase())?.[0] || "لون";
export const FLR = "#B8102A",
  FLK = "#1E1D20",
  FLS = "#A3ADB8",
  FLG = "#E0A91E",
  FLN = "#C9C1BD";
// الألوان الابتدائية الأولى حُفظت تلقائياً دون اختيار، فتُستبدل بالألوان المعتمدة
const FL_OLD = ["#1B2D5B", "#0B7F86", "#F08C00", "#386331", "#C6A873"],
  flOld = () => {
    const r = S.settings.rahts || [],
      c = S.settings.rahtColors || {};
    return r.length === 5 && r.every((k, i) => String(c[k]).toUpperCase() === FL_OLD[i]);
  };
export const rahtColor = k => {
  const c = flOld() ? "" : S.settings.rahtColors?.[k];
  if (/^#[0-9a-f]{6}$/i.test(c || "")) return c;
  const i = (S.settings.rahts || []).indexOf(k);
  return i < 0 ? FLN : FL_DEF[i] || FL_COLORS[i % FL_COLORS.length][1];
};
const FLP = [
  "M3.5 6.5C6 4 9.5 3 12 3.5 13 10 16 16 20 20c4-4 7-10 8-16.5 2.5-.5 6 .5 8.5 3C35 14 29 21 23 25h-6C11 21 5 14 3.5 6.5z",
  "M17.5 26 9 37.5l8-.5 3.5-10zM22.5 26 31 37.5l-8-.5-3.5-10z",
  "M5 7.5C7 14 12 20.5 17.5 24M35 7.5C33 14 28 20.5 22.5 24",
];
// [لون الفولار، الخط، الحلقة، لون الشريط]
export const flOf = m =>
  m?.rank === "رائد أكبر"
    ? [FLR, FLK, FLS, FLK]
    : leadOf(m) === LEADS[0]
      ? [FLK, "#D5203B", "#D5203B", FLK]
      : m?.rank === "قائد"
        ? [FLK, FLG, FLG, FLK]
        : m?.raht
          ? [FLR, rahtColor(m.raht), m.rank === "رائد رهط" ? FLS : rahtColor(m.raht), rahtColor(m.raht)]
          : [FLR, FLN, FLN, "#6E6461"];
export const flTitle = m =>
  m?.rank === "رائد أكبر"
    ? "الرائد الأكبر"
    : leadOf(m) === LEADS[0]
      ? COUNCIL
      : m?.rank === "قائد"
        ? m.raht
          ? "قائد · " + m.raht
          : GROUP_LEADERS
        : m?.raht
          ? m.rank === "رائد رهط"
            ? "رائد " + m.raht
            : m.raht
          : "عشيرة الجوالة";
export const flGroup = k =>
  flOf(k === COUNCIL ? { rank: "قائد", lead: LEADS[0] } : k === GROUP_LEADERS ? { rank: "قائد", lead: LEADS[1] } : k === NO_RAHT ? {} : { raht: k });
export const flSvg = ([b, e, r], z) =>
  `<svg viewBox="0 0 40 40" aria-hidden="true" style="width:${z}px;height:${z}px"><path d="${FLP[0]}" style="fill:${b};stroke:none"/><path d="${FLP[1]}" style="fill:${b};stroke:none;opacity:.85"/><path d="${FLP[2]}" style="fill:none;stroke:${e};stroke-width:2.7;stroke-linecap:butt"/><rect x="15.2" y="20.2" width="9.6" height="8" rx="2.7" style="fill:${r};stroke:#fff;stroke-width:1.5"/></svg>`;
export const fl = (m, z = 30, css = "") => `<span class="fl ${css}">${flSvg(flOf(m), z)}</span>`;
export const flG = (k, z = 26) => `<span class="fl">${flSvg(flGroup(k), z)}</span>`;
export function flDraw(x, c, X, Y, z) {
  x.save();
  x.translate(X, Y);
  x.scale(z / 40, z / 40);
  x.fillStyle = c[0];
  x.fill(new Path2D(FLP[0]));
  x.globalAlpha = 0.85;
  x.fill(new Path2D(FLP[1]));
  x.globalAlpha = 1;
  x.strokeStyle = c[1];
  x.lineWidth = 2.7;
  x.lineCap = "butt";
  x.stroke(new Path2D(FLP[2]));
  x.beginPath();
  x.moveTo(17.9, 20.2);
  x.arcTo(24.8, 20.2, 24.8, 28.2, 2.7);
  x.arcTo(24.8, 28.2, 15.2, 28.2, 2.7);
  x.arcTo(15.2, 28.2, 15.2, 20.2, 2.7);
  x.arcTo(15.2, 20.2, 24.8, 20.2, 2.7);
  x.closePath();
  x.fillStyle = c[2];
  x.strokeStyle = "#fff";
  x.lineWidth = 1.5;
  x.fill();
  x.stroke();
  x.restore();
}
// لون النص المقروء فوق لون الرهط
export const flInk = h => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  return (r * 299 + g * 587 + b * 114) / 1000 > 130 ? "#241A05" : "#FFFFFF";
};
