// ข้อมูลและสูตรของแท็บ "รายงาน" + "สมมติฐาน" ในหน้าสต๊อก (เห็นเฉพาะเจ้าของ) · การวาดหน้าจออยู่ที่ hub-report.js และ hub-assume.js
// ตัวเลขดิบมาจากฐาน (kk_hub_report / kk_hub_assume) · สูตรกำไรและภาษีอยู่ที่ profitOf / taxOf ในไฟล์นี้ที่เดียว
//   กำไรเดือน = เงินเข้าจริงจาก Grab + เงินที่ทองหล่อเก็บจากพระราม9 (เฉพาะมุมทองหล่อ) − ค่าใช้จ่ายจากบิลในระบบ − ค่าใช้จ่ายคงที่ที่กรอก
//   ค่าใช้จ่ายคงที่: ช่องรายปีหาร 12 · ช่องที่ผูกหมวดบิล (ค่าน้ำค่าไฟ) ถ้าเดือนนั้นมีบิลแล้วไม่นับซ้ำ
//   ภาษี = ภาษีเงินได้บุคคลธรรมดาทั้งกิจการ เทียบ 2 วิธี (เหมา 60% / ตามจริง) ใช้ personalTax ตัวเดียวกับรายงาน Grab
import { getHubReport, getHubGaps, getHubBills, getOneoff, markOneoff, getR9Due, addR9Settle, undoR9Settle, getHubAssume, saveHubAssume, todayIso } from '../shared/data.js';
import { STOCK_HUB_UI as H, TAX_TH } from '../shared/config.js';
import { personalTax } from '../shared/calc.js';
import { fillText } from '../shared/format.js';
import { toast } from '../shared/ui.js';
import { staffCode } from '../shared/auth.js';

const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const sum = (list, f) => list.reduce((s, x) => s + num(f(x)), 0);
const shiftMonth = (ym, n) => { const d = new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };

export const reportState = () => ({ branch: 'tl', month: todayIso().slice(0, 7), d: null, ready: false, error: false, open: null, bills: {}, once: null, onceBusy: false, due: null, dueBusy: false, dueUndo: null });
export async function loadReport(rs) {
  rs.error = false; rs.ready = false; rs.open = null; rs.bills = {}; rs.once = null;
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

export function reportClick(event, rs) {
  const m = event.target.closest('[data-hub-month]');
  if (m && !m.disabled) { rs.month = shiftMonth(rs.month, Number(m.dataset.hubMonth)); return 'reload'; }
  const c = event.target.closest('[data-hub-cat]');
  if (c) { rs.open = rs.open === c.dataset.hubCat ? null : c.dataset.hubCat; return 'cat'; }
  return null;
}
// ของที่ซื้อครั้งเดียว: โหลดเมื่อกดเปิดครั้งแรก (โหลดไม่ได้ = 'fail' กดอีกครั้งเพื่อลองใหม่)
export async function loadOnce(rs) {
  const branch = rs.branch; rs.once = 'loading';
  try { const r = await getOneoff(branch); if (!r || !Array.isArray(r.rows)) throw new Error('bad'); if (rs.branch === branch) rs.once = r; }
  catch { if (rs.branch === branch) rs.once = 'fail'; }
}
// สลับ ร้าน ↔ ส่วนตัว ของ 1 บรรทัด แล้วบันทึกทันที (บันทึกไม่ได้ = คืนค่าเดิม)
export async function toggleOnce(rs, key) {
  if (rs.onceBusy || !rs.once || !rs.once.rows) return false;
  const [bill, seq] = key.split('|'), row = rs.once.rows.find(r => r.bill_id === bill && String(r.seq) === seq);
  if (!row) return false;
  rs.onceBusy = true; row.personal = !row.personal;
  try { const res = await markOneoff(bill, Number(seq), row.personal, staffCode() || ''); if (!res || !res.ok) throw new Error('bad'); toast(row.personal ? H.report.onceToPersonal : H.report.onceToShop); }
  catch { row.personal = !row.personal; toast(H.report.onceFail); rs.onceBusy = false; return false; }
  rs.onceBusy = false; return true;
}
// ---------- ยอดค้างพระราม9 ----------
// ยอดรวมของแต่ละกอง (goods = ส่งจากทองหล่อ · bill = ซื้อให้มีใบเสร็จ · nobill = ซื้อให้ไม่มีบิล)
export function dueTotals(d) {
  const t = { goods: sum(d.goods, x => x.amount), bill: sum(d.bill, x => x.amount), nobill: sum(d.nobill, x => x.amount) };
  return { ...t, all: t.goods + t.bill + t.nobill };
}
// โหลดเมื่อกดเปิดครั้งแรก (โหลดไม่ได้ = 'fail' กดอีกครั้งเพื่อลองใหม่)
export async function loadDue(rs) {
  rs.due = 'loading';
  try { const r = await getR9Due(); if (!r || !Array.isArray(r.goods) || !Array.isArray(r.bill) || !Array.isArray(r.nobill)) throw new Error('bad'); rs.due = r; }
  catch { rs.due = 'fail'; }
}
// บันทึกว่าเคลียร์ยอดแล้ว (date = YYYY-MM-DD · amount = บาท) แล้วโหลดยอดค้างใหม่
export async function saveDue(rs, date, amount) {
  const X = H.report.due, a = Number(amount), last = rs.due && rs.due.last ? rs.due.last.date : '';
  if (rs.dueBusy || !rs.due || !rs.due.goods) return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '') || !(a > 0) || date > todayIso() || (last && date <= last)) { toast(X.bad); return false; }
  rs.dueBusy = true;
  try {
    const res = await addR9Settle(date, a, staffCode() || '');
    if (!res || !res.ok) throw new Error('bad');
    await loadDue(rs);
    rs.dueUndo = rs.due && rs.due.last ? rs.due.last.id : null;
    toast(X.saved);
  } catch { toast(X.saveFail); rs.dueBusy = false; return false; }
  rs.dueBusy = false; return true;
}
// ยกเลิกการเคลียร์ที่เพิ่งบันทึกในรอบนี้ (กดผิด)
export async function undoDue(rs) {
  const X = H.report.due;
  if (rs.dueBusy || !rs.dueUndo) return false;
  rs.dueBusy = true;
  try { const res = await undoR9Settle(rs.dueUndo); if (!res || !res.ok) throw new Error('bad'); rs.dueUndo = null; await loadDue(rs); toast(X.undone); }
  catch { toast(X.saveFail); rs.dueBusy = false; return false; }
  rs.dueBusy = false; return true;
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
