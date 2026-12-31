// แท็บ "ต้องซื้อ" ของหน้าสต๊อกรวม — แผนซื้อเติม (อ่านอย่างเดียว)
//   ฐานข้อมูลคำนวณให้: ใช้วันละเท่าไหร่ (ยอดขายรายเมนู ปรับด้วยยอดนับและบิลซื้อ) เหลือพอกี่วัน ควรซื้อวันไหน เท่าไหร่
//   ข้อความ กลุ่ม และสีป้าย อยู่ที่ STOCK_HUB_UI.buy ใน config.js
import { getRestock } from '../shared/data.js';
import { STOCK_HUB_UI as H } from '../shared/config.js';
import { dayShort, escHtml, fillText } from '../shared/format.js';
import { heroHtml, segHtml, emptyHtml } from './hub-ui.js';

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

export const buyHead = bs => segHtml(X.branches, bs.branch, 'data-hub-branch');

export function buyBody(bs) {
  const head = buyHead(bs);
  if (!bs.rows.length) return head + emptyHtml(H.none);
  const by = id => bs.rows.filter(r => r.status === id).sort((a, b) => (a.days_left ?? 999) - (b.days_left ?? 999));
  const now = by('buy_now').length, soon = by('soon').length + by('before_sale').length;
  const sale = (bs.rows.find(r => r.next_sale) || {}).next_sale;
  const hero = heroHtml({ art: H.arts.inout, title: now ? X.heroNow : soon ? X.heroSoon : X.heroOk, big: now || soon ? String(now || soon) : '', unit: now || soon ? X.heroUnit : '', sub: fillText(X.heroSub, { d: day(sale) }), tone: now ? 'bad' : soon ? 'warn' : 'ok' });
  const groups = X.groups.map(g => {
    const list = by(g.id); if (!list.length) return '';
    const rows = list.map(r => row(r, g.tone)).join(''), n = fillText(X.count, { n: list.length });
    return g.fold ? `<div class="hub-buycard"><details class="hub-fold"><summary>${g.label} ${n}</summary>${rows}</details></div>`
      : `<div class="hub-buycard"><h3>${g.label}<span class="hub-buytag hub-buytag--${g.tone}">${n}</span></h3>${rows}</div>`;
  }).join('');
  return head + hero + groups + `<p class="hub-buyfoot">${X.foot}</p>`;
}
