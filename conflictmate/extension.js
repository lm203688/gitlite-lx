'use strict';

const vscode = require('vscode');
const path = require('path');
const fs = require('fs');
const { execFile } = require('child_process');
const conflict = require('./lib/conflict');
const ai = require('./lib/ai');

// PLACEHOLDER - replace the price ID before launch (Paddle product for ConflictMate Pro $9).
const DEFAULT_BUYOUT_LINK = 'https://snapmark-t3-checkout.pages.dev/pay?priceId=pri_01m8rbcvtxwhdkk37hnczp9rwh';

// ── Config / license helpers ──────────────────────────────────────────────────

function readCfg() {
  const c = vscode.workspace.getConfiguration('conflictmate');
  return {
    verifyEndpoint: (c.get('verifyEndpoint') || '').trim() || 'https://snapmark-license.463102527.workers.dev/verify',
    buyoutLink:     (c.get('buyoutLink') || DEFAULT_BUYOUT_LINK).trim(),
    aiProvider:     c.get('aiProvider') || 'openai',
    aiApiKey:       (c.get('aiApiKey') || '').trim(),
    aiBaseUrl:      (c.get('aiBaseUrl') || '').trim(),
  };
}

async function verifyLicense(endpoint, license) {
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ license }),
    });
    const data = await res.json();
    return { ok: !!data.valid, error: data.valid ? '' : (data.error || 'License is not active.') };
  } catch (e) {
    return { ok: false, error: 'Could not reach license service: ' + String(e.message || e) };
  }
}

function isPro(context) {
  return context.globalState.get('conflictmate_pro', false);
}

// ── Conflict scanning ─────────────────────────────────────────────────────────

/** Run `git status --porcelain` in the workspace and return conflicted file paths. */
function gitConflictedFiles(folder) {
  return new Promise((resolve) => {
    execFile('git', ['status', '--porcelain'], { cwd: folder }, (err, stdout) => {
      if (err) { resolve([]); return; }
      const files = [];
      for (const line of stdout.split('\n')) {
        // XY status: first two chars; U in either position means unmerged.
        if (line.length >= 3 && (line[0] === 'U' || line[1] === 'U' || line[0] === 'A' || line[1] === 'A')) {
          let p = line.slice(3).trim();
          if (p.startsWith('"') && p.endsWith('"')) p = p.slice(1, -1).replace(/\\"/g, '"');
          files.push(path.join(folder, p));
        }
      }
      resolve(files);
    });
  });
}

function readDocText(uri) {
  try { return fs.readFileSync(uri.fsPath, 'utf8'); } catch (e) { return ''; }
}

// ── Tree view ─────────────────────────────────────────────────────────────────

class ConflictTreeProvider {
  constructor(context) {
    this.context = context;
    this.files = []; // [{ uri, blocks }]
    this.lastSelected = null; // { uri, block } — last conflict block clicked in the tree
    this._onDidChange = new vscode.EventEmitter();
    this.onDidChangeTreeData = this._onDidChange.event;
  }

  refresh() { this._onDidChange.fire(); }

  getChildren(element) {
    if (!element) {
      return this.files.map(f => ({
        uri: f.uri,
        label: path.basename(f.uri.fsPath),
        description: `${f.blocks.length} conflict(s)`,
        iconPath: new vscode.ThemeIcon('$(error)'),
        collapsibleState: vscode.TreeItemCollapsibleState.Expanded,
        contextValue: 'file',
      }));
    }
    const file = this.files.find(f => f.uri.fsPath === element.uri.fsPath);
    if (!file) return [];
    return file.blocks.map(b => ({
      uri: element.uri,
      block: b,
      label: `Conflict #${b.index + 1}`,
      description: `lines ${b.startLine + 1}-${b.endLine + 1}`,
      iconPath: new vscode.ThemeIcon('$(split-horizontal)'),
      collapsibleState: vscode.TreeItemCollapsibleState.Collapsed,
      contextValue: 'conflict',
    }));
  }

  getTreeItem(element) {
    const item = new vscode.TreeItem(element.label, element.collapsibleState || vscode.TreeItemCollapsibleState.None);
    item.description = element.description;
    item.contextValue = element.contextValue;
    item.iconPath = element.iconPath;
    if (element.uri) item.resourceUri = element.uri;
    if (element.block) item.command = {
      command: 'conflictmate.reveal',
      title: 'Reveal Conflict',
      arguments: [element.uri, element.block],
    };
    return item;
  }
}

// ── Commands ──────────────────────────────────────────────────────────────────

async function detectConflicts(context, treeProvider) {
  const folder = vscode.workspace.workspaceFolders && vscode.workspace.workspaceFolders[0];
  if (!folder) {
    vscode.window.showWarningMessage('ConflictMate: open a folder with Git conflicts first.');
    return;
  }
  const paths = await gitConflictedFiles(folder.uri.fsPath);
  const files = [];
  for (const p of paths) {
    const uri = vscode.Uri.file(p);
    const blocks = conflict.parseConflicts(readDocText(uri));
    if (blocks.length) files.push({ uri, blocks });
  }
  if (!files.length) {
    // Fall back to the active editor if it has conflict markers.
    const ed = vscode.window.activeTextEditor;
    if (ed) {
      const blocks = conflict.parseConflicts(ed.document.getText());
      if (blocks.length) files.push({ uri: ed.document.uri, blocks });
    }
  }
  treeProvider.files = files;
  treeProvider.refresh();
  const total = files.reduce((s, f) => s + f.blocks.length, 0);
  if (total) {
    vscode.window.showInformationMessage(`ConflictMate: ${files.length} file(s), ${total} conflict(s) found.`);
  } else {
    vscode.window.showInformationMessage('ConflictMate: no conflicts detected.');
  }
}

/** Resolve which conflict block the keyboard shortcut should act on.
 *  Priority: last selected block in the tree → block under the editor cursor. */
function getTargetConflict(treeProvider) {
  if (treeProvider.lastSelected) return treeProvider.lastSelected;
  const ed = vscode.window.activeTextEditor;
  if (ed) {
    const blocks = conflict.parseConflicts(ed.document.getText());
    const line = ed.selection.active.line;
    for (const b of blocks) {
      if (line >= b.startLine && line <= b.endLine) return { uri: ed.document.uri, block: b };
    }
  }
  return null;
}

/** Apply a strategy when triggered without explicit arguments (keyboard shortcut). */
async function takeStrategy(context, treeProvider, strategy) {
  const target = getTargetConflict(treeProvider);
  if (!target) {
    vscode.window.showWarningMessage(
      'ConflictMate: select a conflict first (click it in the view, or place the cursor inside the conflict markers).'
    );
    return;
  }
  await applyStrategy(context, treeProvider, target.uri, target.block, strategy);
}

async function applyStrategy(context, treeProvider, uri, block, strategy) {
  const text = readDocText(uri);
  const result = conflict.applyResolutions(text, [{ index: block.index, strategy }]);
  try {
    fs.writeFileSync(uri.fsPath, result.text, 'utf8');
  } catch (e) {
    vscode.window.showErrorMessage('ConflictMate: could not write file: ' + String(e.message || e));
    return;
  }
  // Reload open editor if the file is open.
  for (const doc of vscode.workspace.textDocuments) {
    if (doc.uri.fsPath === uri.fsPath) {
      await doc.save().catch(() => {});
      const edit = new vscode.WorkspaceEdit();
      edit.replace(doc.uri, new vscode.Range(0, 0, doc.lineCount, 0), result.text);
      await vscode.workspace.applyEdit(edit);
      break;
    }
  }
  treeProvider.files = [];
  treeProvider.refresh();
  await detectConflicts(context, treeProvider);
  vscode.window.showInformationMessage(`ConflictMate: applied "${strategy}" to conflict #${block.index + 1}.`);
}

async function aiCommand(context, treeProvider, uri, block, mode) {
  if (!isPro(context)) {
    const pick = await vscode.window.showWarningMessage(
      'ConflictMate: AI suggestions are a Pro feature. Upgrade to Pro ($9) to unlock AI.',
      'Upgrade to Pro', 'Cancel'
    );
    if (pick === 'Upgrade to Pro') {
      const cfg = readCfg();
      if (cfg.buyoutLink) await vscode.env.openExternal(vscode.Uri.parse(cfg.buyoutLink));
    }
    return;
  }
  const cfg = readCfg();
  if (!cfg.aiApiKey) {
    const set = await vscode.window.showWarningMessage(
      'ConflictMate: set your AI API key in Settings → ConflictMate → aiApiKey (or via aiProvider).',
      'Open Settings', 'Cancel'
    );
    if (set === 'Open Settings') await vscode.commands.executeCommand('workbench.action.openSettings', 'conflictmate.aiApiKey');
    return;
  }
  const res = await ai.callAI({
    provider: cfg.aiProvider,
    apiKey: cfg.aiApiKey,
    baseUrl: cfg.aiBaseUrl,
    ours: block.ours,
    theirs: block.theirs,
    filePath: uri.fsPath,
    mode,
  });
  const output = vscode.window.createOutputChannel('ConflictMate AI');
  if (res.ok) {
    output.appendLine('── ConflictMate AI ──');
    output.appendLine(res.text);
    output.show();
  } else {
    vscode.window.showErrorMessage('ConflictMate: ' + (res.message || 'AI request failed.'));
  }
}

async function upgradeToPro() {
  const cfg = readCfg();
  if (!cfg.buyoutLink) {
    vscode.window.showWarningMessage('ConflictMate: set conflictmate.buyoutLink in settings before upgrading.');
    return;
  }
  await vscode.env.openExternal(vscode.Uri.parse(cfg.buyoutLink));
}

async function activatePro(context, treeProvider) {
  const license = await vscode.window.showInputBox({
    prompt: 'Enter your ConflictMate Pro license key',
    placeHolder: 'e.g. cm-xxxxxxxxxxxxxxxxxxxx',
    ignoreFocusOut: true,
  });
  if (!license) return;
  const cfg = readCfg();
  const result = await verifyLicense(cfg.verifyEndpoint, license.trim());
  if (result.ok) {
    const consent = await vscode.window.showWarningMessage(
      'I confirm that I understand that by activating my license I lose my 14-day withdrawal right under EU Directive 2011/83/EU Article 11.',
      { modal: true }, 'Activate License', 'Cancel'
    );
    if (consent !== 'Activate License') return;
    await context.globalState.update('conflictmate_pro', true);
    await context.globalState.update('cm_license', license.trim());
    treeProvider.refresh();
    vscode.window.showInformationMessage('ConflictMate: Pro license active! AI suggestions unlocked.');
  } else {
    vscode.window.showErrorMessage(`ConflictMate: ${result.error || 'Invalid license key.'}`);
  }
}

async function writeMcpConfig(context) {
  const folder = vscode.workspace.workspaceFolders && vscode.workspace.workspaceFolders[0];
  if (!folder) {
    vscode.window.showWarningMessage('ConflictMate: open a folder to write the MCP config.');
    return;
  }
  const mcpDir = path.join(folder.uri.fsPath, '.vscode');
  fs.mkdirSync(mcpDir, { recursive: true });
  const serverPath = path.join(context.extensionPath, 'mcp', 'server.js');
  const mcpJson = {
    servers: {
      conflictmate: {
        command: process.execPath || 'node',
        args: [serverPath],
      },
    },
  };
  const mcpFile = path.join(mcpDir, 'mcp.json');
  fs.writeFileSync(mcpFile, JSON.stringify(mcpJson, null, 2), 'utf8');
  vscode.window.showInformationMessage(
    'ConflictMate: MCP config written to .vscode/mcp.json. For Claude Desktop / Cursor, add the server command manually (see README).'
  );
}

// ── Lifecycle ─────────────────────────────────────────────────────────────────

async function activate(context) {
  const treeProvider = new ConflictTreeProvider(context);
  const treeView = vscode.window.createTreeView('conflictmate-conflicts', { treeDataProvider: treeProvider });
  context.subscriptions.push(treeView);

  // Remember the last selected conflict block so keyboard shortcuts work from the tree.
  treeView.onDidChangeSelection((selection) => {
    const el = selection && selection[0];
    if (el && el.command && Array.isArray(el.command.arguments)) {
      const [uri, block] = el.command.arguments;
      if (uri && block) treeProvider.lastSelected = { uri, block };
    }
  });

  // Keyboard shortcuts pass no args; the tree item's own command passes (uri, block);
  // inline (view/item/context) menu clicks pass the tree element, which carries .uri/.block.
  const resolveTarget = (el, block) => (el && el.uri && el.block) ? { uri: el.uri, block: el.block } : { uri: el, block };
  const take = (strategy) => (el, block) => {
    const t = resolveTarget(el, block);
    if (t.uri && t.block) return applyStrategy(context, treeProvider, t.uri, t.block, strategy);
    return takeStrategy(context, treeProvider, strategy);
  };

  context.subscriptions.push(vscode.commands.registerCommand('conflictmate.detect', () => detectConflicts(context, treeProvider)));
  context.subscriptions.push(vscode.commands.registerCommand('conflictmate.reveal', (uri, block) => {
    if (uri) {
      vscode.commands.executeCommand('vscode.open', uri, {
        selection: new vscode.Range(block.startLine, 0, block.endLine, 0),
        preview: false,
      });
    }
  }));
  context.subscriptions.push(vscode.commands.registerCommand('conflictmate.takeOurs', take('ours')));
  context.subscriptions.push(vscode.commands.registerCommand('conflictmate.takeTheirs', take('theirs')));
  context.subscriptions.push(vscode.commands.registerCommand('conflictmate.takeBoth', take('both')));
  context.subscriptions.push(vscode.commands.registerCommand('conflictmate.aiSuggest', (el, block) => { const t = resolveTarget(el, block); return aiCommand(context, treeProvider, t.uri, t.block, 'suggest'); }));
  context.subscriptions.push(vscode.commands.registerCommand('conflictmate.explainConflict', (el, block) => { const t = resolveTarget(el, block); return aiCommand(context, treeProvider, t.uri, t.block, 'explain'); }));
  context.subscriptions.push(vscode.commands.registerCommand('conflictmate.upgradeToPro', () => upgradeToPro()));
  context.subscriptions.push(vscode.commands.registerCommand('conflictmate.activatePro', () => activatePro(context, treeProvider)));
  context.subscriptions.push(vscode.commands.registerCommand('conflictmate.writeMcpConfig', () => writeMcpConfig(context)));

  if (!context.globalState.get('cm_welcomed', false)) {
    context.globalState.update('cm_welcomed', true);
    vscode.window.showInformationMessage(
      'ConflictMate installed! Press Ctrl+Alt+C or run "ConflictMate: Detect Conflicts in Current File".'
    );
  }
}

function deactivate() {}

module.exports = { activate, deactivate };
