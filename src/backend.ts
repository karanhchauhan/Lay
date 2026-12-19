import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import { authConfiguration } from './runtimeConfig';
import { sessionStorage } from './sessionStorage';

const config = authConfiguration(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
export const backend = config ? createClient(config.url, config.key, {
  auth: { storage: sessionStorage, persistSession: true, autoRefreshToken: false, detectSessionInUrl: false, flowType: 'pkce' },
  global: { fetch: async (input, init) => {
    const controller = new AbortController();
    const abort = () => controller.abort(); const upstream = init?.signal;
    if (upstream?.aborted) abort(); else upstream?.addEventListener('abort', abort, { once: true });
    const timer = setTimeout(abort, 15_000);
    try { return await fetch(input, { ...init, signal: controller.signal }); }
    finally { clearTimeout(timer); upstream?.removeEventListener('abort', abort); }
  } },
}) : null;
