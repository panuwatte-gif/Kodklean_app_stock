// การวาดส่วนบนของแท็บ "นับ" ในหน้าสต๊อก: หัวแท็บพร้อมความคืบหน้า แถบมุมมอง ตัวกรอง และปุ่มจัดการรายการ
import { STOCK_TABS, STOCK_ITEM_ACTIONS, STOCK_COUNT_UI as T, STOCK_HUB_UI as H } from '../shared/config.js';
import { countProgress } from '../shared/calc.js';
import { fillText, escHtml } from '../shared/format.js';
import { glyph } from '../shared/ui.js';
import { heroHtml, segHtml, footHtml } from './hub-ui.js';

// หัวแท็บ: เหลืออีกกี่รายการ + ใครกำลังนับ (ทุกหน้าต้องบอกคนรับผิดชอบ)
export function countHero(list, me, jobs) {
  const p = countProgress(list), done = p.all > 0 && !p.left;
  return heroHtml({
    art: done ? H.arts.assume : H.arts.count, tone: 'ok', title: !p.all ? T.heroNone : done ? T.heroDone : fillText(T.heroLeft, { n: p.left }),
    extra: `<div class="k-prog" role="progressbar" aria-label="${fillText(T.progress, p)}" aria-valuenow="${p.pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${p.pct}%"></i></div>
      <p class="k-who"><span>${p.done}/${p.all}</span><img src="assets/login/avatar-${escHtml(me.avatar)}.webp" alt="" width="26" height="26" decoding="async"><b>${escHtml(me.name)}</b><span>${jobs.length ? escHtml(jobs.join(' · ')) : T.noWork}</span></p>`
  });
}

// แถบสลับมุมมอง: ครัวกลาง / คอนโด / สต๊อกรวม
export const placeSeg = view => segHtml(STOCK_TABS, view.tab, 'data-tab');

// ปุ่มตัวกรองข้างช่องค้นหา: งานของฉัน / ยังไม่นับ (กดซ้ำ = เลิกกรอง)
export function filtersHtml(view, jobs) {
  const chip = (id, label, on) => `<button type="button" class="k-tg${on ? ' is-on' : ''}" data-filter="${id}" aria-pressed="${on}">${on ? glyph('check', 15) : ''}${label}</button>`;
  return (jobs.length ? chip('mine', T.mineShort, view.mine) : '') + chip('left', T.leftShort, view.left);
}

// จัดการรายการ (ใต้ตาราง): เพิ่ม / แก้ไข / ลบ / สลับตำแหน่ง ซ่อนไว้จนกด กันกดผิดตอนนับ
export const toolsHtml = view => `<button type="button" class="k-mng" data-filter="tools" aria-expanded="${view.tools}">${glyph('pencil', 17)}${view.tools ? T.manageOff : T.manage}</button>` + (view.tools ? '<div class="k-tools">' + STOCK_ITEM_ACTIONS.map(a => `<button type="button" class="k-tool${a.id === view.mode ? ' is-on' : ''}" data-act="${a.id}" style="--c:${a.color};--t:${a.tint}" aria-pressed="${a.id === view.mode}">${glyph(a.glyph, 19)}<span>${a.label}</span></button>`).join('') + '</div>' : '');

// แถบบันทึกติดขอบล่าง (n = จำนวนรายการที่รอบันทึก)
export const countFoot = (n, saving) => footHtml('id="stk-save"', saving ? T.saving : n ? fillText(T.saveN, { n }) : T.saveNone, saving || !n);
