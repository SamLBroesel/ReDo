/**
 * Ende-zu-Ende-Prüfung des Produktionsbuilds in einem echten Chrome:
 * GitHub-Pages-Unterpfad, Service Worker, Offline-Neustart, Persistenz,
 * Rückgängig, Vorschau-Einstellung, Export/Import und App-Update.
 *
 * Voraussetzung: `npm run build` und ein installiertes Google Chrome.
 * Aufruf: npm run check:offline  (optional: Screenshot-Ordner als Argument)
 */
import { cp, mkdtemp, readFile, rm, writeFile, appendFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { chromium } from 'playwright-core';

const BASE_PATH = '/ReDo/';
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
  '.json': 'application/json',
};

const root = await mkdtemp(join(tmpdir(), 'redo-dist-'));
const shots = process.argv[2] ?? join(tmpdir(), 'redo-screenshots');
await mkdir(shots, { recursive: true });
await cp('dist', root, { recursive: true });

function startServer() {
  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (!url.pathname.startsWith(BASE_PATH)) {
      res.writeHead(404).end('Nicht gefunden');
      return;
    }
    let path = url.pathname.slice(BASE_PATH.length) || 'index.html';
    if (path.endsWith('/')) path += 'index.html';
    const file = normalize(join(root, decodeURIComponent(path)));
    if (!file.startsWith(root)) {
      res.writeHead(403).end();
      return;
    }
    try {
      const body = await readFile(file);
      res.writeHead(200, {
        'Content-Type': MIME[extname(file)] ?? 'application/octet-stream',
        'Cache-Control': 'no-cache',
      });
      res.end(body);
    } catch {
      res.writeHead(404).end('Nicht gefunden');
    }
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve(server)));
}

let port = 0;
let server = await startServer();
port = server.address().port;
const origin = `http://127.0.0.1:${port}`;
const appUrl = `${origin}${BASE_PATH}`;

const results = [];
function check(condition, label) {
  results.push({ ok: Boolean(condition), label });
  console.log(`${condition ? '✔' : '✘'} ${label}`);
}

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'de-DE',
  acceptDownloads: true,
});
const page = await context.newPage();
const pageErrors = [];
page.on('pageerror', (error) => pageErrors.push(error.message));

const go = async (hash) => {
  await page.evaluate((h) => (window.location.hash = h), hash);
  await page.waitForTimeout(150);
};

try {
  // ---------- erster Online-Aufruf unter dem Unterpfad ----------
  await page.goto(appUrl);
  await page.getByRole('heading', { name: 'Heute' }).waitFor();
  await page.waitForFunction(() => navigator.serviceWorker?.controller !== null, null, {
    timeout: 15000,
  });
  check(true, 'App lädt unter /ReDo/ und Service Worker kontrolliert die Seite');
  const manifest = await page.evaluate(async () => {
    const link = document.querySelector('link[rel=manifest]');
    return (await fetch(link.href)).json();
  });
  check(
    manifest.name === 'ReDo' && manifest.start_url === './' && !('id' in manifest),
    'Manifest: Name ReDo, relative start_url, App-ID aus dem Unterpfad (keine id)',
  );
  await page.screenshot({ path: join(shots, '01-leer.png') });

  // ---------- Budget festlegen ----------
  await go('#/einstellungen');
  for (const day of [
    'Montag',
    'Dienstag',
    'Mittwoch',
    'Donnerstag',
    'Freitag',
    'Samstag',
    'Sonntag',
  ]) {
    await page.getByLabel(day, { exact: true }).fill('60');
  }
  await page.getByRole('button', { name: 'Wochenprofil speichern' }).click();
  await page.getByText('Wochenprofil gespeichert.').waitFor();

  // ---------- Aufgaben anlegen ----------
  async function addTask(name, minutes, { once = false, noBudget = false, area = null } = {}) {
    await go('#/aufgaben/neu');
    const dialog = page.getByRole('dialog', { name: 'Aufgabe hinzufügen' });
    await dialog.getByLabel('Name', { exact: true }).fill(name);
    await dialog.getByLabel('Geschätzte Dauer (Minuten)').fill(String(minutes));
    if (area) {
      await dialog.getByLabel('Bereich (optional)').selectOption({ label: '+ Neuer Bereich …' });
      await dialog.getByLabel('Name des neuen Bereichs').fill(area);
    }
    if (once) await dialog.getByText('Keine', { exact: true }).click();
    if (noBudget) {
      await dialog.getByRole('switch', { name: /Zählt zum Tagesbudget/ }).uncheck({ force: true });
    }
    await dialog.getByRole('button', { name: 'Speichern' }).click();
    await dialog.waitFor({ state: 'hidden' });
  }
  await addTask('Staub wischen Bad', 20, { area: 'Bad' });
  await addTask('Fenster putzen', 50);
  await addTask('Versicherung prüfen', 15, { once: true, noBudget: true });

  await go('#/heute');
  const checkBad = page.getByRole('button', { name: '„Staub wischen Bad“ erledigen' });
  await checkBad.waitFor();
  check(
    await page.getByText('Einmalige Aufgaben – zusätzlich').isVisible(),
    'Einmalige Aufgabe zusätzlich zum Budget sichtbar',
  );
  check(
    await page.getByText('Weitere fällige Aufgaben').isVisible(),
    'Nicht passende Aufgabe unter „Weitere fällige Aufgaben“',
  );
  await page.screenshot({ path: join(shots, '02-heute.png'), fullPage: true });

  // ---------- Erledigen und Rückgängig ----------
  await checkBad.click();
  await page.getByRole('button', { name: 'Rückgängig' }).waitFor();
  check(
    await page.locator('.budget-tile').getByText('20 Min.').first().isVisible(),
    'Erledigung verbraucht 20 Min. Budget',
  );
  await page.screenshot({ path: join(shots, '03-erledigt.png'), fullPage: true });
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await checkBad.waitFor();
  check(await checkBad.isVisible(), 'Rückgängig stellt die Aufgabe wieder her');
  await checkBad.click();
  await page.getByRole('button', { name: 'Rückgängig' }).waitFor();

  // ---------- Vorschau-Einstellung ändern ----------
  await go('#/vorschau');
  const toggle = page.getByRole('switch', { name: /Erledigung für die Vorschau annehmen/ });
  check(await toggle.isChecked(), 'Erledigungsannahme ist standardmäßig an');
  await toggle.click({ force: true });
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(shots, '04-vorschau.png'), fullPage: true });

  // ---------- Offline-Neustart ----------
  await new Promise((resolve) => server.close(resolve));
  await context.setOffline(true);
  await page.reload();
  await page.getByRole('heading', { name: 'Vorschau' }).waitFor({ timeout: 10000 });
  check(true, 'Offline-Neustart ohne Server: App-Hülle wird aus dem Cache geladen');
  const toggleAfter = page.getByRole('switch', { name: /Erledigung für die Vorschau annehmen/ });
  check(
    !(await toggleAfter.isChecked()),
    'Ausgeschaltete Erledigungsannahme bleibt nach Neustart offline erhalten',
  );

  await go('#/heute');
  // 50 Min. passen nach 20 verbrauchten Minuten nicht mehr in 40 freie Minuten.
  await page.getByText('Weitere fällige Aufgaben').click();
  await page.screenshot({ path: join(shots, '04b-weitere.png'), fullPage: true });
  check(
    await page.getByRole('button', { name: '„Fenster putzen“ erledigen' }).isVisible(),
    'Aufgaben sind nach Offline-Neustart vorhanden (50 Min. unter „Weitere fällige Aufgaben“)',
  );
  await page.getByRole('button', { name: '„Fenster putzen“ heute vorziehen' }).click();
  await page.getByText('vorgezogen', { exact: true }).waitFor();
  await page.reload();
  await page.getByText('vorgezogen', { exact: true }).waitFor({ timeout: 10000 });
  check(
    await page.getByRole('button', { name: '„Fenster putzen“ nicht mehr vorziehen' }).isVisible(),
    'Vorgezogene Aufgabe steht im Zeitbudget und bleibt nach Neustart vorgezogen',
  );
  await page.screenshot({ path: join(shots, '04c-vorgezogen.png'), fullPage: true });
  await addTask('Offline angelegt', 5, { once: true });
  await page.reload();
  await go('#/aufgaben');
  check(
    await page.getByText('Offline angelegt').isVisible(),
    'Offline angelegte Aufgabe übersteht Neustart',
  );
  check(
    (await page.getByText('Einmalig · außerhalb des Zeitbudgets').count()) === 1,
    'Budget-Option einmaliger Aufgaben: Standard zählt, abgewählte als „außerhalb“ markiert',
  );
  await go('#/statistik');
  check(
    (await page.locator('.chart__bar').count()) >= 1 &&
      (await page.getByText(/^1 Aufgabe · 20 Min./).isVisible()),
    'Statistik zeigt die echte Erledigung als Balken',
  );
  await page.screenshot({ path: join(shots, '05-statistik.png'), fullPage: true });

  // ---------- Arbeitspaket (offline) ----------
  await go('#/aufgaben');
  await page.getByRole('button', { name: 'Arbeitspaket', exact: true }).click();
  const packageDialog = page.getByRole('dialog', { name: 'Arbeitspaket anlegen' });
  await packageDialog.getByLabel('Name des Arbeitspakets').fill('Fensterpaket');
  await packageDialog.getByText('Keine', { exact: true }).click();
  // Einmalige Pakete zählen standardmäßig zum Budget; hier bewusst „zusätzlich“.
  const packageBudget = packageDialog.getByRole('switch', { name: /Zählt zum Tagesbudget/ });
  check(await packageBudget.isChecked(), 'Einmaliges Paket zählt standardmäßig zum Budget');
  await packageBudget.uncheck();
  await packageDialog.getByRole('button', { name: 'Speichern und Aufgaben hinzufügen' }).click();
  // Das Paketfenster bleibt offen; Aufgaben werden nacheinander darin hinzugefügt.
  const openPackage = page.getByRole('dialog', { name: 'Aufgaben zum Arbeitspaket hinzufügen' });
  for (const member of ['Fensterbrett abwischen', 'Rahmen putzen']) {
    await openPackage.getByRole('button', { name: 'Aufgabe hinzufügen', exact: true }).click();
    const memberDialog = page.getByRole('dialog', { name: 'Aufgabe hinzufügen', exact: true });
    await memberDialog.getByLabel('Name', { exact: true }).fill(member);
    await memberDialog.getByLabel('Geschätzte Dauer (Minuten)').fill('5');
    await memberDialog.getByRole('button', { name: 'Speichern' }).click();
    await memberDialog.waitFor({ state: 'hidden' });
  }
  check(
    (await openPackage.getByText('2 Aufgaben · 10 Min.').isVisible()) &&
      (await openPackage.getByText('Rahmen putzen').isVisible()),
    'Paketfenster bleibt offen und listet die hinzugefügten Aufgaben',
  );
  await openPackage.getByRole('button', { name: 'Fertig' }).click();
  await openPackage.waitFor({ state: 'hidden' });
  await go('#/heute');
  const checkFrame = page.getByRole('button', { name: '„Rahmen putzen“ erledigen' });
  await checkFrame.waitFor();
  check(
    (await page.getByText('Fensterpaket').isVisible()) &&
      (await page.getByRole('button', { name: '„Fensterbrett abwischen“ erledigen' }).isVisible()),
    'Arbeitspaket erscheint gemeinsam mit seinen Aufgaben',
  );
  await page.screenshot({ path: join(shots, '05b-paket.png'), fullPage: true });
  await checkFrame.click();
  await page.getByRole('button', { name: 'Rückgängig' }).waitFor();
  check(
    !(await checkFrame.isVisible()) &&
      (await page.getByRole('button', { name: '„Fensterbrett abwischen“ erledigen' }).isVisible()),
    'Paketaufgabe einzeln abhakbar, übrige Aufgabe bleibt offen',
  );

  // ---------- Wegklicken und Stapeln (offline) ----------
  await page
    .getByRole('button', { name: '„Fensterbrett abwischen“ wegklicken (nicht nötig)' })
    .click();
  await page.getByText('„Fensterbrett abwischen“ entfällt').waitFor();
  check(
    !(await page.getByRole('button', { name: '„Fensterbrett abwischen“ erledigen' }).isVisible()),
    'Wegklicken entfernt die Aufgabe ohne Erledigung',
  );
  await go('#/aufgaben/neu');
  const stackDialog = page.getByRole('dialog', { name: 'Aufgabe hinzufügen' });
  await stackDialog.getByLabel('Name', { exact: true }).fill('Wäsche waschen');
  await stackDialog.getByLabel('Geschätzte Dauer (Minuten)').fill('5');
  await stackDialog
    .getByRole('switch', { name: /Verpasste Wiederholungen stapeln/ })
    .check({ force: true });
  await stackDialog.getByLabel('Höchstens gleichzeitig offen (optional)').fill('3');
  await stackDialog.getByRole('button', { name: 'Speichern' }).click();
  await stackDialog.waitFor({ state: 'hidden' });
  await go('#/aufgaben');
  check(
    await page.getByText('stapelt (höchstens 3×)').isVisible(),
    'Stapel-Option wird gespeichert und angezeigt',
  );

  // ---------- Export (offline) ----------
  await go('#/einstellungen');
  // Je nach Build mit oder ohne VITE_DROPBOX_APP_KEY (z. B. aus .env.local).
  const withKey = await page.getByRole('button', { name: 'Mit Dropbox verbinden' }).isVisible();
  check(
    (await page.getByRole('heading', { name: 'Dropbox-Abgleich' }).isVisible()) &&
      (withKey || (await page.getByText('kein Dropbox-Zugang hinterlegt').isVisible())),
    withKey
      ? 'Mit App-Key: „Mit Dropbox verbinden“ wird angeboten'
      : 'Ohne App-Key: Dropbox-Abgleich als nicht verfügbar erklärt, App bleibt lokal nutzbar',
  );
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Sicherung exportieren' }).click(),
  ]);
  const exportPath = join(root, 'export.json');
  await download.saveAs(exportPath);
  const exported = JSON.parse(await readFile(exportPath, 'utf8'));
  check(
    exported.format === 'redo-backup' &&
      exported.data.tasks.length === 7 &&
      exported.data.packages.length === 1 &&
      exported.data.completions.length === 3 &&
      exported.data.completions.filter((completion) => completion.skipped).length === 1,
    'Export enthält Aufgaben und echten Verlauf (offline)',
  );

  // ---------- Import ungültig ----------
  const invalidPath = join(root, 'kaputt.json');
  await writeFile(invalidPath, '{"format":"redo-backup","formatVersion":1,"data":{"tasks":[{}]}}');
  await page.locator('input[type=file]').setInputFiles(invalidPath);
  await page.getByText('Die Datei wurde nicht importiert.').waitFor();
  check(true, 'Ungültige Datei wird abgelehnt');

  // ---------- Import gültig: anderer Bestand ----------
  const modified = structuredClone(exported);
  modified.data.tasks = modified.data.tasks.filter((task) => task.name !== 'Fenster putzen');
  const validPath = join(root, 'gueltig.json');
  await writeFile(validPath, JSON.stringify(modified));
  await page.locator('input[type=file]').setInputFiles(validPath);
  const confirm = page.getByRole('dialog', { name: 'Daten ersetzen?' });
  await confirm.waitFor();
  await page.screenshot({ path: join(shots, '06-import.png') });
  await confirm.getByRole('button', { name: 'Ersetzen' }).click();
  await page.getByText('Sicherung wiederhergestellt.').waitFor();
  await page.reload();
  await go('#/aufgaben');
  check(
    !(await page.getByText('Fenster putzen').isVisible()) &&
      (await page.getByText('Offline angelegt').isVisible()),
    'Import ersetzt den Bestand vollständig (nach Neustart geprüft)',
  );

  // ---------- App-Update ----------
  await context.setOffline(false);
  server = await startServer();
  await appendFile(join(root, 'sw.js'), '\n// Update-Test\n');
  await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.update());
  const banner = page.getByRole('button', { name: 'Aktualisieren' });
  await banner.waitFor({ timeout: 15000 });
  check(true, 'Neue App-Version wird erkannt und angeboten');
  await Promise.all([page.waitForEvent('load'), banner.click()]);
  await go('#/aufgaben');
  await page.getByRole('heading', { name: 'Aufgaben', exact: true }).waitFor();
  check(
    await page.getByText('Offline angelegt').isVisible(),
    'Nutzerdaten bleiben nach App-Update erhalten',
  );

  check(pageErrors.length === 0, `Keine JavaScript-Fehler (${pageErrors.join(' | ') || 'keine'})`);
} catch (error) {
  check(false, `Abbruch: ${error.message}`);
  await page.screenshot({ path: join(shots, 'fehler.png'), fullPage: true }).catch(() => {});
} finally {
  await browser.close();
  server.close();
  await rm(root, { recursive: true, force: true });
}

const failed = results.filter((result) => !result.ok);
console.log(
  `\n${results.length - failed.length}/${results.length} Prüfungen bestanden. Screenshots: ${shots}`,
);
process.exit(failed.length === 0 ? 0 : 1);
