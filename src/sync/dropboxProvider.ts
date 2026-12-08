import { DropboxError, type DropboxClient } from '../dropbox/api';
import { DropboxAuthError } from '../dropbox/auth';
import { SyncError, type RemoteFile, type SyncProvider } from './engine';

/** Eine Datei im App-Ordner der Dropbox (`Apps/ReDo/daten.json`). */
export const dropboxDataPath = '/daten.json';

/**
 * SyncProvider über die Dropbox-API: Lesen per Download, Schreiben mit Modus
 * `add` (Datei darf noch nicht existieren) bzw. `update` mit Revision.
 */
export class DropboxProvider implements SyncProvider {
  constructor(
    private readonly client: DropboxClient,
    private readonly path = dropboxDataPath,
  ) {}

  async read(): Promise<RemoteFile | null> {
    try {
      const { content, metadata } = await this.client.download(this.path);
      const rev = metadata?.rev ?? (await this.client.getMetadata(this.path)).rev;
      if (!rev) throw new SyncError('other', 'Die Dropbox lieferte keine Revision.');
      return { text: content, rev };
    } catch (error) {
      if (error instanceof DropboxError && error.kind === 'not-found') return null;
      throw toSyncError(error);
    }
  }

  async write(text: string, expectedRev: string | null): Promise<string> {
    try {
      const metadata = await this.client.upload(
        this.path,
        text,
        expectedRev === null ? { '.tag': 'add' } : { '.tag': 'update', update: expectedRev },
      );
      if (!metadata.rev) throw new SyncError('other', 'Die Dropbox lieferte keine Revision.');
      return metadata.rev;
    } catch (error) {
      throw toSyncError(error);
    }
  }
}

export function toSyncError(error: unknown): SyncError {
  if (error instanceof SyncError) return error;
  if (error instanceof DropboxAuthError) {
    if (error.code === 'network') return new SyncError('network', 'Keine Verbindung zur Dropbox.');
    return new SyncError('auth', 'Die Dropbox-Anmeldung ist abgelaufen. Bitte neu verbinden.');
  }
  if (error instanceof DropboxError) {
    switch (error.kind) {
      case 'conflict':
        return new SyncError('conflict', 'Die Datei wurde zwischenzeitlich geändert.');
      case 'auth':
        return new SyncError('auth', 'Die Dropbox-Anmeldung ist abgelaufen. Bitte neu verbinden.');
      case 'rate-limit':
        return new SyncError(
          'rate-limit',
          'Die Dropbox bittet um eine kurze Pause.',
          error.retryAfterSeconds,
        );
      case 'server':
        return new SyncError('server', 'Die Dropbox ist gerade nicht erreichbar.');
      case 'network':
        return new SyncError('network', 'Keine Verbindung zur Dropbox.');
      default:
        return new SyncError('other', `Dropbox-Fehler: ${error.summary}`);
    }
  }
  if (error instanceof TypeError) return new SyncError('network', 'Keine Verbindung zur Dropbox.');
  return new SyncError('other', error instanceof Error ? error.message : 'Unbekannter Fehler.');
}
