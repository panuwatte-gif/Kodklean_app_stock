// แท็บซื้อของเข้าร้าน — เพิ่ม/เอาออกรายการประจำของร้าน (เลือกจากตารางร้าน kk_vendor_item เฉพาะของร้านนั้น · ไม่มี = เพิ่มใหม่ลงตาราง) · คืน true = ต้องโหลดใหม่
import { getVendorItems, addBuyItem, removeBuyItem, addBuyNewItem } from '../shared/data.js';
import { staffCode } from '../shared/auth.js';
import { R9_BUY_UI as T } from '../shared/config.js';
import { toast, confirmSheet, pickerSheet, formSheet } from '../shared/ui.js';
import { moneyFine, fillText, escHtml } from '../shared/format.js';
import { buyPickable } from '../shared/calc.js';

const NEW = '__new';

// แผงกรอกรายการใหม่ → บันทึกลงตารางร้าน (kk_vendor_item ของร้านนั้น) + ใส่เป็นรายการประจำของร้าน
async function addNew(shop) {
  const f = await formSheet({
    title: fillText(T.newTitle, { s: shop.label }), okLabel: T.newOk,
    fields: [
      { key: 'name', label: T.newName, placeholder: T.newNamePh },
      { key: 'unit', label: T.newUnit, placeholder: T.newUnitPh },
      { key: 'price', label: T.newPrice, kind: 'number', step: 'any' }
    ]
  });
  if (!f) return false;
  if (!f.name) { toast(T.newNeedName); return false; }
  const price = f.price === '' ? null : Number(f.price);
  try { await addBuyNewItem({ shop: shop.id, name: f.name, unit: f.unit, price, by: staffCode() }); } catch { toast(T.saveError); return false; }
  toast(fillText(T.newSaved, { n: f.name, s: shop.label }));
  return true;
}

// เลือกวัตถุดิบจากตารางร้านเข้าร้าน (ร้านทั่วไป = ของร้านตัวเองเท่านั้น · อื่นๆ = ร้านที่ไม่ได้อยู่ในแท็บ) · ไม่มีให้เลือก = เปิดแผงเพิ่มใหม่เลย
export async function addBuyShopItem(buy, shopId) {
  const shop = buy.shops.find(s => s.id === shopId);
  let list;
  try { list = await getVendorItems(); } catch { toast(T.loadError); return false; }
  const have = new Set(buy.items.filter(i => i.shop === shopId).map(i => i.vi));
  const opts = buyPickable(list, buy.shops, shopId).filter(v => !have.has(v.id)).map(v => ({
    value: v.id,
    label: escHtml([v.name, v.unit, v.price !== null ? `${moneyFine(v.price)} บาท` : '', shop.pick_any ? v.vendor_name : ''].filter(Boolean).join(' · '))
  }));
  const vi = opts.length ? await pickerSheet({ title: `${T.pickTitle} · ${shop.label}`, options: opts, search: T.pickSearch, extra: { value: NEW, label: T.newItem } }) : NEW;
  if (!vi) return false;
  if (vi === NEW) return addNew(shop);
  const sort = Math.max(0, ...buy.items.filter(i => i.shop === shopId).map(i => i.sort || 0)) + 1;
  try { await addBuyItem(shopId, vi, sort); } catch { toast(T.saveError); return false; }
  toast(fillText(T.added, { n: (list.find(v => v.id === vi) || {}).name }));
  return true;
}

// เอารายการออกจากร้าน
export async function removeBuyShopItem(buy, id) {
  const it = buy.items.find(i => i.id === id);
  if (!it || !await confirmSheet({ title: T.removeAsk.title, text: `${escHtml(it.name)} — ${T.removeAsk.text}`, okLabel: T.removeAsk.ok, danger: true })) return false;
  try { await removeBuyItem(id); } catch { toast(T.saveError); return false; }
  toast(fillText(T.removed, { n: it.name }));
  return true;
}
