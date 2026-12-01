'use strict';

const vscode = require('vscode');
const fs = require('fs');
const path = require('path');
const regex = require('./lib/regex');
const ai = require('./lib/ai');

// PLACEHOLDER - replace the price ID before launch (Paddle product for RegexForge Pro $9).
const DEFAULT_BUYOUT_LINK = 'https://snapmark-t3-checkout.pages.dev/pay?priceId=pri_01m8rbjce602516nh2vvpagn8d';

// --- Config / license helpers -------------------------------------------------

function readCfg() {
  const c = vscode.workspace.getConfiguration('regexforge');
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
  return context.globalState.get('regexforge_pro', false);
}

// --- Playground Webview -------------------------------------------------------

let currentPanel = null;

function playgroundHtml() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<style>
  :root { --ink:#d4d4d4; --muted:#9d9d9d; --bg:#1e1e1e; --panel:#252526; --line:#3c3c3c; --accent:#0e639c; }
  * { box-sizing:border-box; }
  body { margin:0; font-family:system-ui,sans-serif; background:var(--bg); color:var(--ink); font-size:13px; }
  .wrap { display:flex; height:100vh; }
  .left { width:46%; padding:16px; border-right:1px solid var(--line); overflow:auto; }
  .right { flex:1; padding:16px; overflow:auto; }
  h2 { font-size:14px; margin:0 0 8px; color:var(--muted); text-transform:uppercase; letter-spacing:.5px; }
  label { display:block; margin:10px 0 4px; color:var(--muted); }
  input[type=text], textarea { width:100%; background:#1a1a1a; color:var(--ink); border:1px solid var(--line); border-radius:4px; padding:6px; font-family:consolas,monospace; }
  textarea { min-height:120px; resize:vertical; }
  .row { display:flex; gap:8px; align-items:center; }
  .row input[type=text] { flex:1; }
  .btn { background:var(--accent); color:#fff; border:0; border-radius:4px; padding:6px 12px; cursor:pointer; }
  .btn.secondary { background:#3a3d41; }
  .group { background:#252526; border:1px solid var(--line); border-radius:4px; padding:8px; margin:6px 0; }
  .group .name { color:#569cd6; font-family:consolas,monospace; }
  .preview { background:#1a1a1a; border:1px solid var(--line); border-radius:4px; padding:8px; font-family:consolas,monospace; white-space:pre-wrap; word-break:break-all; margin-top:10px; }
  .ai-out { background:#1a1a1a; border:1px solid var(--line); border-radius:4px; padding:10px; margin-top:10px; white-space:pre-wrap; }
  .muted { color:var(--muted); }
</style>
</head>
<body>
<div class="wrap">
  <div class="left">
    <h2>Pattern</h2>
    <div class="row">
      <input type="text" id="pattern" placeholder="e.g. (\\d{3})-\\d{4}" spellcheck="false">
      <input type="text" id="flags" placeholder="gim" style="width:64px" spellcheck="false">
      <button class="btn" id="btnTest">Test</button>
    </div>
    <label>Test text</label>
    <textarea id="text" spellcheck="false">Call 555-1234 or 555-9876 today.</textarea>
    <label>Replacement</label>
    <input type="text" id="replacement" placeholder="replacement text" spellcheck="false">
    <div id="detectBox"></div>
    <div style="margin-top:14px">
      <button class="btn secondary" id="btnExplain">Explain (AI)</button>
      <button class="btn secondary" id="btnGenerate">Generate (AI)</button>
      <button class="btn secondary" id="btnCopy">Copy regex</button>
    </div>
    <div style="margin-top:8px">
      <button class="btn secondary" id="btnPy">Python</button>
      <button class="btn secondary" id="btnGo">Go</button>
      <button class="btn secondary" id="btnRust">Rust</button>
      <span class="muted" id="convertNote"></span>
    </div>
    <div class="ai-out" id="aiOut" style="display:none"></div>
  </div>
  <div class="right">
    <h2>Matches</h2>
    <div id="matchList"><span class="muted">Enter a pattern and click Test.</span></div>
    <h2 style="margin-top:16px">Replacement preview</h2>
    <div class="preview" id="replacementPreview"></div>
  </div>
</div>
<script>
  const vscode = acquireVsCodeApi();
  const $ = id => document.getElementById(id);
  const pat = $('pattern'), flags = $('flags'), text = $('text'), repl = $('replacement');
  const matchList = $('matchList'), preview = $('replacementPreview'), detectBox = $('detectBox'), aiOut = $('aiOut');

  function runTest() {
    matchList.innerHTML = '';
    detectBox.innerHTML = '';
    preview.textContent = '';
    const p = pat.value, f = flags.value, t = text.value;
    let re;
    try { re = new RegExp(p, f.includes('g') ? f : f + 'g'); }
    catch (e) { matchList.innerHTML = '<span class="err">Invalid regex: ' + esc(e.message) + '</span>'; return; }
    let m, count = 0, guard = 0;
    while ((m = re.exec(t)) !== null && guard < 2000) {
      count++;
      const g = document.createElement('div');
      g.className = 'group';
      g.innerHTML = '<span class="name">#' + count + '</span> at ' + m.index + ': <b>' + esc(m[0]) + '</b>' + groupHtml(m);
      matchList.appendChild(g);
      if (m.index === re.lastIndex) re.lastIndex++;
      guard++;
    }
    if (!count) matchList.innerHTML = '<span class="muted">No matches.</span>';
    else matchList.insertAdjacentHTML('afterbegin', '<span class="muted">' + count + ' match(es)</span>');
    try {
      const re2 = new RegExp(p, f.includes('g') ? f : f + 'g');
      preview.textContent = t.replace(re2, repl.value);
    } catch (e) { preview.textContent = 'Replacement preview failed.'; }
    vscode.postMessage({ type: 'detect', pattern: p });
  }

  function groupHtml(m) {
    let out = '';
    m.forEach((v, i) => { if (i > 0) out += ' <span class="muted">$' + i + '=' + esc(v === undefined ? '' : v) + '</span>'; });
    if (m.groups) for (const k of Object.keys(m.groups)) out += ' <span class="muted">?' + k + '=' + esc(m.groups[k] === undefined ? '' : m.groups[k]) + '</span>';
    return out;
  }

  function esc(s) { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

  $('btnTest').onclick = runTest;
  $('pattern').oninput = runTest;
  $('text').oninput = runTest;
  $('flags').oninput = runTest;
  $('replacement').oninput = runTest;

  $('btnExplain').onclick = () => {
    if (!pat.value) { aiOut.style.display='block'; aiOut.textContent='Enter a pattern first.'; return; }
    aiOut.style.display='block'; aiOut.textContent='Asking AI...';
    vscode.postMessage({ type: 'explain', pattern: pat.value });
  };
  $('btnGenerate').onclick = () => {
    const d = prompt('Describe what the regex should match:');
    if (!d) return;
    aiOut.style.display='block'; aiOut.textContent='Generating...';
    vscode.postMessage({ type: 'generate', description: d });
  };
  $('btnCopy').onclick = () => {
    if (!pat.value) return;
    vscode.postMessage({ type: 'copy', text: pat.value });
    $('convertNote').textContent = 'Copying...';
  };

  $('btnPy').onclick = () => vscode.postMessage({ type: 'convert', pattern: pat.value, flavor: 'python' });
  $('btnGo').onclick = () => vscode.postMessage({ type: 'convert', pattern: pat.value, flavor: 'go' });
  $('btnRust').onclick = () => vscode.postMessage({ type: 'convert', pattern: pat.value, flavor: 'rust' });

  window.addEventListener('message', (e) => {
    const msg = e.data;
    if (msg.type === 'warnings') {
      if (msg.warnings && msg.warnings.length) {
        detectBox.innerHTML = '<span class="warn">&#9888; Potential catastrophic backtracking: ' +
          msg.warnings.map(w => esc(w.sub)).join(', ') + '</span>';
      }
    } else if (msg.type === 'aiResult') {
      aiOut.style.display='block';
      if (msg.ok) {
        aiOut.textContent = msg.text;
        if (msg.mode === 'generate' && pat.value === '') {
          const first = String(msg.text).split('\n')[0].trim();
          if (first && !first.includes(' ')) pat.value = first.replace(/^\/+|\/+$/g, '');
        }
      } else {
        aiOut.textContent = 'AI: ' + (msg.error || 'request failed.');
      }
    } else if (msg.type === 'converted') {
      $('convertNote').textContent = 'to ' + msg.flavor + ': ' + msg.pattern;
    } else if (msg.type === 'copyResult') {
      $('convertNote').textContent = msg.ok ? 'Copied regex to clipboard.' : ('Copy failed: ' + (msg.error || 'clipboard unavailable'));
    }
  });

  runTest();
</script>
</body>
</html>`;
}

async function openPlayground(context) {
  if (currentPanel) { currentPanel.reveal(vscode.ViewColumn.Active); return; }
  const panel = vscode.window.createWebviewPanel(
    'regexforge-playground', 'RegexForge Playground', vscode.ViewColumn.Active,
    { enableScripts: true, retainContextWhenHidden: true }
  );
  panel.webview.html = playgroundHtml();
  panel.webview.onDidReceiveMessage(async (msg) => {
    const cfg = readCfg();
    if (msg.type === 'detect') {
      const warnings = regex.detectCatastrophic(msg.pattern || '');
      panel.webview.postMessage({ type: 'warnings', warnings });
    } else if (msg.type === 'convert') {
      const converted = regex.convertFlavor(msg.pattern || '', msg.flavor);
      panel.webview.postMessage({ type: 'converted', flavor: msg.flavor, pattern: converted });
    } else if (msg.type === 'explain' || msg.type === 'generate') {
      const gate = await ensureAIReady(context);
      if (!gate.ok) { panel.webview.postMessage({ type: 'aiResult', ok: false, mode: msg.type, error: gate.error }); return; }
      const res = await ai.callAI({
        provider: cfg.aiProvider, apiKey: cfg.aiApiKey, baseUrl: cfg.aiBaseUrl,
        pattern: msg.pattern, description: msg.description,
        mode: msg.type === 'explain' ? 'explain' : 'generate',
      });
      panel.webview.postMessage({ type: 'aiResult', ok: res.ok, mode: msg.type, text: res.text, error: res.message || '' });
    } else if (msg.type === 'copy') {
      try { await vscode.env.clipboard.writeText(msg.text || ''); panel.webview.postMessage({ type: 'copyResult', ok: true }); }
      catch (e) { panel.webview.postMessage({ type: 'copyResult', ok: false, error: e && e.message || 'clipboard unavailable' }); }
    }
  });
  panel.onDidDispose(() => { currentPanel = null; });
  currentPanel = panel;
}

// --- AI gate (Pro + key) ------------------------------------------------------

async function ensureAIReady(context) {
  if (!isPro(context)) {
    const pick = await vscode.window.showWarningMessage(
      'RegexForge: AI features are a Pro feature. Upgrade to Pro ($9) to unlock AI explain/generate.',
      'Upgrade to Pro', 'Cancel'
    );
    if (pick === 'Upgrade to Pro') { const cfg = readCfg(); if (cfg.buyoutLink) await vscode.env.openExternal(vscode.Uri.parse(cfg.buyoutLink)); }
    return { ok: false, error: 'Pro license required.' };
  }
  const cfg = readCfg();
  if (!cfg.aiApiKey) {
    const set = await vscode.window.showWarningMessage(
      'RegexForge: set your AI API key in Settings -> RegexForge -> aiApiKey.',
      'Open Settings', 'Cancel'
    );
    if (set === 'Open Settings') await vscode.commands.executeCommand('workbench.action.openSettings', 'regexforge.aiApiKey');
    return { ok: false, error: 'AI API key required.' };
  }
  return { ok: true };
}

async function aiCommand(context, mode) {
  const gate = await ensureAIReady(context);
  if (!gate.ok) return;
  const cfg = readCfg();
  if (mode === 'explain') {
    const ed = vscode.window.activeTextEditor;
    const sel = ed ? ed.document.getText(ed.selection).trim() : '';
    if (!sel) { vscode.window.showWarningMessage('RegexForge: select a regex in the editor to explain.'); return; }
    const res = await ai.callAI({ provider: cfg.aiProvider, apiKey: cfg.aiApiKey, baseUrl: cfg.aiBaseUrl, pattern: sel, mode: 'explain' });
    showAIOutput(context, res, 'Explain');
  } else {
    const desc = await vscode.window.showInputBox({ prompt: 'Describe what the regex should match:', ignoreFocusOut: true });
    if (!desc) return;
    const res = await ai.callAI({ provider: cfg.aiProvider, apiKey: cfg.aiApiKey, baseUrl: cfg.aiBaseUrl, description: desc, mode: 'generate' });
    showAIOutput(context, res, 'Generate');
  }
}

function showAIOutput(context, res, label) {
  const output = vscode.window.createOutputChannel('RegexForge AI');
  if (res.ok) { output.appendLine('--- RegexForge AI (' + label + ') ---'); output.appendLine(res.text); output.show(); }
  else { vscode.window.showErrorMessage('RegexForge: ' + (res.message || 'AI request failed.')); }
}

// --- License / MCP commands ---------------------------------------------------

async function upgradeToPro() {
  const cfg = readCfg();
  if (!cfg.buyoutLink) { vscode.window.showWarningMessage('RegexForge: set regexforge.buyoutLink in settings before upgrading.'); return; }
  await vscode.env.openExternal(vscode.Uri.parse(cfg.buyoutLink));
}

async function activatePro(context) {
  const license = await vscode.window.showInputBox({
    prompt: 'Enter your RegexForge Pro license key',
    placeHolder: 'e.g. rg-xxxxxxxxxxxxxxxxxxxx',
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
    await context.globalState.update('regexforge_pro', true);
    await context.globalState.update('rg_license', license.trim());
    vscode.window.showInformationMessage('RegexForge: Pro license active! AI explain/generate unlocked.');
  } else {
    vscode.window.showErrorMessage(`RegexForge: ${result.error || 'Invalid license key.'}`);
  }
}

async function writeMcpConfig(context) {
  const folder = vscode.workspace.workspaceFolders && vscode.workspace.workspaceFolders[0];
  if (!folder) { vscode.window.showWarningMessage('RegexForge: open a folder to write the MCP config.'); return; }
  const mcpDir = path.join(folder.uri.fsPath, '.vscode');
  fs.mkdirSync(mcpDir, { recursive: true });
  const serverPath = path.join(context.extensionPath, 'mcp', 'server.js');
  const mcpJson = { servers: { regexforge: { command: process.execPath || 'node', args: [serverPath] } } };
  const mcpFile = path.join(mcpDir, 'mcp.json');
  fs.writeFileSync(mcpFile, JSON.stringify(mcpJson, null, 2), 'utf8');
  vscode.window.showInformationMessage('RegexForge: MCP config written to .vscode/mcp.json. For Claude Desktop / Cursor, add the server command manually (see README).');
}

// --- Lifecycle ----------------------------------------------------------------

async function activate(context) {
  context.subscriptions.push(vscode.commands.registerCommand('regexforge.openPlayground', () => openPlayground(context)));
  context.subscriptions.push(vscode.commands.registerCommand('regexforge.aiExplain', () => aiCommand(context, 'explain')));
  context.subscriptions.push(vscode.commands.registerCommand('regexforge.aiGenerate', () => aiCommand(context, 'generate')));
  context.subscriptions.push(vscode.commands.registerCommand('regexforge.upgradeToPro', () => upgradeToPro()));
  context.subscriptions.push(vscode.commands.registerCommand('regexforge.activatePro', () => activatePro(context)));
  context.subscriptions.push(vscode.commands.registerCommand('regexforge.writeMcpConfig', () => writeMcpConfig(context)));

  if (!context.globalState.get('rg_welcomed', false)) {
    context.globalState.update('rg_welcomed', true);
    vscode.window.showInformationMessage('RegexForge installed! Open the playground with Ctrl+Alt+R or "RegexForge: Open Regex Playground".');
  }
}

function deactivate() {}

module.exports = { activate, deactivate };
