'use strict';

/**
 * ConflictMate conflict marker parser.
 * Parses standard Git conflict markers:
 *   <<<<<<< HEAD  (ours)
 *   =======
 *   >>>>>>> branch (theirs)
 *
 * Line numbers returned are 0-based (internal) and 1-based (for display).
 */

const MARKER_OURS   = '<<<<<<<';
const MARKER_SEP    = '=======';
const MARKER_THEIRS = '>>>>>>>';

/**
 * Parse all conflict blocks in a text.
 * @param {string} text
 * @returns {Array<{index:number, startLine:number, oursLine:number, sepLine:number,
 *   theirsLine:number, endLine:number, ours:string, theirs:string}>}
 */
function parseConflicts(text) {
  const lines = text.split('\n');
  const blocks = [];
  let i = 0;
  let index = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (line.startsWith(MARKER_OURS)) {
      const startLine = i;
      const oursLine = i;
      let sepLine = -1;
      let theirsLine = -1;
      let endLine = -1;
      const ours = [];
      const theirs = [];
      let j = i + 1;

      // Collect ours until separator.
      while (j < lines.length) {
        if (lines[j].startsWith(MARKER_SEP)) {
          sepLine = j;
          break;
        }
        ours.push(lines[j]);
        j++;
      }

      if (sepLine !== -1) {
        j = sepLine + 1;
        while (j < lines.length) {
          if (lines[j].startsWith(MARKER_THEIRS)) {
            theirsLine = j;
            endLine = j;
            break;
          }
          theirs.push(lines[j]);
          j++;
        }
      }

      if (sepLine !== -1 && endLine !== -1) {
        blocks.push({
          index: index++,
          startLine,
          oursLine,
          sepLine,
          theirsLine,
          endLine,
          ours: ours.join('\n').replace(/^\n+|\n+$/g, ''),
          theirs: theirs.join('\n').replace(/^\n+|\n+$/g, ''),
        });
        i = endLine + 1;
        continue;
      }
    }
    i++;
  }

  return blocks;
}

/** Count conflict blocks. */
function countConflicts(text) {
  return parseConflicts(text).length;
}

/**
 * Apply resolution strategies to text and return the resolved text.
 * @param {string} text
 * @param {Array<{index:number, strategy:'ours'|'theirs'|'both'}>} resolutions
 * @returns {{text:string, applied:number}}
 */
function applyResolutions(text, resolutions) {
  const blocks = parseConflicts(text);
  const map = new Map();
  for (const r of resolutions) {
    if (r && typeof r.index === 'number' && r.strategy) map.set(r.index, r.strategy);
  }

  const lines = text.split('\n');
  // Apply from last block to first so earlier offsets stay valid.
  for (let b = blocks.length - 1; b >= 0; b--) {
    const block = blocks[b];
    const strategy = map.get(block.index);
    if (!strategy) continue;

    const replacement = strategyText(block, strategy);
    const before = lines.slice(0, block.startLine);
    const after = lines.slice(block.endLine + 1);
    const out = before.concat(replacement.length ? replacement : ['']).concat(after);
    lines.length = 0;
    lines.push(...out);
  }

  return { text: lines.join('\n'), applied: map.size };
}

/**
 * Build replacement lines for a block given a strategy.
 * "both" keeps ours then theirs (separated by a blank line).
 */
function strategyText(block, strategy) {
  if (strategy === 'ours') return block.ours ? block.ours.split('\n') : [''];
  if (strategy === 'theirs') return block.theirs ? block.theirs.split('\n') : [''];
  // both: ours + blank + theirs
  const parts = [];
  if (block.ours) parts.push(...block.ours.split('\n'));
  parts.push('');
  if (block.theirs) parts.push(...block.theirs.split('\n'));
  return parts;
}

/** Get the full raw text of one conflict block. */
function blockText(text, block) {
  const lines = text.split('\n');
  return lines.slice(block.startLine, block.endLine + 1).join('\n');
}

module.exports = { parseConflicts, countConflicts, applyResolutions, strategyText, blockText };
