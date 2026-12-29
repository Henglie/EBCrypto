// Independent vector layout. Element numbers, symbols and names:
// https://iupac.qmul.ac.uk/AtWt/ (Table 2); no atomic-weight values are displayed.
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const entries = `H Hydrogen;He Helium;Li Lithium;Be Beryllium;B Boron;C Carbon;N Nitrogen;O Oxygen;F Fluorine;Ne Neon;
Na Sodium;Mg Magnesium;Al Aluminium;Si Silicon;P Phosphorus;S Sulfur;Cl Chlorine;Ar Argon;
K Potassium;Ca Calcium;Sc Scandium;Ti Titanium;V Vanadium;Cr Chromium;Mn Manganese;Fe Iron;Co Cobalt;Ni Nickel;Cu Copper;Zn Zinc;Ga Gallium;Ge Germanium;As Arsenic;Se Selenium;Br Bromine;Kr Krypton;
Rb Rubidium;Sr Strontium;Y Yttrium;Zr Zirconium;Nb Niobium;Mo Molybdenum;Tc Technetium;Ru Ruthenium;Rh Rhodium;Pd Palladium;Ag Silver;Cd Cadmium;In Indium;Sn Tin;Sb Antimony;Te Tellurium;I Iodine;Xe Xenon;
Cs Caesium;Ba Barium;La Lanthanum;Ce Cerium;Pr Praseodymium;Nd Neodymium;Pm Promethium;Sm Samarium;Eu Europium;Gd Gadolinium;Tb Terbium;Dy Dysprosium;Ho Holmium;Er Erbium;Tm Thulium;Yb Ytterbium;Lu Lutetium;
Hf Hafnium;Ta Tantalum;W Tungsten;Re Rhenium;Os Osmium;Ir Iridium;Pt Platinum;Au Gold;Hg Mercury;Tl Thallium;Pb Lead;Bi Bismuth;Po Polonium;At Astatine;Rn Radon;
Fr Francium;Ra Radium;Ac Actinium;Th Thorium;Pa Protactinium;U Uranium;Np Neptunium;Pu Plutonium;Am Americium;Cm Curium;Bk Berkelium;Cf Californium;Es Einsteinium;Fm Fermium;Md Mendelevium;No Nobelium;Lr Lawrencium;
Rf Rutherfordium;Db Dubnium;Sg Seaborgium;Bh Bohrium;Hs Hassium;Mt Meitnerium;Ds Darmstadtium;Rg Roentgenium;Cn Copernicium;Nh Nihonium;Fl Flerovium;Mc Moscovium;Lv Livermorium;Ts Tennessine;Og Oganesson`;
export const elements = entries.split(';').map((entry, i) => {
  const [symbol, name] = entry.trim().split(/\s+/);
  return { number: i + 1, symbol, name };
});
const rows = [
  [1, ...Array(16).fill(0), 2],
  [3, 4, ...Array(10).fill(0), 5, 6, 7, 8, 9, 10],
  [11, 12, ...Array(10).fill(0), 13, 14, 15, 16, 17, 18],
  Array.from({ length: 18 }, (_, i) => i + 19),
  Array.from({ length: 18 }, (_, i) => i + 37),
  [55, 56, -57, ...Array.from({ length: 15 }, (_, i) => i + 72)],
  [87, 88, -89, ...Array.from({ length: 15 }, (_, i) => i + 104)],
];
const colors = { main: '#e5edf8', central: '#e4efeb', ln: '#f5e9d5', ac: '#ece5f5' };
const width = 1840, height = 1230, x0 = 64, y0 = 176, dx = 96, dy = 104;
export function renderPeriodicTable() {
  assert.equal(elements.length, 118);
  const out = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="title desc">`,
    '<title id="title">元素周期表 · Periodic Table of Elements</title>',
    '<desc id="desc">118 elements with atomic numbers, symbols and English names. Groups 1–18 and periods 1–7. Lanthanoids 57–71 and actinoids 89–103 are shown below the main table. Colors distinguish layout regions, not electron configurations.</desc>',
    '<rect width="1840" height="1230" rx="24" fill="#fafbf9"/>',
    '<g font-family="Arial, Microsoft YaHei, sans-serif" fill="#20313e">',
    '<text x="64" y="65" font-size="34" font-weight="700">元素周期表</text>',
    '<text x="64" y="106" font-size="25" letter-spacing="1">PERIODIC TABLE OF ELEMENTS</text>',
    '<text x="1776" y="67" text-anchor="end" font-size="18">118 ELEMENTS · ATOMIC NUMBER / SYMBOL / NAME</text>',
    '<text x="1776" y="105" text-anchor="end" font-size="16">族 Groups 1–18 · 周期 Periods 1–7</text>',
  ];
  const text = (x, y, content, size, extra = '') => out.push(`<text x="${x}" y="${y}" font-size="${size}" ${extra}>${content}</text>`);
  const seen = [];
  const cell = (number, col, y, region) => {
    const e = elements[number - 1], x = x0 + col * dx;
    seen.push(number);
    out.push(`<g data-number="${number}" data-symbol="${e.symbol}" data-name="${e.name}" transform="translate(${x} ${y})">`,
      `<title>${number} · ${e.symbol} · ${e.name}</title>`,
      `<rect width="90" height="96" rx="8" fill="${colors[region]}" stroke="#9baab4" stroke-width="1"/>`,
      `<text x="10" y="21" font-size="15" font-weight="600">${number}</text>`,
      `<text x="45" y="57" text-anchor="middle" font-size="32" font-weight="700">${e.symbol}</text>`,
      `<text x="45" y="80" text-anchor="middle" font-size="${e.name.length > 11 ? 10.5 : 12}">${e.name}</text>`, '</g>');
  };
  for (let col = 0; col < 18; col++) text(x0 + col * dx + 45, 160, col + 1, 16, 'text-anchor="middle" font-weight="600"');
  rows.forEach((row, index) => {
    const y = y0 + index * dy;
    text(35, y + 55, index + 1, 17, 'text-anchor="middle" font-weight="600"');
    row.forEach((number, col) => {
      if (number > 0) cell(number, col, y, col > 1 && col < 12 ? 'central' : 'main');
      if (number < 0) {
        const ln = number === -57, x = x0 + col * dx;
        out.push(`<rect x="${x}" y="${y}" width="90" height="96" rx="8" fill="${colors[ln ? 'ln' : 'ac']}" stroke="#9baab4" stroke-dasharray="4 3"/>`);
        text(x + 45, y + 40, ln ? '57–71' : '89–103', 20, 'text-anchor="middle" font-weight="700"');
        text(x + 45, y + 70, ln ? 'La–Lu ↓' : 'Ac–Lr ↓', 15, 'text-anchor="middle"');
      }
    });
  });
  // The upper central gap is reserved for an enlarged reading key.
  out.push('<rect x="360" y="210" width="90" height="96" rx="8" fill="#fff" stroke="#9baab4"/>');
  text(370, 231, '1', 15); text(405, 267, 'H', 32, 'text-anchor="middle" font-weight="700"');
  text(405, 290, 'Hydrogen', 12, 'text-anchor="middle"');
  text(480, 231, '原子序数 / Atomic number', 17);
  text(480, 265, '元素符号 / Symbol', 20, 'font-weight="600"');
  text(480, 295, '英文名称 / English name', 17);
  text(360, 342, '按原子序数排列 · Ordered by atomic number', 17);
  text(360, 373, '颜色仅区分排版区域 · Colors mark layout regions', 15);
  for (const [start, y, label, region] of [[57, 940, '镧系 / Lanthanoids', 'ln'], [89, 1044, '锕系 / Actinoids', 'ac']]) {
    text(64, y + 35, label, 17, 'font-weight="600"');
    text(64, y + 65, `${start}–${start + 14}`, 16);
    for (let i = 0; i < 15; i++) cell(start + i, i + 3, y, region);
  }
  assert.deepEqual(seen.sort((a, b) => a - b), Array.from({ length: 118 }, (_, i) => i + 1));
  text(64, 1180, '编号、符号与英文名 / Numbers, symbols and names: IUPAC · iupac.qmul.ac.uk/AtWt/', 16);
  text(64, 1208, '独立绘制矢量参考图 · Independent vector reference · 不含原子量 / Atomic weights not shown', 15);
  out.push('</g></svg>');
  return out.join('\n') + '\n';
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await writeFile(new URL('../../public/codeimages/periodic-table.svg', import.meta.url), renderPeriodicTable());
  console.log(JSON.stringify({ file: 'public/codeimages/periodic-table.svg', elements: elements.length, width, height }));
}
