/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Çevrimiçi sunucu (Cloudflare Worker) adresi; boşsa Çevrimiçi menüsü yapılandırma uyarısı verir. */
  readonly VITE_API_URL?: string;
}
