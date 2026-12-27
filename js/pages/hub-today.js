// แท็บ "ทำวันนี้" ของหน้าสต๊อก (อ่านอย่างเดียว): เนื้อที่ต้องทำสุกไว้ก่อนแยกครึ่งวัน + ทำสุก/ของละลายทั้งวัน + ของใกล้หมด
// ตัวเลขมาจากฐานทั้งหมด (kk_cook_plan_tl และ kk_prep_guide) หน้านี้ไม่มีสูตร มีแค่รวมยอดของตารางที่เห็นอยู่
import { STOCK_HUB_UI as H, MAEPAN_UI } from '../shared/config.js';
import { dayShort, shiftIso, fillText, escHtml } from '../shared/format.js';
import { todayIso } from '../shared/data.js';
import { num, q2, heroHtml, segHtml, tableHtml, nameCell, labelRow, noteHtml, helpHtml, emptyHtml, itemPhoto } from './hub-ui.js';
import { lowItems } from './hub-balance.js';

const T = H.today, P = MAEPAN_UI.prep;
const g0 = v => Math.round(num(v)).toLocaleString('en-US');
// ช่วงที่ควรเปิดดูตอนนี้ (ก่อนบ่ายโมง = ครึ่งวันแรก)
export const halfNow = () => (new Date().getHours() < T.switchHour ? 'am' : 'pm');
const planPhoto = name => (T.planPhotos.find(([k]) => String(name).includes(k)) || [])[1] || T.planPhoto;

// ตารางเนื้อที่ต้องทำสุกไว้ก่อน ของครึ่งวันที่เลือก
function planTable(plan, half) {
  const rows = plan.items.filter(r => num(r[half]) > 0);
  const first = rows.filter(r => num(r[half + '_sure']) >= T.skipBelow), later = rows.filter(r => num(r[half + '_sure']) < T.skipBelow);
  const body = first.map(r => `<tr>${nameCell(r.name, '', planPhoto(r.name))}<td class="k-num k-num--go">${g0(r[half + '_sure'])}</td><td class="k-num k-num--soft">${g0(r[half])}</td></tr>`).join('')
    + (later.length ? labelRow(T.orderGroup, 3) + later.map(r => `<tr class="is-dim">${nameCell(r.name, '', planPhoto(r.name))}<td class="k-num">–</td><td class="k-num k-num--soft">${g0(r[half])}</td></tr>`).join('') : '');
  return { sure: first.reduce((s, r) => s + num(r[half + '_sure']), 0), n: first.length, html: tableHtml({ title: T.planTitle, unit: T.planUnit, cols: T.planCols, body, cls: 'k-t--3' }) };
}

// ตารางทั้งวัน: ทำสุกไว้ก่อน + ของละลายที่ต้องมี (แถวเดียวกัน ไม่ต้องไล่ดูสองที่)
function dayTable(rows, closed) {
  const list = rows.filter(r => num(r.cook) > 0 || num(r.thaw_par) > 0).sort((a, b) => num(b.thaw_par) - num(a.thaw_par));
  if (!list.length) return '';
  const cell = v => (num(v) > 0 ? q2(v) : '–');
  return tableHtml({
    title: T.dayTitle, unit: T.dayUnit, cols: closed ? [T.dayCols[0], T.dayCols[2]] : T.dayCols, cls: closed ? 'k-t--2' : 'k-t--3',
    body: list.map(r => `<tr>${nameCell(r.name, '', itemPhoto({ id: r.count_item_id, grp: r.grp }))}${closed ? '' : `<td class="k-num k-num--go">${cell(r.cook)}</td>`}<td class="k-num k-num--ice">${cell(r.thaw_par)}</td></tr>`).join('')
  });
}

// เนื้อหาทั้งแท็บ (ps = ข้อมูลที่โหลดแล้ว · ui = ครึ่งวันที่เลือก)
export function todayBody(ps, ui) {
  const rows = ps.rows, first = rows[0] || {}, plan = ps.plan;
  const closed = !!(first.closed || (plan && plan.closed));
  if (!rows.length && !plan) return emptyHtml(T.empty);
  const notes = [];
  const old = first.data_through && first.data_through < shiftIso(todayIso(), -3);
  if (old) notes.push(noteHtml(fillText(P.stale, { d: dayShort(first.data_through) }), 'warn'));
  if (closed) notes.push(noteHtml(P.closed, 'warn'));
  if (rows.length && (num(first.wk_n) < 5 || num(first.sat_n) < 2)) notes.push(noteHtml(fillText(P.fewDays, { w: num(first.wk_n), s: num(first.sat_n) }), 'warn'));
  const show = !closed && plan && plan.items.length ? planTable(plan, ui.half) : null;
  if (show && num(plan.days_used) < 4) notes.push(noteHtml(fillText(P.halfFew, { n: num(plan.days_used) }), 'warn'));
  const through = first.data_through ? fillText(P.through, { d: dayShort(first.data_through) }) : '';
  const basis = show ? fillText(P.halfFoot, { a: dayShort(plan.from), b: dayShort(plan.through), n: num(plan.days_used) }) : through;
  const hero = closed ? heroHtml({ art: H.arts.closed, title: T.heroClosed, sub: through, tone: 'warn' })
    : show && show.n ? heroHtml({ art: H.arts.today, title: fillText(T.heroTitle, { g: escHtml(plan.group) }), big: q2(show.sure / 1000), unit: fillText(T.heroUnit, { n: show.n }), sub: basis })
      : heroHtml({ art: H.arts.today, title: show ? T.heroNone : T.heroThaw, sub: show ? T.heroNoneSub : basis });
  const low = lowItems(ps);
  const lowBar = low.length ? noteHtml(`<b>${fillText(T.lowTitle, { n: low.length })}</b> ${low.map(r => escHtml(r.name)).join(', ')}`, 'bad', { attr: 'data-hub-low="1"', label: T.lowGo }) : '';
  return hero + notes.join('') + lowBar
    + (show ? segHtml(T.halves, ui.half, 'data-hub-half') + show.html : '')
    + dayTable(rows, closed)
    + helpHtml([show ? T.planHelp : '', fillText(T.dayHelp, { n: num(first.thaw_days) || 2 })].filter(Boolean).join(' · '));
}
