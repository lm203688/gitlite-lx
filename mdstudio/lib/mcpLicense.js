'use strict';

/**
 * MDStudio — Pro licensing for the standalone MCP server.
 *
 * The MCP server runs as its own stdio process, so it has no VS Code
 * globalState to read. It gets the Pro key from the environment instead
 * (`MDSTUDIO_LICENSE`) and verifies it against the same license Worker the
 * extension uses. The result is cached per (key, endpoint) so repeated
 * exports do not repeat the network call.
 *
 * Gating mirrors the extension exactly:
 *   PDF is always free; DOCX and EPUB require a valid Pro key.
 */

const { verifyLicense, DEFAULT_VERIFY_ENDPOINT } = require('./license');

const PRO_FORMATS = { docx: true, epub: true };
let cache = null; // { key, endpoint, pro, reason }
let overrideKey = '';

function requiresPro(format) {
  return !!PRO_FORMATS[String(format || 'pdf').toLowerCase()];
}

function currentKey() {
  return String(overrideKey || process.env.MDSTUDIO_LICENSE || '').trim();
}

function currentEndpoint() {
  return String(process.env.MDSTUDIO_VERIFY_ENDPOINT || '').trim() || DEFAULT_VERIFY_ENDPOINT;
}

/**
 * Resolve Pro status. Never throws: an unreachable license service is
 * reported as not-pro, which keeps the free tier working.
 */
async function resolvePro() {
  const key = currentKey();
  const endpoint = currentEndpoint();
  if (!key) return { pro: false, reason: 'missing' };
  if (cache && cache.key === key && cache.endpoint === endpoint) {
    return { pro: cache.pro, reason: cache.reason };
  }
  const res = await verifyLicense(endpoint, key);
  cache = { key, endpoint, pro: !!res.ok, reason: res.ok ? 'verified' : (res.error || 'invalid key') };
  return { pro: cache.pro, reason: cache.reason };
}

const LICENSE_ERROR = {
  code: 'LICENSE_REQUIRED',
  message: 'DOCX/EPUB export requires an MDStudio Pro license key. Provide MDSTUDIO_LICENSE or a valid license key in the MCP configuration.'
};

/**
 * Supply the key from a tool argument instead of the environment.
 * Clears the cache so the next export re-verifies.
 */
function setKey(key) {
  overrideKey = String(key || '').trim();
  cache = null;
}

/** Drop the cached result (used by tests and after a key is re-set). */
function reset() {
  cache = null;
  overrideKey = '';
}

module.exports = { requiresPro, resolvePro, currentKey, currentEndpoint, setKey, reset, LICENSE_ERROR };
