'use strict';

/**
 * RegexForge MCP server (stdio, JSON-RPC 2.0, Model Context Protocol).
 * Zero dependencies — minimal MCP so Claude Desktop / Cursor / other AI clients
 * can drive regex testing and AI explain/generate.
 *
 * Tools:
 *   test_regex       { pattern, flags?, text }
 *   match_regex      { pattern, flags?, text, group? }
 *   explain_regex    { pattern, apiKey, provider?, baseUrl? }
 *   generate_regex   { description, apiKey, provider?, baseUrl? }
 */

const regex = require('../lib/regex');
const ai = require('../lib/ai');

const PROTOCOL_VERSION = '2024-11-05';
const SERVER_INFO = { name: 'regexforge', version: '1.0.0' };

const TOOLS = [
  {
    name: 'test_regex',
    description: 'Test a regex against text: valid flag, error message, and the list of matches.',
    inputSchema: {
      type: 'object',
      properties: {
        pattern: { type: 'string', description: 'The regex pattern.' },
        flags: { type: 'string', description: 'Optional flags (e.g. g, i, m).' },
        text: { type: 'string', description: 'The test text.' },
      },
      required: ['pattern', 'text'],
    },
  },
  {
    name: 'match_regex',
    description: 'Return matches with captured groups (named groups included).',
    inputSchema: {
      type: 'object',
      properties: {
        pattern: { type: 'string', description: 'The regex pattern.' },
        flags: { type: 'string', description: 'Optional flags.' },
        text: { type: 'string', description: 'The test text.' },
        group: { type: 'string', description: 'Optional named group to extract.' },
      },
      required: ['pattern', 'text'],
    },
  },
  {
    name: 'explain_regex',
    description: 'Explain a regex in plain English using your own AI provider. Requires a Pro license + your API key.',
    inputSchema: {
      type: 'object',
      properties: {
        pattern: { type: 'string', description: 'The regex to explain.' },
        apiKey: { type: 'string', description: 'User-owned AI API key (OpenAI / Claude / Gemini compatible).' },
        provider: { type: 'string', enum: ['openai', 'claude', 'gemini'], description: 'AI provider. Default openai.' },
        baseUrl: { type: 'string', description: 'Optional custom base URL.' },
      },
      required: ['pattern', 'apiKey'],
    },
  },
  {
    name: 'generate_regex',
    description: 'Generate a regex from a plain-language description using your own AI provider. Requires a Pro license + your API key.',
    inputSchema: {
      type: 'object',
      properties: {
        description: { type: 'string', description: 'Plain-language description of what the regex should match.' },
        apiKey: { type: 'string', description: 'User-owned AI API key.' },
        provider: { type: 'string', enum: ['openai', 'claude', 'gemini'], description: 'AI provider. Default openai.' },
        baseUrl: { type: 'string', description: 'Optional custom base URL.' },
      },
      required: ['description', 'apiKey'],
    },
  },
];

function send(obj) { process.stdout.write(JSON.stringify(obj) + '\n'); }
function sendResult(id, result) { send({ jsonrpc: '2.0', id, result }); }
function sendError(id, code, message) { send({ jsonrpc: '2.0', id, error: { code, message } }); }

async function handleTool(name, args) {
  switch (name) {
    case 'test_regex': {
      const r = regex.testPattern(args.pattern, args.flags || '', args.text || '');
      return { valid: r.valid, error: r.error, matches: r.matches.slice(0, 100) };
    }
    case 'match_regex': {
      const r = regex.testPattern(args.pattern, args.flags || '', args.text || '');
      if (!r.valid) return { valid: false, error: r.error, matches: [] };
      const matches = r.matches.slice(0, 100).map(m => ({
        match: m.match,
        index: m.index,
        groups: m.groups,
        group: args.group ? (m.groups && m.groups[args.group]) : undefined,
      }));
      return { valid: true, matches };
    }
    case 'explain_regex': {
      const res = await ai.callAI({
        provider: args.provider || 'openai', apiKey: args.apiKey, baseUrl: args.baseUrl,
        pattern: args.pattern, mode: 'explain',
      });
      return { ok: res.ok, explanation: res.text, error: res.message || '' };
    }
    case 'generate_regex': {
      const res = await ai.callAI({
        provider: args.provider || 'openai', apiKey: args.apiKey, baseUrl: args.baseUrl,
        description: args.description, mode: 'generate',
      });
      return { ok: res.ok, generated: res.text, error: res.message || '' };
    }
    default:
      throw new Error('Unknown tool: ' + name);
  }
}

async function dispatch(msg) {
  const { id, method, params } = msg;
  if (method === 'initialize') { sendResult(id, { protocolVersion: PROTOCOL_VERSION, capabilities: { tools: {} }, serverInfo: SERVER_INFO }); return; }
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
  try { msg = JSON.parse(line); } catch (e) { return; }
  dispatch(msg).catch(e => {
    if (msg && msg.id !== undefined && msg.id !== null) sendError(msg.id, -32603, 'Internal error: ' + String(e.message || e));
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
