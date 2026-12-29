// Deterministic coordinate/character reference chart, no geographic borders or map data.
// Source contract: https://github.com/google/open-location-code/blob/main/Documentation/Specification/olc_definition.adoc
import { writeFile } from 'node:fs/promises';
const alphabet = '23456789CFGHJMPQRVWX';
const x0 = 70, y0 = 70, cell = 60, columns = 18, rows = 9;
const svg = [
  '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="700" viewBox="0 0 1200 700" role="img" aria-labelledby="title desc">',
  '<title id="title">Plus Code / OLC: complete 18 by 9 base grid</title>',
  '<desc id="desc">Each cell spans 20 degrees of latitude and longitude. Latitude character first, longitude character second. Coordinate grid only; no country or territory boundaries.</desc>',
  '<rect width="1200" height="700" fill="#fff"/>',
  '<g font-family="sans-serif" fill="#182b3a" text-anchor="middle">',
  '<text x="600" y="30" font-size="24" font-weight="600">Plus Code / OLC · 18 × 9 · 20° × 20°</text>',
];
for (let row = 0; row < rows; row++) {
  for (let column = 0; column < columns; column++) {
    const x = x0 + column * cell, y = y0 + row * cell;
    const code = alphabet[rows - 1 - row] + alphabet[column];
    svg.push(`<rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="${(row + column) % 2 ? '#eaf2f6' : '#f6f9fb'}" stroke="#6c8494"/>`);
    svg.push(`<text x="${x + cell / 2}" y="${y + 37}" font-size="23" data-code="${code}">${code}</text>`);
  }
}
for (let column = 0; column <= columns; column++) {
  const lon = -180 + column * 20;
  const label = lon === 0 ? '0°' : `${Math.abs(lon)}°${lon < 0 ? 'W' : 'E'}`;
  svg.push(`<text x="${x0 + column * cell}" y="58" font-size="13">${label}</text>`);
}
for (let row = 0; row <= rows; row++) {
  const lat = 90 - row * 20;
  const label = `${Math.abs(lat)}°${lat < 0 ? 'S' : 'N'}`;
  svg.push(`<text x="36" y="${y0 + row * cell + 5}" font-size="14">${label}</text>`);
}
svg.push('<text x="600" y="640" font-size="18">First character: latitude (south → north). Second: longitude (west → east).</text>',
  '<text x="600" y="667" font-size="16">Alphabet: 23456789CFGHJMPQRVWX · Coordinate grid only — no political boundaries.</text>', '</g></svg>');
await writeFile(new URL('../../public/codeimages/olc-base-grid.svg', import.meta.url), svg.join('\n') + '\n');
console.log(JSON.stringify({ file: 'public/codeimages/olc-base-grid.svg', columns, rows, cells: rows * columns }));
