// แท็บ "คงเหลือ" ของหน้าสต๊อก (อ่านอย่างเดียว): ตารางคงเหลือทุกรายการของคลังที่เลือก กรองของใกล้หมด/ติดลบ และแตะดูที่มาของตัวเลข
// ยอดคงเหลือคิดในฐาน (kk_view_stock_balance) · "พอใช้กี่วัน" จาก kk_prep_guide · หน้านี้ไม่มีสูตร
import { STOCK_HUB_UI as H } from '../shared/config.js';
import { dayShort, fillText, escHtml } from '../shared/format.js';
import { glyph } from '../shared/ui.js';
import { num, q2, qty, heroHtml, segHtml, catChips, searchHtml, tableHtml, groupRow, helpHtml, emptyHtml, itemPhoto, sortGroups } from './hub-ui.js';

const B = H.bal;
const lowDaysOf = ps => num((ps.rows[0] || {}).low_days) || 3;   // เกณฑ์จากตาราง kk_prep_guide_config
// ของใกล้หมด = พอใช้ไม่ถึงเกณฑ์ (ไม่รวมที่ติดลบ เพราะตัวเลขยังไม่จริง)
export const lowItems = ps => ps.rows.filter(r => !r.never_counted && !r.negative && r.cover_days !== null && r.cover_days !== undefined && num(r.cover_days) < lowDaysOf(ps)).sort((a, b) => num(a.cover_days) - num(b.cover_days));
const isNeg = r => r.negative && !r.never_counted;

// ค่าในคอลัมน์ขวาสุด: พอใช้กี่วัน (คลังที่ยังไม่มีข้อมูลการใช้ = วันที่นับล่าสุด)
function lastCell(r, guide, hasGuide, low) {
  if (r.never_counted) return `<span class="k-tag">${B.never}</span>`;
  if (r.negative) return `<span class="k-tag k-tag--bad">${B.neg}</span>`;
  if (!hasGuide) return r.count_date ? dayShort(String(r.count_date).slice(0, 10)) : '–';
  const g = guide[r.count_item_id];
  if (!g) return '<span class="k-mute">–</span>';
  if (g.cover_days === null || g.cover_days === undefined) return `<span class="k-mute">${B.noUse}</span>`;
  const t = fillText(B.days, { n: num(g.cover_days) >= 99 ? '99+' : q2(g.cover_days) });
  return low.has(r.count_item_id) ? `<span class="k-tag k-tag--bad">${t}</span>` : t;
}

// ที่มาของยอดคงเหลือ (เปิดเมื่อแตะแถว)
function eqRow(r) {
  const E = B.eq, part = (label, v, sign) => (num(v) ? `<li><span>${label}</span><b>${sign}${q2(v)}</b></li>` : '');
  return `<tr class="k-more"><td colspan="3"><ul>
    <li><span>${fillText(E.count, { d: dayShort(String(r.count_date).slice(0, 10)) })}</span><b>${q2(r.count_qty)}</b></li>
    ${part(E.bought, r.bought, '+')}${part(E.got, r.got_r9, '+')}${part(E.used, r.used, '−')}${part(E.sent, r.sent_r9, '−')}${part(E.out, r.sold_waste, '−')}
    <li class="is-sum"><span>${E.sum}</span><b>${q2(r.balance)} ${escHtml(r.unit || '')}</b></li></ul></td></tr>`;
}

// แถว 1 รายการ
function row(r, ctx) {
  const can = !r.never_counted && !!r.count_date, open = ctx.open === r.count_item_id;
  const sub = ctx.hasGuide && r.count_date ? fillText(B.counted, { d: dayShort(String(r.count_date).slice(0, 10)) }) : '';
  const photo = itemPhoto({ id: r.count_item_id, grp: r.grp, photo: ctx.photos[r.count_item_id] });
  const inner = `<img src="${photo}" alt="" width="40" height="40" loading="lazy" decoding="async"><span><b>${escHtml(r.name)}</b>${sub ? `<small>${sub}</small>` : ''}</span>`;
  return `<tr class="${open ? 'is-open' : ''}${isNeg(r) ? ' is-bad' : ''}">
    <td class="k-name">${can ? `<button type="button" data-hub-row="${escHtml(r.count_item_id)}" aria-expanded="${open}">${inner}${glyph('chevron', 16)}</button>` : `<div>${inner}</div>`}</td>
    <td class="k-num">${r.never_counted ? '–' : qty(r.balance, r.unit)}</td><td class="k-num k-num--s">${lastCell(r, ctx.guide, ctx.hasGuide, ctx.low)}</td></tr>${open ? eqRow(r) : ''}`;
}

// ตารางตามตัวกรองที่เลือก (วาดซ้ำตอนพิมพ์ค้นหา)
export function balanceTable(ps, ui) {
  const guide = {}; ps.rows.forEach(r => { guide[r.count_item_id] = r; });
  const low = new Set(lowItems(ps).map(r => r.count_item_id)), q = ui.q.trim().toLowerCase();
  const list = ps.bal.filter(r => (ui.only === 'all' || (ui.only === 'low' && low.has(r.count_item_id)) || (ui.only === 'neg' && isNeg(r)) || (ui.only === 'never' && r.never_counted))
    && (ui.grp === 'all' || r.grp === ui.grp) && (!q || String(r.name).toLowerCase().includes(q)));
  if (!list.length) return emptyHtml(q ? H.noMatch : B.none, `<button type="button" class="k-btn" data-hub-clear="1">${H.clearSearch}</button>`);
  const ctx = { guide, low, photos: ps.photos, open: ui.open, hasGuide: ps.rows.length > 0 };
  return tableHtml({ cols: ctx.hasGuide ? B.cols : B.colsR9, cls: 'k-t--bal', body: sortGroups(list.map(r => r.grp)).map(g => { const l = list.filter(r => r.grp === g); return groupRow(g, l.length, 3) + l.map(r => row(r, ctx)).join(''); }).join('') });
}

export const balanceHead = ui => segHtml(B.locs, ui.loc, 'data-hub-loc');
// เนื้อหาทั้งแท็บ
export function balanceBody(ps, ui) {
  const low = lowItems(ps).length, neg = ps.bal.filter(isNeg).length, never = ps.bal.filter(r => r.never_counted).length;
  const S = B.stats, stats = [['low', low, 'bad'], ['neg', neg, 'bad'], ['never', never, 'warn'], ['all', ps.bal.length, '']].filter(([k]) => k !== 'low' || ps.rows.length);
  const hero = neg ? heroHtml({ art: H.arts.bal, title: fillText(B.heroNeg, { n: neg }), sub: B.heroNegSub, tone: 'bad' })
    : low ? heroHtml({ art: H.arts.bal, title: fillText(B.heroLow, { n: low }), sub: fillText(B.heroLowSub, { n: lowDaysOf(ps) }), tone: 'warn' })
      : heroHtml({ art: H.arts.bal, title: B.heroOk, sub: fillText(B.heroOkSub, { n: lowDaysOf(ps) }) });
  return balanceHead(ui) + hero
    + `<div class="k-stats" style="--n:${stats.length}">${stats.map(([k, n, t]) => `<button type="button" class="k-stat${ui.only === k ? ' is-on' : ''}${n && t ? ' k-stat--' + t : ''}" data-hub-only="${k}" aria-pressed="${ui.only === k}"><b>${n}</b><span>${S[k]}</span></button>`).join('')}</div>`
    + searchHtml(ui.q, 'data-hub-q') + catChips(sortGroups(ps.bal.map(r => r.grp)), ui.grp, 'data-hub-grp')
    + `<div id="hub-table">${balanceTable(ps, ui)}</div>` + helpHtml(B.help);
}
