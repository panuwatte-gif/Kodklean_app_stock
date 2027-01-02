// ตัวคุมแท็บเสริมของหน้าสต๊อก (ทุกแท็บยกเว้น "นับ" ซึ่งอยู่ใน stock.js): โหลดข้อมูล จำสิ่งที่เลือก และส่งการกด/พิมพ์ไปให้แต่ละแท็บ
//   วาดหน้าจอ: hub-today / hub-balance / hub-inout / hub-buy / hub-data / hub-report / hub-assume · ชิ้นส่วนร่วม: hub-ui
//   บันทึกของเข้า-ออก: maepan-stock.js (ชุดเดียวกับหน้าแม่พัน) · บันทึกสมมติฐาน: hub-money.js
// เพิ่มแท็บใหม่: เพิ่ม 1 บรรทัดใน STOCK_HUB_UI.screens (config.js) + 1 ช่องใน PANELS ด้านล่าง
import { getBillIns, getCountItems, getPrepGuide, getStockBalance, getCookPlan, todayIso } from '../shared/data.js';
import { STOCK_HUB_UI as H } from '../shared/config.js';
import { isAdmin } from '../shared/auth.js';
import { glyph } from '../shared/ui.js';
import { shiftIso } from '../shared/format.js';
import { stockState, loadStock, saveStock, stockHistory, stockClick, stockInput } from './maepan-stock.js';
import { loadingHtml, errorHtml, sortGroups } from './hub-ui.js';
import { todayBody, halfNow } from './hub-today.js';
import { balanceBody, balanceTable, balanceHead } from './hub-balance.js';
import { inoutBody, formTable, inoutFoot } from './hub-inout.js';
import { dataState, loadData, dataBody, dataClick, branchSeg } from './hub-data.js';
import { reportState, loadReport, reportClick, loadBills, loadOnce, toggleOnce, loadDue, saveDue, undoDue, assumeState, loadAssume, assumeInput, assumeSave } from './hub-money.js';
import { reportBody, reportHead, onceBox, dueBox } from './hub-report.js';
import { buyState, loadBuy, buyBody, buyHead } from './hub-buy.js';
import { assumeBody, assumeHero, assumeFoot, assumeSums } from './hub-assume.js';

// ไฟล์ตกแต่งของหน้านี้: ถ้าหน้าเว็บที่เครื่องเก็บไว้เป็นรุ่นเก่า (ยังไม่มีบรรทัดเรียกไฟล์นี้) ให้โหลดเอง กันหน้าจอเพี้ยน
const HUB_CSS = 'css/pages/hub.css';
if (typeof document !== 'undefined' && !document.querySelector(`link[href*="${HUB_CSS}"]`)) {
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = HUB_CSS; document.head.appendChild(l);
}

export const hubScreens = () => H.screens.filter(s => !s.admin || isAdmin());
// แถบเลือกแท็บ: แถวบนงานทุกวัน (ปุ่มรูป) · แถวล่างข้อมูล/รายงาน
export function hubTabsHtml(cur) {
  const all = hubScreens(), side = all.filter(s => !s.main), one = side.length === 1;   // พนักงานมีแท็บรองแค่ 1 = รวมเป็นแถวเดียว
  const btn = s => `<button class="k-tab${s.main || one ? '' : ' k-tab--s'}${s.id === cur ? ' is-on' : ''}" type="button" data-screen="${s.id}" aria-pressed="${s.id === cur}">${s.main || one ? `<img src="${s.art}" alt="" width="40" height="40" decoding="async">` : glyph(s.glyph, 17)}<span>${s.label}</span></button>`;
  return (one ? [all] : [all.filter(s => s.main), side]).filter(l => l.length).map(l => `<div class="k-tabs" style="--n:${l.length}">${l.map(btn).join('')}</div>`).join('');
}

const wait = ms => new Promise(r => setTimeout(r, ms));

export function createHub(root, redraw) {
  const day = { date: todayIso(), closed: {} };
  const ps = { loc: 'thonglor', rows: [], bal: [], plan: null, photos: {}, turn: 0, ready: false, error: false };   // ทำวันนี้ + คงเหลือ
  const st = stockState(), io = { bills: [], ready: false }, ds = dataState(), rs = reportState(), as = assumeState(), bs = buyState();
  // สิ่งที่เลือกอยู่ในแต่ละแท็บ
  const ui = { half: halfNow(), bal: { loc: 'thonglor', only: 'all', grp: 'all', q: '', open: null }, inout: { pane: 'form', grp: null, photos: ps.photos } };
  const reload = async id => { await PANELS[id].load(true); redraw(); };
  const ctx = { state: day, st, root, draw: redraw, reload: () => reload('inout') };
  const swap = (sel, html) => { const el = root.querySelector(sel); if (el) el.outerHTML = html; };
  const put = (sel, html) => { const el = root.querySelector(sel); if (el) el.innerHTML = html; };

  // รูปสินค้าที่พนักงานเปลี่ยนไว้ (โหลดครั้งเดียว · โหลดไม่ได้ = ใช้รูปประจำรายการ)
  const loadPhotos = async () => { if (Object.keys(ps.photos).length) return; const items = await getCountItems().catch(() => []); items.forEach(i => { if (i.photo) ps.photos[i.id] = i.photo; }); };
  // คำแนะนำเตรียมของ + คงเหลือของคลังหนึ่ง (โหลดไม่ผ่านให้ลองอีกครั้งเอง ฐานตัดคำถามที่นานเกิน 3 วินาทีตอนคนใช้พร้อมกัน)
  const loadPrep = async (loc, force) => {
    if (!force && ps.ready && !ps.error && ps.loc === loc) return;
    const my = ++ps.turn;   // สลับคลัง/แท็บเร็วๆ ใช้ผลของครั้งล่าสุดเท่านั้น
    ps.ready = false;
    const once = async () => {
      const [rows, bal, plan] = await Promise.all([getPrepGuide(loc, day.date), getStockBalance(loc), loc === 'thonglor' ? getCookPlan(day.date).catch(() => null) : null, loadPhotos()]);
      if (!Array.isArray(rows) || !Array.isArray(bal)) throw new Error('bad');
      if (my !== ps.turn) return;
      ps.rows = rows; ps.bal = bal; ps.plan = plan && plan.ok && Array.isArray(plan.items) ? plan : null; ps.loc = loc; ps.error = false;
    };
    try { await once(); } catch { await wait(1200); try { await once(); } catch { if (my === ps.turn) Object.assign(ps, { error: true, rows: [], bal: [], plan: null, loc }); } }
    if (my === ps.turn) ps.ready = true;
  };
  // ห่อเนื้อหา: กำลังโหลด / โหลดไม่ได้ / พร้อม
  const view = (s, draw, head = () => '') => (s.error ? head() + errorHtml() : !s.ready ? head() + loadingHtml() : draw());

  const at = loc => ({ ready: ps.ready && ps.loc === loc, error: ps.ready && ps.error && ps.loc === loc });

  const PANELS = {
    today: { load: f => loadPrep('thonglor', f), body: () => view(at('thonglor'), () => todayBody(ps, ui)) },
    bal: { load: f => loadPrep(ui.bal.loc, f), body: () => view(at(ui.bal.loc), () => balanceBody(ps, ui.bal), () => balanceHead(ui.bal)) },
    inout: {
      load: async force => {
        if (!force && st.ready && io.ready) return;
        st.ready = false; io.ready = false;
        const [, bills] = await Promise.all([loadStock(st, day), getBillIns(shiftIso(day.date, -13)).catch(() => []), loadPhotos()]);
        io.bills = (Array.isArray(bills) ? bills : []).sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : 0)); io.ready = true;
        if (ui.inout.grp === null) ui.inout.grp = (sortGroups(st.items.map(i => i.grp))[0]) || 'all';   // เริ่มที่หมวดแรก ไม่กางครบร้อยกว่ารายการ
      },
      body: () => view({ ready: st.ready && io.ready, error: st.error && io.ready }, () => inoutBody(st, io, ui.inout))
    },
    buy: { load: async f => { if (f || !bs.ready) await loadBuy(bs); }, body: () => view(bs, () => buyBody(bs), () => buyHead(bs)) },
    data: { load: async f => { if (f || !ds.ready) await loadData(ds); }, body: () => view(ds, () => dataBody(ds), () => branchSeg(ds.branch)) },
    report: { load: async f => { if (f || !rs.ready) await loadReport(rs); }, body: () => view(rs, () => reportBody(rs), () => reportHead(rs)) },
    // แก้ค้างไว้แล้วสลับแท็บไปมา ตัวเลขที่พิมพ์ต้องไม่หาย
    assume: { load: async f => { if (as.ready && !as.error && Object.keys(as.draft).length) return; if (f || !as.ready) await loadAssume(as); }, body: () => view(as, () => assumeBody(as)) }
  };

  // กดในแท็บคงเหลือ
  async function balClick(hit) {
    const u = ui.bal, loc = hit('[data-hub-loc]'), only = hit('[data-hub-only]'), grp = hit('[data-hub-grp]'), row = hit('[data-hub-row]');
    if (loc) { if (u.loc !== loc.dataset.hubLoc) { Object.assign(u, { loc: loc.dataset.hubLoc, only: 'all', grp: 'all', q: '', open: null }); ps.ready = false; redraw(); await reload('bal'); } }
    else if (only) { u.only = only.dataset.hubOnly; redraw(); }
    else if (grp) { u.grp = grp.dataset.hubGrp; redraw(); }
    else if (row) { u.open = u.open === row.dataset.hubRow ? null : row.dataset.hubRow; put('#hub-table', balanceTable(ps, u)); }
    else if (hit('[data-hub-clear]')) { Object.assign(u, { only: 'all', grp: 'all', q: '' }); redraw(); }
    return true;
  }
  // กดในแท็บของเข้า-ออก
  async function ioClick(event, hit) {
    const u = ui.inout, pane = hit('[data-hub-pane]'), grp = hit('[data-hub-grp]');
    if (pane) { u.pane = pane.dataset.hubPane; redraw(); return true; }
    if (grp) { u.grp = grp.dataset.hubGrp; st.q = ''; redraw(); return true; }
    if (hit('[data-hub-clear]')) { u.grp = 'all'; st.q = ''; redraw(); return true; }
    const save = hit('[data-hub-io-save]');
    if (save) { save.disabled = true; if (await saveStock(st, day)) await reload('inout'); else redraw(); return true; }
    if (hit('[data-hub-hist]')) { await stockHistory(st, day); return true; }
    return stockClick(event, ctx);
  }

  return {
    has: id => !!PANELS[id] && hubScreens().some(s => s.id === id),
    body: id => PANELS[id].body(),
    open: id => reload(id),                         // เปิดแท็บ = โหลดค่าล่าสุดทุกครั้ง (คงเหลือเปลี่ยนตามที่คนอื่นกรอก)
    // กดปุ่มในแท็บ (คืนชื่อแท็บที่ต้องสลับไป หรือ true = จัดการแล้ว)
    async click(event, id) {
      const hit = sel => event.target.closest(sel);
      if (hit('[data-hub-retry]')) { await reload(id); return true; }
      const go = hit('[data-hub-go]'); if (go) return go.dataset.hubGo;
      if (hit('[data-hub-low]')) { Object.assign(ui.bal, { loc: 'thonglor', only: 'low', grp: 'all', q: '', open: null }); return 'bal'; }
      const half = hit('[data-hub-half]'); if (half) { ui.half = half.dataset.hubHalf; redraw(); return true; }
      const br = hit('[data-hub-branch]');
      if (br) { const s = id === 'data' ? ds : id === 'buy' ? bs : rs; if (s.branch !== br.dataset.hubBranch) { s.branch = br.dataset.hubBranch; s.ready = false; redraw(); await reload(id); } return true; }
      if (id === 'bal') return balClick(hit);
      if (id === 'inout') return ioClick(event, hit);
      if (id === 'data') { if (dataClick(event, ds)) redraw(); return true; }
      if (id === 'report' && hit('[data-hub-once-open]')) { const p = loadOnce(rs); swap('#hub-once', onceBox(rs)); await p; swap('#hub-once', onceBox(rs)); return true; }
      // ยอดค้างพระราม9: วาดเฉพาะกล่องนี้ หน้าไม่กระโดด
      if (id === 'report' && hit('[data-hub-due-open]')) { const p = loadDue(rs); swap('#hub-due', dueBox(rs)); await p; swap('#hub-due', dueBox(rs)); return true; }
      if (id === 'report' && hit('[data-hub-due-save]')) {
        const box = document.querySelector('#hub-due'), date = box && box.querySelector('[data-hub-due-date]'), amount = box && box.querySelector('[data-hub-due-amount]');
        const p = saveDue(rs, date ? date.value : '', amount ? amount.value : '');
        if (rs.dueBusy) hit('[data-hub-due-save]').disabled = true;
        if (await p) swap('#hub-due', dueBox(rs)); else { const b = document.querySelector('[data-hub-due-save]'); if (b) b.disabled = false; }
        return true; }
      if (id === 'report' && hit('[data-hub-due-undo]')) { await undoDue(rs); swap('#hub-due', dueBox(rs)); return true; }
      const once = id === 'report' && hit('[data-hub-once]');
      // เลือก ร้าน/ส่วนตัว: วาดเฉพาะกล่องนี้ หน้าไม่กระโดด · ตัวเลขกำไรด้านบนเปลี่ยนเมื่อโหลดรายงานใหม่
      if (once) { const p = toggleOnce(rs, once.dataset.hubOnce); swap('#hub-once', onceBox(rs)); await p; swap('#hub-once', onceBox(rs)); return true; }
      if (id === 'report') { const act = reportClick(event, rs);
        if (act === 'reload') { rs.ready = false; redraw(); await reload(id); }
        if (act === 'cat') { redraw(); if (await loadBills(rs)) redraw(); } return true; }
      const save = hit('[data-hub-assume-save]');
      if (id === 'assume' && save) { save.disabled = true; if (await assumeSave(as)) { as.draft = {}; rs.ready = false; await reload(id); } else put('#hub-foot', assumeFoot(as)); return true; }
      return false;
    },
    input(event, id) {
      if (id === 'bal' && event.target.matches('[data-hub-q]')) { ui.bal.q = event.target.value; put('#hub-table', balanceTable(ps, ui.bal)); return true; }
      if (id === 'inout') {
        // ค้นหา: วาดเฉพาะตาราง แป้นพิมพ์ไม่ปิด · ช่องอื่นใช้ตัวรับชุดเดียวกับหน้าแม่พัน
        if (event.target.matches('[data-st-q]')) { st.q = event.target.value; put('#hub-table', formTable(st, ui.inout)); return true; }
        const done = stockInput(event, ctx), row = event.target.closest('tr');
        if (row) row.classList.toggle('is-filled', Number(event.target.value) > 0);
        put('#hub-foot', inoutFoot(st)); return done;
      }
      if (id === 'assume' && assumeInput(event, as)) {
        event.target.closest('tr').classList.add('is-filled'); event.target.closest('tr').classList.toggle('is-blank', event.target.value === '');
        put('#hub-hero', assumeHero(as)); put('#hub-foot', assumeFoot(as));
        assumeSums(as).forEach((v, i) => { if (v !== null) put(`[data-sum="${i}"]`, v); });
        return true;
      }
      return false;
    }
  };
}
