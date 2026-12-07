#!/usr/bin/env node
/**
 * MDStudio — MCP server `export-markdown`.
 *
 * A dependency-free JSON-RPC 2.0 server over stdio that exposes the local
 * Markdown export pipeline to platform AI clients (Copilot, Claude Code,
 * any MCP client). Everything runs on the machine; no data leaves it.
 *
 * Tools:
 *   - export_markdown     : file + format (pdf|docx|epub) -> produced file path
 *   - list_remote_images  : report remote image URLs a document references
 *                           (they are never downloaded by MDStudio)
 *
 * Pro gating: PDF is free. DOCX and EPUB need a valid Pro license key, taken
 * from the environment or per-call argument:
 *   MDSTUDIO_LICENSE      the Pro license key (required for DOCX / EPUB)
 *   MDSTUDIO_VERIFY_ENDPOINT  optional override of the license Worker URL
 *   { "mcpServers": { "export-markdown": {
 *       "command": "node", "args": ["C:/path/to/mdstudio/mcp/server.js"],
 *       "env": { "MDSTUDIO_LICENSE": "mdst-xxxxxxxxxxxxxxxx" } } } }
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { exportFile, remoteImageReport, FORMATS } = require('../lib/exportCore');
const mcpLicense = require('../lib/mcpLicense');

const SERVER_INFO = { name: 'export-markdown', version: '1.0.0' };
const PROTOCOL_VERSION = '2024-11-05';

// ---------------------------------------------------------------------------
// Tool catalogue
// ---------------------------------------------------------------------------

const TOOLS = [
  {
    name: 'export_markdown',
    description: 'Export a Markdown file to PDF, DOCX or EPUB entirely locally (offline, no upload). PDF is free in every channel; DOCX and EPUB require an MDStudio Pro license key (MDSTUDIO_LICENSE, or the "license" argument). Remote images are rendered as placeholders, never downloaded.',
    inputSchema: {
      type: 'object',
      properties: {
        file: { type: 'string', description: 'Absolute path to the Markdown (.md) file to export.' },
        format: { type: 'string', enum: FORMATS, description: 'Output format: pdf, docx or epub. Defaults to pdf.' },
        outDir: { type: 'string', description: 'Optional output folder. Defaults to the Markdown file folder.' },
        license: { type: 'string', description: 'Optional MDStudio Pro license key for DOCX/EPUB. Overrides the MDSTUDIO_LICENSE environment variable for this call only.' }
      },
      required: ['file']
    }
  },
  {
    name: 'list_remote_images',
    description: 'List remote (http/https) image URLs referenced by a Markdown file. MDStudio never downloads them; they appear as placeholders in exports.',
    inputSchema: {
      type: 'object',
      properties: {
        file: { type: 'string', description: 'Absolute path to the Markdown (.md) file to inspect.' }
      },
      required: ['file']
    }
  }
];

// ---------------------------------------------------------------------------
// Tool execution
// ---------------------------------------------------------------------------

async function callTool(name, args) {
  args = args || {};
  if (name === 'export_markdown') {
    const format = String(args.format || 'pdf').toLowerCase();

    if (args.license) mcpLicense.setKey(args.license);

    // DOCX / EPUB are Pro features; the MCP path is gated the same way the
    // extension is. PDF stays free.
    if (mcpLicense.requiresPro(format)) {
      const status = await mcpLicense.resolvePro();
      if (!status.pro) {
        return {
          isError: true,
          content: [{ type: 'text', text: JSON.stringify({
            ok: false,
            error: mcpLicense.LICENSE_ERROR.code,
            message: mcpLicense.LICENSE_ERROR.message,
            reason: status.reason,
            freeAlternative: 'Export as "pdf" instead: PDF export is free in every channel.'
          }, null, 2) }]
        };
      }
    }

    const res = await exportFile(args.file, args.format || 'pdf', args.outDir || undefined, { pdfHeadless: true });
    return {
      content: [{ type: 'text', text: JSON.stringify({
        ok: true, format: res.format, mode: res.mode, path: res.path,
        remoteImages: res.remoteImages, note: res.note || undefined
      }, null, 2) }]
    };
  }
  if (name === 'list_remote_images') {
    const urls = remoteImageReport(args.file);
    return {
      content: [{ type: 'text', text: JSON.stringify({ ok: true, remoteImages: urls, count: urls.length }, null, 2) }]
    };
  }
  throw new Error('Unknown tool: ' + name);
}

// ---------------------------------------------------------------------------
// JSON-RPC dispatch
// ---------------------------------------------------------------------------

function handle(message) {
  const req = message || {};
  const id = req.id;
  const method = req.method;
  const params = req.params || {};

  if (req.method === 'initialize') {
    return {
      protocolVersion: PROTOCOL_VERSION,
      serverInfo: SERVER_INFO,
      capabilities: { tools: {} }
    };
  }
  if (method === 'ping') return {};
  if (method === 'notifications/initialized' || method === 'notifications/cancelled') return null;
  if (method === 'tools/list') return { tools: TOOLS };
  if (method === 'tools/call') {
    return callTool(params.name, params.arguments);
  }
  throw Object.assign(new Error('Method not found: ' + method), { code: -32601 });
}

async function onMessage(line) {
  let msg;
  try { msg = JSON.parse(line); } catch (e) { return null; }
  if (!msg || msg.jsonrpc !== '2.0') return null;
  const id = msg.id;
  if (id === undefined && msg.method && msg.method.indexOf('notifications/') === 0) {
    return null; // fire and forget
  }
  try {
    const result = await handle(msg);
    if (result === null) return null;
    return { jsonrpc: '2.0', id: id, result: result };
  } catch (e) {
    return { jsonrpc: '2.0', id: id, error: { code: -32000, message: String(e.message || e) } };
  }
}

function send(obj) {
  if (!obj) return;
  process.stdout.write(JSON.stringify(obj) + '\n');
}

function main() {
  let buffer = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk) => {
    buffer += chunk;
    let idx;
    while ((idx = buffer.indexOf('\n')) !== -1) {
      const line = buffer.slice(0, idx).trim();
      buffer = buffer.slice(idx + 1);
      if (!line) continue;
      Promise.resolve(onMessage(line)).then(send).catch(() => {});
    }
  });
  process.stdin.on('end', () => {
    if (buffer.trim()) {
      Promise.resolve(onMessage(buffer.trim())).then(send).catch(() => {});
    }
  });
}

if (require.main === module) main();

module.exports = { handle, TOOLS, SERVER_INFO };
