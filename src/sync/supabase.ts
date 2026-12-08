/** Kết nối Supabase. Địa chỉ + khoá công khai lấy từ biến môi trường lúc build (GitHub Secrets), không nằm trong code. */
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const URL = import.meta.env.VITE_SUPABASE_URL as string | undefined
const KEY = import.meta.env.VITE_SUPABASE_KEY as string | undefined

export const cloudReady = !!(URL && KEY)

let client: SupabaseClient | null = null
export function sb(): SupabaseClient {
  if (!cloudReady) throw new Error('Chưa cấu hình Supabase')
  client ??= createClient(URL!, KEY!, {
    auth: {
      // pkce: mã đăng nhập trả về qua ?code=… nên không đụng tới #/… của app
      flowType: 'pkce',
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: 'dm-auth',
    },
  })
  return client
}
