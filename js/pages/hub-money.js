// แท็บ "รายงาน" + "สมมติฐาน" ของหน้าสต๊อกรวม (เห็นเฉพาะเจ้าของ)
// ตัวเลขดิบมาจากฐาน (kk_hub_report / kk_hub_assume) · สูตรกำไรและภาษีอยู่ที่ profitOf / taxOf ในไฟล์นี้ที่เดียว
//   กำไรเดือน = เงินเข้าจริงจาก Grab + เงินที่ทองหล่อเก็บจากพระราม9 (เฉพาะมุมทองหล่อ) − ค่าใช้จ่ายจากบิลในระบบ − ค่าใช้จ่ายคงที่ที่กรอก
//   ค่าใช้จ่ายคงที่: ช่องรายปีหาร 12 · ช่องที่ผูกหมวดบิล (ค่าน้ำค่าไฟ) ถ้าเดือนนั้นมีบิลแล้วไม่นับซ้ำ
//   ภาษี = ภาษีเงินได้บุคคลธรรมดาทั้งกิจการ เทียบ 2 วิธี (เหมา 60% / ตามจริง) ใช้ personalTax ตัวเดียวกับรายงาน Grab
import { getHubReport, getHubGaps, getHubBills, getHubAssume, saveHubAssume, todayIso } from '../shared/data.js';
import { STOCK_HUB_UI as H, TAX_TH } from '../shared/config.js';
import { personalTax } from '../shared/calc.js';
import { money, fillText, escHtml, dayShort, monthLongTh } from '../shared/format.js';
import { toast } from '../shared/ui.js';
import { staffCode } from '../shared/auth.js';
import { storeInfo, branchChips, hubCard } from './hub-data.js';

const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const sum = (list, f) => list.reduce((s, x) => s + num(f(x)), 0);
const shiftMonth = (ym, n) => { const d = new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const line = (k, v, cls = '') => `<div class="hub-line ${cls}"><span>${k}</span><b>${v}</b></div>`;

export const reportState = () => ({ branch: 'tl', month: todayIso().slice(0, 7), d: null, ready: false, error: false, open: null, bills: {} });
export async function loadReport(rs) {
  rs.error = false; rs.ready = false; rs.open = null; rs.bills = {};
  try {
    const [d, gaps] = await Promise.all([getHubReport(rs.month, rs.branch), getHubGaps(rs.month, rs.branch).catch(() => [])]);
    if (!d || !Array.isArray(d.stores)) throw new Error('bad');
    rs.d = d; rs.gaps = Array.isArray(gaps) ? gaps : [];
  }
  catch { rs.error = true; }
  rs.ready = true;
}

// กำไรของเดือน (ช่องที่ยังไม่กรอกไม่นับ และรายงานจำนวนช่องที่ขาด)
// ค่าใช้จ่ายคงที่ 1 ช่อง คิดเป็นต่อเดือน: covered = เดือนนี้มีบิลหมวดเดียวกันแล้ว (ไม่นับซ้ำ) · empty = ยังไม่กรอก
export function fixedOf(f) {
  const covered = num(f.billPaid) > 0, empty = f.value === null || f.value === undefined;
  return { covered, empty: empty && !covered, amount: covered || empty ? 0 : num(f.monthly ?? f.value) };
}
// กำไรของเดือน (ช่องที่ยังไม่กรอกไม่นับ และรายงานจำนวนช่องที่ขาด)
export function profitOf(d) {
  const sales = sum(d.stores, s => s.sales), net = sum(d.stores, s => s.net), exp = sum(d.expenses, e => e.paid);
  const fx = d.fixed.map(fixedOf), fixed = sum(fx, f => f.amount);
  const transfer = d.branch === 'tl' ? num(d.transfer && d.transfer.amount) : 0;
  const profit = net + transfer - exp - fixed;
  return { sales, net, exp, fixed, transfer, missing: fx.filter(f => f.empty).length, profit, margin: sales ? profit / sales : null };
}

// ภาษีทั้งปีจากข้อมูลเท่าที่มี: เทียบหักเหมากับหักตามจริง
export function taxOf(y) {
  const income = num(y.sales) + num(y.otherIncome), allowance = y.allow === null || y.allow === undefined ? TAX_TH.defaults.allowance : num(y.allow);
  const months = y.first && y.last ? Math.max(1, (Number(y.last.slice(0, 4)) - Number(y.first.slice(0, 4))) * 12 + Number(y.last.slice(5, 7)) - Number(y.first.slice(5, 7)) + 1) : 0;
  const actual = num(y.fees) + num(y.expense) + num(y.fixedMonth) * months;
  const flat = personalTax(income, { expense_mode: 'flat', flat_rate: TAX_TH.defaults.flat_rate, allowance }, TAX_TH);
  const act = personalTax(income, { expense_mode: 'actual', actual_expense: actual, allowance }, TAX_TH);
  return { income, allowance, months, flat, act, best: act.pay < flat.pay ? 'act' : 'flat', partial: !!y.first && y.first.slice(5) > '01-15' };
}

function taxCard(y, year) {
  const X = H.report, t = taxOf(y);
  if (!y.first) return hubCard(fillText(X.taxTitle, { y: year + 543 }), X.taxSub, `<p class="mp-empty">${H.none}</p>`);
  const col = (label, r, on) => `<div class="hub-tax${on ? ' is-on' : ''}"><div class="hub-tax__t">${label}${on ? `<em>${X.taxUse}</em>` : ''}</div>
    ${line(X.taxIncome, money(r.income))}${line(X.taxExpense, '−' + money(r.expense))}${line(X.taxAllow, '−' + money(t.allowance))}${line(X.taxNet, money(r.net))}
    ${line(X.taxPay, '฿' + money(r.pay), 'is-sum')}${r.useMin ? `<p class="hub-foot">${X.taxMin}</p>` : ''}</div>`;
  return hubCard(fillText(X.taxTitle, { y: year + 543 }), X.taxSub,
    `<p class="hub-foot">${fillText(X.taxBasis, { a: dayShort(y.first), b: dayShort(y.last), v: money(t.income) })}</p>
     ${t.partial ? `<p class="pp-note pp-note--warn">${X.taxPartial}</p>` : ''}
     <div class="hub-taxes">${col(X.taxFlat, t.flat, t.best === 'flat')}${col(X.taxActual, t.act, t.best === 'act')}</div>
     <p class="hub-foot">${X.taxNote}</p>`);
}

export function reportBody(rs) {
  const X = H.report;
  const nav = `<div class="hub-month"><button type="button" class="hub-month__b" data-hub-month="-1" aria-label="เดือนก่อน">‹</button><b>${monthLongTh(rs.month)}</b><button type="button" class="hub-month__b" data-hub-month="1" aria-label="เดือนถัดไป"${rs.month >= todayIso().slice(0, 7) ? ' disabled' : ''}>›</button></div>`;
  const head = branchChips(rs.branch) + nav;
  if (rs.error) return head + `<p class="mp-empty">${H.error}</p><p class="mp-empty"><button type="button" class="st-chip" data-hub-retry="1">${H.retry}</button></p>`;
  if (!rs.ready) return head + `<p class="mp-empty">${H.loading}</p>`;
  const d = rs.d, p = profitOf(d), L = X.lines;
  if (!d.stores.length && !d.expenses.length) return head + `<p class="mp-empty">${H.none}</p>`;
  const tr = d.transfer || {}, trAmt = num(tr.amount);
  const storeRow = s => `<div class="hub-store"><span><i style="background:${storeInfo(s.store).color}"></i>${escHtml(storeInfo(s.store).label)}<small>${num(s.orders).toLocaleString('en-US')} ${L.orders} · ${num(s.days)} วัน</small></span><b>${money(s.sales)}</b><b>${money(s.net)}</b></div>`;
  const income = `<div class="hub-store hub-store--head">${X.cols.map(c => `<span>${c}</span>`).join('')}</div>${d.stores.map(storeRow).join('')}
    ${d.stores.length > 1 ? `<div class="hub-store hub-store--sum"><span>${X.all}</span><b>${money(p.sales)}</b><b>${money(p.net)}</b></div>` : ''}
    ${line(L.fees, '−' + money(sum(d.stores, s => s.fees)))}${line(L.ads, '−' + money(sum(d.stores, s => s.ads)))}
    ${p.transfer ? line(`${X.transfer} <small>${fillText(X.transferSub, { n: num(tr.n) })}</small>`, '+' + money(p.transfer)) : ''}`;
  const sk = d.skipped || {};
  const unknown = d.expenses.find(e => String(e.category).includes('ยังไม่รู้รายการ'));
  const billList = cat => {
    const b = rs.bills[cat];
    if (b === undefined) return `<p class="hub-foot">${H.loading}</p>`;
    if (b === null) return `<p class="hub-foot">${X.billFail}</p>`;
    if (!b.length) return `<p class="hub-foot">${X.billNone}</p>`;
    return b.map(r => `<div class="hub-bill"><span><b>${escHtml(r.seller || '-')}</b><small>${dayShort(r.d)} · ${escHtml(r.source || '')}</small></span>${r.tag === 'ส่วนตัว' ? `<i class="hub-tag">${X.personal}</i>` : ''}<em>${money(r.paid)}</em></div>`).join('');
  };
  const expRow = e => { const on = rs.open === e.category; return `<button type="button" class="hub-line hub-line--btn${on ? ' is-open' : ''}" data-hub-cat="${escHtml(e.category)}" aria-expanded="${on}"><span>${escHtml(e.category)} <small>${num(e.n)} บิล${num(e.personal) ? ' · ' + fillText(X.personalIn, { v: money(e.personal) }) : ''}</small></span><b>${money(e.paid)}</b></button>${on ? `<div class="hub-bills">${billList(e.category)}</div>` : ''}`; };
  const expenses = d.expenses.length ? d.expenses.map(expRow).join('') + line(X.all, money(p.exp), 'is-sum')
      + (rs.branch === 'r9' && trAmt ? `<p class="pp-note">${fillText(X.transferR9, { v: money(trAmt) })}</p>` : '')
      + (rs.branch === 'all' && trAmt ? `<p class="pp-note">${fillText(X.transferAll, { v: money(trAmt) })}</p>` : '')
      + (num(sk.personal) ? `<p class="pp-note">${fillText(X.skipPersonal, { n: num(sk.personalN), v: money(sk.personal) })}</p>` : '')
      + (num(sk.owner) ? `<p class="pp-note">${fillText(X.skipOwner, { n: num(sk.ownerN), v: money(sk.owner) })}</p>` : '')
      + `<p class="hub-foot">${X.expHow}</p>` : `<p class="mp-empty">${H.none}</p>`;
  const fixedVal = f => { const x = fixedOf(f);
    if (x.covered) return `<em class="hub-miss hub-miss--ok">${fillText(X.fixedBill, { v: money(f.billPaid) })}</em>`;
    if (x.empty) return `<em class="hub-miss">${X.fixedEmpty}</em>`;
    return money(x.amount); };
  const fixed = d.fixed.map(f => line(`${escHtml(f.label)}${rs.branch === 'all' ? ` <small>${f.branch === 'tl' ? 'ทองหล่อ' : 'พระราม9'}</small>` : ''}${f.unit === 'บาท/ปี' && f.value !== null && f.value !== undefined ? ` <small>${fillText(X.fixedYear, { v: money(f.value) })}</small>` : ''}`, fixedVal(f))).join('')
    + `<p class="hub-foot"><button type="button" class="st-chip" data-hub-go="assume">${X.fixedGo}</button></p>`;
  const P = X.profitLines;
  const profit = `<div class="hub-profit${p.profit < 0 ? ' is-neg' : ''}"><span>${P.profit}</span><b>${p.profit < 0 ? '−' : ''}฿${money(Math.abs(p.profit))}</b>${p.margin === null ? '' : `<em>${fillText(P.margin, { p: (p.margin * 100).toFixed(1) })}</em>`}</div>
    ${line(P.net, money(p.net))}${p.transfer ? line(P.transfer, '+' + money(p.transfer)) : ''}${line(P.exp, '−' + money(p.exp))}${line(P.fixed, '−' + money(p.fixed))}
    ${(rs.gaps || []).map(g => `<p class="pp-note pp-note--warn">${fillText(X.gap, { s: X.gapStore[g.key] || g.key, n: num(g.days), d: g.list, o: num(g.orders) })}</p>`).join('')}
    ${p.missing ? `<p class="pp-note pp-note--warn">${fillText(X.missing, { n: p.missing })}</p>` : ''}
    ${unknown ? `<p class="pp-note pp-note--warn">${fillText(X.unknownPay, { v: money(unknown.paid) })}</p>` : ''}
`;
  return head
    + hubCard(X.profitTitle, '', profit)
    + hubCard(X.incomeTitle, d.incomeThrough ? fillText(X.incomeSub, { d: dayShort(d.incomeThrough), n: Math.max(0, ...d.stores.map(s => num(s.days))) }) : '', income)
    + hubCard(X.expTitle, d.billsThrough ? fillText(X.expSub, { d: dayShort(d.billsThrough) }) : '', expenses)
    + hubCard(X.fixedTitle, '', fixed)
    + taxCard(d.year, Number(rs.month.slice(0, 4)));
}
export function reportClick(event, rs) {
  const m = event.target.closest('[data-hub-month]');
  if (m && !m.disabled) { rs.month = shiftMonth(rs.month, Number(m.dataset.hubMonth)); return 'reload'; }
  const c = event.target.closest('[data-hub-cat]');
  if (c) { rs.open = rs.open === c.dataset.hubCat ? null : c.dataset.hubCat; return 'cat'; }
  return null;
}
// โหลดรายการบิลของหมวดที่เปิดอยู่ (ครั้งเดียวต่อหมวด · โหลดไม่ได้ = null แตะซ้ำเพื่อลองใหม่)
export async function loadBills(rs) {
  const cat = rs.open;
  if (!cat || Array.isArray(rs.bills[cat])) return false;
  const month = rs.month, branch = rs.branch;
  delete rs.bills[cat];
  let rows = null;
  try { const r = await getHubBills(month, branch, cat); if (Array.isArray(r)) rows = r; } catch { rows = null; }
  if (rs.month !== month || rs.branch !== branch) return false;
  rs.bills[cat] = rows;
  return true;
}

// ---------- สมมติฐาน ----------
export const assumeState = () => ({ rows: [], draft: {}, ready: false, error: false, saving: false });
export async function loadAssume(as) {
  as.error = false; as.ready = false;
  try { const rows = await getHubAssume(); if (!Array.isArray(rows)) throw new Error('bad'); as.rows = rows; as.draft = {}; }
  catch { as.error = true; }
  as.ready = true;
}
export function assumeBody(as) {
  const X = H.assume;
  if (as.error) return `<p class="mp-empty">${H.error}</p><p class="mp-empty"><button type="button" class="st-chip" data-hub-retry="1">${H.retry}</button></p>`;
  if (!as.ready) return `<p class="mp-empty">${H.loading}</p>`;
  const groups = [...new Set(as.rows.map(r => r.grp))];
  const val = r => (r.key in as.draft ? as.draft[r.key] : r.value ?? '');
  return `<p class="hub-foot">${X.help}</p>` + groups.map(g => hubCard(escHtml(g), '', as.rows.filter(r => r.grp === g).map(r => `
    <label class="hub-in"><span>${escHtml(r.label)}${r.hint ? `<small>${escHtml(r.hint)}</small>` : ''}</span>
      <input type="number" inputmode="decimal" min="0" step="any" data-hub-assume="${escHtml(r.key)}" value="${val(r)}" placeholder="${X.ph}"><em>${escHtml(r.unit)}</em></label>`).join(''))).join('')
    + `<button type="button" class="stk__save hub-save" data-hub-assume-save="1"${as.saving ? ' disabled' : ''}>${X.save}</button>`;
}
export function assumeInput(event, as) {
  const i = event.target.closest('[data-hub-assume]');
  if (!i) return false;
  as.draft[i.dataset.hubAssume] = i.value;
  return true;
}
export async function assumeSave(as) {
  const X = H.assume, keys = Object.keys(as.draft);
  if (!keys.length || as.saving) return false;
  as.saving = true;
  try {
    const res = await saveHubAssume(keys.map(k => ({ key: k, value: as.draft[k] === '' ? null : String(Math.max(0, Number(as.draft[k]) || 0)) })), staffCode() || '');
    toast(fillText(X.saved, { n: num(res && res.saved) }));
    as.saving = false; return true;
  } catch { toast(X.fail); as.saving = false; return false; }
}
