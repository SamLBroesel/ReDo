/** Schlüssel für Browser-Speicher der Dropbox-Anbindung (getrennt von den ReDo-Daten in IndexedDB). */
export const storageKeys = {
  /** Refresh-Token und Konto-ID (localStorage). */
  dropboxAuth: 'redo.dropbox.auth',
} as const;

export const sessionKeys = {
  /** PKCE-Verifier und State während der Anmeldung (sessionStorage). */
  dropboxPending: 'redo.dropbox.pending',
  /** Rückgabe von Dropbox (Code/State), bis die App sie verarbeitet. */
  dropboxRedirect: 'redo.dropbox.redirect',
  /** Seite, auf die nach der Anmeldung zurückgekehrt wird. */
  dropboxReturn: 'redo.dropbox.return',
} as const;
