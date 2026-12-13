// แท็บ "เตรียมของ" ของแม่พัน — อ่านอย่างเดียว: เนื้อสัตว์ที่ต้องทำสุกเช้านี้ / ของละลายที่ต้องมี / ของใกล้หมด / คงเหลือพอใช้กี่วัน
// ตัวเลขทั้งหมดมาจากฐาน (ฟังก์ชัน kk_prep_guide) หน้านี้ไม่มีสูตร · ปรับค่า (กี่วัน / กี่ % / กลุ่มที่แสดง) ที่ตาราง kk_prep_guide_config
// ข้อความทั้งหมดอยู่ที่ config.js (MAEPAN_UI.prep)
import { getPrepGuide, todayIso } from '../shared/data.js';
import { MAEPAN_UI as T } from '../shared/config.js';
import { dayShort, shiftIso, fillText } from '../shared/format.js';

const U = () => T.prep;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const kg = v => (Math.round(num(v) * 100) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 });

export const prepState = () => ({ rows: [], cfg: null, date: null, ready: false, error: false });

// โหลดตัวเลขของวันที่เลือก (ฐานคำนวณใหม่ทุกครั้งจากยอดขายก่อนวันนั้น)
export async function loadPrep(pp, state) {
  pp.error = false;
  try {
    const rows = await getPrepGuide(U().loc, state.date);
    if (!Array.isArray(rows)) throw new Error('bad');
    pp.rows = rows; pp.date = state.date;
  } catch { pp.error = true; pp.rows = []; }
  pp.ready = true;
}

const card = (title, sub, inner, tone) => `
  <div class="r9-card pp-card${tone ? ' pp-card--' + tone : ''}">
    <div class="r9-card__head"><div class="r9-card__t"><div class="r9-card__title">${title}</div>${sub ? `<div class="r9-card__sub">${sub}</div>` : ''}</div></div>
    ${inner}
  </div>`;

// แถวตัวเลขใหญ่ (ชื่อ + กก.)
const bigRows = (list, key) => list.length
  ? list.map(r => `<div class="pp-big"><span>${esc(r.name)}</span><b>${kg(r[key])}</b><em>${esc(r.unit || U().unitKg)}</em></div>`).join('')
  : `<p class="mp-empty">${U().none}</p>`;

// ข้อความ "พอใช้" ของ 1 รายการ
function coverText(r) {
  if (r.never_counted) return { t: U().never, c: 'dim' };
  if (r.negative) return { t: U().neg, c: 'bad' };
  if (r.cover_days === null || r.cover_days === undefined) return { t: U().noUse, c: 'dim' };
  return { t: fillText(U().days, { n: num(r.cover_days) >= 99 ? '99+' : kg(r.cover_days) }), c: '' };
}

export function prepBody(pp, state) {
  const X = U();
  if (pp.error) return `<p class="mp-empty">${X.loadError}</p><p class="mp-empty"><button type="button" class="st-chip" data-pp-retry="1">ลองใหม่</button></p>`;
  if (!pp.ready || pp.date !== state.date) return `<p class="mp-empty">${X.loading}</p>`;
  const rows = pp.rows, first = rows[0] || {};
  const notes = [];
  if (first.data_through) {
    const old = first.data_through < shiftIso(todayIso(), -3) && state.date >= todayIso();
    notes.push(`<p class="pp-note${old ? ' pp-note--warn' : ''}">${fillText(old ? X.stale : X.through, { d: dayShort(first.data_through) })}</p>`);
  }
  if (first.closed) notes.push(`<p class="pp-note pp-note--warn">${X.closed}</p>`);
  if (rows.length && (num(first.wk_n) < 5 || num(first.sat_n) < 2)) notes.push(`<p class="pp-note pp-note--warn">${fillText(X.fewDays, { w: num(first.wk_n), s: num(first.sat_n) })}</p>`);

  const cook = rows.filter(r => num(r.cook) > 0);
  const thaw = rows.filter(r => num(r.thaw_par) > 0);
  const lowDays = num(first.low_days) || 3, thawDays = num(first.thaw_days) || 2;   // ค่าจากตาราง kk_prep_guide_config
  const low = rows.filter(r => !r.never_counted && (r.negative || (r.cover_days !== null && r.cover_days !== undefined && num(r.cover_days) < lowDays)));
  const order = T.stock.groups, pos = g => (order.indexOf(g) < 0 ? 99 : order.indexOf(g));
  const groups = [...new Set(rows.map(r => r.grp))].sort((a, b) => pos(a) - pos(b));

  const lowHtml = low.length
    ? low.map(r => `<div class="pp-big pp-big--low"><span>${esc(r.name)}</span><b>${r.negative ? '!' : kg(r.cover_days)}</b><em>${r.negative ? X.neg : 'วัน'}</em></div>`).join('')
    : `<p class="mp-empty">${X.lowNone}</p>`;

  const table = groups.map(g => `
    <div class="pp-grp">${esc(g)}</div>
    ${rows.filter(r => r.grp === g).map(r => {
      const c = coverText(r);
      return `<div class="pp-row"><span>${esc(r.name)}</span><span>${num(r.avg_use) > 0 ? kg(r.avg_use) : '—'}</span><span>${r.never_counted ? '—' : kg(r.balance)}</span><span class="pp-cov${c.c ? ' pp-cov--' + c.c : ''}">${c.t}</span></div>`;
    }).join('')}`).join('');

  return `
    <div class="pp">
      ${notes.join('')}
      ${first.closed ? '' : card(X.cookTitle, X.cookSub, bigRows(cook, 'cook'), 'cook')}
      ${card(X.thawTitle, fillText(X.thawSub, { n: thawDays }), bigRows(thaw, 'thaw_par'), 'thaw')}
      ${card(fillText(X.lowTitle, { n: lowDays }), '', lowHtml, 'low')}
      ${card(X.stockTitle, X.stockSub, `<div class="pp-row pp-row--head">${X.cols.map(c => `<span>${c}</span>`).join('')}</div>${table}`)}
    </div>`;
}
