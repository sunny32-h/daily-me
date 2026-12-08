import { db } from '../db/db'

/** Xoá toàn bộ dữ liệu trên máy này (dữ liệu trên mây vẫn còn). */
export async function wipeAll() {
  await db.delete()
  try {
    localStorage.clear()
  } catch {
    /* không sao */
  }
}
