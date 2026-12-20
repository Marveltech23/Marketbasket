/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_ANON_KEY: string;
  readonly VITE_MONNIFY_API_KEY?: string;
  readonly VITE_MONNIFY_CONTRACT_CODE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
