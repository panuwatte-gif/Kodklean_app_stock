// แท็บ "ข้อมูล" ของหน้าสต๊อกรวม — กราฟแท่ง/ตารางอ่านอย่างเดียว (ตัวเลขมาจากฟังก์ชัน kk_hub_data ในฐาน)
// ข้อความ/สีร้านอยู่ที่ config.js (STOCK_HUB_UI) · ไม่มีสูตรธุรกิจในไฟล์นี้ มีแค่รวมยอดเพื่อวาดกราฟ
import { getHubData } from '../shared/data.js';
import { STOCK_HUB_UI as H } from '../shared/config.js';
import { money, fillText, escHtml } from '../shared/format.js';

const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const q2 = v => (Math.round(num(v) * 100) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 });
export const storeInfo = name => H.storeShort.find(s => String(name || '').includes(s.match)) || { label: name, color: '#8A7F6C' };
export const branchChips = cur => `<div class="st-chips hub-branch">${H.branches.map(b => `<button type="button" class="st-chip${b.id === cur ? ' is-on' : ''}" data-hub-branch="${b.id}">${b.label}</button>`).join('')}</div>`;
export const hubCard = (title, sub, inner) => `
  <div class="r9-card hub-card">
    <div class="r9-card__head"><div class="r9-card__t"><div class="r9-card__title">${title}</div>${sub ? `<div class="r9-card__sub">${sub}</div>` : ''}</div></div>
    ${inner}
  </div>`;

export const dataState = () => ({ branch: 'tl', d: null, ready: false, error: false });
export async function loadData(ds) {
  ds.error = false; ds.ready = false;
  try { const d = await getHubData(ds.branch); if (!d || !Array.isArray(d.daily)) throw new Error('bad'); ds.d = d; }
  catch { ds.error = true; }
  ds.ready = true;
}

// แท่งยอดขายรายวัน ซ้อนสีตามร้าน
function salesChart(daily) {
  const days = [...new Set(daily.map(r => r.d))].sort();
  if (!days.length) return `<p class="mp-empty">${H.none}</p>`;
  const stores = [...new Set(daily.map(r => r.store))];
  const by = {}; daily.forEach(r => { (by[r.d] = by[r.d] || {})[r.store] = num(r.sales); });
  const tot = d => stores.reduce((s, st) => s + num(by[d][st]), 0);
  const top = Math.max(1, ...days.map(tot)), sum = days.reduce((s, d) => s + tot(d), 0);
  const bars = days.map(d => `<div class="hub-bar" title="${d.slice(8)}/${d.slice(5, 7)}: ${money(tot(d))}">
      <div class="hub-bar__stack">${stores.map(st => `<i style="height:${(num(by[d][st]) / top * 100).toFixed(1)}%;background:${storeInfo(st).color}"></i>`).join('')}</div>
      <em>${Number(d.slice(8)) % 7 === 1 || d === days[days.length - 1] ? Number(d.slice(8)) : ''}</em></div>`).join('');
  const legend = stores.map(st => { const t = daily.filter(r => r.store === st).reduce((s, r) => s + num(r.sales), 0); return `<span><i style="background:${storeInfo(st).color}"></i>${escHtml(storeInfo(st).label)} <b>${money(t)}</b></span>`; }).join('');
  return `<div class="hub-kpi"><span>${H.data.total}<b>${money(sum)}</b></span><span>${H.data.perDay}<b>${money(sum / days.length)}</b></span></div>
    <div class="hub-bars" role="img" aria-label="${H.data.salesTitle}">${bars}</div><div class="hub-legend">${legend}</div>`;
}

// แท่งออเดอร์เฉลี่ยต่อชั่วโมง
function hoursChart(hours, days) {
  if (!hours.length || !days) return `<p class="mp-empty">${H.none}</p>`;
  const avg = h => num(h.n) / days, top = Math.max(1, ...hours.map(avg));
  return `<div class="hub-bars hub-bars--hours" role="img" aria-label="${H.data.hoursTitle}">${hours.map(h => `<div class="hub-bar${avg(h) >= top * 0.75 ? ' is-peak' : ''}">
    <b>${avg(h) >= 1 ? Math.round(avg(h)) : ''}</b><div class="hub-bar__stack"><i style="height:${(avg(h) / top * 100).toFixed(1)}%"></i></div><em>${h.h}</em></div>`).join('')}</div>`;
}

// แถบแนวนอนเรียงมาก→น้อย
function rankRows(list, valueOf, unitOf) {
  if (!list.length) return `<p class="mp-empty">${H.none}</p>`;
  const top = Math.max(1, ...list.map(valueOf));
  return list.map(r => `<div class="hub-rank"><span>${escHtml(r.name)}</span><b>${q2(valueOf(r))}<small>${escHtml(unitOf(r))}</small></b><i style="width:${(valueOf(r) / top * 100).toFixed(1)}%"></i></div>`).join('');
}

export function dataBody(ds) {
  const head = branchChips(ds.branch);
  if (ds.error) return head + `<p class="mp-empty">${H.error}</p><p class="mp-empty"><button type="button" class="st-chip" data-hub-retry="1">${H.retry}</button></p>`;
  if (!ds.ready) return head + `<p class="mp-empty">${H.loading}</p>`;
  const d = ds.d, X = H.data;
  return head
    + hubCard(X.salesTitle, X.salesSub, salesChart(d.daily))
    + hubCard(X.hoursTitle, fillText(X.hoursSub, { n: num(d.orderDays) }), hoursChart(d.hours || [], num(d.orderDays)))
    + hubCard(X.menusTitle, X.menusSub, rankRows(d.menus || [], r => num(r.qty), () => ''))
    + hubCard(X.useTitle, X.useSub, rankRows(d.use || [], r => num(r.qty), r => ' ' + (r.unit || '')));
}
