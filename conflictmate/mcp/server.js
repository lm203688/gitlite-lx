'use strict';

/**
 * ConflictMate MCP server (stdio, JSON-RPC 2.0, Model Context Protocol).
 * Zero dependencies — a minimal MCP implementation so Claude Desktop / Cursor /
 * other AI clients can drive conflict resolution.
 *
 * Tools:
 *   list_conflicts      { filePath }
 *   read_conflict       { filePath, conflictIndex? }
 *   suggest_resolution  { filePath, conflictIndex?, apiKey, provider?, baseUrl? }
 *   apply_resolution    { filePath, conflictIndex?, strategy }
 */

const fs = require('fs');
const conflict = require('../lib/conflict');
const ai = require('../lib/ai');

const PROTOCOL_VERSION = '2024-11-05';
const SERVER_INFO = { name: 'conflictmate', version: '1.0.0' };

const TOOLS = [
  {
    name: 'list_conflicts',
    description: 'List Git conflict blocks in a file (count + summary lines).',
    inputSchema: {
      type: 'object',
      properties: { filePath: { type: 'string', description: 'Absolute path to the conflicted file.' } },
      required: ['filePath'],
    },
  },
  {
    name: 'read_conflict',
    description: 'Read the full content of a specific conflict block (ours + theirs).',
    inputSchema: {
      type: 'object',
      properties: {
        filePath: { type: 'string', description: 'Absolute path to the conflicted file.' },
        conflictIndex: { type: 'number', description: 'Zero-based index of the block. Default 0.' },
      },
      required: ['filePath'],
    },
  },
  {
    name: 'suggest_resolution',
    description: 'Ask the user-provided AI to recommend a resolution strategy for a conflict block. Requires a ConflictMate Pro license and your own API key (the key is used directly by the MCP process).',
    inputSchema: {
      type: 'object',
      properties: {
        filePath: { type: 'string', description: 'Absolute path to the conflicted file.' },
        conflictIndex: { type: 'number', description: 'Zero-based index of the block. Default 0.' },
        apiKey: { type: 'string', description: 'User-owned AI API key (OpenAI / Claude / Gemini compatible).' },
        provider: { type: 'string', enum: ['openai', 'claude', 'gemini'], description: 'AI provider. Default openai.' },
        baseUrl: { type: 'string', description: 'Optional custom base URL for OpenAI/Claude-compatible endpoints.' },
      },
      required: ['filePath', 'apiKey'],
    },
  },
  {
    name: 'apply_resolution',
    description: 'Apply a resolution strategy (ours / theirs / both) to a conflict block and write the file.',
    inputSchema: {
      type: 'object',
      properties: {
        filePath: { type: 'string', description: 'Absolute path to the conflicted file.' },
        conflictIndex: { type: 'number', description: 'Zero-based index of the block. If omitted, apply to all blocks.' },
        strategy: { type: 'string', enum: ['ours', 'theirs', 'both'], description: 'Resolution strategy.' },
      },
      required: ['filePath', 'strategy'],
    },
  },
];

function send(obj) {
  process.stdout.write(JSON.stringify(obj) + '\n');
}

function sendResult(id, result) {
  send({ jsonrpc: '2.0', id, result });
}

function sendError(id, code, message) {
  send({ jsonrpc: '2.0', id, error: { code, message } });
}

function readFile(filePath) {
  return fs.readFileSync(filePath, 'utf8');
}

function writeFile(filePath, text) {
  fs.writeFileSync(filePath, text, 'utf8');
}

async function handleTool(name, args) {
  switch (name) {
    case 'list_conflicts': {
      const text = readFile(args.filePath);
      const blocks = conflict.parseConflicts(text);
      return {
        filePath: args.filePath,
        count: blocks.length,
        conflicts: blocks.map(b => ({
          index: b.index,
          startLine: b.startLine + 1,
          endLine: b.endLine + 1,
          oursFirstLine: b.ours.split('\n')[0] || '',
          theirsFirstLine: b.theirs.split('\n')[0] || '',
        })),
      };
    }
    case 'read_conflict': {
      const text = readFile(args.filePath);
      const blocks = conflict.parseConflicts(text);
      const idx = typeof args.conflictIndex === 'number' ? args.conflictIndex : 0;
      const b = blocks[idx];
      if (!b) throw new Error('Conflict block ' + idx + ' not found (file has ' + blocks.length + ').');
      return {
        filePath: args.filePath,
        index: b.index,
        startLine: b.startLine + 1,
        endLine: b.endLine + 1,
        ours: b.ours,
        theirs: b.theirs,
      };
    }
    case 'suggest_resolution': {
      const text = readFile(args.filePath);
      const blocks = conflict.parseConflicts(text);
      const idx = typeof args.conflictIndex === 'number' ? args.conflictIndex : 0;
      const b = blocks[idx];
      if (!b) throw new Error('Conflict block ' + idx + ' not found (file has ' + blocks.length + ').');
      const res = await ai.callAI({
        provider: args.provider || 'openai',
        apiKey: args.apiKey,
        baseUrl: args.baseUrl,
        ours: b.ours,
        theirs: b.theirs,
        filePath: args.filePath,
        mode: 'suggest',
      });
      return { filePath: args.filePath, index: b.index, recommendation: res.text, ok: res.ok, error: res.message || '' };
    }
    case 'apply_resolution': {
      const text = readFile(args.filePath);
      const resolutions = typeof args.conflictIndex === 'number'
        ? [{ index: args.conflictIndex, strategy: args.strategy }]
        : conflict.parseConflicts(text).map(b => ({ index: b.index, strategy: args.strategy }));
      const result = conflict.applyResolutions(text, resolutions);
      writeFile(args.filePath, result.text);
      return { filePath: args.filePath, applied: result.applied, strategy: args.strategy };
    }
    default:
      throw new Error('Unknown tool: ' + name);
  }
}

async function dispatch(msg) {
  const { id, method, params } = msg;

  if (method === 'initialize') {
    sendResult(id, { protocolVersion: PROTOCOL_VERSION, capabilities: { tools: {} }, serverInfo: SERVER_INFO });
    return;
  }
  if (method === 'notifications/initialized' || method === 'initialized') return;
  if (method === 'ping') { sendResult(id, {}); return; }
  if (method === 'tools/list') { sendResult(id, { tools: TOOLS }); return; }
  if (method === 'tools/call') {
    const name = params && params.name;
    const args = (params && params.arguments) || {};
    try {
      const result = await handleTool(name, args);
      sendResult(id, { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] });
    } catch (e) {
      sendResult(id, { content: [{ type: 'text', text: 'Error: ' + String(e.message || e) }], isError: true });
    }
    return;
  }
  if (method === 'shutdown') { sendResult(id, {}); return; }
  if (id !== undefined && id !== null) sendError(id, -32601, 'Method not found: ' + method);
}

function onLine(line) {
  if (!line) return;
  let msg;
  try {
    msg = JSON.parse(line);
  } catch (e) {
    return;
  }
  dispatch(msg).catch(e => {
    if (msg && msg.id !== undefined && msg.id !== null) {
      sendError(msg.id, -32603, 'Internal error: ' + String(e.message || e));
    }
  });
}

let buffer = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
  buffer += chunk;
  let nl;
  while ((nl = buffer.indexOf('\n')) !== -1) {
    const line = buffer.slice(0, nl);
    buffer = buffer.slice(nl + 1);
    onLine(line.replace(/\r$/, ''));
  }
});
process.stdin.on('end', () => {
  if (buffer) onLine(buffer);
  process.exit(0);
});

module.exports = { TOOLS };
