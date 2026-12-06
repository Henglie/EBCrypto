// Optional education owned by a registered operation. Registration/unloading
// governs its lifetime; content and algorithms remain independent of the UI.
export function operationEducation(op, locale = 'zh') {
  const entries = op?.education;
  if (!entries || typeof entries !== 'object') return null;
  const chinese = ['zh', 'bo', 'ug', 'za-Latn', 'mn-Mong'].includes(locale);
  return (chinese ? entries.zh : entries[locale] || entries.en || entries.zh) || null;
}

export function operationEducationAliases(operations) {
  return Object.fromEntries(operations.flatMap(op => {
    if (!op.education) return [];
    const aka = [...new Set(Object.values(op.education).flatMap(entry => Array.isArray(entry?.aka) ? entry.aka : []))];
    return aka.length ? [[op.id, aka]] : [];
  }));
}
