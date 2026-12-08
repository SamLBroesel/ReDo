import type { AppData } from '../domain/types';
import { backupFileName, createBackup, serializeBackup } from '../storage/backup';

/** Lädt den aktuellen Stand als Sicherungsdatei herunter. */
export function downloadBackup(data: AppData, today: string): void {
  const text = serializeBackup(createBackup(data, new Date().toISOString()));
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = backupFileName(today);
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
