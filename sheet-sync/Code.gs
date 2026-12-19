/**
 * نظام العشيرة – ربط ملف «نظام متابعة الجوالة» بقاعدة بيانات Firebase
 *
 * يُلصق هذا الملف في: ملف الشيت ← Extensions ← Apps Script
 * ويعمل بحساب العشيرة نفسه المالك لمشروع Firebase، فلا يحتاج كلمات سر ولا مفاتيح.
 *
 * الدوال:
 *   importMembers()  ← مرة واحدة: ينقل الأعضاء من تبويب «الأعضاء» إلى الموقع، مع مفاتيح التفعيل.
 *   syncToSheet()    ← ينسخ بيانات الموقع إلى تبويبات «مرآة – …» في هذا الملف.
 *   setupTrigger()   ← مرة واحدة: يشغّل syncToSheet تلقائياً كل 15 دقيقة.
 */

const PROJECT_ID = 'nizam-alashira';
const MEMBERS_TAB = 'الأعضاء';
const TZ = 'Asia/Amman';

const BASE = () => `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents`;

// ===================== استيراد الأعضاء (مرة واحدة) =====================
function importMembers() {
  const sh = SpreadsheetApp.getActive().getSheetByName(MEMBERS_TAB);
  if (!sh) throw new Error('لم أجد تبويب ' + MEMBERS_TAB);
  const values = sh.getDataRange().getValues();
  const h = values.findIndex(r => r.includes('رقم العضوية'));
  if (h < 0) throw new Error('لم أجد صف العناوين (رقم العضوية)');
  const head = values[h].map(String);
  const col = name => head.indexOf(name);
  const C = {
    num: col('رقم العضوية'), name: col('الاسم'), raht: col('الرهط'), phone: col('رقم الهاتف'),
    dob: col('تاريخ الميلاد'), nid: col('الرقم الوطني'), uni: col('الجامعة'), major: col('التخصص'), year: col('السنة الدراسية'),
    city: col('مكان السكن'), join: col('تاريخ الانتساب'), status: col('حالة العضوية'),
    s1: col('المهارة الأساسية'), s2: col('مهارة إضافية')
  };
  let maxNum = 0, count = 0, noKey = [];
  const rahts = new Set();
  for (let i = h + 1; i < values.length; i++) {
    const r = values[i];
    const raw = String(r[C.num] || '').replace(/\D/g, '');
    const name = String(r[C.name] || '').trim();
    if (!raw || !name) continue;
    const num = raw.padStart(4, '0').slice(-4);
    maxNum = Math.max(maxNum, +num);
    const phone = String(r[C.phone] || '').trim();
    const dob = fmtDate(r[C.dob]);
    const nid = C.nid >= 0 ? String(r[C.nid] || '').replace(/\D/g, '') : '';
    const raht = String(r[C.raht] || '').trim();
    if (raht) rahts.add(raht);
    const member = {
      name, raht, nationalId: nid, phone: phone && !phone.startsWith('0') ? '0' + phone : phone, dob,
      university: str(r[C.uni]), major: str(r[C.major]), studyYear: str(r[C.year]), city: str(r[C.city]),
      joinDate: fmtDate(r[C.join]), status: str(r[C.status]) || 'مستمر', skill1: str(r[C.s1]), skill2: str(r[C.s2]),
      importedFrom: 'sheet'
    };
    fsSet('members/' + num, member);
    // حالة رقم العضوية: «غير مفعّل» لمن ليس له حالة بعد (لا نلمس الحسابات المفعّلة)
    if (!fsGet('numbers/' + num)) fsSet('numbers/' + num, { state: 'new', gen: 0 });
    if (phone && dob && nid) {
      const key = sha256(`${num}|${normPhone(phone)}|${dob}|${nid}`);
      fsSet('activations/' + key, { number: num, name });
    } else noKey.push(num + ' ' + name);
    count++;
  }
  fsSet('meta/counters', { lastNumber: Math.max(11, maxNum) });   // 0001–0011 محجوزة للقيادة
  // إعدادات أولية إن لم تكن موجودة
  if (!fsGet('settings/main')) {
    fsSet('settings/main', {
      year: 2027, monthlyFee: 1, defaultStart: '17:00', fundPublic: false,
      rahts: [...rahts],
      monthTypes: ['لقاء','نشاط','لقاء','لقاء','نشاط','توقف','لقاء','لقاء','لقاء','نشاط','لقاء','مؤتمر'],
      thresholds: { excellent: 1, committed: 0.8, follow: 0.6, warn: 0.5 },
      alerts: { absent: 3, late: 3, early: 2 }
    });
  }
  const msg = `تم نقل ${count} عضواً. آخر رقم عضوية: ${String(maxNum).padStart(4, '0')}.` +
    (noKey.length ? `\nأعضاء ينقصهم الهاتف أو تاريخ الميلاد أو الرقم الوطني (لا يستطيعون التفعيل قبل إكمالها):\n${noKey.join('\n')}` : '');
  Logger.log(msg);
  try { SpreadsheetApp.getUi().alert(msg); } catch (e) {}
}

// ===================== مزامنة الموقع ← الشيت =====================
function syncToSheet() {
  const settings = fsGet('settings/main') || { year: 2027, monthlyFee: 1 };
  const year = settings.year;
  const members = fsList('members').sort((a, b) => a._id.localeCompare(b._id));

  // الأعضاء
  writeTab('مرآة – الأعضاء',
    ['رقم العضوية','الاسم','الرهط','رقم الهاتف','تاريخ الميلاد','الجامعة','التخصص','السنة الدراسية','مكان السكن','تاريخ الانتساب','حالة العضوية','المهارة الأساسية','مهارة إضافية'],
    members.map(m => [m._id, m.name, m.raht, m.phone, m.dob, m.university, m.major, m.studyYear, m.city, m.joinDate, m.status, m.skill1, m.skill2]));

  // الحضور: عضو × 12 شهراً
  const months = [];
  for (let m = 1; m <= 12; m++) {
    const key = `${year}-${String(m).padStart(2, '0')}`;
    const recs = {};
    fsList(`attendance/${key}/records`).forEach(r => recs[r._id] = r.status);
    months.push(recs);
  }
  const names = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  writeTab('مرآة – الحضور', ['رقم العضوية','الاسم','الرهط'].concat(names.map((n, i) => `${n} (${i + 1})`)),
    members.map(m => [m._id, m.name, m.raht].concat(months.map(x => x[m._id] || ''))));

  // الرسوم
  const pays = fsList('payments');
  const paid = {}; pays.forEach(p => paid[p.num] = (paid[p.num] || 0) + (+p.amount || 0));
  const inactive = new Set(['منسحب','مفصول','منتقل للقيادة']);
  writeTab('مرآة – الرسوم', ['رقم العضوية','الاسم','المفروضة','المدفوع','المتبقي','حالة الدفع'],
    members.map(m => {
      const due = inactive.has(m.status) ? 0 : settings.monthlyFee * 12, p = paid[m._id] || 0, left = Math.max(0, due - p);
      return [m._id, m.name, due, p, left, due === 0 ? 'غير مُلزَم' : left === 0 ? 'مدفوع' : p > 0 ? 'جزئي' : 'غير مدفوع'];
    }));
  writeTab('مرآة – الدفعات', ['التاريخ','رقم العضوية','المبلغ','ملاحظة','سجّلها'],
    pays.sort((a, b) => String(a.date).localeCompare(String(b.date))).map(p => [p.date, p.num, p.amount, p.note, p.byName]));

  // الصندوق
  const fund = fsList('fund').sort((a, b) => String(a.date).localeCompare(String(b.date)));
  let bal = 0;
  writeTab('مرآة – الصندوق', ['التاريخ','النوع','البند','المبلغ','الرصيد','الإيصال/ملاحظة','سجّلها'],
    fund.map(f => { bal += (f.type === 'in' ? 1 : -1) * (+f.amount || 0);
      return [f.date, f.type === 'in' ? 'وارد' : 'صادر', f.item, f.amount, bal, f.ref, f.byName]; }));

  Logger.log('تمت المزامنة ' + new Date());
}

function setupTrigger() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'syncToSheet').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('syncToSheet').timeBased().everyMinutes(15).create();
  syncToSheet();
}

// ===================== أدوات =====================
function writeTab(name, header, rows) {
  const ss = SpreadsheetApp.getActive();
  const sh = ss.getSheetByName(name) || ss.insertSheet(name);
  sh.clearContents();
  sh.setRightToLeft(true);
  sh.getRange(1, 1, 1, header.length).setValues([header]).setFontWeight('bold').setBackground('#2C1A4C').setFontColor('#FFC56B');
  if (rows.length) sh.getRange(2, 1, rows.length, header.length).setValues(rows.map(r => r.map(v => v == null ? '' : v)));
  sh.getRange(1, header.length + 2).setValue('آخر تحديث: ' + Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm') + ' (لا تعدّل هنا؛ التعديل من الموقع)');
  sh.setFrozenRows(1);
}
function str(v) { return v == null ? '' : String(v).trim(); }
function normPhone(p) { return String(p || '').replace(/\D/g, '').slice(-9); }
function fmtDate(v) {
  if (!v) return '';
  if (v instanceof Date) return Utilities.formatDate(v, TZ, 'yyyy-MM-dd');
  const s = String(v).trim(); const m = s.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : s;
}
function sha256(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8)
    .map(b => ('0' + (b & 0xff).toString(16)).slice(-2)).join('');
}
function req(method, path, body) {
  const res = UrlFetchApp.fetch(BASE() + '/' + path, {
    method, contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
    payload: body ? JSON.stringify(body) : undefined
  });
  const code = res.getResponseCode();
  if (code === 404) return null;
  if (code >= 300) throw new Error(path + ': ' + res.getContentText());
  return JSON.parse(res.getContentText() || '{}');
}
function fsSet(path, obj) { return req('patch', path, { fields: enc(obj).mapValue.fields }); }
function fsGet(path) { const d = req('get', path); return d ? dec({ mapValue: { fields: d.fields || {} } }) : null; }
function fsList(path) {
  const out = []; let token = '';
  do {
    const d = req('get', path + '?pageSize=300' + (token ? '&pageToken=' + token : ''));
    if (!d) break;
    (d.documents || []).forEach(x => { const o = dec({ mapValue: { fields: x.fields || {} } }); o._id = x.name.split('/').pop(); out.push(o); });
    token = d.nextPageToken || '';
  } while (token);
  return out;
}
function enc(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(enc) } };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'object') { const f = {}; Object.keys(v).forEach(k => f[k] = enc(v[k])); return { mapValue: { fields: f } }; }
  return { stringValue: String(v) };
}
function dec(v) {
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return +v.integerValue;
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('nullValue' in v) return null;
  if ('timestampValue' in v) return v.timestampValue;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(dec);
  if ('mapValue' in v) { const o = {}; Object.keys(v.mapValue.fields || {}).forEach(k => o[k] = dec(v.mapValue.fields[k])); return o; }
  return null;
}
