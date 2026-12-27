// แท็บซื้อของเข้าร้าน — การ์ดประวัติการซื้อ: เดือน → วัน → รายการของแต่ละร้าน + ปุ่มเปิดวันนั้นเพื่อแก้
import { R9_BUY_UI } from '../shared/config.js';
import { glyph } from '../shared/ui.js';
import { moneyFine, dayLongTh, monthLongTh, escHtml } from '../shared/format.js';
import { buyHistory, buyRow } from '../shared/calc.js';

const T = R9_BUY_UI.hist;

// ปริมาณแบบอ่านง่าย (ตัดศูนย์ท้าย) เช่น 2 / 0.6 / 0.42
const qtyText = q => String(Math.round((Number(q) || 0) * 1000) / 1000);

// เดือนล่าสุดที่มีการซื้อ (เปิดไว้ให้ตั้งแต่แรก)
const latestYm = logs => (logs || []).reduce((a, l) => (l.date > a ? l.date : a), '').slice(0, 7);

// เดือนนี้เปิดอยู่ไหม (ยังไม่เคยแตะ = เปิดเฉพาะเดือนล่าสุด)
const monthOpen = (s, ym) => (ym in s.hist.months ? s.hist.months[ym] : ym === latestYm(s.logs));

// ร้านจากรหัส + ลำดับร้าน
const shopOf = (s, id) => s.shops.find(x => x.id === id) || { id, label: id, color: '#2F63C9' };
const order = (s, id) => { const i = s.shops.findIndex(x => x.id === id); return i < 0 ? 99 : i; };

// รายการ 1 บรรทัด: ชื่อ · ปริมาณ หน่วย × ราคา · รวม
const lineHtml = l => `
  <div class="r9-hist__line">
    <span>${escHtml(l.name)}</span>
    <em>${qtyText(l.qty)} ${escHtml(l.unit || '')} × ${moneyFine(l.price)}</em>
    <b>${moneyFine(buyRow(l.price, l.qty))}</b>
  </div>`;

// วัน 1 วัน: แถวสรุป (แตะ = เปิด/ปิดรายการ) + รายการแยกร้าน + ปุ่มเปิดวันนั้น
function dayHtml(s, d) {
  const open = s.hist.day === d.date;
  const logs = [...d.logs].sort((a, b) => order(s, a.shop) - order(s, b.shop));
  const tags = logs.map(l => `<i style="--c:${shopOf(s, l.shop).color}">${shopOf(s, l.shop).label} ${moneyFine(l.total)}</i>`).join('');
  return `
    <div class="r9-hist__d">
      <button class="r9-hist__day${open ? ' is-open' : ''}" type="button" data-hday="${d.date}">
        <span class="r9-hist__dt"><b>${dayLongTh(d.date)}</b><span class="r9-hist__tags">${tags}</span></span>
        <b class="r9-hist__sum">${moneyFine(d.total)}</b>
        <span class="r9-grp__ch">${glyph('chevron', 14)}</span>
      </button>
      ${open ? `
      <div class="r9-hist__body">
        ${logs.map(l => `
          <div class="r9-hist__shop" style="--c:${shopOf(s, l.shop).color}"><span>${shopOf(s, l.shop).label}</span><b>${moneyFine(l.total)}</b></div>
          ${l.lines.map(lineHtml).join('')}
          ${l.manual !== null ? `<p class="r9-hist__note">${T.manual}</p>` : ''}`).join('')}
        <button class="r9-btn r9-btn--soft r9-btn--wide r9-hist__go" type="button" data-hgo="${d.date}">${glyph('calendar', 15)}<span>${T.go}</span></button>
      </div>` : ''}
    </div>`;
}

// เดือน 1 เดือน: หัวเดือน (ยอดรวม) + ยอดแยกร้าน + รายวัน
function monthHtml(s, m) {
  const open = monthOpen(s, m.ym);
  const shops = Object.keys(m.shops).sort((a, b) => order(s, a) - order(s, b));
  return `
    <div class="r9-hist__m">
      <button class="r9-grp${open ? '' : ' is-closed'}" type="button" data-hmonth="${m.ym}" style="--c:#1F4FB0;--tint:#EAF1FD">
        <span class="r9-grp__name">${monthLongTh(m.ym)}</span>
        <span class="r9-grp__n">${moneyFine(m.total)} บาท</span>
        <span class="r9-grp__ch">${glyph('chevron', 15)}</span>
      </button>
      ${open ? `
      <div class="r9-hist__tags r9-hist__tags--m">${shops.map(id => `<i style="--c:${shopOf(s, id).color}">${shopOf(s, id).label} ${moneyFine(m.shops[id])}</i>`).join('')}</div>
      ${m.days.map(d => dayHtml(s, d)).join('')}` : ''}
    </div>`;
}

// การ์ดประวัติทั้งใบ
export function buyHistHtml(s) {
  const months = buyHistory(s.logs);
  return `
    <div class="r9-card">
      <div class="r9-card__head">
        <img class="r9-card__ic" src="assets/r9/chick-calendar.webp" alt="" width="26" height="26" loading="lazy" decoding="async">
        <div class="r9-card__t">
          <div class="r9-card__title">${T.title}</div>
          <div class="r9-card__sub">${T.sub}</div>
        </div>
      </div>
      ${months.length ? months.map(m => monthHtml(s, m)).join('') : `<p class="r9-empty">${T.none}</p>`}
    </div>`;
}

// ปุ่มในการ์ดประวัติ · null = ไม่ใช่ของการ์ดนี้ · { go } = ขอเปิดวันนั้นเพื่อแก้ · {} = วาดใหม่
export function histClick(event, s) {
  const hit = sel => event.target.closest(sel);
  const go = hit('[data-hgo]'), m = hit('[data-hmonth]'), d = hit('[data-hday]');
  if (go) return { go: go.dataset.hgo };
  if (m) { s.hist.months[m.dataset.hmonth] = !monthOpen(s, m.dataset.hmonth); return {}; }
  if (d) { s.hist.day = s.hist.day === d.dataset.hday ? null : d.dataset.hday; return {}; }
  return null;
}
