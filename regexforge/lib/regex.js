'use strict';

/**
 * RegexForge regex utilities (Node side).
 * Provides safe RegExp construction, match/group extraction, catastrophic
 * backtracking heuristics, and JS -> Python/Go/Rust flavor conversion.
 */

/** Build a RegExp safely; returns { regex, error }. */
function buildRegExp(pattern, flags) {
  try {
    return { regex: new RegExp(pattern, flags || ''), error: null };
  } catch (e) {
    return { regex: null, error: String(e.message || e) };
  }
}

/** Run all matches of a pattern against text; returns match/groups info. */
function testPattern(pattern, flags, text) {
  const { regex, error } = buildRegExp(pattern, flags);
  if (error || !regex) return { valid: false, error, matches: [] };
  const out = [];
  try {
    const re = new RegExp(regex.source, regex.flags.includes('g') ? regex.flags : regex.flags + 'g');
    let m;
    let guard = 0;
    while ((m = re.exec(text)) !== null && guard < 5000) {
      const groups = {};
      if (m.groups) {
        for (const k of Object.keys(m.groups)) groups[k] = m.groups[k];
      }
      out.push({ match: m[0], index: m.index, groups });
      if (m.index === re.lastIndex) re.lastIndex++;
      guard++;
    }
  } catch (e) {
    return { valid: false, error: String(e.message || e), matches: out };
  }
  return { valid: true, error: null, matches: out };
}

/**
 * Heuristic detection of potentially catastrophic backtracking patterns.
 * Returns a list of suspicious sub-patterns.
 */
function detectCatastrophic(pattern) {
  const warnings = [];
  const patterns = [
    { re: /\([^)]*\*[^)]*\)\+/,      hint: 'nested quantifier (a*)+' },
    { re: /\([^)]*\+[^)]*\)\*/,      hint: 'nested quantifier (a+)*' },
    { re: /\([^)]*\+[^)]*\)\+/,      hint: 'nested quantifier (a+)+' },
    { re: /\(\?:[^)]*[*+][^)]*\)[*+]/, hint: 'nested non-capturing quantifier' },
    { re: /(\.\*){2,}/,               hint: 'multiple wildcards .*.*' },
    { re: /\([^)]*\|\s*[^)]*\)[+*]/, hint: 'alternation followed by quantifier (a|b)+' },
  ];
  for (const p of patterns) {
    const m = pattern.match(p.re);
    if (m) warnings.push({ sub: m[0], hint: p.hint });
  }
  return warnings;
}

/** Convert a JS regex (pattern) to another flavor; returns the converted pattern. */
function convertFlavor(pattern, flavor) {
  if (flavor === 'js') return pattern;
  if (flavor === 'python') {
    // JS named group (?<name>...) -> Python (?P<name>...)
    let out = pattern.replace(/\(\?<([A-Za-z_][A-Za-z0-9_]*)>/g, '(?P<$1>');
    out = out.replace(/\(\?P</g, '(?P<');
    return out;
  }
  if (flavor === 'go' || flavor === 'rust') {
    // JS named group (?<name>...) -> (?P<name>...)
    return pattern.replace(/\(\?<([A-Za-z_][A-Za-z0-9_]*)>/g, '(?P<$1>');
  }
  return pattern;
}

/** Map JS flags to another flavor's flags (best effort). */
function convertFlags(flags, flavor) {
  const f = flags || '';
  if (flavor === 'python') {
    // JS i/m/s -> python re.I/M/S; g (global) has no python equivalent (findall).
    return f;
  }
  if (flavor === 'go' || flavor === 'rust') {
    return f.replace(/g/g, '');
  }
  return f;
}

module.exports = { buildRegExp, testPattern, detectCatastrophic, convertFlavor, convertFlags };
