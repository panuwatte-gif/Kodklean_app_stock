// ชิ้นส่วนที่ทุกแท็บของหน้าสต๊อกใช้ร่วมกัน: หัวแท็บ ปุ่มสลับ ตาราง ช่องชื่อพร้อมรูป กล่องเตือน สถานะโหลด/ว่าง/ผิดพลาด
// หน้าตาอยู่ที่ css/pages/hub.css (ขึ้นต้น k-) · ข้อความอยู่ที่ config.js (STOCK_HUB_UI)
import { STOCK_HUB_UI as H } from '../shared/config.js';
import { glyph, itemPhoto, stockGroupOf } from '../shared/ui.js';
import { escHtml, fillText } from '../shared/format.js';

// แปลงเป็นตัวเลข (อ่านไม่ได้ = 0)
export const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
// ตัวเลขไม่เกิน 2 ตำแหน่ง มีลูกน้ำ
export const q2 = v => (Math.round(num(v) * 100) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 }).replace('-', '−');
// ตัวเลข + หน่วย ไม่แยกบรรทัด
export const qty = (v, unit) => `<span class="k-q">${q2(v)}<wbr><small>${escHtml(unit || '')}</small></span>`;

// หัวแท็บ: คำตอบเดียวที่ต้องรู้ก่อน + น้องไก่ (tone = ok / warn / bad)
export function heroHtml({ art, title, big = '', unit = '', sub = '', tone = 'ok', extra = '' }) {
  return `
    <section class="k-hero k-hero--${tone}">
      <div class="k-hero__t">
        <h2>${title}</h2>
        ${big !== '' ? `<p class="k-hero__big"><b>${big}</b>${unit ? `<span>${unit}</span>` : ''}</p>` : ''}
        ${sub ? `<p class="k-hero__sub">${sub}</p>` : ''}${extra}
      </div>
      <img src="${art}" alt="" width="92" height="92" decoding="async">
    </section>`;
}

// ปุ่มสลับ 2–4 ทาง (list = [{ id, label, sub, n }])
export function segHtml(list, cur, attr) {
  return `<div class="k-seg" style="--n:${list.length}">${list.map(x => `
    <button type="button" class="k-seg__b${x.id === cur ? ' is-on' : ''}" ${attr}="${x.id}" aria-pressed="${x.id === cur}"><span>${escHtml(x.label)}${x.n === undefined ? '' : ` <i>${x.n}</i>`}</span>${x.sub ? `<small>${escHtml(x.sub)}</small>` : ''}</button>`).join('')}</div>`;
}

// ปุ่มเลือกหมวด มีรูปหมวด เลื่อนซ้าย-ขวาได้
export function catChips(ids, cur, attr) {
  const one = (id, label, icon, c) => `<button type="button" class="k-cat${id === cur ? ' is-on' : ''}" ${attr}="${escHtml(id)}" aria-pressed="${id === cur}" style="--c:${c ? c.color : '#125B2A'};--t:${c ? c.tint : '#E7F4E9'}">${icon ? `<img src="${icon}" alt="" width="24" height="24" loading="lazy" decoding="async">` : ''}${escHtml(label)}</button>`;
  return `<div class="k-cats">${one('all', H.all, '', null)}${ids.map(id => { const g = stockGroupOf(id); return one(id, g.label, g.icon, g); }).join('')}</div>`;
}

// ช่องค้นหา
export const searchHtml = (value, attr, label = H.search) => `<label class="k-find">${glyph('search', 19)}<input type="search" placeholder="${label}" aria-label="${label}" value="${escHtml(value)}" ${attr}></label>`;

// ตาราง: cols = [ชื่อคอลัมน์] · body = แถวที่ทำไว้แล้ว · cls = แบบความกว้างคอลัมน์ (ดู .k-t--* ใน hub.css)
export function tableHtml({ title = '', unit = '', cols, body, cls = '', foot = '', tools = '' }) {
  return `
    <section class="k-sheet">
      ${title ? `<header class="k-sheet__h"><h3>${title}</h3>${unit ? `<span>${unit}</span>` : ''}${tools}</header>` : ''}
      <table class="k-t ${cls}">
        <thead><tr>${cols.map(c => `<th scope="col">${c}</th>`).join('')}</tr></thead>
        <tbody>${body}</tbody>${foot ? `<tfoot>${foot}</tfoot>` : ''}
      </table>
    </section>`;
}

// ช่องชื่อ: รูป + ชื่อ + บรรทัดรอง
export const nameCell = (name, sub, photo) => `<td class="k-name"><div>${photo ? `<img src="${photo}" alt="" width="40" height="40" loading="lazy" decoding="async">` : ''}<span><b>${escHtml(name)}</b>${sub ? `<small>${sub}</small>` : ''}</span></div></td>`;

// แถวคั่นหมวดในตาราง (มีสีและรูปหมวด)
export function groupRow(grp, n, span) {
  const g = stockGroupOf(grp);
  return `<tr class="k-grp" style="--c:${g.color};--t:${g.tint}"><th colspan="${span}" scope="rowgroup"><div><img src="${g.icon}" alt="" width="22" height="22" loading="lazy" decoding="async">${escHtml(g.label)}<small>${fillText(H.items, { n })}</small></div></th></tr>`;
}

// แถวคั่นแบบข้อความล้วน
export const labelRow = (text, span) => `<tr class="k-grp k-grp--plain"><th colspan="${span}" scope="rowgroup"><div>${text}</div></th></tr>`;

// กล่องแจ้ง (tone = info / warn / bad) · go = { attr, label } ปุ่มพาไปต่อ
export const noteHtml = (text, tone = 'info', go = null) => `<div class="k-note k-note--${tone}">${glyph(tone === 'info' ? 'info' : 'warn', 18)}<span>${text}</span>${go ? `<button type="button" ${go.attr}>${go.label}</button>` : ''}</div>`;

// คำอธิบายที่พับเก็บไว้
export const helpHtml = text => `<details class="k-help"><summary>${glyph('info', 17)}${H.howTo}</summary><ul>${text.split(' · ').map(t => `<li>${t}</li>`).join('')}</ul></details>`;

export const emptyHtml = (text, btn = '') => `<div class="k-empty"><img src="assets/mascot/sleep.webp" alt="" width="96" height="80" decoding="async"><p>${text}</p>${btn}</div>`;
export const errorHtml = () => emptyHtml(H.error, `<button type="button" class="k-btn" data-hub-retry="1">${H.retry}</button>`);
// โครงเทาระหว่างรอข้อมูล (กันหน้ากระโดด)
export const loadingHtml = () => `<div class="k-load" role="status" aria-label="${H.loading}"><i class="k-load__hero"></i>${'<i></i>'.repeat(6)}</div>`;

// แถบบันทึกติดขอบล่าง
export const footHtml = (attr, label, off, side = '') => `<div class="k-foot">${side}<button type="button" class="k-save" ${attr}${off ? ' disabled' : ''}>${label}</button></div>`;

// เรียงหมวดตามลำดับที่ตั้งไว้ในฐาน
export const sortGroups = ids => [...new Set(ids)].sort((a, b) => (stockGroupOf(a).sort_order ?? 999) - (stockGroupOf(b).sort_order ?? 999));
export { itemPhoto };
