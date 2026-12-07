'use strict';

/**
 * MDStudio — Pro licensing (same pattern as the other LxStudio extensions).
 *
 * A license key is verified against the shared license Worker over
 * POST /verify; on success the key is stored in VS Code global state and
 * Pro features (DOCX / EPUB) unlock. No telemetry, no other network call.
 */

const DEFAULT_VERIFY_ENDPOINT = 'https://snapmark-license.463102527.workers.dev/verify';
// Real Paddle price (product built 2026-12-07, $9.00 one-time buyout).
// The same value lives in package.json "mdstudio.buyoutLink" default.
const DEFAULT_BUYOUT_LINK = 'https://snapmark-t3-checkout.pages.dev/pay?priceId=pri_01m95tqtnft5s6wdh0ahhbd6ye';

async function verifyLicense(endpoint, license) {
  const url = (endpoint || DEFAULT_VERIFY_ENDPOINT).trim();
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ license })
    });
    if (!res.ok) return { ok: false, error: 'License service returned ' + res.status };
    const data = await res.json().catch(() => ({}));
    if (data.valid) return { ok: true, plan: data.plan, billing: data.billing };
    return { ok: false, error: data.error || 'Invalid license key.' };
  } catch (e) {
    return { ok: false, error: 'Could not reach license service: ' + String(e.message || e) };
  }
}

/**
 * Read configuration through a getter so this module stays free of a
 * `vscode` import (the MCP server reuses it without the extension host).
 * `get` is (key, fallback) => value.
 */
function readConfig(get) {
  const g = (k, d) => {
    const v = get ? get(k, d) : d;
    return (v === undefined || v === null || v === '') ? d : v;
  };
  return {
    verifyEndpoint: g('verifyEndpoint', DEFAULT_VERIFY_ENDPOINT),
    buyoutLink: g('buyoutLink', DEFAULT_BUYOUT_LINK),
    outputFolder: g('outputFolder', ''),
    docxFilenameFont: g('docxFilenameFont', 'Arial'),
    docxFontCjk: g('docxFontCjk', 'Microsoft YaHei'),
    pdfHeadless: g('pdfHeadless', true)
  };
}

function isPro(context) {
  return Boolean(context.globalState.get('mdstudio_pro', false));
}

function savePro(context, license) {
  return Promise.all([
    context.globalState.update('mdstudio_pro', true),
    context.globalState.update('mdstudio_license', String(license || '').trim())
  ]);
}

module.exports = { verifyLicense, readConfig, isPro, savePro, DEFAULT_VERIFY_ENDPOINT, DEFAULT_BUYOUT_LINK };
