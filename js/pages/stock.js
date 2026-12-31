// หน้าสต๊อก — แถบแท็บทั้งหมด + แท็บ "นับ" (ส่วนบนอยู่ที่ stock-list.js / ตารางที่ stock-rows.js / แผงเพิ่ม-แก้รายการที่ stock-form.js)
// แท็บอื่น (ทำวันนี้ / คงเหลือ / ของเข้า-ออก / ข้อมูล / รายงาน / สมมติฐาน) คุมโดย stock-hub.js
import { todayIso, getCountItems, getStockToday, getResponsibilities, getAssigns, saveStockCounts, saveCountItem } from '../shared/data.js';
import { STOCK_COUNT_UI as T, STOCK_HUB_UI as H, STOCK_ITEM_ACTIONS, FOOD_PHOTOS } from '../shared/config.js';
import { fillGlyphs, toast, pickerSheet } from '../shared/ui.js';
import { dayLongTh, fillText } from '../shared/format.js';
import { countTotal, condoFromTotal, sumPlaces } from '../shared/calc.js';
import { currentUser, staffCode } from '../shared/auth.js';
import { isMine } from '../shared/assign.js';
import { countHero, placeSeg, filtersHtml, toolsHtml, countFoot } from './stock-list.js';
import { photoOf, stateHtml, resultHtml, isBothPlaces, isBadSplit, countTable } from './stock-rows.js';
import { itemActions } from './stock-form.js';
import { createHub, hubTabsHtml, hubScreens } from './stock-hub.js';
import { catChips, helpHtml, emptyHtml, loadingHtml, sortGroups } from './hub-ui.js';

// สิ่งที่ผู้ใช้เลือกอยู่บนหน้านี้ (ไม่แชร์ข้ามหน้า)
const view = { screen: H.start, tab: 'kitchen', grp: 'all', q: '', mine: true, left: false, mode: null, tools: false };

// เอาโครงหน้าที่โหลดมาแล้ว มาเติมรายการที่ต้องนับจากฐานข้อมูล
export async function mountStockPage(root, onGo) {
  fillGlyphs(root);
  const me = currentUser() || { name: '', avatar: 'ahhia' };
  const date = todayIso();
  const box = id => root.querySelector(id);
  const draft = {};        // ตัวเลขที่กรอกใหม่รอบนี้ รอกดบันทึก
  let rows = [], jobs = [], assigns = [], resp = [], saving = false, loaded = false;

  box('#stk-head').textContent = T.title;
  box('#stk-date').textContent = dayLongTh(date);
  box('#stk-search').placeholder = T.search;
  box('#stk-search').value = view.q;
  box('#stk-back').setAttribute('aria-label', H.back);
  box('#stk-reload').setAttribute('aria-label', H.reload);
  box('#cnt-help').innerHTML = helpHtml(T.help);

  if (!hubScreens().some(x => x.id === view.screen)) view.screen = H.start;
  const isPanel = () => view.screen !== 'count';
  const drawBal = () => { box('#stk-bal').innerHTML = isPanel() ? hub.body(view.screen) : ''; };
  const hub = createHub(root, () => drawBal());
  const drawMode = () => {
    box('#stk-bal').hidden = !isPanel();
    box('#stk-count').hidden = isPanel();
    box('#stk-mode').innerHTML = hubTabsHtml(view.screen);
    drawBal();
  };
  // เปลี่ยนแท็บ แล้วเลื่อนกลับขึ้นบนสุด
  const openScreen = id => { view.screen = id; drawMode(); root.scrollTop = 0; if (isPanel()) hub.open(id); };

  // รายการนี้เป็นงานของฉันไหม — ดูจากหน้าแบ่งงานก่อน (ยังไม่เคยแบ่ง = ใช้ตารางหน้าที่เดิม)
  const mineOf = item => isMine(assigns, 'count', item, staffCode(),
    resp.filter(r => r.responsibility === item.responsibility).map(r => r.staff_code));

  // กรองรายการตามตัวกรองที่เปิดอยู่ (รายการที่กำลังกรอกค้างไว้ไม่หายจากตาราง แม้เปิด "เฉพาะที่ยังไม่นับ")
  const visible = () => rows.filter(item => {
    if (view.mine && !mineOf(item)) return false;
    if (view.grp !== 'all' && item.grp !== view.grp) return false;
    if (view.left && countTotal(item) !== null && !draft[item.id]) return false;
    if (view.tab === 'kitchen' && item.location === 'คอนโด') return false;
    if (view.tab === 'condo' && item.location === 'ครัวกลาง') return false;
    if (view.q && !item.name.toLowerCase().includes(view.q)) return false;
    return true;
  });
  const pending = () => Object.keys(draft).length;
  const drawFoot = () => { box('#cnt-foot').innerHTML = countFoot(pending(), saving); };

  // วาดทั้งแท็บใหม่
  const draw = () => {
    const list = visible();
    box('#cnt-hero').innerHTML = countHero(list, me, jobs);
    box('#cnt-tabs').innerHTML = placeSeg(view);
    box('#cnt-filters').innerHTML = filtersHtml(view, jobs);
    box('#cnt-tools').innerHTML = toolsHtml(view);
    box('#cnt-cats').innerHTML = catChips(sortGroups(rows.map(r => r.grp)), view.grp, 'data-grp');
    box('#cnt-table').innerHTML = countTable(list, view, draft);
    box('#stk-empty').innerHTML = list.length ? '' : emptyHtml(T.empty, `<button type="button" class="k-btn" data-filter="clear">${T.clear}</button>`);
    box('#stk-empty').hidden = list.length > 0;
    drawFoot();
  };

  // อัปเดตเฉพาะตัวเลขตอนกำลังกรอก (ไม่วาดใหม่ เพื่อไม่ให้แป้นพิมพ์ปิด)
  const refresh = id => {
    const item = rows.find(r => r.id === id), row = box(`.cnt-row[data-id="${CSS.escape(id)}"]`);
    if (row) {
      row.classList.add('is-filled');
      if (view.mode !== 'sort') row.querySelector('.k-state').innerHTML = stateHtml(item, !!draft[id]);
      const res = row.querySelector('.k-res');
      if (res) res.outerHTML = resultHtml(item);
    }
    box('#cnt-hero').innerHTML = countHero(visible(), me, jobs);
    drawFoot();
  };

  // โหลดรายการที่ต้องนับ + ตัวเลขของวันนี้ + งานที่แต่ละคนรับผิดชอบ (ตัวเลขที่กรอกค้างไว้ยังอยู่)
  const load = async () => {
    if (!loaded) { box('#cnt-hero').innerHTML = loadingHtml(); }
    try {
      const [items, today, res, asg] = await Promise.all([getCountItems(), getStockToday(), getResponsibilities(), getAssigns()]);
      const old = rows;
      rows = items.map(item => {
        const kept = draft[item.id] && old.find(r => r.id === item.id);
        if (kept) return { ...item, kitchen: kept.kitchen, condo: kept.condo, total: kept.total, by: kept.by };
        const found = today.find(t => t.id === item.id) || {};
        const row = { ...item, kitchen: found.kitchen_qty, condo: found.condo_qty, by: found.counted_by };
        row.total = sumPlaces(row);
        return row;
      });
      resp = res;
      assigns = asg;
      jobs = res.filter(r => r.staff_code === staffCode()).map(r => r.responsibility);
      if (!rows.some(mineOf)) view.mine = false;   // ไม่มีรายการของตัวเองเลย = เปิดดูทั้งหมดแทน
      loaded = true;
      draw();
    } catch {
      if (loaded) return toast(T.error);
      box('#cnt-hero').innerHTML = '';
      box('#stk-empty').innerHTML = emptyHtml(T.error, `<button type="button" class="k-btn" id="cnt-retry">${H.retry}</button>`);
      box('#stk-empty').hidden = false;
    }
  };

  // เปลี่ยนรูปสินค้าของรายการหนึ่ง (บันทึกลงช่อง photo ของ kk_count_item — ทุกเครื่องเห็นรูปเดียวกัน)
  const changePhoto = async id => {
    const item = rows.find(r => r.id === id);
    const chosen = await pickerSheet({ title: T.photoPick, options: FOOD_PHOTOS });
    if (!chosen) return;
    try {
      await saveCountItem(id, { photo: chosen });
      item.photo = chosen;
      box(`.cnt-row[data-id="${CSS.escape(id)}"] .k-photo img`).src = photoOf(item);
      toast(T.photoDone);
    } catch { toast(T.error); }
  };

  // เพิ่ม/แก้/ลบ/สลับตำแหน่งรายการ (โค้ดอยู่ที่ stock-form.js)
  const manage = itemActions({ rows: () => rows, grp: () => (view.grp !== 'all' ? view.grp : null), reload: load });

  // บันทึกผลนับที่กรอกใหม่ทั้งหมด (แก้ตัวเลขเดิม = เพิ่มแถวใหม่ ของเก่าจะถูกปิดให้เอง)
  const saveAll = async () => {
    if (saving) return;
    const ids = Object.keys(draft).filter(id => !isBadSplit(rows.find(r => r.id === id) || {}));
    const bad = pending() - ids.length;
    if (bad) toast(fillText(T.badSkip, { n: bad }));
    if (!ids.length) return bad ? null : toast(T.nothing);
    saving = true;
    drawFoot();
    try {
      await saveStockCounts(ids.map(id => {
        const item = rows.find(r => r.id === id);
        return { id, kitchen: item.kitchen ?? null, condo: item.condo ?? null };
      }), date, staffCode());
      ids.forEach(id => {
        const item = rows.find(r => r.id === id);
        if (item) item.by = staffCode();
        delete draft[id];
      });
      saving = false;
      draw();
      toast(fillText(T.saved, { n: ids.length }));
    } catch {
      saving = false;
      drawFoot();
      toast(T.error);
    }
  };

  // สั่งงานกับรายการเดียวตามโหมดที่เปิดอยู่ (เลิกโหมดแล้ววาดหน้าใหม่ทันที)
  const runMode = id => {
    const mode = view.mode;
    view.mode = null;
    draw();
    if (mode === 'edit') manage.edit(id);
    else if (mode === 'delete') manage.remove(id);
  };

  // กดปุ่มจัดการรายการ
  const runAct = id => {
    if (id === 'add') return manage.add();
    view.mode = view.mode === id ? null : id;
    draw();
    if (view.mode) box('#cnt-table').scrollIntoView({ block: 'start' });   // ปุ่มอยู่ใต้ตาราง พากลับขึ้นไปที่แถวแรก
    if (view.mode) toast(fillText(T.pickRow, { label: STOCK_ITEM_ACTIONS.find(a => a.id === id).label }));
  };

  // กดตัวกรอง
  const runFilter = id => {
    if (id === 'clear') { view.mine = false; view.left = false; view.grp = 'all'; view.q = ''; box('#stk-search').value = ''; }
    else view[id] = !view[id];
    if (id === 'tools' && !view.tools) view.mode = null;
    draw();
  };

  root.addEventListener('click', async event => {
    const hit = sel => event.target.closest(sel);
    if (hit('#stk-back')) return onGo && onGo('home');
    if (hit('[data-screen]')) return openScreen(hit('[data-screen]').dataset.screen);
    if (hit('#stk-reload')) return isPanel() ? hub.open(view.screen) : load();
    if (isPanel()) { const next = await hub.click(event, view.screen); if (typeof next === 'string' && hub.has(next)) openScreen(next); return; }
    const row = hit('.cnt-row[data-id]'), move = hit('[data-move]');
    if (hit('#cnt-retry')) load();
    else if (move) manage.move(row.dataset.id, move.dataset.move === 'up' ? -1 : 1);
    else if (hit('[data-photo]') && !view.mode) changePhoto(hit('[data-photo]').dataset.photo);
    else if (hit('#stk-save')) saveAll();
    else if (hit('[data-act]')) runAct(hit('[data-act]').dataset.act);
    else if (hit('[data-filter]')) runFilter(hit('[data-filter]').dataset.filter);
    else if (hit('[data-tab]')) { view.tab = hit('[data-tab]').dataset.tab; draw(); }
    else if (hit('[data-grp]')) { view.grp = hit('[data-grp]').dataset.grp; draw(); }
    else if (row && view.mode && view.mode !== 'sort') runMode(row.dataset.id);
  });

  // กรอกตัวเลข: เก็บไว้ในตัวร่างก่อน (ช่องว่าง = ยังไม่ได้นับ ห้ามแปลงเป็น 0)
  root.addEventListener('input', event => {
    if (isPanel()) { hub.input(event, view.screen); return; }
    if (event.target.id === 'stk-search') { view.q = event.target.value.trim().toLowerCase(); draw(); return; }
    const field = event.target.closest('[data-f]');
    if (!field) return;
    const id = field.dataset.id, item = rows.find(r => r.id === id);
    item[field.dataset.f] = field.value === '' ? null : Number(field.value);
    // เก็บของสองที่: กรอกสต๊อกรวมกับครัวกลาง แล้วคิดคอนโดให้เอง
    if (isBothPlaces(item)) item.condo = condoFromTotal(item.total, item.kitchen);
    else item.total = sumPlaces(item);
    draft[id] = true;
    refresh(id);
  });

  // กดถัดไปบนแป้นพิมพ์ = ไปช่องกรอกถัดไปในตาราง
  root.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || !event.target.matches('.k-in input')) return;
    event.preventDefault();
    const all = [...root.querySelectorAll('.k-in input')], next = all[all.indexOf(event.target) + 1];
    if (next) { next.focus(); next.select(); } else event.target.blur();
  });

  // โหลดแท็บแรกให้เสร็จก่อน แล้วค่อยโหลดข้อมูลหน้านับ (ยิงพร้อมกันฐานจะตัดคำถามที่เกิน 3 วินาที)
  drawMode();
  if (isPanel()) await hub.open(view.screen);
  await load();
}
