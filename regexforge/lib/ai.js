'use strict';

/**
 * AI service for RegexForge.
 * Calls the user's own AI provider endpoint (OpenAI / Claude / Gemini compatible).
 * Content is sent ONLY to the endpoint configured by the user — never to us.
 */

const DEFAULTS = {
  openai: { url: 'https://api.openai.com/v1/chat/completions', model: 'gpt-4o-mini' },
  claude: { url: 'https://api.anthropic.com/v1/messages',       model: 'claude-3-5-sonnet' },
  gemini: { url: 'https://generativelanguage.googleapis.com/v1beta/models/', model: 'gemini-1.5-flash' },
};

function endpointFor(provider, baseUrl) {
  const d = DEFAULTS[provider] || DEFAULTS.openai;
  const url = (baseUrl || d.url).replace(/\/+$/, '');
  return { url, model: d.model };
}

/**
 * @param {{provider:string, apiKey:string, baseUrl?:string,
 *          pattern?:string, description?:string, mode:'explain'|'generate'|'fix'}} opts
 */
async function callAI(opts) {
  const { provider, apiKey, baseUrl, pattern, description, mode } = opts;
  if (!apiKey) return { ok: false, error: 'no_api_key', message: 'AI features require a Pro license and your own API key.' };

  const { url, model } = endpointFor(provider, baseUrl);
  const prompt = buildPrompt(mode, pattern, description);

  try {
    if (provider === 'claude') return await callClaude(url, model, apiKey, prompt);
    if (provider === 'gemini') return await callGemini(url, model, apiKey, prompt);
    return await callOpenAI(url, model, apiKey, prompt);
  } catch (e) {
    return { ok: false, error: 'ai_error', message: 'AI request failed: ' + String(e.message || e) };
  }
}

function buildPrompt(mode, pattern, description) {
  if (mode === 'explain') {
    return (
      'You are a regular expression expert.\n' +
      'Explain the following regex in plain English: what it matches, each group, ' +
      'and any edge cases or pitfalls (e.g. catastrophic backtracking).\n' +
      'Regex: ' + (pattern || '') + '\n' +
      'Be concise, no markdown headers. Return: 1) what it matches, 2) groups, 3) pitfalls.'
    );
  }
  if (mode === 'generate') {
    return (
      'You are a regular expression expert.\n' +
      'Generate ONE JavaScript regex that satisfies this description. ' +
      'Return ONLY the regex literal (no slashes needed, no explanation) on the first line, ' +
      'then a one-line note on the second line.\n' +
      'Description: ' + (description || '') + '\n'
    );
  }
  // fix
  return (
    'You are a regular expression expert.\n' +
    'This regex is invalid or fails: "' + (pattern || '') + '".\n' +
    'Provide a corrected regex on the first line (no slashes), then a one-line explanation.\n'
  );
}

async function callOpenAI(url, model, apiKey, prompt) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + apiKey },
    body: JSON.stringify({ model, temperature: 0.2, messages: [{ role: 'user', content: prompt }] }),
  });
  if (!res.ok) throw new Error('HTTP ' + res.status + ' ' + (await safeText(res)));
  const data = await res.json();
  const content = data && data.choices && data.choices[0] && data.choices[0].message
    ? data.choices[0].message.content : '';
  return { ok: true, text: String(content || '').trim() };
}

async function callClaude(url, model, apiKey, prompt) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model, max_tokens: 800, messages: [{ role: 'user', content: prompt }] }),
  });
  if (!res.ok) throw new Error('HTTP ' + res.status + ' ' + (await safeText(res)));
  const data = await res.json();
  const content = data && data.content && data.content[0] ? data.content[0].text : '';
  return { ok: true, text: String(content || '').trim() };
}

async function callGemini(url, model, apiKey, prompt) {
  const sep = url.endsWith('/') ? '' : '/';
  const full = url + sep + model + ':generateContent?key=' + encodeURIComponent(apiKey);
  const res = await fetch(full, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
  });
  if (!res.ok) throw new Error('HTTP ' + res.status + ' ' + (await safeText(res)));
  const data = await res.json();
  const content = data && data.candidates && data.candidates[0] && data.candidates[0].content
    && data.candidates[0].content.parts ? data.candidates[0].content.parts[0].text : '';
  return { ok: true, text: String(content || '').trim() };
}

async function safeText(res) {
  try { return (await res.text()).slice(0, 300); } catch (e) { return ''; }
}

module.exports = { callAI };
