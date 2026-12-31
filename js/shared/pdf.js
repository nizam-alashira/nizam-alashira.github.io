// ملفات PDF الرسمية: ترويسة وتذييل موحّدان، A4، وترقيم تلقائي. تُرسم على الجهاز بلا مكتبات ولا خدمة خارجية
import { toast } from "../core/dialogs.js";
import { ICONS } from "../core/icons.js";
import { esc, wide } from "../core/utils.js";

const PW = 210,
  PH = 297,
  K = 1654 / PW, // ‏200 نقطة في الإنش
  PT = 0.3528, // نقطة الخط بالملّيمتر
  PAD = 15,
  R = PW - PAD,
  W = PW - 2 * PAD,
  END = 277;
const C = { ink: "#1d1416", mut: "#6f6163", red: "#c4162f", dark: "#8d1024", head: "#a8142b", line: "#e6dbda", soft: "#f6f0ef", pink: "#fde9ec", ok: "#17694a", bad: "#b3261e", wait: "#8a5a00" };
const FONT = "'IBM Plex Sans Arabic', Tahoma, sans-serif",
  LTR = /^[\s\u200e#\d.,/:%+–-]+$/;

export async function pdfDoc({ title, sub = "عشيرة الجوالة · مجموعة الوفاق الكشفية", no = "", date = "", mark = "" }) {
  await Promise.all([400, 600, 700].map(w => document.fonts?.load(`${w} 20px ${FONT}`, "نظام Aa1").catch(() => {})));
  const logo = await new Promise(res => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = () => res(null);
    i.src = "logo.svg";
  });
  const c = document.createElement("canvas"),
    x = c.getContext("2d"),
    pages = [[]];
  c.width = Math.round(PW * K);
  c.height = Math.round(PH * K);
  let y = 0;
  const font = (pt, w) => (x.font = `${w} ${pt * PT * K}px ${FONT}`);
  const width = (t, pt, w) => (font(pt, w), x.measureText(t).width / K);
  const T = (t, X, Y, pt, w = 400, col = C.ink, al = "right") => {
    t = String(t).replace(/(^|\s)-(?=\d)/g, "$1\u200e-"); // السالب قبل رقمه في النص العربي
    font(pt, w);
    x.fillStyle = col;
    x.textAlign = al;
    x.direction = LTR.test(t) ? "ltr" : "rtl";
    x.fillText(t, X * K, Y * K);
  };
  const box = (X, Y, w, h, r, fill, line, lw = 0.3) => {
    const [a, b, c1, d, q] = [X * K, Y * K, (X + w) * K, (Y + h) * K, r * K];
    x.beginPath();
    x.moveTo(a + q, b);
    x.arcTo(c1, b, c1, d, q);
    x.arcTo(c1, d, a, d, q);
    x.arcTo(a, d, a, b, q);
    x.arcTo(a, b, c1, b, q);
    x.closePath();
    if (fill) ((x.fillStyle = fill), x.fill());
    if (line) ((x.strokeStyle = line), (x.lineWidth = lw * K), x.stroke());
  };
  const rule = (X1, X2, Y, col = C.line) => {
    x.strokeStyle = col;
    x.lineWidth = 0.3 * K;
    x.beginPath();
    x.moveTo(X1 * K, Y * K);
    x.lineTo(X2 * K, Y * K);
    x.stroke();
  };
  // سطور النص ضمن العرض. الكلمة الأطول من السطر تُقسم
  const wrap = (t, w, pt, fw = 400) => {
    const out = [];
    for (const par of String(t || "").split("\n")) {
      let l = "";
      for (let word of par.split(/\s+/).filter(Boolean)) {
        if (width(l ? l + " " + word : word, pt, fw) <= w) {
          l = l ? l + " " + word : word;
          continue;
        }
        if (l) out.push(l);
        while (width(word, pt, fw) > w) {
          let n = word.length - 1;
          while (n > 1 && width(word.slice(0, n), pt, fw) > w) n--;
          out.push(word.slice(0, n));
          word = word.slice(n);
        }
        l = word;
      }
      if (l) out.push(l);
    }
    return out;
  };
  const top = () => 29 + 5;
  const add = f => pages[pages.length - 1].push(f);
  const turn = () => (pages.push([]), (y = top()));
  const need = h => y + h > END && y > top() && (turn(), true);
  y = top();
  // عناصر داخل إطار واحد: ينقسم الإطار بين الصفحات عند الحاجة، ولا ينقسم العنصر
  const framed = items => {
    let i = 0;
    while (i < items.length) {
      need(items[i].h);
      const from = y,
        part = [];
      let h = 0;
      while (i < items.length && (!part.length || from + h + items[i].h <= END)) {
        part.push([items[i], from + h]);
        h += items[i++].h;
      }
      add(() => {
        box(PAD, from, W, h, 3, null, C.line);
        part.forEach(([it, Y], n) => {
          it.draw(Y);
          if (n < part.length - 1) rule(PAD + 4, R - 4, Y + it.h, "#eee5e4");
        });
      });
      y = from + h;
      if (i < items.length) turn();
    }
  };
  const D = {
    // خانات معلومات: [العنوان، القيمة، العرض من 4]
    info(cells) {
      const g = 3,
        u = (W - 3 * g) / 4;
      let col = 0,
        h = 12.5;
      need(h);
      cells.forEach(([k, v, s = 1]) => {
        if (col + s > 4) {
          y += h + g;
          col = 0;
          need(h);
        }
        const w = u * s + g * (s - 1),
          X = R - col * (u + g),
          Y = y;
        let t = String(v || "—"),
          pt = 11.5;
        while (pt > 8.5 && width(t, pt, 700) > w - 7) pt -= 0.5;
        if (width(t, pt, 700) > w - 7) t = wrap(t, w - 10, pt, 700)[0] + "…";
        add(() => {
          box(X - w, Y, w, h, 2.5, C.soft);
          T(k, X - 3.5, Y + 4.8, 9, 400, C.mut);
          T(t, X - 3.5, Y + 10, pt, 700);
        });
        col += s;
      });
      y += h;
    },
    h2(t, keep = 16) {
      need(11 + keep);
      y += y > top() ? 11 : 6;
      const Y = y - 2.8;
      add(() => T(t, R, Y, 13.5, 700, C.head));
    },
    qa(list, from = 1) {
      framed(
        list.map(([q, ans], i) => {
          const a = wrap(q, W - 18, 11, 700),
            b = wrap(ans || "—", W - 18, 11);
          return {
            h: 4.6 + a.length * 5.6 + b.length * 5.8,
            draw(Y) {
              x.fillStyle = C.red;
              x.beginPath();
              x.arc((R - 7.2) * K, (Y + 5.5) * K, 3.2 * K, 0, 7);
              x.fill();
              T(String(from + i), R - 7.2, Y + 6.8, 10, 700, "#fff", "center");
              a.forEach((l, n) => T(l, R - 13.5, Y + 6.8 + n * 5.6, 11, 700));
              b.forEach((l, n) => T(l, R - 13.5, Y + 6.8 + a.length * 5.6 + n * 5.8, 11, 400, l === "—" ? C.mut : "#3b2f31"));
            },
          };
        }),
      );
    },
    marks(list) {
      framed(
        list.map(([t, d, v]) => ({
          h: 11.8,
          draw(Y) {
            T(t, R - 4, Y + 7.4, 11, 700);
            T(d, R - 41, Y + 7.3, 10, 400, C.mut);
            for (let n = 1; n <= 5; n++) {
              const X = PAD + 7.5 + (5 - n) * 8.8;
              x.beginPath();
              x.arc(X * K, (Y + 5.9) * K, 3.5 * K, 0, 7);
              x.fillStyle = C.red;
              x.strokeStyle = n === v ? C.red : "#dcb9bd";
              x.lineWidth = 0.3 * K;
              if (n === v) x.fill();
              x.stroke();
              T(String(n), X, Y + 7.2, 10, n === v ? 700 : 400, n === v ? "#fff" : C.head, "center");
            }
          },
        })),
      );
    },
    total(k, v) {
      need(16);
      y += 3;
      const Y = y;
      add(() => {
        box(PAD, Y, W, 12, 3, C.pink);
        T(k, R - 4, Y + 7.8, 13, 700, C.dark);
        T(v, PAD + 4, Y + 7.8, 13, 700, C.dark, "left");
      });
      y += 12;
    },
    choice(opts, on) {
      const g = 3,
        w = (W - g * (opts.length - 1)) / opts.length,
        Y = y;
      add(() =>
        opts.forEach(([k, t], i) => {
          const X = R - i * (w + g),
            s = k === on;
          box(X - w, Y, w, 11.5, 3, s ? C.pink : null, s ? C.red : C.line);
          box(X - 8.6, Y + 3.5, 4.5, 4.5, 1, s ? C.red : null, s ? C.red : "#cdb9b8", 0.4);
          if (s) {
            x.strokeStyle = "#fff";
            x.lineWidth = 0.6 * K;
            x.beginPath();
            x.moveTo((X - 7.6) * K, (Y + 5.8) * K);
            x.lineTo((X - 6.6) * K, (Y + 6.9) * K);
            x.lineTo((X - 5) * K, (Y + 4.6) * K);
            x.stroke();
          }
          T(t, X - 11, Y + 7.3, 11, 600, s ? C.dark : C.mut);
        }),
      );
      y += 11.5;
    },
    // مربعات نص: [العنوان، النص، نصف العرض؟]
    notes(list) {
      const g = 3;
      for (let i = 0; i < list.length; ) {
        const row = list[i][2] && list[i + 1]?.[2] ? [list[i], list[i + 1]] : [list[i]];
        i += row.length;
        const w = row.length === 2 ? (W - g) / 2 : W,
          L = row.map(r => wrap(r[1] || "—", w - 8, 11)),
          h = Math.max(16, 9 + Math.max(...L.map(l => l.length)) * 5.8);
        y += g;
        need(h);
        const Y = y;
        add(() =>
          row.forEach((r, n) => {
            const X = R - n * (w + g);
            box(X - w, Y, w, h, 3, C.soft);
            T(r[0], X - 4, Y + 5.4, 9.5, 400, C.mut);
            L[n].forEach((l, m) => T(l, X - 4, Y + 11.4 + m * 5.8, 11, 400, l === "—" ? C.mut : C.ink));
          }),
        );
        y += h;
      }
    },
    // أسطر: [الاسم، النص، القيمة، لونها]
    lines(list) {
      framed(
        list.map(([a, b, v, k]) => {
          const L = wrap(b, W - 90, 10);
          return {
            h: Math.max(11, 5 + L.length * 5.4),
            draw(Y) {
              T(a, R - 4, Y + 7, 11, 700);
              L.forEach((l, n) => T(l, R - 52, Y + 7 + n * 5.4, 10, 400, C.mut));
              T(v, PAD + 4, Y + 7, 11, 600, C[k] || C.ink, "left");
            },
          };
        }),
      );
    },
    // السند: المبلغ كبيراً، وتحته كتابةً
    big(v, words) {
      need(36);
      const Y = y;
      add(() => {
        T(v, PW / 2, Y + 17, 32, 700, C.head, "center");
        T(words, PW / 2, Y + 26, 12, 400, C.mut, "center");
      });
      y += 34;
    },
    // أسطر: [العنوان، القيمة]
    pairs(list, bold = 600) {
      framed(
        list.map(([k, v, on]) => {
          const L = wrap(v || "—", W - 62, 12, bold);
          return {
            h: 5.6 + L.length * 6,
            draw(Y) {
              T(k, R - 4, Y + 7.4, 11.5, 400, C.mut);
              L.forEach((l, n) => T(l, R - 54, Y + 7.4 + n * 6, 12, bold, on ? C.head : C.ink));
            },
          };
        }),
      );
    },
    // جدول: cols = [{t, w: نسبة العرض, c: في الوسط, wr: يلتف النص الطويل}]، والترويسة تتكرر في كل صفحة. الخانة نص، أو {t, k: لون، b: عريض}
    table(cols, rows, foot) {
      const sum = cols.reduce((n, k) => n + k.w, 0),
        ws = cols.map(k => (k.w / sum) * W);
      const row = (cells, Y, h, fill, col, w0) => {
        if (fill) x.fillStyle = fill;
        if (fill) x.fillRect(PAD * K, Y * K, W * K, h * K);
        let X = R;
        cells.forEach((v, i) => {
          const o = v && typeof v === "object" ? v : { t: v },
            w = ws[i];
          let t = String(o.t ?? ""),
            pt = 10.5;
          const fw = w0 || (o.b ? 700 : o.k ? 600 : 400);
          if (cols[i].wr && !w0) {
            const L = wrap(t, w - 5, pt, fw);
            L.forEach((l, n) => T(l, X - 2.5, Y + (h - (L.length - 1) * 5) / 2 + 1.35 + n * 5, pt, fw, C[o.k] || C.ink));
            X -= w;
            return;
          }
          while (pt > 8 && width(t, pt, fw) > w - 4) pt -= 0.5;
          if (width(t, pt, fw) > w - 4) t = wrap(t, w - 7, pt, fw)[0] + "…";
          T(t, cols[i].c ? X - w / 2 : X - 2.5, Y + h / 2 + 1.35, pt, fw, col || C[o.k] || C.ink, cols[i].c ? "center" : "right");
          X -= w;
        });
      };
      const head = () => {
        const Y = y;
        add(() => {
          box(PAD, Y, W, 9.4, 2, C.head);
          row(cols.map(k => k.t), Y, 9.4, null, "#fff", 600);
        });
        y += 9.4;
      };
      need(30);
      head();
      rows.forEach((r, i) => {
        const txt = v => String((v && typeof v === "object" ? v.t : v) ?? ""),
          h = Math.max(8.6, ...cols.map((k, n) => (k.wr ? 3.8 + wrap(txt(r[n]), ws[n] - 5, 10.5).length * 5 : 0)));
        if (y + h > END) (turn(), head());
        const Y = y;
        add(() => {
          row(r, Y, h, i % 2 ? "#fbf7f6" : null);
          rule(PAD, R, Y + h, "#eee5e4");
        });
        y += h;
      });
      if (foot) {
        if (y + 9.4 > END) (turn(), head());
        const Y = y;
        add(() => row(foot, Y, 9.4, C.pink, C.dark, 700));
        y += 9.4;
      }
    },
    // تواقيع: [الاسم، الصفة]
    sign(list) {
      const g = list.length > 2 ? 8 : 30,
        w = (W - g * (list.length - 1)) / list.length;
      if (!need(32)) y += 18;
      else y += 14;
      const Y = y;
      add(() =>
        list.forEach(([a, b], i) => {
          const X = R - i * (w + g);
          rule(X - w, X, Y, "#8c7c7d");
          let pt = 11;
          while (pt > 8 && width(a, pt, 600) > w) pt -= 0.5;
          if (a) T(a, X - w / 2, Y + 5.6, pt, 600, C.ink, "center");
          T(b, X - w / 2, Y + (a ? 10.6 : 5.6), 9.5, 400, C.mut, "center");
        }),
      );
      y += 13;
    },
    gap: h => (y += h),
    async blob() {
      if (pages.length > 1 && !pages[pages.length - 1].length) pages.pop();
      const jpg = [];
      for (let p = 0; p < pages.length; p++) {
        x.fillStyle = "#fff";
        x.fillRect(0, 0, c.width, c.height);
        head();
        pages[p].forEach(f => f());
        rule(PAD, R, 282, C.line);
        T("عشيرة الجوالة · مجموعة الوفاق الكشفية", R, 287, 9, 400, C.mut);
        T(mark, PW / 2, 287, 9, 400, C.mut, "center");
        T(`صفحة ${p + 1} من ${pages.length}`, PAD, 287, 9, 400, C.mut, "left");
        const b = await new Promise(r => c.toBlob(r, "image/jpeg", 0.9));
        if (!b) throw new Error("canvas");
        jpg.push(new Uint8Array(await b.arrayBuffer()));
      }
      D.first = URL.createObjectURL(new Blob([jpg[0]], { type: "image/jpeg" }));
      D.pages = jpg.length;
      const out = wrapPdf(jpg, c.width, c.height, title);
      c.width = c.height = 1; // الآيفون يحتفظ بذاكرة اللوحة
      return out;
    },
  };
  const head = () => {
    x.save();
    x.beginPath();
    x.rect(0, 0, c.width, 29 * K);
    x.clip();
    const g = x.createLinearGradient(0, 29 * K, c.width, 0);
    g.addColorStop(0, "#d8213b");
    g.addColorStop(0.55, "#a01228");
    g.addColorStop(1, "#4a0a16");
    x.fillStyle = g;
    x.fillRect(0, 0, c.width, 29 * K);
    x.strokeStyle = "rgba(255,255,255,.15)";
    x.lineWidth = 0.35 * K;
    for (let k = 1; k <= 12; k++) {
      x.beginPath();
      for (let d = 0; d <= 360; d += 5) {
        const t = (d * Math.PI) / 180,
          q = k * 13 * (1 + 0.16 * Math.sin(3 * t + k * 0.35) + 0.08 * Math.cos(5 * t - k * 0.2));
        x.lineTo((70 + q * Math.cos(t)) * K, (6 + q * Math.sin(t) * 0.78) * K);
      }
      x.stroke();
    }
    x.restore();
    if (logo) {
      x.fillStyle = "#fff";
      x.beginPath();
      x.arc((R - 9.5) * K, 14.5 * K, 9.6 * K, 0, 7);
      x.fill();
      x.drawImage(logo, (R - 18.6) * K, 5.4 * K, 18.2 * K, 18.2 * K);
    }
    T(title, R - 24, 14, 19, 700, "#fff");
    T(sub, R - 24, 20.6, 11, 400, "#ffd9de");
    T(no, PAD, 13.4, 12, 700, "#fff", "left");
    T(date, PAD, 19.6, 10, 400, "#ffd9de", "left");
  };
  return D;
}
// ملف PDF: كل صفحة صورة بدقة الطباعة
function wrapPdf(jpg, w, h, title) {
  const te = new TextEncoder(),
    parts = [],
    at = [];
  let len = 0;
  const put = d => {
    const u = typeof d === "string" ? te.encode(d) : d;
    parts.push(u);
    len += u.length;
  };
  const obj = (n, d, s) => {
    at[n] = len;
    put(`${n} 0 obj\n${d}\n`);
    if (s) (put("stream\n"), put(s), put("\nendstream\n"));
    put("endobj\n");
  };
  const n = jpg.length,
    hex = "FEFF" + [...title].map(c => c.charCodeAt(0).toString(16).padStart(4, "0")).join("");
  put("%PDF-1.4\n");
  put(new Uint8Array([37, 226, 227, 207, 211, 10]));
  obj(1, "<</Type/Catalog/Pages 2 0 R/Lang(ar)/ViewerPreferences<</Direction/R2L>>>>");
  obj(2, `<</Type/Pages/Count ${n}/Kids[${jpg.map((_, i) => `${4 + i * 3} 0 R`).join(" ")}]>>`);
  obj(3, `<</Title<${hex}>/Producer(Nizam Al-Ashira)>>`);
  jpg.forEach((b, i) => {
    const k = 4 + i * 3,
      s = te.encode("q 595.28 0 0 841.89 0 0 cm /I Do Q");
    obj(k, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 595.28 841.89]/Resources<</XObject<</I ${k + 2} 0 R>>>>/Contents ${k + 1} 0 R>>`);
    obj(k + 1, `<</Length ${s.length}>>`, s);
    obj(k + 2, `<</Type/XObject/Subtype/Image/Width ${w}/Height ${h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${b.length}>>`, b);
  });
  const x = len,
    m = 4 + n * 3;
  put(`xref\n0 ${m}\n0000000000 65535 f \n${Array.from({ length: m - 1 }, (_, i) => String(at[i + 1]).padStart(10, "0") + " 00000 n \n").join("")}trailer\n<</Size ${m}/Root 1 0 R/Info 3 0 R>>\nstartxref\n${x}\n%%EOF`);
  return new Blob(parts, { type: "application/pdf" });
}
// الكبسة نفسها في كل الصفحات
export const pdfBtn = (id, t = "تصدير PDF") => `<button class="btn block ghost pdfb" id="${id}">${ICONS.report.replace("<svg", '<svg class="ico"')}<span>${t}</span></button>`;
// «تصدير PDF»: يجهّز الملف، ويعرض أول صفحة، ثم يُحفظ أو يُشارك أو يُطبع
export async function exportPdf(btn, name, make) {
  if (btn) btn.disabled = true;
  try {
    const d = await make(),
      blob = await d.blob(),
      file = new File([blob], name.replace(/[\\/:*?"<>|#]/g, " ").replace(/\s+/g, " ").trim() + ".pdf", { type: "application/pdf" }),
      url = URL.createObjectURL(blob),
      share = !wide() && navigator.canShare?.({ files: [file] });
    const w = document.createElement("div");
    w.className = "mdl center";
    w.innerHTML = `<div class="box mcard rpi" role="dialog" aria-modal="true" aria-label="ملف PDF"><div class="rps pdfs"><img src="${d.first}" alt="${esc(name)}"></div><p class="muted pdfn">${d.pages > 1 ? `عدد الصفحات: ${d.pages}` : "صفحة واحدة"}</p><button class="btn block" data-a="s">${share ? "مشاركة أو حفظ" : "تنزيل الملف"}</button>${wide() ? '<button class="btn block ghost" data-a="p" style="margin-top:8px">فتح للطباعة</button>' : ""}<button class="btn block ghost" data-a="x" style="margin-top:8px">إغلاق</button></div>`;
    w.onclick = async e => {
      const a = e.target.dataset?.a;
      if (a === "s") {
        if (share)
          try {
            return await navigator.share({ files: [file], title: name });
          } catch (x) {
            if (x.name === "AbortError") return;
          }
        const l = document.createElement("a");
        l.href = url;
        l.download = file.name;
        document.body.append(l);
        l.click();
        l.remove();
      } else if (a === "p") open(url, "_blank");
      else if (a === "x" || e.target === w) {
        w.remove();
        setTimeout(() => [url, d.first].forEach(u => URL.revokeObjectURL(u)), 60000);
      }
    };
    document.body.append(w);
    return blob;
  } catch (e) {
    toast("تعذّر إنشاء الملف");
  } finally {
    if (btn) btn.disabled = false;
  }
}
