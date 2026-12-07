/*
 * eduImages.en.js — op edu-card reference-image map (opId → gallery reference image).
 *
 * Purpose: the gallery (public/codeimages/) has a set of encoding reference images that
 * "some op in this toolbox can auto-parse" (pigpen / Bacon / Braille / Polybius /
 * tap code / ADFGX / Morse variants…). Attaching these images to the corresponding op's
 * edu card lets users see the glyph/coordinate reference table right on the decode page,
 * without digging through the gallery.
 *
 * Why a standalone table (not folded into an eduContent shard):
 * eduContent's Object.assign is a **shallow merge** — a later shard object with the same
 * opId **entirely overrides** the earlier one. If image data were put in a new shard,
 * it would drag down and override that op's existing {what/principle/examples...}.
 * So the image map is maintained separately, and renderEduCard looks up this table
 * separately to overlay-render it — zero override risk, zero coupling.
 *
 * Contract: export default { [opId]: { src, cap } | Array<{src,cap}> }.
 * src is the image path relative to index.html (public/codeimages/xxx)
 * cap is the caption (describes what the image is)
 * One op can carry multiple images (e.g. morse has circular/mountain variant charts) → use an array.
 *
 * Red line: pure data, no import, no side effects. Only fill in opIds that truly exist in
 * the registry + files that truly exist in the gallery.
 * Image copyright: the 224-encoding images (webp/png) from similar tools belong to that
 * tool's studio, credited within this box; the svgs polybius/tapcode/adfgx/adfgvx are
 * made in-house (public-domain classic cipher rule tables), as are american-morse /
 * morse-rhythm / wabun / futhark / counting-rods / alien-alphabet / chuck-unary /
 * cardan-grille / tadpole / wingdings-zapf (per-image sources in the engineering archive).
 * baudot/decabit/pollux/morbit/straddle-checkerboard are likewise in-house (table values
 * taken from this tool's op runtime, slot-checked 363/0; provenance and licenses are archived in the project sources.md).
 */
export default {
"dcode-extras-2026-10/sym-klingon": [{"src":"public/codeimages/source-symbols/extended/klingon-language-complete-table-0.png","cap":"Original pIqaD alphabet (standard I; legacy local input i). dCode.fr · CC-BY (version unspecified); source HTML table screenshot, not redrawn."}],
"dcode-extras-2026-10/sym-kaktovik-uni": [{"src":"public/codeimages/source-symbols/extended/kaktovik-numerals-complete-table-0.png","cap":"Original Kaktovik digits 0..19; image column works independently of the source Unicode font. dCode.fr · CC-BY (version unspecified); source HTML table screenshot, not redrawn."}],
"dcode-extras-2026-10/sym-braille-gs8": [{"src":"public/codeimages/source-symbols/extended/gs8-braille-code-complete-table-0.png","cap":"Original GS8 letter table; differs from the legacy compatibility mapping explained in the article. dCode.fr · CC-BY (version unspecified); source HTML table screenshot, not redrawn."}],
"dcode-extras-2026-10/sym-altcodes": [{"src":"public/codeimages/source-symbols/extended/alt-codes-converter-table-0.png","cap":"Source graphic control-character table (CP850 low values); it does not cover the local CP437 high range. dCode.fr · CC-BY (version unspecified); source HTML table screenshot, not redrawn."}],
"dcode-extras-2026-10/d1-albhed": [{"src":"public/codeimages/source-symbols/extended/langage-al-bhed-final-fantasy-complete-table-0.png","cap":"Original Al Bhed upper/lowercase glyphs; local output uses Latin substitution letters. dCode.fr · CC-BY (version unspecified); source HTML table screenshot, not redrawn."},{"src":"public/codeimages/source-symbols/extended/langage-al-bhed-final-fantasy-complete-table-1.png","cap":"Original Al Bhed upper/lowercase glyphs; local output uses Latin substitution letters. dCode.fr · CC-BY (version unspecified); source HTML table screenshot, not redrawn."}],
"dcode-extras-2026-10/d1-code-claw": [{"src":"public/codeimages/source-symbols/extended/code-griffe-gregor-complete-table-0.png","cap":"Original Gregor Transmission Tree table; Code of Claw substitution precedes this representation. dCode.fr · CC-BY (version unspecified); source HTML table screenshot, not redrawn."}],
"dcode-extras-2026-10/d1-rank-anchor": [{"src":"public/codeimages/source-symbols/extended/code-k7-cassette-complete-table-0.png","cap":"Original K7 table; use anchor=K, value=7, scheme=cyclic. dCode.fr · CC-BY (version unspecified); source HTML table screenshot, not redrawn."}],
"dcode-extras-2026-10/d1-greek-rank": [{"src":"public/codeimages/source-symbols/extended/rang-alphabet-grec-complete-table-0.png","cap":"Original Greek alphabet positions 1..24. dCode.fr · CC-BY (version unspecified); source HTML table screenshot, not redrawn."}],
"dcode-extras-2026-10/d1-cv-rank": [{"src":"public/codeimages/source-symbols/extended/chiffre-rang-consonnes-voyelles-complete-table-0.png","cap":"Original consonant/vowel positions; Y is a vowel by this table convention. dCode.fr · CC-BY (version unspecified); source HTML table screenshot, not redrawn."},{"src":"public/codeimages/source-symbols/extended/chiffre-rang-consonnes-voyelles-complete-table-1.png","cap":"Original consonant/vowel positions; Y is a vowel by this table convention. dCode.fr · CC-BY (version unspecified); source HTML table screenshot, not redrawn."}],
"dcode-extras-2026-10/d1-prime-subst": [{"src":"public/codeimages/source-symbols/extended/substitution-nombres-premiers-complete-table-0.png","cap":"Original first-26-primes alphabet table. dCode.fr · CC-BY (version unspecified); source HTML table screenshot, not redrawn."}],
"dcode-extras-2026-10/d1-mirror-digits": [{"src":"public/codeimages/source-symbols/extended/chiffres-miroir-complete-table-0.png","cap":"Actual left/right mirror-digit images; these differ from the local legacy digit swap. dCode.fr · CC-BY (version unspecified); source HTML table screenshot, not redrawn."}],
"dcode-extras-2026-10/d1-tomtom": [{"src":"public/codeimages/source-symbols/extended/code-tom-tom-complete-table-0.png","cap":"Original Hayden Tom-Tom slash alphabet; preserve separators. dCode.fr · CC-BY (version unspecified); source HTML table screenshot, not redrawn."}],
"dcode-extras-2026-10/d1-naknak": [{"src":"public/codeimages/source-symbols/extended/code-nak-nak-complete-table-0.png","cap":"Original Nak-Nak nibble table; case and punctuation are significant. dCode.fr · CC-BY (version unspecified); source HTML table screenshot, not redrawn."}],
"dcode-extras-2026-10/d1-scream": [{"src":"public/codeimages/source-symbols/extended/code-cris-xkcd-complete-table-0.png","cap":"Original Scream diacritic-A table; a symbol may contain several code points. dCode.fr · CC-BY (version unspecified); source HTML table screenshot, not redrawn."}],
"dcode-extras-2026-10/d1-mac-option": [{"src":"public/codeimages/source-symbols/extended/code-touche-option-mac-complete-table-0.png","cap":"Original 93-pair Option table; four uppercase/lowercase pairs share outputs. dCode.fr · CC-BY (version unspecified); source HTML table screenshot, not redrawn."}],
"dcode-extras-2026-10/d1-tictactoe": [{"src":"public/codeimages/source-symbols/extended/tic-tac-toe-source-table-0.png","cap":"Original Tic-Tac-Toe 26 glyph positions; the 27th cell is unassigned. dCode.fr · CC-BY (version unspecified); source HTML table screenshot, not redrawn."}],
"dcode-extras-2026-10/sym-pigpen": [{"src":"public/codeimages/source-symbols/pigpen/source-alphabet.png","cap":"Original classic Pigpen table; legacy extension V tokens for W..Z differ from this image. dCode.fr · CC-BY (version unspecified); source HTML table screenshot, not redrawn."}],
  "dcode-extras-2026-10/d3-letterboxed": {"src":"public/codeimages/source-games/letterboxed-source-layout.png","cap":"Original dCode.fr Letter Boxed layout captured from its HTML table. It explains side membership; it is not an interactive local board. CC-BY (version unspecified)."},
  "dcode-extras-2026-10/d3-card": {"src":"public/codeimages/source-games/cards-source-figures.png","cap":"Original dCode.fr table of twelve French court-card faces and traditional figures, captured without redrawing. French text is retained; figure names are not universal to every deck pattern. CC-BY (version unspecified)."},
  "dcode-extras-2026-10/e3-fillapix": {"src":"public/codeimages/source-games/fillapix-source-example.png","cap":"Original dCode.fr screenshot: a 3×3 Fill-A-Pix clue grid and its center-inclusive solution. Unredrawn; CC-BY (version unspecified)."},
  "dcode-extras-2026-10/e3-tectonic": {"src":"public/codeimages/source-games/tectonic-source-example.png","cap":"Original dCode.fr Tectonic figure, captured without redrawing. Regions and digits illustrate standard rules, without an orthogonal nonconsecutive constraint. CC-BY (version unspecified)."},
  "dcode-extras-2026-10/game-set": {"src":"public/codeimages/source-games/set-rule-examples.png","cap":"Original dCode.fr screenshot: the upper triple is a SET and the lower is not. Every attribute must be all equal or all different. Unredrawn French source image; CC-BY (version unspecified)."},
  "dcode-extras-2026-10/game-kakuro": {"src":"public/codeimages/source-games/kakuro-two-digit-sums.png","cap":"Original dCode.fr two-digit sum table, for a single run rather than a complete Kakuro board. Unredrawn source table; CC-BY (version unspecified)."},
  dancingMen: {"src":"public/codeimages/source-symbols/dancing-men/source-alphabet.png","cap":"Original dCode.fr chart screenshot · CC-BY. Source glyphs retained; no redraw."},
  bacon: { src: "public/codeimages/bacon.png", cap: "Bacon cipher A/B five-bit letter reference table" },
  braille: { src: "public/codeimages/braille.png", cap: "Braille 6-dot ↔ letter reference table" },
  color: { src: "public/codeimages/color.webp", cap: "Color encoding reference" },
  dna: { src: "public/codeimages/dna.webp", cap: "DNA base codon ↔ letter reference table" },
  foursquare: { src: "public/codeimages/foursquare.webp", cap: "Four-square cipher 4-grid square diagram" },
  pigpen: {"src":"public/codeimages/source-symbols/pigpen/source-alphabet.png","cap":"Original dCode.fr chart screenshot · CC-BY. Source glyphs retained; no redraw."},
  semaphore: {"src":"public/codeimages/source-symbols/semaphore/source-alphabet.png","cap":"Original dCode.fr chart screenshot · CC-BY. Source glyphs retained; no redraw."},
  polybius: { src: "public/codeimages/polybius.svg", cap: "Polybius 5×5 square (letter → row-column coordinate)" },
  adfgx: { src: "public/codeimages/adfgx.svg", cap: "ADFGX 5×5 cipher table (letter → double code A/D/F/G/X)" },
  adfgvx: { src: "public/codeimages/adfgvx.svg", cap: "ADFGVX 6×6 cipher table (26 letters + 10 digits → double code A/D/F/G/V/X)" },
  tapCode: { src: "public/codeimages/tapcode.svg", cap: "Tap code 5×5 table (row taps · pause · column taps)" },
  morse: [
    { src: "public/codeimages/morseircle.webp", cap: "Circular Morse reference dial" },
    { src: "public/codeimages/morsemountain.webp", cap: "Mountain-shape Morse reference chart" },
  ],
  americanMorse: { src: "public/codeimages/american-morse.svg", cap: "American Morse code table (. dot, - dash, _ long dash; spaces inside a code = internal gap)" },
  morseRhythm: { src: "public/codeimages/morse-rhythm.svg", cap: "Morse dot/dash symbol variant normalization chart (·− ↔ .-)" },
  wabun: { src: "public/codeimages/wabun.svg", cap: "Wabun (Japanese) Morse standard table (katakana/marks ↔ dots-dashes)" },
  futhark: { src: "public/codeimages/futhark.svg", cap: "Runic reference table (Elder 24 + Younger 16 + decode variants)" },
  countingRods: { src: "public/codeimages/counting-rods.svg", cap: "Counting rods: vertical/horizontal forms (units vertical, tens horizontal)" },
  alienAlphabet: { src: "public/codeimages/alien-alphabet.svg", cap: "Alien alphabet 26-symbol reference table (Unicode set, dCode table)" },
  chuckUnary: { src: "public/codeimages/chuck-unary.svg", cap: "Chuck Norris unary code rule chart (bitstream → runs → 0/00 groups)" },
  cardanGrille: { src: "public/codeimages/cardan-grille.svg", cap: "Cardan grille principle (X solid cells, _ holes; read letters through holes)" },
  tadpole: { src: "public/codeimages/tadpole.svg", cap: "Tadpole cipher 16 symbols ↔ hex nibble reference table" },
  wingdings: { src: "public/codeimages/wingdings-zapf.svg", cap: "Zapf Dingbats code table (wingdings op zapf range 0x21-0x7E)" },
  baudot: { src: "public/codeimages/baudot.svg", cap: "Baudot code table (ITA2/ITA1 letters + figures, 5-bit codes)" },
  decabit: { src: "public/codeimages/decabit.svg", cap: "Decabit pulse code table (values 0-126 ↔ 10-symbol +/− patterns)" },
  pollux: { src: "public/codeimages/pollux.svg", cap: "Pollux cipher symbol mapping (dot/dash/separator symbol sets)" },
  morbit: { src: "public/codeimages/morbit.svg", cap: "Morbit cipher symbol-pair ↔ digit reference (rank from 9-char key)" },
  straddleCheckerboard: { src: "public/codeimages/straddle-checkerboard.svg", cap: "Straddle checkerboard 3×10 board (top row 8 high-frequency letters + two blank-column prefixes)" },
  scoutStick: [{"src":"public/codeimages/source-symbols/scout-stick/classic-chart.png","cap":"Original image: dCode.fr · CC-BY · classic"},{"src":"public/codeimages/source-symbols/scout-stick/samurai-chart.png","cap":"Original image: dCode.fr · CC-BY · samurai"}],
};
