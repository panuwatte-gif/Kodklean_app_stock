// การวาดแท็บ "สมมติฐาน" ของหน้าสต๊อก (เห็นเฉพาะเจ้าของ): ตารางกรอกค่าใช้จ่ายคงที่และข้อมูลภาษี
// โหลด/บันทึกอยู่ที่ hub-money.js · ช่องว่าง = ยังไม่รู้ (ห้ามแปลงเป็น 0) · ข้อความอยู่ที่ config.js (STOCK_HUB_UI.assume)
import { STOCK_HUB_UI as H } from '../shared/config.js';
import { money, fillText, escHtml } from '../shared/format.js';
import { num, heroHtml, tableHtml, helpHtml, footHtml } from './hub-ui.js';

const X = H.assume;
const valueOf = (as, r) => (r.key in as.draft ? as.draft[r.key] : r.value ?? '');
const blank = v => v === '' || v === null || v === undefined;
// รวมต่อเดือนของกลุ่ม (ช่องรายปีหาร 12 เหมือนในรายงาน)
const monthly = (as, list) => list.reduce((s, r) => s + (r.unit === 'บาท/ปี' ? num(valueOf(as, r)) / 12 : num(valueOf(as, r))), 0);
const groupsOf = as => [...new Set(as.rows.map(r => r.grp))];
const isTax = list => list.every(r => r.branch === 'all');

// หัวแท็บ: กรอกครบแค่ไหน
export function assumeHero(as) {
  const done = as.rows.filter(r => !blank(valueOf(as, r))).length, left = as.rows.length - done;
  return heroHtml({ art: H.arts.assume, title: fillText(X.heroTitle, { a: done, b: as.rows.length }), sub: left ? fillText(X.heroLeft, { n: left }) : X.heroDone, tone: left ? 'warn' : 'ok', extra: `<div class="k-prog"><i style="width:${(as.rows.length ? done / as.rows.length * 100 : 0).toFixed(0)}%"></i></div>` });
}
export const assumeFoot = as => { const n = Object.keys(as.draft).length; return footHtml('data-hub-assume-save="1"', n ? fillText(X.saveN, { n }) : X.saveNone, !n || as.saving); };

// ยอดรวมของแต่ละกลุ่ม (อัปเดตระหว่างพิมพ์ ไม่วาดช่องกรอกใหม่)
export const assumeSums = as => groupsOf(as).map(g => { const l = as.rows.filter(r => r.grp === g); return isTax(l) ? null : money(monthly(as, l)); });

// เนื้อหาทั้งแท็บ
export function assumeBody(as) {
  const row = r => { const v = valueOf(as, r); return `<tr class="${blank(v) ? 'is-blank' : ''}${r.key in as.draft ? ' is-filled' : ''}"><td class="k-lab"><b>${escHtml(r.label)}</b>${r.hint ? `<small>${escHtml(r.hint)}</small>` : ''}</td>
    <td class="k-in"><label><input type="number" inputmode="decimal" enterkeyhint="next" min="0" step="any" data-hub-assume="${escHtml(r.key)}" value="${v}" placeholder="${X.ph}" aria-label="${escHtml(r.label)}"><i>${escHtml(r.unit)}</i></label></td></tr>`; };
  return `<div id="hub-hero">${assumeHero(as)}</div>`
    + groupsOf(as).map((g, i) => { const l = as.rows.filter(r => r.grp === g); return tableHtml({ title: escHtml(g), cols: X.cols, cls: 'k-t--assume', body: l.map(row).join(''), foot: isTax(l) ? '' : `<tr><td>${X.sum}</td><td class="k-num"><span data-sum="${i}">${money(monthly(as, l))}</span> ${H.baht}</td></tr>` }); }).join('')
    + helpHtml(X.help) + `<div id="hub-foot">${assumeFoot(as)}</div>`;
}
