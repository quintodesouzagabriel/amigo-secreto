import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://aermqrtwvmiijthwvrsb.supabase.co'
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFlcm1xcnR3dm1paWp0aHd2cnNiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY0NTg2MjcsImV4cCI6MjExMjAzNDYyN30.ZKJkQ9ekimTwCcVbS0bFZC08NAkin7PqF4pkNdS_Sus'

export const supabase = createClient(supabaseUrl, supabaseAnonKey)
