import { useEffect, useState } from 'react'

/**
 * Thu nhỏ ảnh để tiết kiệm bộ nhớ máy: ảnh chính tối đa 1600px, thumbnail 420px.
 * Ảnh HEIC từ iPhone: Safari tự đọc được qua <img>, nên vẽ lại lên canvas là ra JPEG.
 */
export async function loadImage(file: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.decoding = 'async'
    img.src = url
    await img.decode()
    return img
  } finally {
    // trì hoãn để Safari vẽ xong rồi mới thu hồi
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
}

export async function resizeTo(img: HTMLImageElement, max: number, quality: number): Promise<Blob> {
  const w0 = img.naturalWidth
  const h0 = img.naturalHeight
  const scale = Math.min(1, max / Math.max(w0, h0))
  const w = Math.round(w0 * scale)
  const h = Math.round(h0 * scale)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(img, 0, 0, w, h)
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob'))), 'image/jpeg', quality),
  )
}

export async function makePhotoBlobs(file: Blob): Promise<{ blob: Blob; thumbBlob: Blob }> {
  const img = await loadImage(file)
  const [blob, thumbBlob] = await Promise.all([resizeTo(img, 1600, 0.85), resizeTo(img, 420, 0.75)])
  return { blob, thumbBlob }
}

/** Vị trí hiện tại — chỉ hỏi khi người dùng bật "Lưu chỗ này". */
export function getPosition(): Promise<{ lat: number; lng: number } | null> {
  if (!('geolocation' in navigator)) return Promise.resolve(null)
  return new Promise((resolve) =>
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 5 * 60 * 1000 },
    ),
  )
}

/** URL tạm cho 1 Blob, tự thu hồi khi không dùng nữa. */
export function useObjectUrl(blob?: Blob | null): string | undefined {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!blob) {
      setUrl(undefined)
      return
    }
    const u = URL.createObjectURL(blob)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [blob])
  return url
}

/** Thu nhỏ ảnh rồi đổi sang base64 để gửi Bông AI xem (nhẹ, nhanh). */
export async function blobToInline(blob: Blob, max = 900): Promise<{ mime: string; data: string }> {
  const small = await resizeTo(await loadImage(blob), max, 0.8)
  const buf = new Uint8Array(await small.arrayBuffer())
  let bin = ''
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000))
  return { mime: 'image/jpeg', data: btoa(bin) }
}
