// زر أضف إلى التقويم
import { ICONS } from "../core/icons.js";
import { esc, isIOS } from "../core/utils.js";
import { planAxes } from "./tasks.js";

// الأردن على توقيت +03:00 طول السنة
function calEvent(mt, pl) {
  const st = mt.start || "17:00",
    a = new Date(`${mt.date}T${st}:00+03:00`),
    b = mt.end && mt.end > st ? new Date(`${mt.date}T${mt.end}:00+03:00`) : new Date(+a + 72e5),
    z = d => d.toISOString().replace(/[-:]|\.\d+/g, "");
  const ty = mt.type || "لقاء",
    title = mt.title ? `${mt.title} – عشيرة الجوالة` : `${ty} عشيرة الجوالة`,
    desc = [pl?.title !== mt.title && pl?.title, mt.details, pl && planAxes(pl).length ? "المحاور: " + planAxes(pl).join("، ") : "", location.origin]
      .filter(Boolean)
      .join("\n");
  const e = t => t.replace(/[\\;,]/g, x => "\\" + x).replace(/\n/g, "\\n");
  return {
    google:
      "https://calendar.google.com/calendar/render?" +
      new URLSearchParams({
        action: "TEMPLATE",
        text: title,
        dates: z(a) + "/" + z(b),
        ctz: "Asia/Amman",
        details: desc,
        ...(mt.place ? { location: mt.place } : {}),
      }),
    ics: [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//nizam-alashira//AR",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
      "BEGIN:VEVENT",
      `UID:${mt.id}@nizam-alashira`,
      `DTSTAMP:${z(new Date())}`,
      `DTSTART:${z(a)}`,
      `DTEND:${z(b)}`,
      `SUMMARY:${e(title)}`,
      `DESCRIPTION:${e(desc)}`,
      ...(mt.place ? [`LOCATION:${e(mt.place)}`] : []),
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      "DESCRIPTION:" + e(title),
      "TRIGGER:-P1D",
      "END:VALARM",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n"),
  };
}
// زر واحد حسب الجهاز: الآيفون يفتح تقويمه، والأندرويد يفتح تقويم الهاتف
export function calBtn(mt, pl) {
  const E = calEvent(mt, pl),
    ios = isIOS(),
    t = ios ? "أضف إلى تقويم الآيفون" : /Android/i.test(navigator.userAgent) ? "أضف إلى تقويم الأندرويد" : "أضف إلى التقويم";
  return `<a class="calb" ${ios ? `href="data:text/calendar;charset=utf-8,${encodeURIComponent(E.ics).replace(/'/g, "%27")}" download="meeting.ics"` : `href="${esc(E.google)}" target="_blank" rel="noopener"`}>${ICONS.cal}<span>${t}</span></a>`;
}
