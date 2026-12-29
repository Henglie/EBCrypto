// Explicit policy for operations with optional password protection.
// Legacy automatic calls retain their original password-dependent behavior.
export function protectionParameters(params, cipher) {
  const p = params || {};
  const mode = p.protection ?? 'auto';
  if (!['auto', 'plain', cipher].includes(mode)) throw new Error('Unknown protection mode');
  if (mode === 'auto') return p;
  const password = p.password == null ? '' : String(p.password);
  if (mode === 'plain' && password !== '') throw new Error('Plain mode does not accept a password; choose encrypted mode or clear the password');
  if (mode === cipher && password === '') throw new Error('Encrypted mode requires a nonempty password');
  return { ...p, password };
}
