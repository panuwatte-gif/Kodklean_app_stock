// การวาดแท็บ "รายงาน" ของหน้าสต๊อก (เห็นเฉพาะเจ้าของ): กำไรของเดือน → ที่มา → รายร้าน → ค่าใช้จ่าย → ภาษี
// ไม่มีสูตรในไฟล์นี้ ใช้ profitOf / fixedOf / taxOf จาก hub-money.js ที่เดียว · ข้อความอยู่ที่ config.js (STOCK_HUB_UI.report)
import { todayIso } from '../shared/data.js';
import { STOCK_HUB_UI as H } from '../shared/config.js';
import { money, fillText, escHtml, dayShort, monthLongTh } from '../shared/format.js';
import { glyph } from '../shared/ui.js';
import { profitOf, fixedOf, taxOf, dueTotals } from './hub-money.js';
import { storeInfo, branchSeg } from './hub-data.js';
import { num, heroHtml, tableHtml, noteHtml, emptyHtml } from './hub-ui.js';

const X = H.report, L = X.lines, P = X.profitLines;
// เงินมีสตางค์ (ยอดค้างต้องตรงกับยอดโอนจริง)
const money2 = v => num(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const neg = v => (num(v) ? '−' + money(v) : '0');
const sum = (list, k) => list.reduce((s, x) => s + num(x[k]), 0);
const tr = (k, v, cls = '', sub = '') => `<tr class="${cls}"><td>${k}${sub ? `<small>${sub}</small>` : ''}</td><td class="k-num">${v}</td></tr>`;

// สัดส่วนของค่าใช้จ่ายทั้งหมด (น้อยกว่า 1% บอกตรงๆ ไม่ปัดเป็น 0)
const share = (v, all) => { const n = all ? v / all * 100 : 0; return n > 0 && n < 1 ? '<1%'.replace('<', '&lt;') : `${Math.round(n)}%`; };

// แถบเลือกเดือน
const monthBar = rs => `<div class="k-month"><button type="button" data-hub-month="-1" aria-label="${X.prev}">${glyph('back', 20)}</button><b>${monthLongTh(rs.month)}</b><button type="button" class="is-next" data-hub-month="1" aria-label="${X.next}"${rs.month >= todayIso().slice(0, 7) ? ' disabled' : ''}>${glyph('back', 20)}</button></div>`;

// จุดที่ทำให้กำไรยังไม่นิ่ง (รวมไว้กล่องเดียว)
function warnings(rs, p) {
  const unknown = rs.d.expenses.find(e => String(e.category).includes('ยังไม่รู้รายการ'));
  const list = (rs.gaps || []).map(g => fillText(X.gap, { s: X.gapStore[g.key] || g.key, n: num(g.days), d: g.list, o: num(g.orders) }));
  if (p.missing) list.push(fillText(X.missing, { n: p.missing }));
  if (unknown) list.push(fillText(X.unknownPay, { v: money(unknown.paid) }));
  return list.length ? `<details class="k-warns"><summary>${glyph('warn', 18)}${fillText(X.warnTitle, { n: list.length })}</summary><ul>${list.map(t => `<li>${escHtml(t)}</li>`).join('')}</ul>${p.missing ? `<button type="button" class="k-btn" data-hub-go="assume">${X.fixedGo}</button>` : ''}</details>` : '';
}

// ตารางที่มาของกำไร
const stmtTable = p => tableHtml({ title: X.stmtTitle, cols: X.stmtCols, cls: 'k-t--2', body: tr(P.net, money(p.net), 'is-in') + (p.transfer ? tr(P.transfer, '+' + money(p.transfer), 'is-in') : '') + tr(P.exp, neg(p.exp), 'is-out') + tr(P.fixed, neg(p.fixed), 'is-out'), foot: tr(p.profit < 0 ? X.loss : P.profit, (p.profit < 0 ? '−' : '') + money(Math.abs(p.profit)), p.profit < 0 ? 'is-neg' : '') });

// ตารางรายได้แยกร้าน
function storeTable(d, p) {
  const t = d.transfer || {};
  const body = d.stores.map(s => `<tr><td class="k-store"><i style="background:${storeInfo(s.store).color}"></i><span><b>${escHtml(storeInfo(s.store).label)}</b><small>${num(s.orders).toLocaleString('en-US')} ${L.orders} · ${num(s.days)} ${X.dayUnit}</small></span></td><td class="k-num">${money(s.sales)}</td><td class="k-num">${money(s.net)}</td></tr>`).join('');
  const line = (k, v, sub = '') => `<tr class="is-sub"><td colspan="2">${k}${sub ? `<small>${sub}</small>` : ''}</td><td class="k-num">${v}</td></tr>`;
  return tableHtml({
    title: X.incomeTitle, unit: d.incomeThrough ? fillText(X.incomeSub, { d: dayShort(d.incomeThrough), n: Math.max(0, ...d.stores.map(s => num(s.days))) }) : '', cols: X.cols, cls: 'k-t--store',
    body: body + (d.stores.length > 1 ? `<tr class="is-sum"><td>${X.all}</td><td class="k-num">${money(p.sales)}</td><td class="k-num">${money(p.net)}</td></tr>` : '')
      + line(L.fees, neg(sum(d.stores, 'fees'))) + line(L.ads, neg(sum(d.stores, 'ads'))) + (p.transfer ? line(X.transfer, '+' + money(p.transfer), fillText(X.transferSub, { n: num(t.n) })) : '')
  });
}

// รายการบิลในหมวดที่เปิดอยู่
function billRows(b) {
  if (b === undefined) return `<p>${H.loading}</p>`;
  if (b === null) return `<p>${X.billFail}</p>`;
  if (!b.length) return `<p>${X.billNone}</p>`;
  return `<ul>${b.map(r => `<li><span><b>${escHtml(r.seller || '-')}</b><small>${dayShort(r.d)} · ${escHtml(r.source || '')}${r.tag === 'ส่วนตัว' ? ` · <em>${X.personal}</em>` : ''}</small></span><b>${money(r.paid)}</b></li>`).join('')}</ul>`;
}

// ตารางค่าใช้จ่ายจากบิล (แตะหมวดดูบิล)
function expTable(rs, p) {
  const d = rs.d, t = num((d.transfer || {}).amount);
  const note = t && rs.branch === 'r9' ? noteHtml(fillText(X.transferR9, { v: money(t) })) : t && rs.branch === 'all' ? noteHtml(fillText(X.transferAll, { v: money(t) })) : '';
  if (!d.expenses.length) return note;
  const top = Math.max(1, ...d.expenses.map(e => num(e.paid)));
  const row = e => { const on = rs.open === e.category; return `<tr class="${on ? 'is-open' : ''}"><td class="k-name k-name--bar"><button type="button" data-hub-cat="${escHtml(e.category)}" aria-expanded="${on}"><span><b>${escHtml(e.category)}</b><small>${num(e.n)} ${X.bill}${num(e.personal) ? ' · ' + fillText(X.personalIn, { v: money(e.personal) }) : ''}</small></span>${glyph('chevron', 16)}</button><i style="width:${(num(e.paid) / top * 100).toFixed(1)}%"></i></td><td class="k-num">${money(e.paid)}</td><td class="k-num k-num--s">${share(num(e.paid), p.exp)}</td></tr>${on ? `<tr class="k-more"><td colspan="3">${billRows(rs.bills[e.category])}</td></tr>` : ''}`; };
  return tableHtml({ title: X.expTitle, unit: d.billsThrough ? fillText(X.expSub, { d: dayShort(d.billsThrough) }) : '', cols: X.expCols, cls: 'k-t--exp', body: d.expenses.map(row).join(''), foot: `<tr><td>${X.all}</td><td class="k-num">${money(p.exp)}</td><td class="k-num k-num--s">100%</td></tr>` }) + note + `<p class="k-foottext">${X.expHow}</p>`;
}

// ตารางค่าใช้จ่ายคงที่
function fixedTable(rs, p) {
  const val = f => { const x = fixedOf(f); return x.covered ? `<span class="k-tag k-tag--ok">${fillText(X.fixedBill, { v: money(f.billPaid) })}</span>` : x.empty ? `<span class="k-tag k-tag--warn">${X.fixedEmpty}</span>` : money(x.amount); };
  const sub = f => [rs.branch === 'all' ? (H.branches.find(b => b.id === f.branch) || {}).label : '', f.unit === 'บาท/ปี' && f.value !== null && f.value !== undefined ? fillText(X.fixedYear, { v: money(f.value) }) : ''].filter(Boolean).join(' · ');
  return tableHtml({ title: X.fixedTitle, cols: X.fixedCols, cls: 'k-t--2', body: rs.d.fixed.map(f => tr(escHtml(f.label), val(f), '', sub(f))).join(''), foot: tr(X.fixedSum, money(p.fixed)), tools: `<button type="button" class="k-link" data-hub-go="assume">${X.fixedGo}</button>` });
}

// ตารางภาษีเทียบ 2 วิธี
function taxTable(y, year) {
  if (!y.first) return '';
  const t = taxOf(y), best = t[t.best], on = k => (t.best === k ? ' is-best' : '');
  const row = (k, a, b, cls = '') => `<tr class="${cls}"><td>${k}</td><td class="k-num${on('flat')}">${a}</td><td class="k-num${on('act')}">${b}</td></tr>`;
  const min = [t.flat, t.act].some(r => r.useMin) ? `<li>${X.taxMin}</li>` : '';
  return tableHtml({
    title: fillText(X.taxTitle, { y: year + 543 }), unit: X.taxSub, cols: X.taxCols, cls: 'k-t--tax',
    body: row(X.taxIncome, money(t.flat.income), money(t.act.income)) + row(X.taxExpense, neg(t.flat.expense), neg(t.act.expense)) + row(X.taxAllow, neg(t.allowance), neg(t.allowance)) + row(X.taxNet, money(t.flat.net), money(t.act.net)),
    foot: row(X.taxPay, money(t.flat.pay), money(t.act.pay))
  }) + `<p class="k-taxsum">${X.taxHero} <b>${money(best.pay)} ${H.baht}</b></p>` + (t.partial ? noteHtml(X.taxPartial, 'warn') : '')
    + `<details class="k-help"><summary>${glyph('info', 17)}${X.taxHow}</summary><ul><li>${fillText(X.taxBasis, { a: dayShort(y.first), b: dayShort(y.last), v: money(t.income) })}</li>${min}<li>${X.taxNote}</li></ul></details>`;
}

// ของที่ซื้อครั้งเดียว: เจ้าของกดเลือก ร้าน / ส่วนตัว รายบรรทัด (พับไว้ โหลดเมื่อกดเปิด)
export function onceBox(rs) {
  const o = rs.once, btn = `<button type="button" class="k-btn" data-hub-once-open="1">${X.onceOpen}</button>`;
  let inner;
  if (!o) inner = `<p>${X.onceHow}</p>${btn}`;
  else if (o === 'loading') inner = `<p>${H.loading}</p>`;
  else if (o === 'fail') inner = `<p>${X.billFail}</p>${btn}`;
  else if (!o.rows.length) inner = `<p>${X.onceNone}</p>`;
  else {
    const shop = sum(o.rows.filter(r => !r.personal), 'amount'), mine = sum(o.rows.filter(r => r.personal), 'amount');
    inner = `<p>${fillText(X.onceSum, { n: o.rows.length, a: money(shop), b: money(mine) })}</p><ul class="k-once">${o.rows.map(r => `<li><span><b>${escHtml(r.name || '-')}</b><small>${dayShort(r.d)} · ${escHtml(r.source || '')}${rs.branch === 'all' ? ' · ' + ((H.branches.find(b => b.id === r.branch) || {}).label || '') : ''} · ${money(r.amount)} ${H.baht}</small></span><button type="button" class="k-pick${r.personal ? ' is-mine' : ''}" data-hub-once="${escHtml(r.bill_id)}|${r.seq}" aria-pressed="${!!r.personal}">${r.personal ? X.personal : X.onceShop}</button></li>`).join('')}</ul><p class="k-foottext">${X.onceFoot}</p>`;
  }
  return `<section class="k-oncebox" id="hub-once"><h3>${X.onceTitle}</h3>${inner}</section>`;
}

// ยอดค้างพระราม9 → ทองหล่อ แยก 3 กอง + ช่องบันทึกว่าเคลียร์แล้ว (พับไว้ โหลดเมื่อกดเปิด · ไม่แสดงในมุมพระราม9)
export function dueBox(rs) {
  if (rs.branch === 'r9') return '';
  const D = X.due, o = rs.due, btn = `<button type="button" class="k-btn" data-hub-due-open="1">${D.open}</button>`;
  let inner;
  if (!o) inner = `<p>${D.how}</p>${btn}`;
  else if (o === 'loading') inner = `<p>${H.loading}</p>`;
  else if (o === 'fail') inner = `<p>${D.fail}</p>${btn}`;
  else {
    const t = dueTotals(o), line = r => `<li><span><b>${escHtml(r.seller || fillText(D.buckets[0].row, { n: num(r.n) }))}</b><small>${dayShort(r.d)}${r.source ? ' · ' + escHtml(r.source) : ''}</small></span><em>${money2(r.amount)}</em></li>`;
    const bucket = b => `<details class="k-due__b"><summary><span><b>${b.label}</b><small>${b.sub} · ${o[b.key].length} ${X.bill}</small></span><em>${money2(t[b.key])}</em></summary>${o[b.key].length ? `<ul class="k-once">${o[b.key].map(line).join('')}</ul>` : `<p>${D.none}</p>`}</details>`;
    inner = `<p>${o.last ? fillText(D.since, { d: dayShort(o.last.date), v: money2(o.last.amount) }) : D.never}</p>
      <p class="k-due__sum">${D.total} <b>${money2(t.all)}</b> ${H.baht}</p>${D.buckets.map(bucket).join('')}
      <div class="k-due__form"><h4>${D.formTitle}</h4>
        <label><span>${D.date}</span><input type="date" data-hub-due-date value="${todayIso()}" max="${todayIso()}"></label>
        <label><span>${D.amount}</span><input type="number" inputmode="decimal" min="0" step="any" data-hub-due-amount placeholder="${money2(t.all)}"></label>
        <button type="button" class="k-btn" data-hub-due-save="1"${rs.dueBusy ? ' disabled' : ''}>${rs.dueBusy ? D.saving : D.save}</button>
        ${rs.dueUndo ? `<button type="button" class="k-link" data-hub-due-undo="1"${rs.dueBusy ? ' disabled' : ''}>${D.undo}</button>` : ''}
      </div><p class="k-foottext">${D.foot}</p>`;
  }
  return `<section class="k-oncebox k-due" id="hub-due"><h3>${D.title}</h3>${inner}</section>`;
}

export const reportHead = rs => branchSeg(rs.branch) + monthBar(rs);
// เนื้อหาทั้งแท็บ
export function reportBody(rs) {
  const d = rs.d, head = reportHead(rs);
  if (!d.stores.length && !d.expenses.length) return head + emptyHtml(H.none);
  const p = profitOf(d), bad = p.profit < 0;
  return head + heroHtml({ art: bad ? H.arts.loss : H.arts.report, title: bad ? X.loss : P.profit, big: money(Math.abs(p.profit)), unit: H.baht, tone: bad ? 'bad' : 'ok', sub: p.margin === null ? '' : fillText(P.margin, { p: (p.margin * 100).toFixed(1).replace('-', '−') }) })
    + warnings(rs, p) + stmtTable(p) + storeTable(d, p) + expTable(rs, p) + fixedTable(rs, p) + dueBox(rs) + onceBox(rs) + taxTable(d.year, Number(rs.month.slice(0, 4)));
}
