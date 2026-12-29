// Shared presentation identifiers; the standalone cipher core has no registry dependency.
export const AEGIS_VARIANTS = Object.freeze([
  ['128l', '128L', '128L', 16, 32], ['128x2', '128X2', '128X2', 16, 64],
  ['128x4', '128X4', '128X4', 16, 128], ['256', '256', '256', 32, 16],
  ['256x2', '256X2', '256X2', 32, 32], ['256x4', '256X4', '256X4', 32, 64],
  ['256-siv', '256Siv', '256-SIV', 64, 16],
].map(([variant, suffix, label, keyBytes, rate]) => Object.freeze({
  variant, id: `aegis${suffix}`, macId: keyBytes === 64 ? null : `aegisMac${suffix}`,
  label, keyBytes, rate, siv: keyBytes === 64,
})));
