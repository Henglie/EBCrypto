/** Decimal Bulls & Cows history carrier. Digits are strings so zero prefixes survive.
 * Rules and source notation: https://www.dcode.fr/solveur-bulls-and-cows
 * A is an exact-position match; B is a remaining multiset match.
 */
const fail = (code, message) => { throw Object.assign(new Error(message), { code }); };
export const BULLS_HISTORY_MAX_ROWS = 100;
export function parseBullsHistory(value) {
  const text = String(value ?? '');
  if (text.length > 16384) fail('BULLS_HISTORY_LIMIT', 'History text exceeds 16 KiB.');
  const lines = text.split(/[\n;,]+/).map(line => line.trim()).filter(Boolean);
  if (lines.length > BULLS_HISTORY_MAX_ROWS) fail('BULLS_HISTORY_ROWS', 'Use at most 100 history rows.');
  const rows = lines.map(line => {
    const match = line.replace(/\s/g, '').match(/^(\d{3,6}):(\d+)A(\d+)B$/i);
    if (!match) fail('BULLS_HISTORY_SYNTAX', 'Each row must be a 3–6 digit guess followed by :xAyB.');
    return { guess: match[1], bulls: String(Number(match[2])), cows: String(Number(match[3])) };
  });
  if (rows.length) validateBullsHistory(rows);
  return rows;
}
export function serializeBullsHistory(rows) {
  if (!Array.isArray(rows) || rows.length > BULLS_HISTORY_MAX_ROWS) fail('BULLS_HISTORY_ROWS', 'Use at most 100 history rows.');
  return rows.map(row => `${String(row.guess ?? '')}:${String(row.bulls ?? '')}A${String(row.cows ?? '')}B`).join('\n');
}
export function validateBullsHistory(rows) {
  if (!Array.isArray(rows) || rows.length < 1 || rows.length > BULLS_HISTORY_MAX_ROWS) fail('BULLS_HISTORY_ROWS', 'Enter 1–100 history rows.');
  const width = String(rows[0]?.guess ?? '').length;
  for (const row of rows) {
    if (!row || !/^\d{3,6}$/.test(row.guess)) fail('BULLS_HISTORY_GUESS', 'Guesses must contain 3–6 decimal digits.');
    if (row.guess.length !== width) fail('BULLS_HISTORY_WIDTH', 'All guesses must have the same length.');
    const validCount = value => /^\d+$/.test(String(value)) && Number.isSafeInteger(Number(value));
    if (!validCount(row.bulls) || !validCount(row.cows)) fail('BULLS_HISTORY_SCORE', 'A and B must be nonnegative integers.');
    if (Number(row.bulls) + Number(row.cows) > width) fail('BULLS_HISTORY_SCORE', 'A + B must not exceed the guess length.');
  }
  return rows;
}
export function bullsHistoryError(error, locale = 'en') {
  if (locale !== 'zh') return error.message;
  return {
    BULLS_HISTORY_LIMIT: '历史文本不能超过 16 KiB。',
    BULLS_HISTORY_ROWS: '请填写 1 至 100 条历史记录。',
    BULLS_HISTORY_SYNTAX: '文本格式为 3 至 6 位数字猜测:xAyB，每行一条。',
    BULLS_HISTORY_GUESS: '每次猜测必须是 3 至 6 位十进制数字，可保留前导 0。',
    BULLS_HISTORY_WIDTH: '所有猜测的位数必须相同。',
    BULLS_HISTORY_SCORE: 'A、B 必须为非负整数，且 A+B 不能超过猜测位数。',
  }[error.code] || error.message;
}
