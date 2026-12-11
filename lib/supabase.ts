'use client';
import {createBrowserClient} from '@supabase/ssr';
import type {SupabaseClient} from '@supabase/supabase-js';
let browserClient:SupabaseClient|null=null;
export function getSupabase():SupabaseClient {
  if(!browserClient){
    const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if(!url||!key)throw new Error('Supabase project settings are missing. See README.md');
    browserClient=createBrowserClient(url,key,{auth:{experimental:{passkey:true}}});
  }
  return browserClient;
}
