/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "mock" switches the UI to synthetic data (MOCK ONLY). Anything else uses the real API. */
  readonly VITE_API_MODE?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
