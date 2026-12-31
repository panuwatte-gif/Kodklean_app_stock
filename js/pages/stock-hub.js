// หน้าสต๊อกรวม — คุมแท็บเสริมของหน้าสต๊อก (ทุกแท็บยกเว้น "นับ" ซึ่งเป็นหน้ากรอกเดิมใน stock.js)
//   ทำวันนี้ / คงเหลือ = ชุดเดียวกับที่เคยอยู่ในงานของแม่พัน (maepan-prep.js)
//   ของเข้า-ออก        = ฟอร์มเดิมของแม่พัน (maepan-stock.js) + รายการที่ระบบใส่ให้เองจากบิลซื้อ
//   ต้องซื้อ           = hub-buy.js (แผนซื้อเติม อ่านอย่างเดียว)
//   ข้อมูล / รายงาน / สมมติฐาน = hub-data.js, hub-money.js
// เพิ่มแท็บใหม่: เพิ่ม 1 บรรทัดใน STOCK_HUB_UI.screens (config.js) + 1 ช่องใน PANELS ด้านล่าง
import { getBillIns, todayIso } from '../shared/data.js';
import { STOCK_HUB_UI as H } from '../shared/config.js';
import { isAdmin } from '../shared/auth.js';
import { glyph } from '../shared/ui.js';
import { dayShort, shiftIso, escHtml } from '../shared/format.js';
import { prepState, loadPrep, prepBody } from './maepan-prep.js';
import { stockState, stockBody, loadStock, saveStock, stockHistory, stockClick, stockInput } from './maepan-stock.js';
import { dataState, loadData, dataBody, hubCard } from './hub-data.js';
import { buyState, loadBuy, buyBody } from './hub-buy.js';
import { reportState, loadReport, reportBody, reportClick, loadBills, assumeState, loadAssume, assumeBody, assumeInput, assumeSave } from './hub-money.js';

// ไฟล์ตกแต่งของหน้านี้: ถ้าหน้าเว็บที่เครื่องเก็บไว้เป็นรุ่นเก่า (ยังไม่มีบรรทัดเรียกไฟล์นี้) ให้โหลดเอง กันหน้าจอเพี้ยน
const HUB_CSS = 'css/pages/hub.css';
if (typeof document !== 'undefined' && !document.querySelector(`link[href*="${HUB_CSS}"]`)) {
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = HUB_CSS; document.head.appendChild(l);
}

const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const q2 = v => (Math.round(num(v) * 100) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 });
export const hubScreens = () => H.screens.filter(s => !s.admin || isAdmin());
export const hubTabsHtml = cur => hubScreens().map(s => `<button class="stk-mode__b${s.id === cur ? ' is-on' : ''}" type="button" data-screen="${s.id}">${glyph(s.glyph, 16)}<span>${s.label}</span></button>`).join('');

// ของเข้าจากบิล: แยกที่ระบบใส่ให้แล้ว กับที่แปลงหน่วยไม่ได้ (ต้องกรอกเอง)
function billsHtml(bills, items) {
  const X = H.inout, unit = id => (items.find(i => i.id === id) || {}).unit || '', name = id => (items.find(i => i.id === id) || {}).name || id;
  const row = b => `<div class="hub-bill"><span><b>${escHtml(name(b.count_item_id))}</b><small>${dayShort(b.d)} · ${escHtml(b.source || '')} · ${escHtml(String(b.title || '').slice(0, 46))}</small></span>
    <em>${b.qty === null ? `${q2(b.bill_qty)} ${escHtml(b.bill_unit || '')}` : `+${q2(b.qty)} ${escHtml(unit(b.count_item_id))}`}</em></div>`;
  const ok = bills.filter(b => b.qty !== null), need = bills.filter(b => b.qty === null);
  return hubCard(X.autoTitle, X.autoSub, ok.length ? ok.map(row).join('') : `<p class="mp-empty">${X.autoNone}</p>`)
    + (need.length ? hubCard(X.needTitle, X.needSub, need.map(row).join('')) : '');
}

export function createHub(root, redraw) {
  const day = { date: todayIso(), closed: {} };
  const pp = prepState(), st = stockState(), ds = dataState(), rs = reportState(), as = assumeState(), bs = buyState();
  const io = { bills: [], ready: false };
  const reload = async id => { await PANELS[id].load(true); redraw(); };
  const ctx = { state: day, st, root, draw: redraw, reload: () => reload('inout') };
  // โหลดไม่ผ่านครั้งแรกให้ลองอีก 1 ครั้งเอง (ฐานตัดคำถามที่นานเกิน 3 วินาทีตอนคนใช้พร้อมกัน)
  const loadPrepOnce = async force => { if (force || !pp.ready) { pp.ready = false; await loadPrep(pp, day); if (pp.error) { await new Promise(r => setTimeout(r, 1200)); pp.ready = false; await loadPrep(pp, day); } } };

  const PANELS = {
    today: { load: loadPrepOnce, body: () => prepBody(pp, day, ['half', 'cook', 'thaw']) || `<p class="mp-empty">${H.today.empty}</p>` },
    bal: { load: loadPrepOnce, body: () => prepBody(pp, day, ['stock', 'low']) },
    inout: {
      load: async force => {
        if (!force && st.ready && io.ready) return;
        st.ready = false; io.ready = false;
        const [, bills] = await Promise.all([loadStock(st, day), getBillIns(shiftIso(day.date, -13)).catch(() => [])]);
        io.bills = (Array.isArray(bills) ? bills : []).sort((a, b) => (a.d < b.d ? 1 : -1)); io.ready = true;
      },
      body: () => (st.ready && io.ready && !st.error ? billsHtml(io.bills, st.items) : '')
        + `<div class="hub-sep">${H.inout.manualTitle}</div>` + stockBody(st, day)
        + (st.ready && !st.error ? `<div class="hub-foot2"><button type="button" class="st-chip" data-hub-hist="1">${H.inout.hist}</button><button type="button" class="stk__save hub-save" data-hub-io-save="1">${H.inout.save}</button></div>` : '')
    },
    buy: { load: async force => { if (force || !bs.ready) await loadBuy(bs); }, body: () => buyBody(bs) },
    data: { load: async force => { if (force || !ds.ready) await loadData(ds); }, body: () => dataBody(ds) },
    report: { load: async force => { if (force || !rs.ready) await loadReport(rs); }, body: () => reportBody(rs) },
    assume: { load: async force => { if (force || !as.ready) await loadAssume(as); }, body: () => assumeBody(as) }
  };

  return {
    has: id => !!PANELS[id] && hubScreens().some(s => s.id === id),
    body: id => PANELS[id].body(),
    open: id => reload(id),                         // เปิดแท็บ = โหลดค่าล่าสุดทุกครั้ง (คงเหลือเปลี่ยนตามที่คนอื่นกรอก)
    // กดปุ่มในแท็บ (คืนชื่อแท็บที่ต้องสลับไป หรือ true = จัดการแล้ว)
    async click(event, id) {
      const hit = sel => event.target.closest(sel);
      if (hit('[data-hub-retry]') || hit('[data-pp-retry]')) { await reload(id); return true; }
      const go = hit('[data-hub-go]'); if (go) return go.dataset.hubGo;
      const br = hit('[data-hub-branch]');
      if (br) { const s = id === 'data' ? ds : id === 'buy' ? bs : rs; if (s.branch !== br.dataset.hubBranch) { s.branch = br.dataset.hubBranch; s.ready = false; redraw(); await reload(id); } return true; }
      if (id === 'report') { const act = reportClick(event, rs);
        if (act === 'reload') { rs.ready = false; redraw(); await reload(id); return true; }
        if (act === 'cat') { redraw(); if (await loadBills(rs)) redraw(); return true; } }
      if (id === 'assume' && hit('[data-hub-assume-save]')) { if (await assumeSave(as)) { rs.ready = false; await reload(id); } return true; }
      if (id === 'inout') {
        if (hit('[data-hub-io-save]')) { if (await saveStock(st, day)) await reload(id); return true; }
        if (hit('[data-hub-hist]')) { await stockHistory(st, day); return true; }
        return stockClick(event, ctx);
      }
      return false;
    },
    input(event, id) {
      if (id === 'inout') return stockInput(event, ctx);
      if (id === 'assume') return assumeInput(event, as);
      return false;
    }
  };
}
