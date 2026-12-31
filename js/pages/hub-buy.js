// แท็บ "ต้องซื้อ" ของหน้าสต๊อกรวม — แผนซื้อเติม (อ่านอย่างเดียว)
//   ฐานข้อมูลคำนวณให้: ใช้วันละเท่าไหร่ (ยอดขายรายเมนู ปรับด้วยยอดนับและบิลซื้อ) เหลือพอกี่วัน ควรซื้อวันไหน เท่าไหร่
//   ข้อความ กลุ่ม และสีป้าย อยู่ที่ STOCK_HUB_UI.buy ใน config.js
import { getRestock } from '../shared/data.js';
import { STOCK_HUB_UI as H } from '../shared/config.js';
import { dayShort, escHtml, fillText } from '../shared/format.js';
import { hubCard } from './hub-data.js';

const X = H.buy;
const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const f = (v, dp = 1) => num(v).toLocaleString('en-US', { maximumFractionDigits: dp });
const day = d => (d ? dayShort(d) : '–');

export const buyState = () => ({ branch: X.branches[0].id, rows: [], ready: false, error: false });
export async function loadBuy(bs) {
  bs.error = false; bs.ready = false;
  try { const b = X.branches.find(x => x.id === bs.branch) || X.branches[0]; const r = await getRestock(b.db); bs.rows = Array.isArray(r) ? r : []; }
  catch (e) { bs.error = true; bs.rows = []; }
  bs.ready = true;
}

// ของชั่งเป็นกิโล/ลิตร = ทศนิยม 1 ตำแหน่ง · ของนับเป็นชิ้น = ปัดขึ้นเต็มหน่วย
const buyQty = r => (X.kgUnits.includes(String(r.unit || '').trim()) ? f(r.buy_qty, 1) : f(Math.ceil(num(r.buy_qty)), 0));

function when(r) {
  switch (r.status) {
    case 'buy_now': return X.wNow + ' · ' + (num(r.days_left) > 0 ? fillText(X.wLeft, { n: r.days_left }) : X.wOut);
    case 'soon': return fillText(X.wSoon, { d: day(r.buy_by), r: day(r.runout) });
    case 'before_sale': return fillText(X.wBefore, { d: day(r.buy_by), s: day(r.next_sale) });
    case 'buy_sale': return fillText(X.wSale, { d: day(r.buy_by), s: day(r.sale_after) });
    case 'recount': return X.wRecount;
    case 'ok': return fillText(X.wOk, { r: day(r.runout) });
    default: return r.count_date ? X.noRate : X.never;
  }
}

function row(r, tone) {
  const known = r.status !== 'unknown';
  const sub = known ? [fillText(r.balance_est ? X.leftEst : X.left, { v: f(r.balance, 1), u: escHtml(r.unit || '') }), fillText(X.use, { v: f(r.use_per_day, 2) }), escHtml(r.supply || '')].filter(Boolean).join(' · ') : '';
  const odd = known && r.factor !== null && r.factor !== undefined && (num(r.factor) <= 0.25 || num(r.factor) >= 4);
  const right = r.buy_qty !== null && r.buy_qty !== undefined ? `<em>${buyQty(r)}<u>${escHtml(r.unit || '')}</u></em>`
    : known && r.status !== 'recount' && r.days_left !== null ? `<em>${num(r.days_left) >= 365 ? '365+' : r.days_left}<u>${X.days}</u></em>` : '';
  return `<div class="hub-buy is-${tone}"><span><b>${escHtml(r.item_name)}</b><i>${when(r)}</i>${sub ? `<small>${sub}</small>` : ''}${odd ? `<small class="is-odd">${X.odd}</small>` : ''}</span>${right}</div>`;
}

export function buyBody(bs) {
  const chips = `<div class="st-chips hub-branch">${X.branches.map(b => `<button type="button" class="st-chip${b.id === bs.branch ? ' is-on' : ''}" data-hub-branch="${b.id}">${b.label}</button>`).join('')}</div>`;
  if (!bs.ready) return chips + `<p class="mp-empty">${H.loading}</p>`;
  if (bs.error) return chips + `<p class="mp-empty">${H.error}</p><button type="button" class="st-chip" data-hub-retry="1">${H.retry}</button>`;
  if (!bs.rows.length) return chips + `<p class="mp-empty">${H.none}</p>`;
  const by = id => bs.rows.filter(r => r.status === id).sort((a, b) => (a.days_left ?? 999) - (b.days_left ?? 999));
  const now = by('buy_now').length, soon = by('soon').length + by('before_sale').length;
  const sale = (bs.rows.find(r => r.next_sale) || {}).next_sale;
  const head = `<div class="r9-card hub-card"><div class="hub-buyhead ${now ? 'is-bad' : soon ? 'is-warn' : ''}"><b>${now ? fillText(X.headNow, { n: now }) : soon ? fillText(X.headSoon, { n: soon }) : X.headOk}</b><span>${fillText(X.headSub, { d: day(sale) })}</span></div></div>`;
  const groups = X.groups.map(g => {
    const list = by(g.id); if (!list.length) return '';
    const rows = list.map(r => row(r, g.tone)).join(''), n = fillText(X.count, { n: list.length });
    return g.fold ? `<div class="r9-card hub-card"><details class="hub-fold"><summary>${g.label} ${n}</summary>${rows}</details></div>`
      : hubCard(`${g.label}<span class="hub-buytag is-${g.tone}">${n}</span>`, '', rows);
  }).join('');
  return chips + head + groups + `<p class="hub-foot">${X.foot}</p>`;
}
