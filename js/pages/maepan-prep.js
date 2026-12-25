// แท็บ "สต๊อก & เตรียม" ของแม่พัน — อ่านอย่างเดียว: สต๊อกคงเหลือทุกรายการ / เนื้อสัตว์ที่ต้องทำสุกเช้านี้ / ของละลายที่ต้องมี / ของใกล้หมด / คงเหลือพอใช้กี่วัน
// ตัวเลขทั้งหมดมาจากฐาน (ฟังก์ชัน kk_prep_guide) หน้านี้ไม่มีสูตร · ปรับค่า (กี่วัน / กี่ % / กลุ่มที่แสดง) ที่ตาราง kk_prep_guide_config
// ข้อความทั้งหมดอยู่ที่ config.js (MAEPAN_UI.prep)
import { getPrepGuide, getStockBalance, getCookPlan, todayIso } from '../shared/data.js';
import { MAEPAN_UI as T } from '../shared/config.js';
import { dayShort, shiftIso, fillText } from '../shared/format.js';

const U = () => T.prep;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const kg = v => (Math.round(num(v) * 100) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 });

export const prepState = () => ({ rows: [], bal: [], plan: null, cfg: null, date: null, ready: false, error: false });

// โหลดตัวเลขของวันที่เลือก (ฐานคำนวณใหม่ทุกครั้งจากยอดขายก่อนวันนั้น)
export async function loadPrep(pp, state) {
  pp.error = false;
  try {
    // ตัวเลขทำสุกแบบครึ่งวัน: โหลดไม่ได้ไม่ให้ทั้งหน้าพัง (กลับไปใช้การ์ดทำสุกเดิม)
    const [rows, bal, plan] = await Promise.all([getPrepGuide(U().loc, state.date), getStockBalance(U().loc), getCookPlan(state.date).catch(() => null)]);
    if (!Array.isArray(rows) || !Array.isArray(bal)) throw new Error('bad');
    pp.rows = rows; pp.bal = bal; pp.date = state.date;
    pp.plan = plan && plan.ok && Array.isArray(plan.items) ? plan : null;
  } catch { pp.error = true; pp.rows = []; pp.bal = []; }
  pp.ready = true;
}

const card = (title, sub, inner, tone) => `
  <div class="r9-card pp-card${tone ? ' pp-card--' + tone : ''}" id="pp-${tone || 'stock'}">
    <div class="r9-card__head"><div class="r9-card__t"><div class="r9-card__title">${title}</div>${sub ? `<div class="r9-card__sub">${sub}</div>` : ''}</div></div>
    ${inner}
  </div>`;

// แถวตัวเลขใหญ่ (ชื่อ + กก.)
const bigRows = (list, key) => list.length
  ? list.map(r => `<div class="pp-big"><span>${esc(r.name)}</span><b>${kg(r[key])}</b><em>${esc(r.unit || U().unitKg)}</em></div>`).join('')
  : `<p class="mp-empty">${U().none}</p>`;

// การ์ดทำสุกแบบครึ่งวัน: 2 ตาราง (ครึ่งวันแรก / ครึ่งวันหลัง) · ขายแน่ = วันที่ขายน้อยสุด, ปกติ = เฉลี่ย
const g0 = v => Math.round(num(v)).toLocaleString('en-US');
function halfCard(plan) {
  const X = U();
  const tbl = (title, a, s) => {
    const list = plan.items.filter(r => num(r[a]) > 0);
    return `<div class="pp-half"><div class="pp-half__t">${title}</div>
      <div class="pp-hrow pp-hrow--head">${X.halfCols.map(c => `<span>${c}</span>`).join('')}</div>
      ${list.length ? list.map(r => `<div class="pp-hrow${num(r[s]) < 300 ? ' pp-hrow--dim' : ''}"><span>${esc(r.name)}</span><b>${num(r[s]) < 300 ? `<small>${X.halfSkip}</small>` : g0(r[s])}</b><span>${g0(r[a])}</span></div>`).join('') : `<p class="mp-empty">${X.none}</p>`}
    </div>`;
  };
  const n = num(plan.days_used);
  // คำเตือนข้อมูลน้อยอยู่เหนือตัวเลข (ต้องเห็นก่อนใช้ตัวเลข) · ที่มาของตัวเลขอยู่ท้ายการ์ด
  const warn = n < 4 ? `<p class="pp-note pp-note--warn">${fillText(X.halfFew, { n })}</p>` : '';
  const foot = `<p class="pp-note">${fillText(X.halfFoot, { a: dayShort(plan.from), b: dayShort(plan.through), n })}</p>`;
  return card(fillText(X.halfTitle, { g: esc(plan.group) }), X.halfSub, warn + tbl(X.halfAm, 'am', 'am_sure') + tbl(X.halfPm, 'pm', 'pm_sure') + foot, 'cook');
}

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
  // สต๊อกทุกรายการของคลัง (คงเหลือตอนนี้) · "พอใช้" มีเฉพาะรายการที่ระบบหักตามออเดอร์ให้
  const guide = {}; rows.forEach(r => { guide[r.count_item_id] = r; });
  const all = pp.bal;
  const order = T.stock.groups, pos = g => (order.indexOf(g) < 0 ? 99 : order.indexOf(g));
  const groups = [...new Set(all.map(r => r.grp))].sort((x, y) => pos(x) - pos(y));
  const negN = all.filter(r => r.negative && !r.never_counted).length;

  const lowHtml = low.length
    ? low.map(r => `<div class="pp-big pp-big--low"><span>${esc(r.name)}</span><b>${r.negative ? '!' : kg(r.cover_days)}</b><em>${r.negative ? X.neg : 'วัน'}</em></div>`).join('')
    : `<p class="mp-empty">${X.lowNone}</p>`;

  const table = groups.map(g => {
    const list = all.filter(r => r.grp === g);
    return `
    <details class="pp-det"${X.openGroups.includes(g) ? ' open' : ''}>
      <summary class="pp-grp"><span>${esc(g)}</span><em>${fillText(X.grpCount, { n: list.length })}</em></summary>
      ${list.map(r => {
        const gd = guide[r.count_item_id];
        const c = r.never_counted ? { t: X.never, c: 'dim' } : r.negative ? { t: X.neg, c: 'bad' } : gd ? coverText(gd) : { t: '—', c: 'dim' };
        return `<div class="pp-row"><span>${esc(r.name)}</span><span>${r.never_counted ? '—' : `<b>${kg(r.balance)}</b> <small>${esc(r.unit || '')}</small>`}</span><span>${r.count_date ? dayShort(String(r.count_date).slice(0, 10)) : '—'}</span><span class="pp-cov${c.c ? ' pp-cov--' + c.c : ''}">${c.t}</span></div>`;
      }).join('')}
    </details>`;
  }).join('');
  const stockInner = all.length
    ? `${negN ? `<p class="pp-note pp-note--warn">${fillText(X.negWarn, { n: negN })}</p>` : ''}<div class="pp-row pp-row--head">${X.cols.map(c => `<span>${c}</span>`).join('')}</div>${table}`
    : `<p class="mp-empty">${X.none}</p>`;

  const showCook = !(first.closed || (pp.plan && pp.plan.closed));
  // ปุ่มกระโดด: การ์ดสต๊อกยาวหลายจอ แตะแล้วเลื่อนไปการ์ดที่ต้องใช้ทันที (ลำดับการ์ดเหมือนเดิม)
  const chip = (id, label, n, bad) => `<button type="button" class="pp-jump__b${bad ? ' is-bad' : ''}" data-pp-jump="pp-${id}">${label}${n === null ? '' : ` <b>${n}</b>`}</button>`;
  const jump = `<nav class="pp-jump" aria-label="${X.jumpLabel}">${chip('stock', X.jump.stock, null)}${showCook ? chip('cook', X.jump.cook, null) : ''}${chip('thaw', X.jump.thaw, thaw.length)}${chip('low', X.jump.low, low.length, low.length > 0)}</nav>`;

  return `
    <div class="pp">
      ${jump}
      ${notes.join('')}
      ${card(X.stockTitle, X.stockSub, stockInner)}
      ${!showCook ? '' : pp.plan && pp.plan.items.length ? halfCard(pp.plan) : card(X.cookTitle, X.cookSub, bigRows(cook, 'cook'), 'cook')}
      ${card(X.thawTitle, fillText(X.thawSub, { n: thawDays }), bigRows(thaw, 'thaw_par'), 'thaw')}
      ${card(fillText(X.lowTitle, { n: lowDays }), '', lowHtml, 'low')}
    </div>`;
}
