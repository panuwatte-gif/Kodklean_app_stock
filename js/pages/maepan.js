// หน้างานของแม่พัน — คุม 4 แท็บ (รายได้ประจำวัน / บันทึกส่งพระราม 9 / ต้นทุนสินค้า / ของเข้า & สต๊อก) วันที่ทำงาน และปุ่มบันทึกของแต่ละแท็บ
import { todayIso, getStaff } from '../shared/data.js';
import { MAEPAN_UI as T } from '../shared/config.js';
import { workTopHtml, workFootHtml } from '../shared/work-ui.js';
import { dateBarHtml, dateBandHtml, handleDateClick, handleDatePick } from '../shared/ui.js';
import { workStaff } from '../shared/auth.js';
import { heroHtml, tabsHtml } from './maepan-view.js';
import { incomeBody } from './maepan-income-view.js';
import { loadIncome, saveIncome, incomeHistory, incomeClick, incomeInput } from './maepan-income.js';
import { r9Body, loadR9, sendR9, r9History, r9Click, r9Input } from './maepan-r9.js';
import { costBody } from './maepan-cost-view.js';
import { loadCost, saveCost, costHistory, costClick, costInput } from './maepan-cost.js';
import { stockState, stockBody, loadStock, saveStock, stockHistory, stockClick, stockInput } from './maepan-stock.js';
import { prepState, prepBody, loadPrep } from './maepan-prep.js';

const ROLE_TEXT = { owner: 'เจ้าของร้าน', lead: 'หัวหน้า', staff: 'พนักงาน' };

// เอาโครงหน้าที่โหลดมาแล้ว มาเติมงานของแม่พัน (startTab = แท็บที่เปิดก่อน)
export function mountMaepanPage(root, onGo, startTab = 'income') {
  const state = { tab: startTab, date: todayIso(), closed: {}, from: '', to: '', built: false };
  const inc = { brands: [], channels: [], all: [], data: {}, dirty: {}, brand: null, ready: false, error: false };
  const r9 = { cats: [], items: [], rounds: [], draft: null, ready: false, error: false };
  const cs = { items: [], draft: {}, r9: new Set(), staff: [], grp: 'all', q: '', closed: {}, ready: false, error: false };
  const st = stockState();
  const pp = prepState();   // แท็บเตรียมของ (อ่านอย่างเดียว)
  const el = sel => root.querySelector(sel);
  const body = { income: () => incomeBody(inc), r9: () => r9Body(r9, state), cost: () => costBody(cs), stock: () => stockBody(st, state), prep: () => prepBody(pp, state) };

  const draw = () => {
    const page = T.pages[state.tab];
    el('#mp-hero').innerHTML = heroHtml(state.tab);
    el('#mp-date').hidden = state.tab === 'cost';   // ต้นทุนไม่ผูกกับวันที่
    el('#mp-date').innerHTML = dateBarHtml(state.date, 'mp-date-pick') + dateBandHtml(state.date);
    el('#mp-tabs').innerHTML = tabsHtml(state.tab);
    el('#mp-body').innerHTML = body[state.tab]();
    el('#mp-foot').hidden = !page.save;   // แท็บอ่านอย่างเดียวไม่มีปุ่มบันทึก
    el('#mp-foot').innerHTML = page.save ? workFootHtml(page.save, page.hist) : '';
  };

  const ctx = { state, inc, r9, cs, st, root, draw, reload: () => reload() };

  // โหลดข้อมูลของแท็บที่เปิดอยู่ (โหลดครั้งเดียว แล้วเก็บไว้)
  const load = async () => {
    if (state.tab === 'income' && !inc.ready) { await loadIncome(inc, state.date); draw(); }
    if (state.tab === 'r9' && !r9.ready) { await loadR9(r9, state); draw(); }
    if (state.tab === 'cost' && !cs.ready) { await loadCost(cs); draw(); }
    if (state.tab === 'stock' && !st.ready) { await loadStock(st, state); draw(); }
    if (state.tab === 'prep' && !pp.ready) { await loadPrep(pp, state); draw(); }
  };

  const reload = async () => {
    ({ income: inc, r9, cost: cs, stock: st, prep: pp })[state.tab].ready = false;
    draw();
    await load();
  };

  // ชื่อคนบนแถบบนสุดมาจากฐาน (kk_staff)
  const code = workStaff();
  el('#mp-top').innerHTML = workTopHtml({ code, name: '', role: '' }, T.back);
  getStaff().then(staff => {
    const me = staff.find(s => s.code === code);
    if (me) el('#mp-top').innerHTML = workTopHtml({ code, name: me.name, role: ROLE_TEXT[me.role] || 'พนักงาน' }, T.back);
  }).catch(() => {});

  draw();
  load();

  root.addEventListener('click', async event => {
    const tab = event.target.closest('[data-tab]');
    if (tab) {
      state.tab = tab.dataset.tab;
      // ต้นทุนพระราม 9 กับต้นทุนสินค้าเป็นชุดเดียวกัน → สลับมาแท็บไหนก็โหลดค่าล่าสุด (ยกเว้นมีต้นทุนที่แก้ค้างไว้)
      if (state.tab === 'r9') r9.ready = false;
      if (state.tab === 'cost' && !Object.keys(cs.draft).length) cs.ready = false;
      if (state.tab === 'prep') pp.ready = false;
      if (state.tab === 'stock') st.ready = false;   // คงเหลือเปลี่ยนตามที่คนอื่นกรอก/ปิดร้าน โหลดใหม่ทุกครั้ง (ร่างที่กรอกค้างไม่หาย)
      draw(); return load();
    }
    if (event.target.closest('[data-back]')) return onGo('mywork');
    if (event.target.closest('[data-save]')) {
      const save = { income: () => saveIncome(inc, state.date), r9: () => sendR9(r9, state), cost: () => saveCost(cs), stock: () => saveStock(st, state) };
      if (await save[state.tab]()) return reload();
      return;
    }
    if (event.target.closest('[data-hist]')) {
      return ({ income: () => incomeHistory(inc, state.date), r9: () => r9History(r9), cost: () => costHistory(cs), stock: () => stockHistory(st, state) })[state.tab]();
    }
    if (state.tab === 'prep') {
      if (event.target.closest('[data-pp-retry]')) return reload();
      const jump = event.target.closest('[data-pp-jump]');
      if (jump) { const to = root.querySelector('#' + jump.dataset.ppJump); if (to) to.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); return; }
      if (await handleDateClick(event, state)) { inc.ready = false; st.ready = false; pp.ready = false; draw(); load(); }
      return;
    }
    if (state.tab === 'cost') { costClick(event, ctx); return; }
    if (state.tab === 'stock' && await stockClick(event, ctx)) return;
    if (state.tab !== 'stock' && (state.tab === 'income' ? await incomeClick(event, ctx) : r9Click(event, ctx))) return;
    if (await handleDateClick(event, state)) { inc.ready = false; st.ready = false; pp.ready = false; draw(); load(); }
  });

  root.addEventListener('input', event => {
    if (state.tab === 'prep') return;
    if (state.tab === 'income') incomeInput(event, ctx);
    else if (state.tab === 'r9') r9Input(event, ctx);
    else if (state.tab === 'stock') stockInput(event, ctx);
    else costInput(event, ctx);
  });

  root.addEventListener('change', async event => {
    const elm = event.target;
    if (state.tab === 'cost') return;
    if (elm.matches('#mp-date-pick') && await handleDatePick(elm.value, state)) { inc.ready = false; st.ready = false; pp.ready = false; draw(); load(); }
    else if (elm.matches('[data-from]')) { state.from = elm.value; state.built = false; draw(); }
    else if (elm.matches('[data-to]')) { state.to = elm.value; state.built = false; draw(); }
  });
}

// เข้าหน้านี้ที่แท็บบันทึกส่งพระราม 9 โดยตรง (การ์ดงานในหน้า "งานของฉัน")
export const mountMaepanR9Page = (root, onGo) => mountMaepanPage(root, onGo, 'r9');
