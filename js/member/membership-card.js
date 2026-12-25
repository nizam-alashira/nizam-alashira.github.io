// بطاقة العضوية كصورة، ورمز QR
import { S, activeYear } from "../core/state.js";
import { esc } from "../core/utils.js";
import { flDraw, flInk, flOf, flTitle } from "../shared/foulard.js";
import { cardLine1, cardLine2 } from "../shared/groups.js";

export async function cardImage(num, m) {
  const W = 1012,
    H = 638,
    c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const x = c.getContext("2d");
  const F = "'IBM Plex Sans Arabic',Tahoma,sans-serif";
  try {
    await Promise.all([document.fonts.load(`700 40px ${F}`), document.fonts.load(`500 24px ${F}`)]);
  } catch (e) {}
  const load = src =>
    new Promise(r => {
      const i = new Image();
      i.onload = () => r(i);
      i.onerror = () => r(null);
      i.src = src;
    });
  let qr = null;
  try {
    const q = qrcode(0, "M");
    q.addData(`NZ:${num}`);
    q.make();
    qr = await load(q.createDataURL(10, 0));
  } catch (e) {}
  const logo = await load("logo.svg");
  const rr = (X, Y, w, h, r) => {
    x.beginPath();
    x.moveTo(X + r, Y);
    x.arcTo(X + w, Y, X + w, Y + h, r);
    x.arcTo(X + w, Y + h, X, Y + h, r);
    x.arcTo(X, Y + h, X, Y, r);
    x.arcTo(X, Y, X + w, Y, r);
    x.closePath();
  };
  x.fillStyle = "#fff";
  rr(0, 0, W, H, 36);
  x.fill();
  x.save();
  rr(0, 0, W, H, 36);
  x.clip();
  const g = x.createLinearGradient(0, 0, W * 0.85, H);
  g.addColorStop(0, "#D3203A");
  g.addColorStop(0.52, "#8E0E22");
  g.addColorStop(1, "#3B0A13");
  x.fillStyle = g;
  x.fillRect(0, 0, W, H);
  x.strokeStyle = "rgba(255,255,255,.12)";
  x.lineWidth = 2.4;
  for (let k = 1; k <= 13; k++) {
    x.beginPath();
    for (let d = 0; d <= 360; d += 5) {
      const t = (d * Math.PI) / 180,
        q = k * 76 * (1 + 0.16 * Math.sin(3 * t + k * 0.35) + 0.08 * Math.cos(5 * t - k * 0.2));
      x.lineTo(860 + q * Math.cos(t), 90 + q * Math.sin(t) * 0.78);
    }
    x.stroke();
  }
  x.restore();
  x.direction = "rtl";
  x.textAlign = "right";
  x.textBaseline = "alphabetic";
  if (logo) x.drawImage(logo, W - 56 - 104, 54, 104, 104);
  x.fillStyle = "#FFFFFF";
  x.font = `700 36px ${F}`;
  x.fillText("نظام العشيرة", W - 56 - 104 - 20, 100);
  x.fillStyle = "#FFD9DE";
  x.font = `500 22px ${F}`;
  x.fillText("بطاقة عضوية · " + activeYear(), W - 56 - 104 - 20, 138);
  const name = m.name || S.profile.name || "";
  let fs = 46;
  x.font = `700 ${fs}px ${F}`;
  while (x.measureText(name).width > 560 && fs > 26) {
    fs -= 2;
    x.font = `700 ${fs}px ${F}`;
  }
  x.fillStyle = "#FFFFFF";
  x.fillText(name, W - 56, 268);
  x.fillStyle = "#FFD9DE";
  x.font = `500 26px ${F}`;
  x.fillText(cardLine1(m), W - 56, 316);
  const l2 = num === S.profile.memberNumber ? cardLine2(S.profile.roles) : "";
  if (l2) {
    x.font = `500 21px ${F}`;
    x.fillText(l2, W - 56, 352);
  }
  x.direction = "ltr";
  x.textAlign = "right";
  x.fillStyle = "#FFFFFF";
  x.font = `700 72px ${F}`;
  x.fillText("#" + num, W - 56, 430);
  x.direction = "rtl";
  x.fillStyle = "#FFD9DE";
  x.font = `500 20px ${F}`;
  x.fillText("رقم العضوية", W - 56, 462);
  if (qr) {
    x.fillStyle = "#fff";
    x.strokeStyle = "#E7E7EB";
    x.lineWidth = 2;
    rr(56, 160, 300, 300, 20);
    x.fill();
    x.stroke();
    x.imageSmoothingEnabled = false;
    x.drawImage(qr, 74, 178, 264, 264);
    x.imageSmoothingEnabled = true;
  }
  x.fillStyle = "#FFFFFF";
  x.font = `600 24px ${F}`;
  x.textAlign = "center";
  x.direction = "rtl";
  x.fillText("عشيرة الجوالة · مجموعة الوفاق الكشفية", W / 2, H - 114);
  // شريط الرهط أو الصفة أسفل البطاقة
  const fc = flOf(m),
    bh = 88,
    t = flTitle(m);
  x.save();
  rr(0, 0, W, H, 36);
  x.clip();
  x.fillStyle = fc[3];
  x.fillRect(0, H - bh, W, bh);
  x.restore();
  x.font = `700 34px ${F}`;
  const tw = x.measureText(t).width,
    X0 = (W + tw + 76) / 2;
  x.fillStyle = "#fff";
  x.beginPath();
  x.arc(X0 - 31, H - bh / 2, 31, 0, 7);
  x.fill();
  flDraw(x, fc, X0 - 31 - 22, H - bh / 2 - 21, 44);
  x.textAlign = "right";
  x.fillStyle = flInk(fc[3]);
  x.fillText(t, X0 - 76, H - bh / 2 + 12);
  return c.toDataURL("image/png");
}
export async function saveCard(url, num) {
  const blob = await (await fetch(url)).blob();
  const file = new File([blob], `membership-${num}.png`, { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: "بطاقة العضوية" });
      return;
    } catch (err) {
      if (err.name === "AbortError") return;
    }
  }
  const l = document.createElement("a");
  l.href = url;
  l.download = `membership-${num}.png`;
  document.body.append(l);
  l.click();
  l.remove();
}
export async function memberCard(num, m) {
  const url = await cardImage(num, m),
    name = m.name || S.profile.name || "";
  const w = document.createElement("div");
  w.className = "mdl center";
  w.innerHTML = `<div class="box mcard" role="dialog" aria-modal="true" aria-label="بطاقة العضوية"><img src="${url}" alt="بطاقة عضوية ${esc(name)} رقم ${num}">
    <button class="btn block" data-a="save">حفظ الصورة</button>
    <button class="btn block ghost" data-a="x" style="margin-top:8px">إغلاق</button></div>`;
  w.onclick = async e => {
    const a = e.target.closest?.("[data-a]")?.dataset.a;
    if (!a) {
      if (e.target === w) w.remove();
      return;
    }
    if (a === "x") return w.remove();
    if (a === "save") return saveCard(url, num);
  };
  document.body.append(w);
}
export function drawQR(img, text) {
  try {
    const q = qrcode(0, "M");
    q.addData(text);
    q.make();
    img.src = q.createDataURL(6, 2);
  } catch (e) {
    img.alt = "تعذّر إنشاء الرمز";
  }
}
