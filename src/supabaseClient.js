import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://aermqrtwvmiijthwvrsb.supabase.co'
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_42al2aifb1LfInaKhvhbsg_ywEkQ7a7'

export const supabase = createClient(supabaseUrl, supabaseAnonKey)
