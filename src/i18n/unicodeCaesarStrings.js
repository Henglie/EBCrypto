import { UNICODE_SCRIPT_LABELS } from '../core/unicodeCaesarScripts.js';

export function unicodeCaesarScriptStrings(en) {
  const entries = {};
  for (const [script, pair] of Object.entries(UNICODE_SCRIPT_LABELS)) {
    entries[`op.unicodeCaesar.param.script.${script}`] = en ? pair[1] : pair[0];
  }
  return entries;
}
