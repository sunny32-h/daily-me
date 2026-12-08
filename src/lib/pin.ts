/**
 * Mã PIN 4 số chỉ là "khoá cửa" nhẹ để người khác cầm máy không mở được nhật ký.
 * Lưu dạng băm (kèm muối), không lưu số gốc.
 */
function randomSalt(): string {
  const a = new Uint8Array(12)
  crypto.getRandomValues(a)
  return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('')
}

async function hash(pin: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${pin}`)
  if (crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', data)
    return 'sha256:' + Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('')
  }
  // Trang không chạy HTTPS (ví dụ thử qua Wi-Fi nhà) thì không có crypto.subtle.
  let h = 0x811c9dc5
  for (let round = 0; round < 1000; round++)
    for (const b of data) {
      h ^= b + round
      h = Math.imul(h, 0x01000193) >>> 0
    }
  return 'fnv:' + h.toString(16)
}

export async function makePin(pin: string): Promise<{ pinHash: string; pinSalt: string }> {
  const pinSalt = randomSalt()
  return { pinHash: await hash(pin, pinSalt), pinSalt }
}

export async function checkPin(pin: string, pinHash: string, pinSalt: string): Promise<boolean> {
  return (await hash(pin, pinSalt)) === pinHash
}
