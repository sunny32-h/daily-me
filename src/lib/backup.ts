import JSZip from 'jszip'
import { db } from '../db/db'
import { format } from 'date-fns'

/**
 * Backup = 1 file .zip gồm data.json + thư mục photos/.
 * Mọi trường Blob (ảnh, thumbnail, ảnh bìa…) được tách ra thành file trong photos/,
 * trong data.json chỉ để lại {"$file": "photos/…"}.
 */
const FORMAT_VERSION = 1

function extOf(type: string) {
  if (type.includes('png')) return 'png'
  if (type.includes('webp')) return 'webp'
  if (type.includes('heic')) return 'heic'
  return 'jpg'
}

export async function exportZip(): Promise<{ blob: Blob; filename: string }> {
  const zip = new JSZip()
  const photos = zip.folder('photos')!
  const tables: Record<string, unknown[]> = {}
  let n = 0

  const strip = (value: unknown, path: string): unknown => {
    if (value instanceof Blob) {
      const name = `photos/${path}-${++n}.${extOf(value.type)}`
      photos.file(name.slice('photos/'.length), value)
      return { $file: name, $type: value.type }
    }
    if (Array.isArray(value)) return value.map((v, i) => strip(v, `${path}-${i}`))
    if (value && typeof value === 'object') {
      const out: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(value)) out[k] = strip(v, `${path}-${k}`)
      return out
    }
    return value
  }

  for (const table of db.tables) {
    const rows = await table.toArray()
    tables[table.name] = rows.map((r, i) => strip(r, `${table.name}-${i}`))
  }

  zip.file(
    'data.json',
    JSON.stringify({ app: 'daily-me', version: FORMAT_VERSION, exportedAt: new Date().toISOString(), tables }, null, 1),
  )
  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } })
  return { blob, filename: `daily-me-backup-${format(new Date(), 'yyyy-MM-dd-HHmm')}.zip` }
}

export class BackupError extends Error {}

export async function importZip(file: Blob) {
  let zip: JSZip
  try {
    zip = await JSZip.loadAsync(file)
  } catch {
    throw new BackupError('File này không phải file backup .zip của Daily Me nè')
  }
  const dataFile = zip.file('data.json')
  if (!dataFile) throw new BackupError('Trong file zip không có data.json')
  const data = JSON.parse(await dataFile.async('string'))
  if (data?.app !== 'daily-me' || typeof data.tables !== 'object')
    throw new BackupError('File này không phải backup của Daily Me')

  const restore = async (value: unknown): Promise<unknown> => {
    if (Array.isArray(value)) return Promise.all(value.map(restore))
    if (value && typeof value === 'object') {
      const o = value as Record<string, unknown>
      if (typeof o.$file === 'string') {
        const f = zip.file(o.$file)
        if (!f) return undefined
        const buf = await f.async('arraybuffer')
        return new Blob([buf], { type: (o.$type as string) || 'image/jpeg' })
      }
      const out: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(o)) out[k] = await restore(v)
      return out
    }
    return value
  }

  // Giải nén hết trước rồi mới ghi đè, để lỡ file hỏng thì dữ liệu cũ vẫn còn nguyên.
  const restored: Record<string, unknown[]> = {}
  for (const table of db.tables) {
    const rows = data.tables[table.name]
    if (Array.isArray(rows)) restored[table.name] = (await restore(rows)) as unknown[]
  }

  await db.transaction('rw', db.tables, async () => {
    for (const table of db.tables) {
      await table.clear()
      const rows = restored[table.name]
      if (rows?.length) await table.bulkAdd(rows as never[])
    }
  })
}

export async function downloadBlob(blob: Blob, filename: string) {
  // iPhone: ưu tiên bảng Chia sẻ để lưu vào Tệp / iCloud Drive
  const file = new File([blob], filename, { type: 'application/zip' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename })
      return 'shared'
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled'
    }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
  return 'downloaded'
}

export async function storageUsage(): Promise<{ used: number; quota: number; persisted: boolean } | null> {
  if (!navigator.storage?.estimate) return null
  const e = await navigator.storage.estimate()
  const persisted = (await navigator.storage.persisted?.()) ?? false
  return { used: e.usage ?? 0, quota: e.quota ?? 0, persisted }
}

export function fmtBytes(b: number) {
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(0)} KB`
  if (b < 1024 ** 3) return `${(b / 1024 / 1024).toFixed(1)} MB`
  return `${(b / 1024 ** 3).toFixed(2)} GB`
}

export async function wipeAll() {
  await db.delete()
  try {
    localStorage.clear()
  } catch {
    /* không sao */
  }
}
