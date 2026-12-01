/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "mock" интерфейсті синтетикалық деректерге ауыстырады (тек MOCK). Басқа мәнде нақты API қолданылады. */
  readonly VITE_API_MODE?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
