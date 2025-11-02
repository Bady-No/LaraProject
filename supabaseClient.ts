// import { createClient } from '@supabase/supabase-js'

// // نقرأ القيم من ملف .env.local
// const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string
// const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string

// // نُنشئ اتصال مع قاعدة البيانات
// export const supabase = createClient(supabaseUrl, supabaseAnonKey)


import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_KEY;

if (!supabaseUrl || !supabaseKey) {
    throw new Error('Supabase URL and Key are required. Check your .env.local file.');
}

export const supabase = createClient(supabaseUrl, supabaseKey);


