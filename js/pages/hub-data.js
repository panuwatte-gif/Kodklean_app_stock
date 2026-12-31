// แท็บ "ข้อมูล" ของหน้าสต๊อก (อ่านอย่างเดียว): ยอดขายรายวัน ช่วงเวลาขายดี เมนูขายดี และวัตถุดิบที่ใช้มากสุด
// ตัวเลขมาจากฟังก์ชัน kk_hub_data ในฐาน · ไฟล์นี้แค่รวมยอดเพื่อวาดกราฟ · ชื่อร้าน/สีอยู่ที่ config.js (STOCK_HUB_UI)
import { getHubData } from '../shared/data.js';
import { STOCK_HUB_UI as H } from '../shared/config.js';
import { money, moneyK, dayShort, fillText, escHtml } from '../shared/format.js';
import { niceTicks } from '../shared/ui.js';
import { num, qty, heroHtml, segHtml, tableHtml, emptyHtml } from './hub-ui.js';

const X = H.data;
export const storeInfo = name => H.storeShort.find(s => String(name || '').includes(s.match)) || { label: name, color: '#8A7F6C' };
export const branchSeg = cur => segHtml(H.branches, cur, 'data-hub-branch');

export const dataState = () => ({ branch: 'tl', d: null, day: null, more: {}, ready: false, error: false });
// โหลดข้อมูลของสาขาที่เลือก
export async function loadData(ds) {
  ds.error = false; ds.ready = false; ds.day = null;
  try { const d = await getHubData(ds.branch); if (!d || !Array.isArray(d.daily)) throw new Error('bad'); ds.d = d; }
  catch { ds.error = true; }
  ds.ready = true;
}

// กราฟยอดขายรายวัน ซ้อนสีตามร้าน + ยอดของวันที่แตะ
function salesChart(daily, picked) {
  const days = [...new Set(daily.map(r => r.d))].sort(), stores = [...new Set(daily.map(r => r.store))];
  const by = {}; daily.forEach(r => { (by[r.d] = by[r.d] || {})[r.store] = num(r.sales); });
  const tot = d => stores.reduce((s, st) => s + num(by[d][st]), 0);
  const ticks = niceTicks(Math.max(1, ...days.map(tot)), 3), top = ticks[ticks.length - 1] || 1;
  const cur = picked && by[picked] ? picked : days[days.length - 1];
  const bars = days.map((d, i) => `<button type="button" class="k-bar${d === cur ? ' is-on' : ''}" data-hub-day="${d}" aria-label="${dayShort(d)} ${money(tot(d))} ${H.baht}"><span>${stores.map(st => `<i style="height:${(num(by[d][st]) / top * 100).toFixed(1)}%;background:${storeInfo(st).color}"></i>`).join('')}</span><em>${i % 7 === 0 || i === days.length - 1 ? Number(d.slice(8)) : ''}</em></button>`).join('');
  const read = `<div class="k-read"><b>${fillText(X.dayTotal, { d: dayShort(cur) })}<span>${money(tot(cur))}</span></b>${stores.map(st => `<span><i style="background:${storeInfo(st).color}"></i>${escHtml(storeInfo(st).label)}<b>${by[cur][st] === undefined ? '–' : money(by[cur][st])}</b></span>`).join('')}</div>`;
  return `<section class="k-sheet k-chart"><header class="k-sheet__h"><h3>${X.salesTitle}</h3><span>${H.baht}</span></header>
    <p class="k-chart__p">${X.tip}</p>${read}
    <div class="k-plot">${ticks.filter(t => t > 0).map(t => `<u style="bottom:calc(20px + (100% - 20px) * ${(t / top).toFixed(3)})"><s>${moneyK(t)}</s></u>`).join('')}<div class="k-bars">${bars}</div></div></section>`;
}

// กราฟออเดอร์ต่อชั่วโมง + บอกช่วงขายดีสุดเป็นประโยค
function hoursChart(hours, days) {
  if (!hours.length || !days) return '';
  const avg = h => num(h.n) / days, top = Math.max(1, ...hours.map(avg)), peak = hours.filter(h => avg(h) >= top * 0.75);
  const a = `${peak[0].h}:00–${peak[peak.length - 1].h + 1}:00`, n = Math.round(peak.reduce((s, h) => s + avg(h), 0) / peak.length);
  return `<section class="k-sheet k-chart"><header class="k-sheet__h"><h3>${X.hoursTitle}</h3></header><p class="k-chart__p"><b>${fillText(X.peak, { a, n })}</b><br>${fillText(X.hoursSub, { n: days })}</p>
    <div class="k-bars k-bars--h" role="img" aria-label="${fillText(X.peak, { a, n })}">${hours.map(h => `<div class="k-bar${avg(h) >= top * 0.75 ? ' is-peak' : ''}"><b>${avg(h) >= 1 ? Math.round(avg(h)) : '&lt;1'}</b><span><i style="height:${(avg(h) / top * 100).toFixed(1)}%"></i></span><em>${h.h}</em></div>`).join('')}</div></section>`;
}

// ตารางอันดับ (โชว์ 5 อันดับก่อน กดดูครบได้)
function rankTable(id, title, cols, list, ds) {
  if (!list.length) return '';
  const top = Math.max(1, ...list.map(r => num(r.qty))), open = !!ds.more[id], rows = open ? list : list.slice(0, X.top);
  const btn = list.length > X.top ? `<tr><td colspan="3"><button type="button" class="k-morebtn" data-hub-more="${id}" aria-expanded="${open}">${open ? X.less : fillText(X.more, { n: list.length })}</button></td></tr>` : '';
  return tableHtml({ title, cols, cls: 'k-t--rank', foot: btn, body: rows.map((r, i) => `<tr><td class="k-rank${i < 3 ? ' is-top' : ''}">${i + 1}</td><td class="k-name k-name--bar"><b>${escHtml(r.name)}</b><i style="width:${(num(r.qty) / top * 100).toFixed(1)}%"></i></td><td class="k-num">${qty(r.qty, r.unit)}</td></tr>`).join('') });
}

// เนื้อหาทั้งแท็บ
export function dataBody(ds) {
  const d = ds.d, head = branchSeg(ds.branch);
  if (!d.daily.length) return head + emptyHtml(H.none);
  const n = new Set(d.daily.map(r => r.d)).size, sum = d.daily.reduce((s, r) => s + num(r.sales), 0);
  return head + heroHtml({ art: H.arts.data, title: X.heroTitle, big: money(sum / n), unit: H.baht, sub: fillText(X.heroSub, { v: money(sum), n }) })
    + salesChart(d.daily, ds.day) + hoursChart(d.hours || [], num(d.orderDays))
    + rankTable('menus', X.menusTitle, X.menuCols, d.menus || [], ds) + rankTable('use', X.useTitle, X.useCols, d.use || [], ds)
    + `<p class="k-foottext">${X.salesSub} · ${X.menusSub} · ${X.useTitle} ${X.useSub}</p>`;
}
// กดในแท็บนี้: เลือกวันบนกราฟ / ดูครบ (คืน true = วาดใหม่)
export function dataClick(event, ds) {
  const day = event.target.closest('[data-hub-day]'), more = event.target.closest('[data-hub-more]');
  if (day) { ds.day = day.dataset.hubDay; return true; }
  if (more) { ds.more[more.dataset.hubMore] = !ds.more[more.dataset.hubMore]; return true; }
  return false;
}
