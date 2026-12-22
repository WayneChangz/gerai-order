import type { Api } from './types';
import { demoApi } from './demoApi';
import { supabaseApi } from './supabaseApi';
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined, anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
export const single = !!import.meta.env.VITE_SINGLE;
const demo = single || !url || !anon ? demoApi() : null;
export const api: Api = demo ?? supabaseApi(url!, anon!);
export const resetDemo = () => demo?.reset();
