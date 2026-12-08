/**
 * Đồng bộ dữ liệu máy này ⇄ Supabase.
 * - App vẫn chạy bằng dữ liệu trong máy (nhanh, không cần mạng).
 * - Mỗi lần thêm/sửa/xoá, app ghi lại "món cần gửi" (outbox) rồi gửi lên sau vài giây.
 * - Định kỳ kéo những thay đổi mới từ máy khác về. Trùng nhau thì bản sửa sau cùng thắng.
 * - Ảnh (Blob) được tải lên Storage, trong bảng chỉ lưu đường dẫn.
 */
import { useSyncExternalStore } from 'react'
import type { Session } from '@supabase/supabase-js'
import type { Table, Transaction } from 'dexie'
import { db } from '../db/db'
import { getKey, setKey } from '../lib/ai'
import { cloudReady, sb } from './supabase'

const OUTBOX = 'dm-outbox'
const CURSOR = 'dm-sync-cursor'
const SYNCED_USER = 'dm-sync-user'
const SECRET_PUSHED = 'dm-secret-pushed'
const BUCKET = 'photos'
const BLOB_FIELDS: Record<string, string[]> = { photos: ['blob', 'thumbBlob'], media: ['coverBlob'], bodyEntries: ['photoBlob'] }

/* ---------------- Trạng thái (để hiện trong Cài đặt) ---------------- */
export type SyncState = 'off' | 'signed-out' | 'idle' | 'syncing' | 'error' | 'need-choice'
interface Status {
  state: SyncState
  email?: string
  lastAt?: number
  error?: string
  pending: number
  remoteCount?: number
  recovering?: boolean
}
let status: Status = { state: cloudReady ? 'signed-out' : 'off', pending: 0 }
const subs = new Set<() => void>()
function set(p: Partial<Status>) {
  status = { ...status, ...p }
  subs.forEach((f) => f())
}
export function useSyncStatus(): Status {
  return useSyncExternalStore(
    (cb) => {
      subs.add(cb)
      return () => subs.delete(cb)
    },
    () => status,
  )
}

/* ---------------- Outbox: ghi nhớ món nào vừa đổi ---------------- */
function readOutbox(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(OUTBOX) ?? '[]'))
  } catch {
    return new Set()
  }
}
function writeOutbox(s: Set<string>) {
  localStorage.setItem(OUTBOX, JSON.stringify([...s]))
  set({ pending: s.size })
}
const item = (tbl: string, key: unknown) => `${tbl}|${JSON.stringify(key)}`

let applyingRemote = false
let pushTimer: ReturnType<typeof setTimeout> | undefined

function mark(tbl: string, key: unknown) {
  if (applyingRemote || key === undefined || !cloudReady || !localStorage.getItem(SYNCED_USER)) return
  const s = readOutbox()
  s.add(item(tbl, key))
  writeOutbox(s)
  if (session) {
    clearTimeout(pushTimer)
    pushTimer = setTimeout(() => void syncNow(), 3000)
  }
}

const remoteTx = (t?: Transaction) => applyingRemote || !!(t as unknown as { __remote?: boolean })?.__remote

// Theo dõi mọi bảng
for (const t of db.tables as Table[]) {
  const name = t.name
  t.hook('creating', function (this: { onsuccess?: (k: unknown) => void }, _pk, _obj, trans) {
    if (remoteTx(trans)) return
    this.onsuccess = (k) => mark(name, k)
  })
  t.hook('updating', (_mods, pk, _obj, trans) => {
    if (!remoteTx(trans)) mark(name, pk)
  })
  t.hook('deleting', (pk, _obj, trans) => {
    if (!remoteTx(trans)) mark(name, pk)
  })
}

/* ---------------- Ảnh ---------------- */
interface BlobRef {
  $blob: string
  type: string
  size: number
}
const isRef = (x: unknown): x is BlobRef => !!x && typeof x === 'object' && '$blob' in (x as object)

async function serialize(uid: string, tbl: string, key: string, row: Record<string, unknown>) {
  const out: Record<string, unknown> = { ...row }
  for (const f of BLOB_FIELDS[tbl] ?? []) {
    const b = row[f]
    if (!(b instanceof Blob)) continue
    const path = `${uid}/${tbl}/${encodeURIComponent(key)}/${f}`
    const doneKey = `dm-up|${path}`
    if (localStorage.getItem(doneKey) !== String(b.size)) {
      const { error } = await sb().storage.from(BUCKET).upload(path, b, { upsert: true, contentType: b.type || 'image/jpeg' })
      if (error) throw new Error(`Tải ảnh lên chưa được: ${error.message}`)
      localStorage.setItem(doneKey, String(b.size))
    }
    out[f] = { $blob: path, type: b.type, size: b.size } satisfies BlobRef
  }
  return out
}

async function deserialize(tbl: string, data: Record<string, unknown>, local?: Record<string, unknown>) {
  const out: Record<string, unknown> = { ...data }
  for (const f of BLOB_FIELDS[tbl] ?? []) {
    const ref = data[f]
    if (!isRef(ref)) continue
    const mine = local?.[f]
    if (mine instanceof Blob && mine.size === ref.size) {
      out[f] = mine // ảnh này máy đã có rồi
      continue
    }
    const { data: blob, error } = await sb().storage.from(BUCKET).download(ref.$blob)
    if (error || !blob) throw new Error(`Tải ảnh về chưa được: ${error?.message ?? ''}`)
    out[f] = blob.type ? blob : new Blob([blob], { type: ref.type })
    localStorage.setItem(`dm-up|${ref.$blob}`, String(ref.size))
  }
  return out
}

/* ---------------- Gửi lên ---------------- */
const pushedAt = new Map<string, number>() // bản mình vừa gửi → bỏ qua khi kéo về

async function push(uid: string) {
  const box = readOutbox()
  const list = [...box]
  for (let i = 0; i < list.length; i += 50) {
    const chunk = list.slice(i, i + 50)
    const rows = []
    for (const it of chunk) {
      const cut = it.indexOf('|')
      const tbl = it.slice(0, cut)
      const key = it.slice(cut + 1)
      let table: Table
      try {
        table = db.table(tbl)
      } catch {
        continue
      }
      const row = await table.get(JSON.parse(key))
      if (!row && BLOB_FIELDS[tbl]) {
        const paths = BLOB_FIELDS[tbl].map((f) => `${uid}/${tbl}/${encodeURIComponent(key)}/${f}`)
        await sb().storage.from(BUCKET).remove(paths) // không có thì thôi
        paths.forEach((p) => localStorage.removeItem(`dm-up|${p}`))
      }
      rows.push(
        row
          ? { user_id: uid, tbl, key, data: await serialize(uid, tbl, key, row), deleted: false }
          : { user_id: uid, tbl, key, data: null, deleted: true },
      )
    }
    if (rows.length) {
      const { data, error } = await sb().from('records').upsert(rows, { onConflict: 'user_id,tbl,key' }).select('tbl,key,seq')
      if (error) throw new Error(error.message)
      for (const r of data ?? []) pushedAt.set(`${r.tbl}|${r.key}`, r.seq)
    }
    const now = readOutbox()
    chunk.forEach((c) => now.delete(c))
    writeOutbox(now)
  }

  // Gemini key đi theo tài khoản (chỉ chủ tài khoản đọc được)
  const k = getKey()
  if ((localStorage.getItem(SECRET_PUSHED) ?? '') !== k) {
    const { error } = await sb()
      .from('records')
      .upsert({ user_id: uid, tbl: '_secret', key: 'gemini', data: k ? { k } : null, deleted: !k }, { onConflict: 'user_id,tbl,key' })
    if (error) throw new Error(error.message)
    localStorage.setItem(SECRET_PUSHED, k)
  }
}

/* ---------------- Kéo về ---------------- */
interface Rec {
  tbl: string
  key: string
  data: Record<string, unknown> | null
  deleted: boolean
  seq: number
}

async function pull() {
  let cursor = Number(localStorage.getItem(CURSOR) ?? 0)
  for (let page = 0; page < 100; page++) {
    const { data, error } = await sb()
      .from('records')
      .select('tbl,key,data,deleted,seq')
      .gt('seq', cursor)
      .order('seq', { ascending: true })
      .limit(300)
    if (error) throw new Error(error.message)
    const recs = (data ?? []) as Rec[]
    if (!recs.length) break
    await apply(recs)
    cursor = recs[recs.length - 1].seq
    localStorage.setItem(CURSOR, String(cursor))
    if (recs.length < 300) break
  }
}

async function apply(recs: Rec[]) {
  const pending = readOutbox()
  const ready: { table: Table; rec: Rec; obj?: Record<string, unknown> }[] = []
  for (const rec of recs) {
    const id = `${rec.tbl}|${rec.key}`
    if (pushedAt.get(id) === rec.seq) {
      pushedAt.delete(id)
      continue
    }
    if (rec.tbl === '_secret') {
      const k = (rec.data?.k as string | undefined) ?? ''
      if (k !== getKey()) setKey(k)
      localStorage.setItem(SECRET_PUSHED, k)
      continue
    }
    if (pending.has(id)) continue // máy này đang có bản sửa mới hơn chưa gửi
    let table: Table
    try {
      table = db.table(rec.tbl)
    } catch {
      continue // bảng của phiên bản app mới hơn
    }
    if (rec.deleted || !rec.data) ready.push({ table, rec })
    else {
      const local = await table.get(JSON.parse(rec.key))
      ready.push({ table, rec, obj: await deserialize(rec.tbl, rec.data, local) })
    }
  }
  if (!ready.length) return
  applyingRemote = true
  try {
    await db.transaction('rw', db.tables, async (tx) => {
      ;(tx as unknown as { __remote: boolean }).__remote = true
      for (const { table, rec, obj } of ready) {
        if (obj) await table.put(obj)
        else await table.delete(JSON.parse(rec.key))
      }
    })
  } finally {
    applyingRemote = false
  }
}

/* ---------------- Lần đầu đăng nhập trên máy này ---------------- */
async function localHasData() {
  const counts = await Promise.all([db.dayLogs.count(), db.tasks.count(), db.photos.count(), db.transactions.count(), db.habits.count()])
  return counts.some((n) => n > 0)
}

async function markAllLocal() {
  const s = readOutbox()
  for (const t of db.tables) for (const k of await t.toCollection().primaryKeys()) s.add(item(t.name, k))
  writeOutbox(s)
}

/** Chủ app chọn khi cả máy này và trên mây đều có dữ liệu. */
export async function resolveFirstSync(choice: 'cloud' | 'local') {
  if (!session) return
  const uid = session.user.id
  set({ state: 'syncing' })
  try {
    if (choice === 'cloud') {
      applyingRemote = true
      try {
        await db.transaction('rw', db.tables, async (tx) => {
          ;(tx as unknown as { __remote: boolean }).__remote = true
          for (const t of db.tables) await t.clear()
        })
      } finally {
        applyingRemote = false
      }
      writeOutbox(new Set())
      localStorage.removeItem(CURSOR)
      await pull()
    } else {
      // Xoá dữ liệu cũ trên mây (đánh dấu đã xoá) rồi đẩy toàn bộ máy này lên
      const { error } = await sb().from('records').update({ deleted: true, data: null }).eq('user_id', uid).neq('tbl', '_secret')
      if (error) throw new Error(error.message)
      await markAllLocal()
      await push(uid)
      localStorage.removeItem(CURSOR)
      await pull()
    }
    localStorage.setItem(SYNCED_USER, uid)
    set({ state: 'idle', lastAt: Date.now(), error: undefined })
  } catch (e) {
    set({ state: 'error', error: (e as Error).message })
  }
}

/* ---------------- Vòng đồng bộ ---------------- */
let session: Session | null = null
let running: Promise<void> | null = null

export function syncNow(): Promise<void> {
  if (!session || status.state === 'need-choice') return Promise.resolve()
  if (!navigator.onLine) return Promise.resolve()
  running ??= (async () => {
    const uid = session!.user.id
    set({ state: 'syncing' })
    try {
      if (localStorage.getItem(SYNCED_USER) !== uid) {
        const { count, error } = await sb().from('records').select('key', { count: 'exact', head: true }).eq('deleted', false).neq('tbl', '_secret')
        if (error) throw new Error(error.message)
        const remote = count ?? 0
        const local = await localHasData()
        if (remote > 0 && local) {
          set({ state: 'need-choice', remoteCount: remote })
          return
        }
        localStorage.removeItem(CURSOR)
        if (local) await markAllLocal()
        else writeOutbox(new Set())
        localStorage.setItem(SYNCED_USER, uid)
      }
      await push(uid)
      await pull()
      set({ state: 'idle', lastAt: Date.now(), error: undefined })
    } catch (e) {
      set({ state: 'error', error: (e as Error).message || 'Lỗi mạng' })
    } finally {
      running = null
    }
  })()
  return running
}

let started = false
/** Gọi 1 lần khi mở app. */
export function startSync() {
  if (!cloudReady || started) return
  started = true
  set({ pending: readOutbox().size })
  const client = sb()
  client.auth.onAuthStateChange((ev, s) => {
    if (ev === 'PASSWORD_RECOVERY') set({ recovering: true })
    const was = session?.user.id
    session = s
    if (!s) {
      set({ state: 'signed-out', email: undefined })
      return
    }
    set({ email: s.user.email ?? undefined, state: status.state === 'signed-out' ? 'idle' : status.state })
    if (was !== s.user.id) setTimeout(() => void syncNow(), 0)
    // dọn ?code=… trên thanh địa chỉ sau khi đăng nhập Google
    if (location.search.includes('code=')) history.replaceState(null, '', location.pathname + location.hash)
  })
  setInterval(() => void syncNow(), 60_000)
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && void syncNow())
  window.addEventListener('online', () => void syncNow())
}

/* ---------------- Đăng nhập / đăng xuất ---------------- */
const redirect = () => location.origin + location.pathname

export async function signUpEmail(email: string, password: string): Promise<'confirm' | 'in'> {
  const { data, error } = await sb().auth.signUp({ email, password, options: { emailRedirectTo: redirect() } })
  if (error) throw new Error(viError(error.message))
  return data.session ? 'in' : 'confirm'
}

export async function signInEmail(email: string, password: string) {
  const { error } = await sb().auth.signInWithPassword({ email, password })
  if (error) throw new Error(viError(error.message))
}

export async function resetPassword(email: string) {
  const { error } = await sb().auth.resetPasswordForEmail(email, { redirectTo: redirect() })
  if (error) throw new Error(viError(error.message))
}

export async function setNewPassword(password: string) {
  const { error } = await sb().auth.updateUser({ password })
  if (error) throw new Error(viError(error.message))
  set({ recovering: false })
}

function viError(m: string) {
  if (/invalid login/i.test(m)) return 'Email hoặc mật khẩu chưa đúng'
  if (/not confirmed/i.test(m)) return 'Email chưa xác nhận, mở email bấm link xác nhận trước nha'
  if (/already registered/i.test(m)) return 'Email này có tài khoản rồi, bấm Đăng nhập nha'
  if (/at least 6|password should/i.test(m)) return 'Mật khẩu cần ít nhất 6 ký tự'
  if (/rate limit|too many/i.test(m)) return 'Gửi email nhiều quá, đợi chút rồi thử lại nha'
  return m
}

export async function signInGoogle() {
  const { error } = await sb().auth.signInWithOAuth({ provider: 'google', options: { redirectTo: redirect() } })
  if (error) throw new Error(error.message)
}

export async function signOut() {
  await syncNow().catch(() => {})
  await sb().auth.signOut()
  localStorage.removeItem(SYNCED_USER)
  localStorage.removeItem(CURSOR)
  localStorage.removeItem(SECRET_PUSHED)
  writeOutbox(new Set())
}
