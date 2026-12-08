/// <reference types="vite/client" />

/** Version aus package.json, beim Build eingesetzt. */
declare const __APP_VERSION__: string;

interface ImportMetaEnv {
  /** Dropbox-App-Key für den Abgleich; leer = Abgleich nicht verfügbar. */
  readonly VITE_DROPBOX_APP_KEY?: string;
}
