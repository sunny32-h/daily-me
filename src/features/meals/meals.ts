/** Nhật ký ăn uống: Bông AI đoán món + calo ước lượng từ ảnh / tên món. */
import { db } from '../../db/db'
import { ask, hasKeyNow, parseJson } from '../../lib/ai'
import { blobToInline } from '../../lib/image'

export interface Guess {
  items?: string
  kcal?: number
  note?: string
}

export async function guessMeal(items: string, photo?: Blob): Promise<Guess | null> {
  if (!hasKeyNow() || !navigator.onLine) return null
  const sys = `Em là trợ lý dinh dưỡng của app nhật ký Daily Me (người dùng ở Việt Nam).
Nhìn ảnh (nếu có) và tên món người dùng ghi, đoán các món + ước lượng tổng calo cho phần ăn đó (khẩu phần bình thường của người Việt nếu không thấy rõ).
- "items": tên các món, ngắn gọn tiếng Việt (giữ đúng tên người dùng ghi nếu có, bổ sung món thấy trong ảnh).
- "kcal": một số nguyên, tổng calo ước lượng.
- "note": 1 câu ngắn, trung tính, kiểu "khoảng 1 tô phở bò ~450 kcal, cà phê sữa ~120 kcal". Không chê, không khuyên ăn kiêng/giảm cân.
Không phải đồ ăn/uống thì kcal = 0.
Chỉ trả về JSON: {"items":"...","kcal":0,"note":"..."}`
  const images = photo ? [await blobToInline(photo, 800)] : undefined
  const j = parseJson<Guess>(await ask(sys, [{ role: 'user', text: items.trim() || '(không ghi tên món, nhìn ảnh giúp)', images }], { json: true, temperature: 0.2 }))
  if (!j) return null
  const kcal = typeof j.kcal === 'number' && isFinite(j.kcal) && j.kcal > 0 && j.kcal < 6000 ? Math.round(j.kcal) : undefined
  return { items: typeof j.items === 'string' ? j.items.trim().slice(0, 200) : undefined, kcal, note: typeof j.note === 'string' ? j.note.slice(0, 200) : undefined }
}

/** Ước calo cho 1 bữa đã lưu rồi cập nhật lại. */
export async function estimateMeal(id: number): Promise<boolean> {
  const m = await db.meals.get(id)
  if (!m) return false
  const g = await guessMeal(m.items, m.photoBlob)
  if (!g) return false
  await db.meals.update(id, { items: m.items.trim() || g.items || 'Bữa ăn', kcal: g.kcal, kcalNote: g.note })
  return true
}

// TẠM để kiểm tra AI đọc ảnh trên bản thật (không ghi dữ liệu) — sẽ gỡ sau khi thử
;(window as unknown as { __dmGuessMeal: typeof guessMeal }).__dmGuessMeal = guessMeal
