// แท็บ "ของเข้า & สต๊อก" ของแม่พัน — กรอกของที่ซื้อเข้า / ขายแยก (เช่น ขายซอส) / ทิ้ง ต่อคลัง แล้วดูคงเหลือตามระบบ
// ข้อมูล: kk_stock_entry (กรอกเอง แก้ = ยกเลิกแถวเดิม) · คงเหลืออ่านจาก kk_view_stock_balance
// คงเหลือ = นับจริงล่าสุด + ของเข้า − ใช้ตามออเดอร์ Grab (สคริปต์ปิดร้านคำนวณให้ทุกคืน) − ส่งพระราม 9 − ขายแยก/ทิ้ง
// ข้อความทั้งหมดอยู่ที่ config.js (MAEPAN_UI.stock) · ไม่มีการคำนวณยอดคงเหลือในหน้า (ฐานคำนวณจากข้อมูลดิบทุกครั้ง)
import { getStockInItems, getStockEntries, getStockBalance, addStockEntries, voidStockEntry } from '../shared/data.js';
import { MAEPAN_UI as T, WORK_UI } from '../shared/config.js';
import { workNoteHtml, workHistorySheet } from '../shared/work-ui.js';
import { toast, confirmSheet, glyph } from '../shared/ui.js';
import { staffCode } from '../shared/auth.js';
import { dayShort, shiftIso, fillText } from '../shared/format.js';

const S = () => T.stock;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const fmt = (v, unit) => `${(Math.round(num(v) * 100) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 })}${unit ? ' ' + unit : ''}`;
const kindsFor = loc => S().kinds.filter(k => !k.only || k.only === loc);
const newKey = () => `st-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

// สถานะเริ่มต้นของแท็บ
export const stockState = () => ({ items: [], entries: [], balance: [], loc: 'thonglor', kind: 'buy', draft: {}, key: newKey(), q: '', ready: false, error: false });

// โหลดรายการในสต๊อก + รายการที่กรอกของวันนี้ + คงเหลือของคลังที่เลือก
export async function loadStock(st, state) {
  st.error = false;
  try {
    const [items, entries, balance] = await Promise.all([getStockInItems(), getStockEntries(state.date, state.date), getStockBalance(st.loc)]);
    st.items = items; st.entries = entries; st.balance = balance;
    st.ready = true;
  } catch { st.error = true; st.ready = true; }
}

// กลุ่มที่โชว์ (เรียงตามที่ตั้งใน config) · กลุ่มที่ไม่อยู่ในรายการต่อท้าย
function groups(st) {
  const order = S().groups;
  const by = {};
  st.items.forEach(it => { (by[it.grp] = by[it.grp] || []).push(it); });
  const keys = Object.keys(by).sort((a, b) => (order.indexOf(a) < 0 ? 99 : order.indexOf(a)) - (order.indexOf(b) < 0 ? 99 : order.indexOf(b)) || a.localeCompare(b, 'th'));
  return keys.map(k => ({ grp: k, items: by[k] }));
}

function chips(list, cur, attr) {
  return `<div class="st-chips">${list.map(x => `<button type="button" class="st-chip${x.id === cur ? ' is-on' : ''}" ${attr}="${x.id}">${esc(x.label)}</button>`).join('')}</div>`;
}

// เนื้อหาทั้งแท็บ
export function stockBody(st, state) {
  const U = S();
  if (st.error) return `<p class="mp-empty">${U.loadError}</p>`;
  if (!st.ready) return `<p class="mp-empty">${U.loading}</p>`;
  const bal = {}; st.balance.forEach(b => { bal[b.count_item_id] = b; });
  const q = st.q.trim().toLowerCase();
  const filled = Object.keys(st.draft).filter(k => num(st.draft[k]) > 0).length;
  const list = groups(st).map(g => {
    const rows = g.items.filter(it => !q || String(it.name).toLowerCase().includes(q));
    if (!rows.length) return '';
    const open = q || !state.closed['st:' + g.grp];
    return `
      <div class="st-grp">
        <button class="st-grp__head" type="button" data-st-grp="${esc(g.grp)}">${glyph(open ? 'down' : 'chevron', 15)}<b>${esc(g.grp)}</b><em>${rows.length}</em></button>
        ${open ? rows.map(it => {
          const b = bal[it.id];
          const hint = b && !b.never_counted ? fillText(U.balHint, { q: fmt(b.balance, it.unit) }) : '';
          return `
          <label class="st-row${num(st.draft[it.id]) > 0 ? ' is-filled' : ''}">
            <span class="st-row__name">${esc(it.name)}${hint ? `<em class="${b.negative ? 'is-neg' : ''}">${hint}</em>` : ''}</span>
            <input class="st-row__in" type="number" inputmode="decimal" min="0" step="any" data-st-qty="${esc(it.id)}" value="${st.draft[it.id] ?? ''}" placeholder="0">
            <span class="st-row__unit">${esc(it.unit || '')}</span>
          </label>`;
        }).join('') : ''}
      </div>`;
  }).join('');
  const today = st.entries.filter(e => e.location === st.loc);
  const name = id => (st.items.find(i => i.id === id) || {}).name || id;
  const unit = id => (st.items.find(i => i.id === id) || {}).unit || '';
  const todayHtml = today.length ? `
    <div class="r9-card">
      <div class="r9-card__head"><div class="r9-card__t"><div class="r9-card__title">${fillText(U.todayTitle, { d: dayShort(state.date) })}</div><div class="r9-card__sub">${U.todaySub}</div></div></div>
      ${today.map(e => `<div class="st-done"><span><b>${esc(U.kinds.find(k => k.id === e.kind)?.short || e.kind)}</b> ${esc(name(e.count_item_id))} ${fmt(e.qty, unit(e.count_item_id))}${e.note ? ` <em>${esc(e.note)}</em>` : ''}</span><button type="button" class="st-x" data-st-void="${e.id}" aria-label="${U.voidAria}">${glyph('x', 14)}</button></div>`).join('')}
    </div>` : '';
  const counted = st.balance.filter(b => !b.never_counted);
  const neg = counted.filter(b => b.negative);
  const balHtml = `
    <div class="r9-card">
      <div class="r9-card__head"><div class="r9-card__t"><div class="r9-card__title">${fillText(U.balTitle, { loc: U.locs.find(l => l.id === st.loc).label })}</div><div class="r9-card__sub">${U.balSub}</div></div></div>
      ${neg.length ? `<p class="st-warn">${glyph('warn', 15)}<span>${fillText(U.negWarn, { n: neg.length })}</span></p>` : ''}
      ${counted.length ? [...neg, ...counted.filter(b => !b.negative)].map(b => `
        <div class="st-bal${b.negative ? ' is-neg' : ''}"><span><b>${esc(b.name)}</b><em>${fillText(U.balLine, { d: dayShort(String(b.count_date).slice(0, 10)), c: fmt(b.count_qty, ''), in: fmt(num(b.bought) + num(b.got_r9), ''), out: fmt(num(b.used) + num(b.sent_r9) + num(b.sold_waste), '') })}</em></span><b>${fmt(b.balance, b.unit)}</b></div>`).join('')
        : `<p class="mp-empty">${U.balNone}</p>`}
    </div>`;
  // นับจริงของคลังทองหล่อใช้หน้านับสต๊อกเดิม · คลังที่ไม่มีหน้านับ (พระราม 9) นับที่นี่
  return chips(U.locs, st.loc, 'data-st-loc') + chips(kindsFor(st.loc), st.kind, 'data-st-kind')
    + `<input class="st-search" type="search" placeholder="${U.search}" value="${esc(st.q)}" data-st-q>`
    + `<div class="r9-card"><div class="r9-card__head"><div class="r9-card__t"><div class="r9-card__title">${U.kinds.find(k => k.id === st.kind).title}</div><div class="r9-card__sub">${fillText(U.filled, { n: filled })}</div></div></div>${list}</div>`
    + `<input class="st-note" type="text" maxlength="120" placeholder="${U.notePh}" value="${esc(st.note || '')}" data-st-note>`
    + todayHtml + balHtml + workNoteHtml(U.help);
}

// บันทึก: เฉพาะช่องที่กรอกมากกว่า 0 · กุญแจกันกดซ้ำผูกกับร่าง (กดเบิ้ล = ไม่เพิ่มแถวซ้ำ)
export async function saveStock(st, state) {
  const U = S();
  const ids = Object.keys(st.draft).filter(k => num(st.draft[k]) > 0);
  if (!ids.length) { toast(U.nothing); return false; }
  const rows = ids.map(id => ({ entry_date: state.date, location: st.loc, kind: st.kind, count_item_id: id, qty: num(st.draft[id]), note: (st.note || '').trim() || null, recorded_by: staffCode() || null, idempotency_key: `${st.key}|${id}` }));
  try {
    await addStockEntries(rows);
    toast(fillText(U.saved, { n: rows.length }));
    st.draft = {}; st.note = ''; st.key = newKey();
    return true;
  } catch { toast(WORK_UI.saveError); return false; }
}

// ประวัติ 14 วันของคลังที่เลือก
export async function stockHistory(st, state) {
  const U = S();
  try {
    const rows = (await getStockEntries(shiftIso(state.date, -13), state.date)).filter(e => e.location === st.loc);
    const name = id => (st.items.find(i => i.id === id) || {}).name || id;
    const unit = id => (st.items.find(i => i.id === id) || {}).unit || '';
    workHistorySheet({ title: U.histTitle, rows: rows.map(e => ({ label: dayShort(e.entry_date), sub: `${U.kinds.find(k => k.id === e.kind)?.short || e.kind} · ${name(e.count_item_id)}`, value: fmt(e.qty, unit(e.count_item_id)) })) });
  } catch { toast(WORK_UI.saveError); }
}

// กดปุ่มในแท็บนี้ (คืน true = จัดการแล้ว)
export async function stockClick(event, ctx) {
  const { st, state, draw, reload } = ctx;
  const U = S();
  const loc = event.target.closest('[data-st-loc]');
  if (loc) {
    if (st.loc !== loc.dataset.stLoc) {
      st.loc = loc.dataset.stLoc;
      if (!kindsFor(st.loc).some(k => k.id === st.kind)) st.kind = 'buy';
      st.ready = false; draw(); await reload();
    }
    return true;
  }
  const kind = event.target.closest('[data-st-kind]');
  if (kind) { st.kind = kind.dataset.stKind; draw(); return true; }
  const grp = event.target.closest('[data-st-grp]');
  if (grp) { const k = 'st:' + grp.dataset.stGrp; state.closed[k] = !state.closed[k]; draw(); return true; }
  const v = event.target.closest('[data-st-void]');
  if (v) {
    if (!await confirmSheet({ title: U.voidTitle, text: U.voidText, okLabel: U.voidOk, danger: true })) return true;
    try { await voidStockEntry(Number(v.dataset.stVoid), staffCode()); toast(U.voided); await reload(); } catch { toast(WORK_UI.saveError); }
    return true;
  }
  return false;
}

// กรอกจำนวน / ค้นหา / หมายเหตุ (เก็บในหน้าจนกดบันทึก)
export function stockInput(event, ctx) {
  const { st, draw, root } = ctx;
  const q = event.target.closest('[data-st-qty]');
  if (q) {
    const v = q.value === '' ? '' : Math.max(0, Number(q.value));
    if (v === '' || !Number.isFinite(v)) delete st.draft[q.dataset.stQty]; else st.draft[q.dataset.stQty] = v;
    q.closest('.st-row')?.classList.toggle('is-filled', num(v) > 0);
    const sub = root.querySelector('.r9-card .r9-card__sub');
    if (sub) sub.textContent = fillText(S().filled, { n: Object.keys(st.draft).filter(k => num(st.draft[k]) > 0).length });
    return true;
  }
  if (event.target.matches('[data-st-q]')) {
    st.q = event.target.value;
    const pos = event.target.selectionStart;
    draw();
    const box = root.querySelector('[data-st-q]'); if (box) { box.focus(); try { box.setSelectionRange(pos, pos); } catch { /* ignore */ } }
    return true;
  }
  if (event.target.matches('[data-st-note]')) { st.note = event.target.value; return true; }
  return false;
}
