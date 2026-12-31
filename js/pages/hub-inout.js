// แท็บ "ของเข้า-ออก" ของหน้าสต๊อก: กรอกเอง (ซื้อเข้า/ขายแยก/ทิ้ง/นับจริง) · ของที่บิลใส่ให้แล้ว · บิลที่ยังแปลงหน่วยไม่ได้
// ไฟล์นี้วาดหน้าจออย่างเดียว · การบันทึก/ยกเลิก/ประวัติใช้โค้ดชุดเดียวกับหน้าแม่พัน (maepan-stock.js) ข้อมูลที่ลงฐานจึงเหมือนกันทุกประการ
import { STOCK_HUB_UI as H, MAEPAN_UI } from '../shared/config.js';
import { dayShort, fillText, escHtml } from '../shared/format.js';
import { glyph } from '../shared/ui.js';
import { num, q2, qty, heroHtml, segHtml, catChips, searchHtml, tableHtml, nameCell, groupRow, labelRow, noteHtml, helpHtml, emptyHtml, footHtml, itemPhoto, sortGroups } from './hub-ui.js';

const X = H.inout, S = MAEPAN_UI.stock;
export const filledOf = st => Object.keys(st.draft).filter(k => num(st.draft[k]) > 0).length;

// ปุ่มเลือกว่าจะกรอกอะไร (สีและไอคอนต่างกัน กันกรอกผิดช่อง)
const kindsHtml = st => { const l = S.kinds.filter(k => !k.only || k.only === st.loc); return `<div class="k-kinds" style="--n:${l.length}">${l.map(k => { const a = X.kindArt[k.id]; return `<button type="button" class="k-kind${k.id === st.kind ? ' is-on' : ''}" data-st-kind="${k.id}" aria-pressed="${k.id === st.kind}" style="--c:${a.color};--t:${a.tint}">${glyph(a.glyph, 22)}<span>${k.label}</span></button>`; }).join('')}</div>`; };

// ตารางกรอกจำนวน (วาดซ้ำตอนค้นหา)
export function formTable(st, ui) {
  const bal = {}; st.balance.forEach(b => { bal[b.count_item_id] = b; });
  const q = st.q.trim().toLowerCase();
  const list = st.items.filter(i => (q ? String(i.name).toLowerCase().includes(q) : ui.grp === 'all' || i.grp === ui.grp));
  if (!list.length) return emptyHtml(H.noMatch, `<button type="button" class="k-btn" data-hub-clear="1">${H.clearSearch}</button>`);
  const row = i => {
    const b = bal[i.id], on = num(st.draft[i.id]) > 0;
    const sub = !b ? '' : b.never_counted ? X.never : `<em class="${b.negative ? 'is-bad' : ''}">${fillText(X.bal, { q: `${q2(b.balance)} ${escHtml(i.unit || '')}` })}</em>`;
    return `<tr class="${on ? 'is-filled' : ''}">${nameCell(i.name, sub, itemPhoto({ ...i, photo: ui.photos[i.id] }))}
      <td class="k-in"><label><input type="number" inputmode="decimal" enterkeyhint="next" min="0" step="any" data-st-qty="${escHtml(i.id)}" value="${st.draft[i.id] ?? ''}" placeholder="0" aria-label="${escHtml(i.name)}"><i>${escHtml(i.unit || '')}</i></label></td></tr>`;
  };
  const kind = S.kinds.find(k => k.id === st.kind);
  return tableHtml({ title: st.kind === 'buy' ? '' : kind.title, cols: X.formCols, cls: 'k-t--form', body: sortGroups(list.map(i => i.grp)).map(g => { const l = list.filter(i => i.grp === g); return groupRow(g, l.length, 2) + l.map(row).join(''); }).join('') });
}

// รายการที่กรอกไว้แล้ววันนี้ (ยกเลิกได้)
function entriesHtml(st) {
  const list = st.entries.filter(e => e.location === st.loc);
  if (!list.length) return '';
  const it = id => st.items.find(i => i.id === id) || { id, name: id, unit: '' };
  return tableHtml({ title: X.entryTitle, cols: X.entryCols, cls: 'k-t--entry', body: list.map(e => { const i = it(e.count_item_id), k = S.kinds.find(x => x.id === e.kind) || {}, a = X.kindArt[e.kind] || X.kindArt.buy;
    return `<tr>${nameCell(i.name, `<em style="color:${a.color}">${escHtml(k.label || e.kind)}</em>${e.note ? ' · ' + escHtml(e.note) : ''}`)}<td class="k-num">${qty(e.qty, i.unit)}</td><td class="k-x"><button type="button" data-st-void="${e.id}" aria-label="${S.voidAria} ${escHtml(i.name)}">${glyph('x', 17)}</button></td></tr>`; }).join('') });
}

// ตารางของจากบิล แยกตามวัน (need = บิลที่ยังแปลงหน่วยไม่ได้)
function billsTable(bills, st, ui, need) {
  if (!bills.length) return emptyHtml(need ? X.needNone : X.autoNone);
  const it = id => st.items.find(i => i.id === id) || { id, name: id, unit: '' };
  const days = [...new Set(bills.map(b => b.d))];
  return tableHtml({ title: need ? X.needTitle : X.autoTitle, cols: need ? X.needCols : X.billCols, cls: 'k-t--bill', body: days.map(d => labelRow(dayShort(d), 2) + bills.filter(b => b.d === d).map(b => { const i = it(b.count_item_id);
    return `<tr>${nameCell(i.name, `${escHtml(b.source || '')} · ${escHtml(String(b.title || ''))}`, itemPhoto({ ...i, photo: ui.photos[i.id] }))}<td class="k-num${need ? '' : ' k-num--in'}">${need ? qty(b.bill_qty, b.bill_unit) : '+' + qty(b.qty, i.unit)}</td></tr>`; }).join('')).join('') });
}

// แถบบันทึกของแท็บนี้
export const inoutFoot = st => { const n = filledOf(st); return footHtml('data-hub-io-save="1"', n ? fillText(X.saveN, { n }) : X.saveNone, !n, `<button type="button" class="k-side" data-hub-hist="1">${glyph('clock', 19)}<span>${X.hist}</span></button>`); };

// เนื้อหาทั้งแท็บ
export function inoutBody(st, io, ui) {
  const ok = io.bills.filter(b => b.qty !== null), need = io.bills.filter(b => b.qty === null), P = X.panes;
  const head = segHtml([{ id: 'form', label: P.form }, { id: 'bills', label: P.bills, n: ok.length }, { id: 'need', label: P.need, n: need.length }], ui.pane, 'data-hub-pane');
  if (ui.pane !== 'form') {
    const isNeed = ui.pane === 'need';
    return head + (isNeed ? noteHtml(X.needSub, 'warn') : heroHtml({ art: H.arts.inout, title: X.heroTitle, big: ok.length, unit: X.heroUnit, sub: ok.length ? X.heroSub : X.heroNone })) + billsTable(isNeed ? need : ok, st, ui, isNeed);
  }
  return head + segHtml(S.locs, st.loc, 'data-st-loc') + kindsHtml(st)
    + (st.kind === 'buy' && ok.length ? noteHtml(X.dupNote, 'info', { attr: 'data-hub-pane="bills"', label: X.dupGo }) : '')
    + entriesHtml(st)
    + searchHtml(st.q, 'data-st-q', S.search) + catChips(sortGroups(st.items.map(i => i.grp)), ui.grp, 'data-hub-grp')
    + `<div id="hub-table">${formTable(st, ui)}</div>`
    + `<label class="k-memo"><span>${S.notePh}</span><input type="text" maxlength="120" value="${escHtml(st.note || '')}" data-st-note></label>`
    + helpHtml(S.help) + `<div id="hub-foot">${inoutFoot(st)}</div>`;
}
