/**
 * MDStudio — Markdown Export Workbench (VS Code extension)
 *
 * Export the active Markdown file to PDF (Free), DOCX or EPUB (Pro) —
 * entirely locally, with no upload. Pro is a one-time buyout verified
 * against the shared LxStudio license Worker.
 *
 * Only network call in the whole extension: POST /verify when activating a
 * Pro license key. Nothing is sent anywhere else; remote images referenced
 * by a Markdown document are never downloaded (they become placeholders).
 *
 * Pro buyout link carries the real Paddle priceId (built 2026-12-07, $9.00
 * one-time buyout); see lib/license.js and package.json "mdstudio.buyoutLink".
 */

const vscode = require('vscode');
const path = require('path');
const { verifyLicense, isPro, savePro, readConfig } = require('./lib/license');
const { exportFile } = require('./lib/exportCore');

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

function config() {
  const c = vscode.workspace.getConfiguration('mdstudio');
  return readConfig((k, d) => {
    const v = c.get(k);
    return (v === undefined || v === null || v === '') ? d : v;
  });
}

// ---------------------------------------------------------------------------
// Pro gating
// ---------------------------------------------------------------------------

async function requirePro(context) {
  if (isPro(context)) return true;
  const choice = await vscode.window.showInformationMessage(
    'MDStudio: DOCX and EPUB export require Pro ($9 one-time buyout).',
    { modal: false }, 'Upgrade to Pro', 'Activate License'
  );
  if (choice === 'Upgrade to Pro') {
    await vscode.env.openExternal(vscode.Uri.parse(config().buyoutLink));
  } else if (choice === 'Activate License') {
    await vscode.commands.executeCommand('mdstudio.activatePro');
  }
  return isPro(context);
}

// ---------------------------------------------------------------------------
// Export runner
// ---------------------------------------------------------------------------

function activeMarkdownDoc() {
  const ed = vscode.window.activeTextEditor;
  if (!ed) return null;
  if (ed.document.languageId !== 'markdown' && !/\.(md|markdown|mdown)$/i.test(ed.document.fileName)) return null;
  return ed.document;
}

function outDirFor(doc, cfg) {
  if (cfg.outputFolder) return cfg.outputFolder;
  return path.dirname(doc.fileName);
}

// ---------------------------------------------------------------------------
// Activation
// ---------------------------------------------------------------------------

async function activate(context) {
  const cfg = config();

  // ── Export PDF (Free) ──────────────────────────────────────────────────
  context.subscriptions.push(vscode.commands.registerCommand('mdstudio.exportPdf', async () => runExport(context, 'pdf')));

  // ── Export DOCX (Pro) ──────────────────────────────────────────────────
  context.subscriptions.push(vscode.commands.registerCommand('mdstudio.exportDocx', async () => runExport(context, 'docx')));

  // ── Export EPUB (Pro) ──────────────────────────────────────────────────
  context.subscriptions.push(vscode.commands.registerCommand('mdstudio.exportEpub', async () => runExport(context, 'epub')));

  // ── Upgrade to Pro ─────────────────────────────────────────────────────
  context.subscriptions.push(vscode.commands.registerCommand('mdstudio.upgradeToPro', async () => {
    vscode.env.openExternal(vscode.Uri.parse(config().buyoutLink));
  }));

  // ── Activate Pro ───────────────────────────────────────────────────────
  context.subscriptions.push(vscode.commands.registerCommand('mdstudio.activatePro', async () => {
    // EU 2011/83/EU Art. 11: the withdrawal right lapses as soon as the
    // consumer agrees to performance. Ask for that explicit consent first.
    const consent = await vscode.window.showInformationMessage(
      'MDStudio Pro is a digital product delivered immediately. By activating your license you lose the 14-day withdrawal right under EU Directive 2011/83/EU Article 11.',
      'Activate', 'Cancel'
    );
    if (consent !== 'Activate') return;
    const license = await vscode.window.showInputBox({
      prompt: 'Enter your MDStudio Pro license key',
      placeHolder: 'mdst-xxxxxxxxxxxxxxxx',
      ignoreFocusOut: true
    });
    if (!license) return;
    const result = await verifyLicense(config().verifyEndpoint, license.trim());
    if (result.ok) {
      await savePro(context, license.trim());
      vscode.window.showInformationMessage('MDStudio: Pro license active!');
    } else {
      vscode.window.showErrorMessage('MDStudio: ' + (result.error || 'Invalid license key.'));
    }
  }));
}

async function runExport(context, format) {
  const doc = activeMarkdownDoc();
  if (!doc) {
    vscode.window.showWarningMessage('MDStudio: open a Markdown file first.');
    return;
  }
  if (!doc.isDirty) await doc.save();
  const cfg = config();

  if ((format === 'docx' || format === 'epub') && !(await requirePro(context))) {
    return;
  }

  const outDir = outDirFor(doc, cfg);
  const upper = format.toUpperCase();
  // EPUB assembly is the slow step (up to ~90 s on large documents), so its
  // progress title sets the expectation instead of looking frozen.
  const title = format === 'epub'
    ? 'MDStudio: generating EPUB… this may take a minute on large documents'
    : 'MDStudio: exporting ' + upper + '…';
  await vscode.window.withProgress({
    location: vscode.ProgressLocation.Notification,
    title: title,
    cancellable: true
  }, async (progress) => {
    progress.report({ message: 'Building the ' + upper + ' locally — nothing is uploaded.' });
    try {
      const res = await exportFile(doc.fileName, format, outDir, cfg);
      const note = res.note ? '\n' + res.note : '';
      vscode.window.showInformationMessage('MDStudio: ' + upper + ' saved to ' + res.path + note);
    } catch (e) {
      const msg = String((e && e.message) || e);
      if ((e && e.name === 'CancellationError') || msg === 'CancellationError') {
        vscode.window.showInformationMessage('MDStudio: export cancelled.');
        return;
      }
      vscode.window.showErrorMessage('MDStudio: export failed — ' + msg);
    }
  });
}

// ---------------------------------------------------------------------------
// Lifecycle
// ---------------------------------------------------------------------------

function deactivate() {}

module.exports = { activate, deactivate };
