// ชิ้นส่วนหน้าจอที่ใช้ซ้ำทั้งแอป — เมนูล่าง 7 ปุ่ม + การ์ดกระจก + แผงถาม + ชุดไอคอนเส้น
import { APP_NAV, PASTEL_DOTS, STOCK_PHOTOS, STOCK_PHOTO_BY_GROUP, STOCK_GROUPS, CAT_ALL, DATE_UI, CHART_UI, MENU_PHOTOS, PREP_UI, PREP_GROUP_ICONS } from './config.js';
import { fillText, dayLongTh, shiftIso, dayShort } from './format.js';
import { todayIso, countGroupsNow } from './data.js';

// รูปประจำรายการวัตถุดิบ (ชุดเดียวกันทุกหน้า)
export const itemPhoto = item => (item && item.photo) || STOCK_PHOTOS[item.id] || STOCK_PHOTO_BY_GROUP[item.grp] || (stockGroups().find(g => g.id === item.grp) || {}).icon || 'assets/cats/beef.webp';

// หมวดของรายการนับทั้งหมด เรียงตามลำดับในฐาน (ตาราง kk_count_group · ยังโหลดไม่เสร็จ = ใช้ชุดตั้งต้นใน config)
export const stockGroups = () => countGroupsNow() || STOCK_GROUPS;

// หาไอคอน/สีของหมวดรายการนับจากชื่อหมวดในฐาน (ไม่เจอ = ใช้ชิปกลางๆ) — หน้าสต๊อกกับหน้าต้นทุนสินค้าใช้ชุดเดียวกัน
export const stockGroupOf = id => stockGroups().find(g => g.id === id) || { ...CAT_ALL, id, label: id };

// ป้ายพยากรณ์เหนือช่องกรอก (ใช้ทุกหน้าเตรียม): แนะนำเตรียมในช่วง ต่ำ–สูง กก. · แนะนำ Y กก. · ไม่มีกรอบ = แสดงแค่ Y · วันอาทิตย์ = ร้านปิด · ไม่มีค่า = ป้ายสั้นตามเหตุ (why)
export function fcHtml(day, closed, why) {
  if (closed) return `<span class="ptab__rec ptab__rec--none">${PREP_UI.fcClosed}</span>`;
  if (!day) return `<span class="ptab__rec ptab__rec--none">${why || PREP_UI.fcNoCalc}</span>`;
  const hasBand = day.lo !== null && day.lo !== undefined && day.hi !== null && day.hi !== undefined && day.lo !== day.hi;
  const band = hasBand ? `<span>${PREP_UI.fcRange} <b>${day.lo}–${day.hi}</b> ${PREP_UI.fcUnit}</span><i>·</i>` : '';
  return `<span class="ptab__rec ptab__rec--line">${band}<span>${PREP_UI.fcLabel} <b class="ptab__rec-fc">${day.fc}</b> ${PREP_UI.fcUnit}</span></span>`;
}

// รูปประจำเมนู: รูปที่อัพไว้ในฐาน > รูปตั้งต้นของเมนู > รูปจานกลาง
export const menuPhoto = (m, fallback = 'assets/r9/dish-kaprao.webp') => (m && m.photo) || MENU_PHOTOS[m && m.id] || fallback;

// รูปของรายการส่งของ — ลบรูปแล้วให้ใช้รูปกล่องแทน (ไม่ปล่อยให้รูปเสีย)
export const r9Photo = item => (item && item.photo) || 'assets/r9/boxes.webp';

// เลือกรูปจากเครื่องของผู้ใช้ แล้วแปลงเป็น WebP ย่อให้เหลือด้านยาว size พิกเซล (คืน data URL · null = ไม่ได้เลือก)
export function pickPhotoWebp(size = 192) {
  return new Promise(resolve => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.style.display = 'none';
    document.body.appendChild(input);
    input.addEventListener('change', async () => {
      const file = input.files && input.files[0];
      input.remove();
      if (!file) return resolve(null);
      try { resolve(await toWebpUrl(file, size)); } catch { resolve(null); }
    });
    input.addEventListener('cancel', () => { input.remove(); resolve(null); });
    input.click();
  });
}

// แปลงไฟล์รูป → WebP คุณภาพ 0.9 โดยย่อทีละครี่งเพื่อให้ภาพยังคม ไม่เบลอ (รูปเล็กกว่าเกณฑ์ไม่ขยาย)
async function toWebpUrl(file, size) {
  const url = URL.createObjectURL(file);
  const img = await new Promise((ok, fail) => { const i = new Image(); i.onload = () => ok(i); i.onerror = fail; i.src = url; });
  URL.revokeObjectURL(url);
  const scale = Math.min(1, size / Math.max(img.naturalWidth, img.naturalHeight));
  const tw = Math.max(1, Math.round(img.naturalWidth * scale)), th = Math.max(1, Math.round(img.naturalHeight * scale));
  let cur = document.createElement('canvas');
  cur.width = img.naturalWidth; cur.height = img.naturalHeight;
  cur.getContext('2d').drawImage(img, 0, 0);
  while (cur.width > tw * 2 && cur.height > th * 2) {
    const half = document.createElement('canvas');
    half.width = Math.max(tw, Math.round(cur.width / 2));
    half.height = Math.max(th, Math.round(cur.height / 2));
    const hx = half.getContext('2d');
    hx.imageSmoothingEnabled = true; hx.imageSmoothingQuality = 'high';
    hx.drawImage(cur, 0, 0, half.width, half.height);
    cur = half;
  }
  const out = document.createElement('canvas');
  out.width = tw; out.height = th;
  const ox = out.getContext('2d');
  ox.imageSmoothingEnabled = true; ox.imageSmoothingQuality = 'high';
  ox.drawImage(cur, 0, 0, tw, th);
  return out.toDataURL('image/webp', 0.9);
}

// ชุดไอคอนเส้นของแอป (เรียกใช้ด้วย glyph('pencil'))
const GLYPHS = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  folder: '<path d="M4 7a2 2 0 0 1 2-2h3l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><path d="M12 11v5M9.5 13.5h5"/>',
  pencil: '<path d="M16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4 1 1-4z"/>',
  image: '<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-4 4 3 3-2 4 3"/>',
  trash: '<path d="M4 7h16M9 7V5h6v2M6 7l1 12h10l1-12"/><path d="M10 11v5M14 11v5"/>',
  sort: '<path d="M7 4v16M7 20l-3-3M7 4l3 3M17 20V4M17 4l3 3M17 20l-3-3"/>',
  more: '<circle cx="6" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18" cy="12" r="1.6"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
  chevron: '<path d="M6 9l6 6 6-6"/>',
  filter: '<path d="M4 5h16l-6 7v6l-4 2v-8z"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  gear: '<circle cx="12" cy="12" r="3.1"/><path d="M19.1 14.4a1.7 1.7 0 0 0 .34 1.86l.06.06a1.9 1.9 0 1 1-2.7 2.7l-.05-.06a1.7 1.7 0 0 0-2.9 1.2v.17a1.9 1.9 0 1 1-3.8 0v-.1a1.7 1.7 0 0 0-2.9-1.27l-.06.06a1.9 1.9 0 1 1-2.7-2.7l.07-.06a1.7 1.7 0 0 0-1.2-2.9h-.17a1.9 1.9 0 1 1 0-3.8h.1a1.7 1.7 0 0 0 1.27-2.9l-.06-.06a1.9 1.9 0 1 1 2.7-2.7l.06.07a1.7 1.7 0 0 0 2.9-1.2V2.7a1.9 1.9 0 1 1 3.8 0v.1a1.7 1.7 0 0 0 2.9 1.27l.06-.06a1.9 1.9 0 1 1 2.7 2.7l-.07.06a1.7 1.7 0 0 0 1.2 2.9h.17a1.9 1.9 0 1 1 0 3.8h-.1a1.7 1.7 0 0 0-1.56 1.03z"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.3-4.2L4 8.5"/><path d="M4 4v4.5h4.5"/><path d="M4 13a8 8 0 0 0 14.3 4.2L20 15.5"/><path d="M20 20v-4.5h-4.5"/>',
  pin: '<path d="M12 21s6-5.3 6-10a6 6 0 1 0-12 0c0 4.7 6 10 6 10z"/><circle cx="12" cy="11" r="2.2"/>',
  grip: '<circle cx="9" cy="6" r="1.4"/><circle cx="15" cy="6" r="1.4"/><circle cx="9" cy="12" r="1.4"/><circle cx="15" cy="12" r="1.4"/><circle cx="9" cy="18" r="1.4"/><circle cx="15" cy="18" r="1.4"/>',
  warn: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17h.01"/>',
  up: '<path d="M12 19V6M6 12l6-6 6 6"/>',
  down: '<path d="M12 5v13M6 12l6 6 6-6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  sparkle: '<path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>',
  truck: '<path d="M3 7h11v9H3z"/><path d="M14 10h4l3 3v3h-7z"/><circle cx="7" cy="18" r="1.8"/><circle cx="17" cy="18" r="1.8"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3.2 2"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  chart: '<path d="M5 20V11M12 20V5M19 20v-6"/>',
  print: '<path d="M7 9V4h10v5"/><rect x="4" y="9" width="16" height="7" rx="2"/><path d="M7 16h10v4H7z"/>',
  file: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>',
  share: '<circle cx="6" cy="12" r="2.2"/><circle cx="18" cy="6" r="2.2"/><circle cx="18" cy="18" r="2.2"/><path d="M8 11l8-4M8 13l8 4"/>',
  send: '<path d="M4 12l16-7-7 16-2.5-6.5z"/>',
  box: '<path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="M4 8l8 4 8-4M12 12v8"/>',
  coin: '<ellipse cx="12" cy="7" rx="7" ry="3"/><path d="M5 7v6c0 1.7 3.1 3 7 3s7-1.3 7-3V7"/><path d="M5 13v4c0 1.7 3.1 3 7 3s7-1.3 7-3v-4"/>',
  copy: '<rect x="4" y="4" width="12" height="12" rx="2"/><path d="M8 20h10a2 2 0 0 0 2-2V8"/>',
  layers: '<path d="M12 3l8 4-8 4-8-4z"/><path d="M4 12l8 4 8-4M4 17l8 4 8-4"/>',
  music: '<circle cx="7" cy="18" r="2.6"/><circle cx="18" cy="16" r="2.6"/><path d="M9.6 18V7l11-2v11"/>',
  out: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 8l-4 4 4 4M6 12h9"/>',
  eye: '<path d="M2.5 12S6 6.5 12 6.5 21.5 12 21.5 12 18 17.5 12 17.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M4 4l16 16"/><path d="M9.6 5.9A9.6 9.6 0 0 1 12 5.6c6 0 9.5 5.5 9.5 5.5a17 17 0 0 1-2.6 3.2"/><path d="M6.3 7.7A17 17 0 0 0 2.5 11.1s3.5 5.5 9.5 5.5a9.7 9.7 0 0 0 3.2-.53"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  play: '<path d="M8 5l11 7-11 7z"/>',
  pause: '<path d="M9 5v14M15 5v14"/>',
  skipBack: '<path d="M18 5v14L7 12z"/><path d="M5 5v14"/>',
  skipFwd: '<path d="M6 5v14l11-7z"/><path d="M19 5v14"/>',
  upload: '<path d="M12 17V4"/><path d="M7 9l5-5 5 5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
  snow: '<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9"/>',
  users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20a6 6 0 0 1 12 0"/><path d="M16 5.2a3.2 3.2 0 0 1 0 6.1M17.5 20a5.6 5.6 0 0 0-2-4.3"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  cart: '<path d="M3 4h2.5l2.2 10.5h10.6L20.5 7H6.6"/><circle cx="9.5" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/>',
  lang: '<path d="M4 5h9M8.5 3v2M6 5c.6 3 2.6 5.6 5.5 7.2M11 5c-.6 3.4-3 6.4-6.6 8"/><path d="M13 21l4-9 4 9M14.4 18h5.2"/>'
};

// สร้างโค้ดไอคอนเส้นหนึ่งอัน (สีตามตัวอักษรที่ครอบ)
export function glyph(name, size = 20) {
  const body = GLYPHS[name] || '';
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

// เติมไอคอนให้ทุกช่องที่เขียน data-glyph="ชื่อ" ไว้ในโครงหน้า
export function fillGlyphs(root, size = 20) {
  root.querySelectorAll('[data-glyph]').forEach(el => { el.innerHTML = glyph(el.dataset.glyph, size); });
}

// แถบหัวเรื่องของหน้า: ปุ่มกลับ + ชื่อหน้า + วันที่ + ตั้งค่า (ใช้ได้ทุกหน้า)
export function topBarHtml({ title, date, dateId = 'bar-date' }) {
  return `
    <header class="bar">
      <button class="bar__round" type="button" aria-label="ย้อนกลับ" data-back="1">${glyph('back')}</button>
      <h1 class="bar__title"><span>${title}</span></h1>
      <button class="bar__date" type="button"><span class="bar__date-ic">${glyph('calendar', 17)}</span><span id="${dateId}">${date || ''}</span></button>
      <button class="bar__round bar__round--gear" type="button" aria-label="ตั้งค่า">${glyph('gear')}</button>
    </header>`;
}

// วาดปุ่มเมนู 1 ปุ่ม
function navButton(item, activeId) {
  const cls = ['nav__btn'];
  if (item.id === activeId) cls.push('is-active');
  if (item.kind === 'special') cls.push('nav__btn--special');
  return `
    <button class="${cls.join(' ')}" type="button" data-nav="${item.id}" style="--accent:${item.accent}">
      <span class="nav__icon"><img src="${item.icon}" alt="${item.navLabel}" width="54" height="54" decoding="async"></span>
    </button>`;
}

// วาดแผงรายการย่อยของปุ่มที่กด
function sheetHtml(item) {
  const rows = item.items.map((name, i) => `
    <button class="sheet__row" type="button" data-sub="${(item.goto && item.goto[name]) || ''}">
      <span class="sheet__dot" style="background:${PASTEL_DOTS[i % PASTEL_DOTS.length]}"></span>
      <span>${name}</span>
    </button>`).join('');
  return `
    <div class="sheet__scrim" data-close="1"></div>
    <div class="sheet" style="--accent:${item.accent}">
      <div class="sheet__head">
        <span class="sheet__title">${item.label}</span>
        <button class="sheet__close" type="button" data-close="1" aria-label="ปิด">✕</button>
      </div>
      <div class="sheet__rows">${rows}</div>
    </div>`;
}

// ติดตั้งเมนูล่างลงในกล่องที่ส่งมา (activeId = หน้าที่กำลังเปิดอยู่, onGo = พาไปหน้าอื่น)
export function mountNav(host, activeId, onGo) {
  host.innerHTML = `
    <div class="nav__layer" id="nav-layer"></div>
    <nav class="nav" aria-label="เมนูหลัก">${APP_NAV.map(i => navButton(i, activeId)).join('')}</nav>`;

  // หากล่องแผงรายการย่อยตอนจะใช้จริง (กล่องถูกวาดใหม่ทุกครั้งที่เปลี่ยนหน้า)
  const layerNow = () => host.querySelector('#nav-layer');

  // ปิดแผงรายการย่อย
  const close = () => { const layer = layerNow(); if (!layer) return; layer.innerHTML = ''; layer.classList.remove('is-open'); };

  // เปิดแผงรายการย่อยของปุ่มนั้น
  const open = item => {
    const layer = layerNow();
    if (!layer) return;
    layer.innerHTML = sheetHtml(item);
    requestAnimationFrame(() => layer.classList.add('is-open'));
  };

  // ใช้ onclick (ไม่ใช่ addEventListener) เพื่อไม่ให้ตัวจับคลิกทับซ้อนกันทุกครั้งที่เปลี่ยนหน้า
  host.onclick = event => {
    // รายการย่อยที่มีหน้าปลายทาง กดแล้วพาไปหน้านั้น นอกนั้นแค่ปิดแผง
    const sub = event.target.closest('.sheet__row');
    if (sub) { close(); if (sub.dataset.sub && onGo) onGo(sub.dataset.sub); return; }
    if (event.target.closest('[data-close]')) return close();
    const btn = event.target.closest('[data-nav]');
    if (!btn) return;
    const item = APP_NAV.find(i => i.id === btn.dataset.nav);
    if (!item) return;
    close();
    // ปุ่มที่มีรายการย่อย เด้งแผงขึ้นมา นอกนั้นพาไปหน้านั้นตรงๆ
    if (item.items) open(item);
    else if (onGo) onGo(item.id);
  };
}

// กล่องของแอปที่ใช้วางข้อความ/แผงต่างๆ
function appHost() { return document.querySelector('.app') || document.body; }

// ข้อความแจ้งผลสั้นๆ ลอยขึ้นมาแล้วหายเอง
export function toast(message) {
  const host = appHost();
  host.querySelectorAll('.toast').forEach(el => el.remove());
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  host.appendChild(el);
  requestAnimationFrame(() => el.classList.add('is-on'));
  setTimeout(() => { el.classList.remove('is-on'); setTimeout(() => el.remove(), 240); }, 2200);
}

// เปิดแผงลอยด้านล่าง คืนค่าที่ผู้ใช้เลือก (null = ปิดไปเฉยๆ)
export function openSheet(inner) {
  return new Promise(resolve => {
    const host = appHost();
    const wrap = document.createElement('div');
    wrap.className = 'ask';
    wrap.innerHTML = `<div class="ask__scrim" data-pick=""></div><div class="ask__box">${inner}</div>`;
    host.appendChild(wrap);
    requestAnimationFrame(() => wrap.classList.add('is-on'));
    wrap.addEventListener('click', event => {
      const hit = event.target.closest('[data-pick]');
      if (!hit) return;
      wrap.classList.remove('is-on');
      setTimeout(() => wrap.remove(), 240);
      resolve(hit.dataset.pick || null);
    });
  });
}

// ถามยืนยันก่อนทำสิ่งที่ย้อนกลับไม่ได้ เช่น ลบ
export async function confirmSheet({ title, text = '', okLabel = 'ตกลง', danger = false }) {
  const picked = await openSheet(`
    <div class="ask__title">${title}</div>
    ${text ? `<div class="ask__text">${text}</div>` : ''}
    <div class="ask__go">
      <button class="ask__btn ask__btn--off" type="button" data-pick="">ยกเลิก</button>
      <button class="ask__btn${danger ? ' ask__btn--danger' : ''}" type="button" data-pick="ok">${okLabel}</button>
    </div>`);
  return picked === 'ok';
}

// แผงให้เลือก 1 อย่างจากรายการ (options = [{ value, label, image }])
// search = ข้อความในช่องค้นหา (ว่าง = ไม่มีช่องค้นหา) · extra = ปุ่มเพิ่มท้ายแผง { value, label } (ค้นหาแล้วไม่หาย)
export function pickerSheet({ title, options, search = '', extra = null }) {
  const rows = options.map(o => `
    <button class="ask__row" type="button" data-pick="${o.value}">
      ${o.image ? `<img src="${o.image}" alt="" width="36" height="36" loading="lazy" decoding="async">` : ''}<span>${o.label}</span>
    </button>`).join('');
  return openSheet(`
    <div class="ask__title">${title}</div>
    ${search ? `<input class="ask__search" type="search" placeholder="${search}" data-sheet-search="1">` : ''}
    <div class="ask__rows">${rows}</div>
    <div class="ask__go"><button class="ask__btn ask__btn--off" type="button" data-pick="">ปิด</button>${extra ? `<button class="ask__btn" type="button" data-pick="${extra.value}">${extra.label}</button>` : ''}</div>`);
}

// แผงเลือกหลายคน/หลายอย่างพร้อมกัน — คืนรายการที่ติ๊กไว้ (null = กดปิด/ยกเลิก)
export function multiPickSheet({ title, hint = '', options, selected = [], okLabel = 'เสร็จ' }) {
  return new Promise(resolve => {
    const on = new Set(selected);
    const host = appHost();
    const wrap = document.createElement('div');
    wrap.className = 'ask';
    const row = o => `
      <button class="ask__row ask__row--pick${on.has(o.value) ? ' is-on' : ''}" type="button" data-multi="${o.value}" aria-pressed="${on.has(o.value)}">
        ${o.image ? `<img src="${o.image}" alt="" width="36" height="36" loading="lazy" decoding="async">` : ''}
        <span>${o.label}${o.tag ? `<em>${o.tag}</em>` : ''}</span>
        <i class="ask__tick" aria-hidden="true">${glyph('check', 16)}</i>
      </button>`;
    wrap.innerHTML = `<div class="ask__scrim" data-close="1"></div><div class="ask__box">
      <div class="ask__title">${title}</div>
      ${hint ? `<div class="ask__text">${hint}</div>` : ''}
      <div class="ask__rows">${options.map(row).join('')}</div>
      <div class="ask__go">
        <button class="ask__btn ask__btn--off" type="button" data-close="1">ยกเลิก</button>
        <button class="ask__btn" type="button" data-ok="1">${okLabel}</button>
      </div></div>`;
    host.appendChild(wrap);
    requestAnimationFrame(() => wrap.classList.add('is-on'));
    const shut = value => { wrap.classList.remove('is-on'); setTimeout(() => wrap.remove(), 240); resolve(value); };
    wrap.addEventListener('click', event => {
      const pick = event.target.closest('[data-multi]');
      if (pick) {
        const v = pick.dataset.multi;
        if (on.has(v)) on.delete(v); else on.add(v);
        pick.classList.toggle('is-on', on.has(v));
        pick.setAttribute('aria-pressed', on.has(v));
        return;
      }
      if (event.target.closest('[data-ok]')) return shut([...on]);
      if (event.target.closest('[data-close]')) return shut(null);
    });
  });
}

// กองรูปหน้าคนที่รับผิดชอบงานนั้น (ว่าง = ยังไม่มีคนรับ)
export function facePile(people, noneText = 'ยังไม่มีคนรับ') {
  if (!people.length) return `<span class="pile__none">${noneText}</span>`;
  return `<span class="pile">${people.map(p => `
    <img class="pile__face" src="assets/login/avatar-${p.avatar || p.code}.webp" alt="${p.name}" title="${p.name}" width="26" height="26" loading="lazy" decoding="async">`).join('')}</span>`;
}

// ช่องกรอกตัวเลขพร้อมปุ่มลด/เพิ่ม (ใช้ได้ทุกหน้า)
export function stepperHtml({ name, label, value, unit, step = 1 }) {
  return `
    <div class="num">
      <span class="num__label">${label}</span>
      <button class="num__btn" type="button" data-step="-${step}" aria-label="ลด">−</button>
      <input class="num__input" type="number" inputmode="decimal" step="${step}" min="0" data-f="${name}" value="${value}">
      <span class="num__unit">${unit}</span>
      <button class="num__btn" type="button" data-step="${step}" aria-label="เพิ่ม">+</button>
    </div>`;
}

// ทำให้ปุ่มลด/เพิ่มของช่องตัวเลขในกล่องนี้ใช้งานได้
export function bindSteppers(root) {
  root.addEventListener('click', event => {
    const btn = event.target.closest('[data-step]');
    if (!btn) return;
    const input = btn.closest('.num').querySelector('input');
    const next = (Number(input.value) || 0) + Number(btn.dataset.step);
    input.value = Math.max(0, Math.round(next * 100) / 100);
  });
}

// ช่องกรอกตัวเลขหน่วยกรัม (จำนวนเต็ม) ใช้ในตารางของหลายหน้า (save = ปลายทางการบันทึก)
export function gramCell(id, field, value, save = '') {
  return `<input class="ptab__in ptab__in--g" type="number" inputmode="numeric" step="10" min="0" placeholder="-" data-id="${id}" data-f="${field}"${save ? ` data-save="${save}"` : ''} value="${value === null || value === undefined ? '' : Math.round(value)}">`;
}

// กราฟแท่งเล็กท้ายแถว (sparkline) — ใช้ทั้งหน้าพยากรณ์และหน้าของฟ้าทั้งหมด
export function sparkBars(values, color = '#3B8BE0', h = 24) {
  const nums = values.map(v => Number(v) || 0);
  const max = Math.max(...nums, 1);
  const w = nums.length * 5 - 1;
  const bars = nums.map((v, i) => {
    const bh = Math.max(2, v / max * h);
    return `<rect x="${i * 5}" y="${(h - bh).toFixed(1)}" width="4" height="${bh.toFixed(1)}" rx="1.2" fill="${color}" opacity="${(0.4 + 0.6 * (v / max)).toFixed(2)}"/>`;
  }).join('');
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">${bars}</svg>`;
}

// แผงกรอกข้อมูลสั้นๆ คืนค่าเป็นวัตถุตาม key ของแต่ละช่อง (null = ยกเลิก)
export function formSheet({ title, fields, okLabel = 'บันทึก' }) {
  const fieldHtml = f => {
    if (f.kind === 'select') return `<label class="ask__field"><span>${f.label}</span><select data-k="${f.key}">${f.options.map(o => `<option value="${o.value}"${o.value === f.value ? ' selected' : ''}>${o.label}</option>`).join('')}</select></label>`;
    if (f.kind === 'swatch') return `<div class="ask__field"><span>${f.label}</span><div class="ask__swatches" data-k="${f.key}">${f.options.map((o, i) => `<button class="ask__swatch${i === 0 ? ' is-on' : ''}" type="button" data-v="${o.value}" style="background:${o.value}" aria-label="สี"></button>`).join('')}</div></div>`;
    if (f.kind === 'image') return `<div class="ask__field"><span>${f.label}</span><div class="ask__icons" data-k="${f.key}">${f.options.map((o, i) => `<button class="ask__icon${i === 0 ? ' is-on' : ''}" type="button" data-v="${o.value}" title="${o.label}"><img src="${o.image || o.value}" alt="${o.label}"></button>`).join('')}</div></div>`;
    if (f.kind === 'date') return `<label class="ask__field"><span>${f.label}</span><input type="date" data-k="${f.key}" value="${f.value || ''}"></label>`;
    if (f.kind === 'number') return `<label class="ask__field"><span>${f.label}</span><input type="number" inputmode="decimal" step="${f.step || 0.1}" min="0" data-k="${f.key}" value="${f.value ?? ''}" placeholder="${f.placeholder || ''}"></label>`;
    return `<label class="ask__field"><span>${f.label}</span><input data-k="${f.key}" value="${f.value || ''}" placeholder="${f.placeholder || ''}"></label>`;
  };
  return new Promise(resolve => {
    const host = appHost();
    const wrap = document.createElement('div');
    wrap.className = 'ask';
    wrap.innerHTML = `<div class="ask__scrim" data-x="1"></div>
      <div class="ask__box">
        <div class="ask__title">${title}</div>
        <div class="ask__form">${fields.map(fieldHtml).join('')}</div>
        <div class="ask__go">
          <button class="ask__btn ask__btn--off" type="button" data-x="1">ยกเลิก</button>
          <button class="ask__btn" type="button" data-ok="1">${okLabel}</button>
        </div>
      </div>`;
    host.appendChild(wrap);
    requestAnimationFrame(() => wrap.classList.add('is-on'));
    const done = value => { wrap.classList.remove('is-on'); setTimeout(() => wrap.remove(), 240); resolve(value); };
    wrap.addEventListener('click', event => {
      const pick = event.target.closest('.ask__swatch, .ask__icon');
      if (pick) {
        pick.parentElement.querySelectorAll('button').forEach(b => b.classList.remove('is-on'));
        pick.classList.add('is-on');
        return;
      }
      if (event.target.closest('[data-x]')) return done(null);
      if (!event.target.closest('[data-ok]')) return;
      const out = {};
      wrap.querySelectorAll('[data-k]').forEach(el => {
        out[el.dataset.k] = el.matches('input, select') ? String(el.value).trim() : (el.querySelector('.is-on') || {}).dataset?.v || '';
      });
      done(out);
    });
  });
}

// กราฟแท่งพร้อมป้ายชื่อใต้แท่ง (ใช้ทั้งแท็บประวัติและ Report)
export function barChart(rows, { h = 96, color = '#3B8BE0' } = {}) {
  const max = Math.max(...rows.map(r => Number(r.value) || 0), 1);
  const bars = rows.map(r => {
    const v = Number(r.value) || 0;
    const bh = Math.max(2, Math.round(v / max * h));
    return `<div class="chart__col">
      <span class="chart__val">${r.top ?? ''}</span>
      <span class="chart__bar" style="height:${bh}px;background:${r.color || color}"></span>
      <span class="chart__lab">${r.label}</span>
    </div>`;
  }).join('');
  return `<div class="chart" style="--chart-h:${h}px">${bars}</div>`;
}

// กราฟเส้นแบบ SVG จริง (values = ตัวเลขตามลำดับ, labels = ป้ายแกนล่าง)
export function lineChart(values, labels, { w = 320, h = 110, color = '#2F63C9', fill = 'rgba(59,139,224,.14)' } = {}) {
  const nums = values.map(v => Number(v) || 0);
  const max = Math.max(...nums, 1), pad = 18;
  const stepX = nums.length > 1 ? (w - pad * 2) / (nums.length - 1) : 0;
  const pt = i => [pad + stepX * i, h - pad - (nums[i] / max) * (h - pad * 2)];
  const line = nums.map((_, i) => pt(i).map(n => n.toFixed(1)).join(',')).join(' ');
  const area = `${pad},${h - pad} ${line} ${(pad + stepX * (nums.length - 1)).toFixed(1)},${h - pad}`;
  const dots = nums.map((v, i) => { const [x, y] = pt(i); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.4" fill="#fff" stroke="${color}" stroke-width="2"/>`; }).join('');
  const ticks = (labels || []).map((l, i) => `<text x="${pt(i)[0].toFixed(1)}" y="${h - 4}" text-anchor="middle" font-size="9" fill="#7C8A9B">${l}</text>`).join('');
  return `<svg class="linechart" viewBox="0 0 ${w} ${h}" role="img">
    <polygon points="${area}" fill="${fill}"/>
    <polyline points="${line}" fill="none" stroke="${color}" stroke-width="2.2" stroke-linejoin="round"/>
    ${dots}${ticks}
  </svg>`;
}

// วงโดนัทสัดส่วน (parts = [{ label, value, color }])
export function donut(parts, { size = 108, hole = 0.62 } = {}) {
  const total = parts.reduce((s, p) => s + (Number(p.value) || 0), 0) || 1;
  const r = size / 2, rr = r * (1 + hole) / 2, sw = r * (1 - hole);
  const c = 2 * Math.PI * rr;
  let acc = 0;
  const rings = parts.map(p => {
    const frac = (Number(p.value) || 0) / total;
    const seg = `<circle cx="${r}" cy="${r}" r="${rr.toFixed(2)}" fill="none" stroke="${p.color}" stroke-width="${sw.toFixed(2)}" stroke-dasharray="${(c * frac).toFixed(2)} ${(c * (1 - frac)).toFixed(2)}" stroke-dashoffset="${(-c * acc).toFixed(2)}" transform="rotate(-90 ${r} ${r})"/>`;
    acc += frac;
    return seg;
  }).join('');
  return `<svg class="donut" viewBox="0 0 ${size} ${size}" role="img">${rings}</svg>`;
}

// dropdown มีป้ายกำกับ ใช้ <select> ของเบราว์เซอร์ในกรอบสวยๆ (เปิดด้วยคีย์บอร์ด / ปิดด้วย Escape ได้เอง)
// หน้าที่ใช้จับ event 'change' ที่ root แล้วอ่าน data-dd = name (hideLabel = ซ่อนป้ายทางสายตา แต่ยังอ่านออกเสียงได้)
export function dropdownHtml({ name, label, value, options, hideLabel = false, block = false }) {
  const opts = options.map(o => `<option value="${o.value}"${String(o.value) === String(value) ? ' selected' : ''}>${o.label}</option>`).join('');
  return `<label class="dd${block ? ' dd--block' : ''}"><span class="dd__label${hideLabel ? ' is-hidden' : ''}">${label}</span><select class="dd__select" data-dd="${name}" aria-label="${label}">${opts}</select>${glyph('chevron', 14)}</label>`;
}

// ค่าแบ่งแกน Y แบบกลมๆ จากค่ามากสุด เช่น 5.8 → [0, 2, 4, 6, 8]
export function niceTicks(max, count = 4) {
  const m = Math.max(Number(max) || 0, 1e-9);
  const rough = m / count, mag = Math.pow(10, Math.floor(Math.log10(rough)));
  const step = [1, 2, 2.5, 5, 10].map(k => k * mag).find(s => s * count >= m);
  return Array.from({ length: count + 1 }, (_, i) => Math.round(step * i * 1000) / 1000);
}

// กราฟแท่งมีแกน Y: labels = ป้ายแกน X, series = [{ name, color, values }] (ค่า null = วันไม่มีข้อมูล แสดงช่องว่าง), mean = เส้นประค่าเฉลี่ย
export function axisBarChart({ labels, series, ticks, unit = '', mean = null, meanLabel = '', fmt = v => String(v), h = 120, missingText = 'ยังไม่มีข้อมูล' }) {
  const top = ticks[ticks.length - 1] || 1, pct = v => Math.min(100, Math.max(0, v / top * 100)).toFixed(1);
  const legend = series.filter(s => s.name).map(s => `<span><i style="background:${s.color}"></i>${s.name}</span>`)
    .concat(mean !== null && meanLabel ? [`<span><i class="is-line"></i>${meanLabel}</span>`] : []).join('');
  const ys = ticks.map(t => `<span style="bottom:${pct(t)}%">${fmt(t)}</span>`).join('');
  const lines = ticks.map(t => `<i class="ch__line" style="bottom:${pct(t)}%"></i>`).join('');
  const meanEl = mean !== null ? `<i class="ch__mean" style="bottom:${pct(mean)}%" title="${meanLabel} ${fmt(mean)} ${unit}"></i>` : '';
  const cols = labels.map((l, i) => `<div class="ch__col">${series.map(s => {
    const v = s.values[i];
    if (v === null || v === undefined) return `<span class="ch__bar ch__bar--none" title="${l} · ${missingText}" aria-label="${l} ${missingText}"><b>–</b></span>`;
    return `<span class="ch__bar" style="height:${pct(v)}%;background:${s.color}" title="${l} · ${fmt(v)} ${unit}" aria-label="${l} ${fmt(v)} ${unit}"><b>${fmt(v)}</b></span>`;
  }).join('')}</div>`).join('');
  return `<div class="ch">${legend ? `<div class="ch__legend">${legend}</div>` : ''}
    <div class="ch__body" style="--h:${h}px"><div class="ch__y"><span class="ch__unit">${unit}</span>${ys}</div>
    <div class="ch__plot">${lines}${meanEl}<div class="ch__cols">${cols}</div></div></div>
    <div class="ch__x">${labels.map(l => `<em>${l}</em>`).join('')}</div></div>`;
}

// กราฟแท่งซ้อนรายวัน (SVG): labels = ป้ายแกน X, stacks = [{ color, values }] ค่าต่อวัน (days[i] = null ทั้งวัน = ไม่มีข้อมูล ไม่วาดแท่ง), mean = เส้นประค่าเฉลี่ย
export function stackBarChart({ labels, stacks, ticks, fmt = v => String(v), every = 5, mean = null }) {
  if (!labels.length || !stacks.some(s => s.values.some(v => v))) return `<div class="ch ch--empty">${CHART_UI.noData}</div>`;
  const W = 340, H = 168, L = 34, R = 4, T = 8, B = 22, n = labels.length, bw = (W - L - R) / n;
  const top = ticks[ticks.length - 1] || 1, y = v => T + (H - T - B) * (1 - Math.min(v, top) / top);
  const grid = ticks.map(t => `<line x1="${L}" x2="${W - R}" y1="${y(t).toFixed(1)}" y2="${y(t).toFixed(1)}" stroke="#E6ECE9"/><text x="${L - 5}" y="${(y(t) + 3).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#667B83">${fmt(t)}</text>`).join('');
  const bars = labels.map((l, i) => {
    let acc = 0;
    return stacks.map(s => {
      const v = Number(s.values[i]) || 0;
      if (v <= 0) return '';
      const r = `<rect x="${(L + i * bw + bw * 0.14).toFixed(1)}" y="${y(acc + v).toFixed(1)}" width="${(bw * 0.72).toFixed(1)}" height="${(y(acc) - y(acc + v)).toFixed(1)}" fill="${s.color}"><title>${l} · ${s.name || ''} ${fmt(v)}</title></rect>`;
      acc += v;
      return r;
    }).join('');
  }).join('');
  const xs = labels.map((l, i) => (i % every === 0 || i === n - 1) && (i === n - 1 || n - 1 - i >= every / 2) ? `<text x="${(L + (i + 0.5) * bw).toFixed(1)}" y="${H - 6}" text-anchor="middle" font-size="9.5" fill="#667B83">${l}</text>` : '').join('');
  const m = mean === null ? '' : `<line x1="${L}" x2="${W - R}" y1="${y(mean).toFixed(1)}" y2="${y(mean).toFixed(1)}" stroke="#123F35" stroke-width="1.2" stroke-dasharray="4 3"/>`;
  return `<div class="ch"><svg class="lc" viewBox="0 0 ${W} ${H}" role="img" font-family="Sarabun, sans-serif">${grid}${bars}${m}${xs}</svg></div>`;
}

// กราฟเส้นสะสมมีแกน Y (SVG): labels = แกน X, series = [{ name, color, values }], ticks = ค่าแกน Y, fmt = แปลงตัวเลขบนป้าย
export function axisLineChart({ labels, series, ticks, unit = '', fmt = v => String(v) }) {
  // ยังไม่มีข้อมูลสักจุด = ไม่วาดกราฟ (บอกตรงๆ ว่ายังไม่มี ห้ามวาดเส้นศูนย์)
  if (!labels || !labels.length || !(series || []).some(s => (s.values || []).some(v => v !== null && v !== undefined))) {
    return `<div class="ch ch--empty">${CHART_UI.noData}</div>`;
  }
  const W = 320, H = 140, L = 44, R = 56, T = 16, B = 24, n = labels.length;
  const top = ticks[ticks.length - 1] || 1;
  const x = i => L + (n > 1 ? (W - L - R) * i / (n - 1) : 0);
  const y = v => T + (H - T - B) * (1 - v / top);
  const grid = ticks.map(t => `<line x1="${L}" x2="${W - R}" y1="${y(t).toFixed(1)}" y2="${y(t).toFixed(1)}" stroke="#E6ECE9"/><text x="${L - 6}" y="${(y(t) + 3).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#667B83">${fmt(t)}</text>`).join('');
  const xs = labels.map((l, i) => `<text x="${x(i).toFixed(1)}" y="${H - 6}" text-anchor="middle" font-size="9.5" fill="#667B83">${l}</text>`).join('');
  const lines = series.map(s => {
    const pts = s.values.map((v, i) => [x(i), y(v)]);
    const dots = pts.map(([px, py]) => `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="3.4" fill="#fff" stroke="${s.color}" stroke-width="2"/>`).join('');
    const [ex, ey] = pts[pts.length - 1], label = fmt(s.values[s.values.length - 1]), pw = label.length * 6 + 12;
    return `<polyline points="${pts.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="${s.color}" stroke-width="2.4" stroke-linejoin="round"/>${dots}
      <rect x="${(ex + 7).toFixed(1)}" y="${(ey - 9).toFixed(1)}" width="${pw}" height="18" rx="9" fill="${s.color}"/>
      <text x="${(ex + 7 + pw / 2).toFixed(1)}" y="${(ey + 3.5).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="600" fill="#fff">${label}</text>`;
  }).join('');
  const legend = series.some(s => s.name) ? `<div class="ch__legend">${series.map(s => `<span><i style="background:${s.color}"></i>${s.name}</span>`).join('')}</div>` : '';
  const desc = series.map(s => `${s.name || ''} ${s.values.map((v, i) => `${labels[i]} ${fmt(v)} ${unit}`).join(', ')}`).join('; ');
  return `<div class="ch">${legend}<svg class="lc" viewBox="0 0 ${W} ${H}" role="img" aria-label="${desc}" font-family="Sarabun, sans-serif">
    <text x="${L - 6}" y="9" text-anchor="end" font-size="9" fill="#667B83">${unit}</text>${grid}${xs}${lines}</svg></div>`;
}

// ---------- การ์ดเมนูแบบกระจกฝ้า (ใช้ทั้งหน้าอื่นๆ และหน้าปุ่มพิเศษ) ----------

// รูปหรือไอคอนเส้นในกรอบกระจกเล็ก
function gBadge(card, size) {
  const art = card.icon
    ? `<img src="${card.icon}" alt="" width="${size}" height="${size}" loading="lazy" decoding="async">`
    : glyph(card.glyph, size - 14);
  return `<span class="gcard__badge" style="--bw:${size}px">${art}</span>`;
}

// บรรทัดข้อความกำกับใต้ชื่อการ์ด (มีก็แสดง ไม่มีก็ข้าม)
function gSub(card) {
  return card.sub ? `<span class="gcard__sub">${card.sub}</span>` : '';
}

// เนื้อการ์ดแต่ละรูปแบบ (hero ใบใหญ่ / half ครึ่งจอ / stack ซ้อนรายการ / capsule แคปซูล / data การ์ดวิเคราะห์)
const GLASS_SHAPES = {
  hero: card => `
    ${gBadge(card, 76)}
    <span class="gcard__body">
      <span class="gcard__kicker">${card.kicker}</span>
      <span class="gcard__title">${card.title}</span>
      ${gSub(card)}
      <span class="gcard__meta">${card.meta}</span>
    </span><span class="gcard__go">›</span>`,
  half: card => `
    ${gBadge(card, 48)}
    <span class="gcard__body">
      <span class="gcard__title">${card.title}</span>
      ${gSub(card)}
      <span class="gcard__meta">${card.meta}</span>
    </span>`,
  stack: card => `
    <span class="gcard__top">
      ${gBadge(card, 44)}
      <span class="gcard__body">
        <span class="gcard__title">${card.title}</span>
        ${gSub(card)}
      </span><span class="gcard__go">›</span>
    </span>
    <span class="gcard__rows">${card.rows.map(r => `
      <span class="grow">
        <span class="grow__label">${r.label}</span>
        <span class="grow__value grow__value--${r.tone}">${r.value}</span>
      </span>`).join('')}</span>`,
  capsule: card => `
    ${gBadge(card, 42)}
    <span class="gcard__body">
      <span class="gcard__title">${card.title}</span>
      ${gSub(card)}
    </span>
    <span class="gcard__pill">${card.meta}</span><span class="gcard__go">›</span>`,
  data: card => `
    <span class="gcard__top">
      ${gBadge(card, 42)}
      <span class="gcard__body">
        <span class="gcard__kicker">${card.kicker}</span>
        <span class="gcard__title">${card.title}</span>
        ${gSub(card)}
      </span><span class="gcard__go">›</span>
    </span>
    <span class="gcard__stats">${card.stats.map(s => `
      <span class="gstat">
        <span class="gstat__label">${s.label}</span>
        <span class="gstat__value">${s.value}<em>${s.unit}</em></span>
      </span>`).join('')}</span>
    <span class="gcard__spark">
      <span class="gcard__sparkLabel">${card.sparkLabel}</span>
      ${sparkBars(card.spark, '#7FE8E6', 30)}
    </span>`
};

// วาดการ์ดกระจกทั้งชุด
export function glassCards(cards) {
  return cards.map(card => `
    <button class="gcard gcard--${card.kind}" type="button" data-card="${card.id}"
      style="--a:${card.accent};--a2:${card.accent2}">
      <span class="gcard__gloss"></span>${GLASS_SHAPES[card.kind](card)}
    </button>`).join('');
}

// ติดตั้งหน้าการ์ดกระจก 1 หน้า (ui = ข้อความหัวหน้า, cards = การ์ด, onPick = กดการ์ดแล้วทำอะไร)
export function mountGlassPage(root, ui, cards, onPick) {
  root.querySelector('#g-title').textContent = ui.title;
  root.querySelector('#g-sub').textContent = ui.sub;
  root.querySelector('#g-count').textContent = fillText(ui.count, { n: cards.length });
  root.querySelector('#g-grid').innerHTML = glassCards(cards);
  root.onclick = event => {
    const hit = event.target.closest('[data-card]');
    if (hit) onPick(cards.find(c => c.id === hit.dataset.card));
  };
}

// ---------- แถบวันที่ทำงาน (ใช้ร่วมหน้าเตรียม-เหลือ และหน้าพระราม 9) ----------

// วันที่เลือกห่างจากวันนี้กี่วัน (บวก = ล่วงหน้า)
const diffDays = iso => Math.round((new Date(iso + 'T00:00:00') - new Date(todayIso() + 'T00:00:00')) / 86400000);

// ป้ายสถานะวัน: วันนี้ (เทา) / ย้อนหลัง (ส้ม) / ล่วงหน้า (ฟ้า)
function dateStatus(iso) {
  const d = diffDays(iso);
  if (d === 0) return { cls: 'today', text: DATE_UI.today };
  if (d < 0) return { cls: 'past', text: fillText(DATE_UI.past, { n: -d }) };
  return { cls: 'future', text: fillText(DATE_UI.future, { n: d }) };
}

// แถบวันที่: ◀ วันที่+ปฏิทิน ▶ + ป้ายสถานะ (pickId = id ของช่องปฏิทิน ให้แต่ละหน้าจับ event เอง)
export function dateBarHtml(iso, pickId = 'prep-date-pick') {
  const s = dateStatus(iso);
  return `
    <div class="pdate">
      <button class="pdate__arrow" type="button" data-date-nav="-1" aria-label="ถอยหลัง 1 วัน">${glyph('back', 16)}</button>
      <label class="pdate__mid" aria-label="เลือกวันที่จากปฏิทิน">
        <span class="pdate__ic">${glyph('calendar', 15)}</span>
        <b>${dayLongTh(iso)}</b>
        <input class="pdate__pick" id="${pickId}" type="date" value="${iso}">
      </label>
      <button class="pdate__arrow pdate__arrow--next" type="button" data-date-nav="1" aria-label="เดินหน้า 1 วัน">${glyph('back', 16)}</button>
      <span class="pdate__pill pdate__pill--${s.cls}">${s.text}</span>
    </div>`;
}

// ช่องค้นหาในแผงเลือก: ซ่อนแถวที่ไม่มีคำที่พิมพ์
if (typeof document !== 'undefined') {
  document.addEventListener('input', e => {
    const box = e.target.closest && e.target.closest('[data-sheet-search]');
    if (!box) return;
    const q = box.value.trim().toLowerCase();
    box.closest('.ask__box').querySelectorAll('.ask__row').forEach(r => { r.hidden = !!q && !r.textContent.toLowerCase().includes(q); });
  });
}

// คอมพิวเตอร์: คลิกตรงไหนของช่องวันที่ก็เปิดปฏิทินทันที (มือถือเปิดเองอยู่แล้ว ไม่ต้องทำ)
if (typeof document !== 'undefined' && window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches) {
  document.addEventListener('click', e => {
    const pick = e.target.closest && e.target.closest('input[type="date"]');
    if (pick && pick.showPicker) { try { pick.showPicker(); } catch { /* เบราว์เซอร์เก่า: ใช้แบบเดิม */ } }
  });
}

// แถบสีพาดเต็มความกว้างเมื่อวันที่เลือกไม่ใช่วันนี้ — กันพนักงานกรอกผิดวันแบบไม่รู้ตัว (text = ข้อความของหน้านั้น)
export function dateBandHtml(iso, text = DATE_UI.band) {
  const s = dateStatus(iso);
  if (s.cls === 'today') return '';
  return `
    <div class="pdate-band pdate-band--${s.cls}">
      <span class="pdate-band__ic">${glyph('warn', 14)}</span>
      <b>${fillText(text, { d: dayLongTh(iso), s: s.text })}</b>
      <button type="button" data-date-today="1">${DATE_UI.back}</button>
    </div>`;
}

// วันที่ไกลเกิน (ล่วงหน้า >7 / ย้อนหลัง >60 วัน) → ถามยืนยันก่อน แต่ไม่บล็อก
async function confirmFarDate(iso) {
  const d = diffDays(iso);
  if (d <= 7 && d >= -60) return true;
  return confirmSheet({ title: DATE_UI.farTitle, text: fillText(DATE_UI.farText, { d: dayLongTh(iso) }), okLabel: DATE_UI.farOk });
}

// เปลี่ยนวันที่ใน state ของหน้านั้น (คืน true เมื่อเปลี่ยนจริง)
async function applyDate(iso, state) {
  if (!iso || iso === state.date) return false;
  if (!await confirmFarDate(iso)) return false;
  state.date = iso;
  return true;
}

// ปุ่ม ◀ ▶ และ "กลับมาวันนี้"
export async function handleDateClick(event, state) {
  const nav = event.target.closest('[data-date-nav]');
  if (nav) return applyDate(shiftIso(state.date, Number(nav.dataset.dateNav)), state);
  if (event.target.closest('[data-date-today]')) return applyDate(todayIso(), state);
  return false;
}

// เลือกวันที่จากปฏิทิน
export const handleDatePick = (iso, state) => applyDate(iso, state);

// บันทึกข้อความเป็นไฟล์ลงเครื่อง (ใช้ดาวน์โหลดรายงาน · ใส่ BOM ให้ Excel อ่านภาษาไทยถูก)
export function downloadText(filename, text, mime = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob(['\ufeff' + text], { type: mime }));
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// สั่งพิมพ์เฉพาะกล่องที่ระบุ (ใช้กับรายงาน)
export function printArea(selector) {
  const app = document.querySelector('.app') || document.body;
  const target = document.querySelector(selector);
  if (!target) return;
  target.classList.add('is-printing');
  app.classList.add('printing');
  const done = () => { app.classList.remove('printing'); target.classList.remove('is-printing'); window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done);
  setTimeout(() => window.print(), 60);
}

// แถบ/แท็บที่เลื่อนซ้าย-ขวาได้: บนคอมให้ลากด้วยเมาส์ หรือหมุนล้อเมาส์เลื่อนได้ (มือถือปัดนิ้วเหมือนเดิม) — ติดตั้งครั้งเดียวทั้งแอป
export function enableDragScroll(host = document) {
  if (host.__kkDrag) return;
  host.__kkDrag = true;
  // กล่องที่ใกล้ที่สุดซึ่งเลื่อนแนวนอนได้จริง
  const scrollerOf = el => {
    for (let n = el; n && n.nodeType === 1 && n !== document.body; n = n.parentElement) {
      if (n.scrollWidth > n.clientWidth + 2) {
        const ox = getComputedStyle(n).overflowX;
        if (ox === 'auto' || ox === 'scroll') return n;
      }
    }
    return null;
  };
  let drag = null, moved = false;
  host.addEventListener('pointerdown', e => {
    moved = false;
    if (e.pointerType !== 'mouse' || e.button !== 0 || e.target.closest('input, textarea, select, [contenteditable]')) return;
    const box = scrollerOf(e.target);
    if (box) drag = { box, x: e.clientX, left: box.scrollLeft };
  });
  window.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (!moved && Math.abs(dx) < 6) return;
    if (!moved) { drag.box.style.cursor = 'grabbing'; document.body.style.userSelect = 'none'; }
    moved = true;
    drag.box.scrollLeft = drag.left - dx;
  });
  window.addEventListener('pointerup', () => {
    if (drag) { drag.box.style.cursor = ''; document.body.style.userSelect = ''; }
    drag = null;
  });
  host.addEventListener('dragstart', e => { if (drag) e.preventDefault(); });
  // ลากเสร็จแล้วอย่าให้นับเป็นการกดปุ่มที่ปล่อยเมาส์ทับ
  host.addEventListener('click', e => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
  host.addEventListener('wheel', e => {
    if (e.ctrlKey || e.shiftKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
    const box = scrollerOf(e.target);
    if (!box || box.clientHeight > 180) return;
    const max = box.scrollWidth - box.clientWidth;
    if ((e.deltaY < 0 && box.scrollLeft <= 0) || (e.deltaY > 0 && box.scrollLeft >= max - 1)) return;
    box.scrollLeft += e.deltaY;
    e.preventDefault();
  }, { passive: false });
}

// หัวหมวดย่อยในตารางเตรียม (ชื่อหมวดจาก kk_count_item.prep_group · ไอคอนจาก config ถ้ามี)
export function prepGroupHeadHtml(label, cls = 'ptab__group') {
  const icon = PREP_GROUP_ICONS[label];
  return `<div class="${cls}">${icon ? `<img src="${icon}" alt="" width="20" height="20" loading="lazy" decoding="async">` : ''}${label}</div>`;
}
