// ตารางรายการของแท็บ "นับ": รูป ชื่อ ช่องกรอกสต๊อกรวม/ครัวกลาง และคอนโดที่คิดให้เอง
import { STOCK_COUNT_UI as T } from '../shared/config.js';
import { countTotal } from '../shared/calc.js';
import { qtyOrDash, escHtml } from '../shared/format.js';
import { glyph, itemPhoto } from '../shared/ui.js';
import { groupRow, tableHtml, sortGroups } from './hub-ui.js';

// รูปของรายการ: รูปที่บันทึกไว้ในฐาน > ที่จับคู่ไว้ > รูปประจำหมวด
export const photoOf = item => itemPhoto(item);

// รายการนี้เก็บของไว้สองที่ จึงกรอกสต๊อกรวมกับครัวกลาง แล้วให้คิดคอนโดให้เอง
export const isBothPlaces = item => item.location === 'ทั้งสองที่';

// ครัวกลางมากกว่าสต๊อกรวม หรือของสองที่ที่ยังไม่ใส่สต๊อกรวม = ยังบันทึกไม่ได้
const empty = v => v === null || v === undefined || v === '';
export function isBadSplit(item) {
  if (!isBothPlaces(item)) return false;
  if (empty(item.total)) return !empty(item.kitchen);
  return Number(item.condo) < 0;
}

// สถานะท้ายแถว (เรียกซ้ำได้ตอนกรอก เพื่ออัปเดตเฉพาะตรงนี้)
export function stateHtml(item, dirty) {
  if (isBadSplit(item)) return `<span class="k-st k-st--bad">${glyph('warn', 18)}<small>${T.fixIt}</small></span>`;
  if (dirty) return `<span class="k-st k-st--wait">${glyph('pencil', 17)}<small>${T.edited}</small></span>`;
  return countTotal(item) !== null ? `<span class="k-st k-st--ok">${glyph('check', 19)}<small>${T.counted}</small></span>` : `<span class="k-st"><i></i><span class="k-sr">${T.notCounted}</span></span>`;
}

// บรรทัดเล็กใต้ชื่อ: คอนโดที่คิดให้เอง (หรือคำเตือนเมื่อตัวเลขยังไม่ครบ)
export function resultHtml(item) {
  if (isBadSplit(item)) return `<span class="k-res is-bad">${empty(item.total) ? T.needTotal : T.badSplit}</span>`;
  return `<span class="k-res">${T.formulaC} <b>${qtyOrDash(item.condo, item.unit)} ${escHtml(item.unit)}</b></span>`;
}

// ช่องกรอกตัวเลขหนึ่งช่อง (ว่างไว้ = ยังไม่ได้นับ · tag = ป้ายในช่อง ใช้เฉพาะรายการสองที่)
function fieldHtml(item, field, label, tag = false) {
  const v = item[field];
  return `<label class="${tag ? 'has-tag' : ''}">${tag ? `<span>${label}</span>` : ''}<input type="number" inputmode="decimal" enterkeyhint="next" step="0.1" min="0" placeholder="–" aria-label="${escHtml(item.name)} ${label}" data-id="${escHtml(item.id)}" data-f="${field}" value="${empty(v) ? '' : v}"><i>${escHtml(item.unit)}</i></label>`;
}

// แถว 1 รายการ
function rowHtml(item, view, draft) {
  const both = isBothPlaces(item), condo = item.location === 'คอนโด', pick = view.mode && view.mode !== 'sort';
  const fields = both ? fieldHtml(item, 'total', T.formulaSum, true) + fieldHtml(item, 'kitchen', T.formulaK, true) : fieldHtml(item, condo ? 'condo' : 'kitchen', condo ? T.formulaC : T.formulaK);
  const last = view.mode === 'sort'
    ? `<span class="k-move">${[['up', T.moveUp], ['down', T.moveDown]].map(([d, l]) => `<button type="button" data-move="${d}" aria-label="${l} ${escHtml(item.name)}">${glyph(d, 18)}</button>`).join('')}</span>`
    : stateHtml(item, !!draft[item.id]);
  return `<tr class="cnt-row${pick ? ' is-pick' : ''}${draft[item.id] ? ' is-filled' : ''}" data-id="${escHtml(item.id)}">
    <td class="k-name"><div><button type="button" class="k-photo" data-photo="${escHtml(item.id)}" aria-label="${T.photoPick} ${escHtml(item.name)}"><img src="${photoOf(item)}" alt="" width="40" height="40" loading="lazy" decoding="async"></button><span><b>${escHtml(item.name)}</b>${both ? resultHtml(item) : `<small>${condo ? T.formulaC : T.formulaK}</small>`}</span></div></td>
    <td class="k-in">${fields}</td><td class="k-state">${last}</td></tr>`;
}

// ตารางทั้งหมด จัดกลุ่มตามหมวด
export function countTable(items, view, draft) {
  return items.length ? tableHtml({ cols: T.cols, cls: 'k-t--count', body: sortGroups(items.map(i => i.grp)).map(g => { const l = items.filter(i => i.grp === g); return groupRow(g, l.length, 3) + l.map(i => rowHtml(i, view, draft)).join(''); }).join('') }) : '';
}
