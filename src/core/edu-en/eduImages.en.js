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
 * Pure data, no import, no side effects.
 */
export default {
  "dcode-extras-2026-10/sym-klingon": [
    {
      "src": "public/codeimages/source-symbols/extended/klingon-language-complete-table-0.png",
      "cap": "Original pIqaD alphabet (standard I; legacy local input i). dCode.fr · CC-BY (version unspecified); source HTML table screenshot, not redrawn."
    }
  ],
  "dcode-extras-2026-10/sym-kaktovik-uni": [
    {
      "src": "public/codeimages/source-symbols/extended/kaktovik-numerals-complete-table-0.png",
      "cap": "Original Kaktovik digits 0..19; image column works independently of the source Unicode font. dCode.fr · CC-BY (version unspecified); source HTML table screenshot, not redrawn."
    }
  ],
  "dcode-extras-2026-10/sym-braille-gs8": [
    {
      "src": "public/codeimages/source-symbols/extended/gs8-braille-code-complete-table-0.png",
      "cap": "Original GS8 letter table; differs from the legacy compatibility mapping explained in the article. dCode.fr · CC-BY (version unspecified); source HTML table screenshot, not redrawn."
    }
  ],
  "dcode-extras-2026-10/sym-altcodes": [
    {
      "src": "public/codeimages/source-symbols/extended/alt-codes-converter-table-0.png",
      "cap": "Source graphic control-character table (CP850 low values); it does not cover the local CP437 high range. dCode.fr · CC-BY (version unspecified); source HTML table screenshot, not redrawn."
    }
  ],
  "dcode-extras-2026-10/d1-albhed": [
    {
      "src": "public/codeimages/source-symbols/extended/langage-al-bhed-final-fantasy-complete-table-0.png",
      "cap": "Original Al Bhed upper/lowercase glyphs; local output uses Latin substitution letters. dCode.fr · CC-BY (version unspecified); source HTML table screenshot, not redrawn."
    },
    {
      "src": "public/codeimages/source-symbols/extended/langage-al-bhed-final-fantasy-complete-table-1.png",
      "cap": "Original Al Bhed upper/lowercase glyphs; local output uses Latin substitution letters. dCode.fr · CC-BY (version unspecified); source HTML table screenshot, not redrawn."
    }
  ],
  "dcode-extras-2026-10/d1-code-claw": [
    {
      "src": "public/codeimages/source-symbols/extended/code-griffe-gregor-complete-table-0.png",
      "cap": "Original Gregor Transmission Tree table; Code of Claw substitution precedes this representation. dCode.fr · CC-BY (version unspecified); source HTML table screenshot, not redrawn."
    }
  ],
  "dcode-extras-2026-10/d1-rank-anchor": [
    {
      "src": "public/codeimages/source-symbols/extended/code-k7-cassette-complete-table-0.png",
      "cap": "Original K7 table; use anchor=K, value=7, scheme=cyclic. dCode.fr · CC-BY (version unspecified); source HTML table screenshot, not redrawn."
    }
  ],
  "dcode-extras-2026-10/d1-greek-rank": [
    {
      "src": "public/codeimages/source-symbols/extended/rang-alphabet-grec-complete-table-0.png",
      "cap": "Original Greek alphabet positions 1..24. dCode.fr · CC-BY (version unspecified); source HTML table screenshot, not redrawn."
    }
  ],
  "dcode-extras-2026-10/d1-cv-rank": [
    {
      "src": "public/codeimages/source-symbols/extended/chiffre-rang-consonnes-voyelles-complete-table-0.png",
      "cap": "Original consonant/vowel positions; Y is a vowel by this table convention. dCode.fr · CC-BY (version unspecified); source HTML table screenshot, not redrawn."
    },
    {
      "src": "public/codeimages/source-symbols/extended/chiffre-rang-consonnes-voyelles-complete-table-1.png",
      "cap": "Original consonant/vowel positions; Y is a vowel by this table convention. dCode.fr · CC-BY (version unspecified); source HTML table screenshot, not redrawn."
    }
  ],
  "dcode-extras-2026-10/d1-prime-subst": [
    {
      "src": "public/codeimages/source-symbols/extended/substitution-nombres-premiers-complete-table-0.png",
      "cap": "Original first-26-primes alphabet table. dCode.fr · CC-BY (version unspecified); source HTML table screenshot, not redrawn."
    }
  ],
  "dcode-extras-2026-10/d1-mirror-digits": [
    {
      "src": "public/codeimages/source-symbols/extended/chiffres-miroir-complete-table-0.png",
      "cap": "Actual left/right mirror-digit images; these differ from the local legacy digit swap. dCode.fr · CC-BY (version unspecified); source HTML table screenshot, not redrawn."
    }
  ],
  "dcode-extras-2026-10/d1-tomtom": [
    {
      "src": "public/codeimages/source-symbols/extended/code-tom-tom-complete-table-0.png",
      "cap": "Original Hayden Tom-Tom slash alphabet; preserve separators. dCode.fr · CC-BY (version unspecified); source HTML table screenshot, not redrawn."
    }
  ],
  "dcode-extras-2026-10/d1-naknak": [
    {
      "src": "public/codeimages/source-symbols/extended/code-nak-nak-complete-table-0.png",
      "cap": "Original Nak-Nak nibble table; case and punctuation are significant. dCode.fr · CC-BY (version unspecified); source HTML table screenshot, not redrawn."
    }
  ],
  "dcode-extras-2026-10/d1-scream": [
    {
      "src": "public/codeimages/source-symbols/extended/code-cris-xkcd-complete-table-0.png",
      "cap": "Original Scream diacritic-A table; a symbol may contain several code points. dCode.fr · CC-BY (version unspecified); source HTML table screenshot, not redrawn."
    }
  ],
  "dcode-extras-2026-10/d1-mac-option": [
    {
      "src": "public/codeimages/source-symbols/extended/code-touche-option-mac-complete-table-0.png",
      "cap": "Original 93-pair Option table; four uppercase/lowercase pairs share outputs. dCode.fr · CC-BY (version unspecified); source HTML table screenshot, not redrawn."
    }
  ],
  "dcode-extras-2026-10/d1-tictactoe": [
    {
      "src": "public/codeimages/source-symbols/extended/tic-tac-toe-source-table-0.png",
      "cap": "Original Tic-Tac-Toe 26 glyph positions; the 27th cell is unassigned. dCode.fr · CC-BY (version unspecified); source HTML table screenshot, not redrawn."
    }
  ],
  "dcode-extras-2026-10/sym-pigpen": [
    {
      "src": "public/codeimages/source-symbols/pigpen/source-alphabet.png",
      "cap": "Original classic Pigpen table; legacy extension V tokens for W..Z differ from this image. dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    },
    {
      "src": "public/codeimages/source-dcode-edu/pigpen-cipher-pigpen-construction.png",
      "cap": "Classic Pigpen double-grid and double-X construction diagram for standard layout reference. dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    }
  ],
  "dcode-extras-2026-10/d3-letterboxed": [
    {
      "src": "public/codeimages/source-games/letterboxed-source-layout.png",
      "cap": "Letter Boxed four-side layout example; this toolbox provides an interactive four-side board and side inputs. dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    }
  ],
  "dcode-extras-2026-10/d3-card": {
    "src": "public/codeimages/source-games/cards-source-figures.png",
    "cap": "Original dCode.fr table of twelve French court-card faces and traditional figures, captured without redrawing. French text is retained; figure names are not universal to every deck pattern. CC-BY (version unspecified)."
  },
  "dcode-extras-2026-10/e3-fillapix": {
    "src": "public/codeimages/source-games/fillapix-source-example.png",
    "cap": "Original dCode.fr screenshot: a 3×3 Fill-A-Pix clue grid and its center-inclusive solution. Unredrawn; CC-BY (version unspecified)."
  },
  "dcode-extras-2026-10/e3-tectonic": [
    {
      "src": "public/codeimages/source-games/tectonic-source-example.png",
      "cap": "Tectonic region and digit boundary example (illustrates rule=standard; rule=nonconsecutive is available as an explicit extra mode). dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    }
  ],
  "dcode-extras-2026-10/game-set": [
    {
      "src": "public/codeimages/source-games/set-rule-examples.png",
      "cap": "SET rule example: top triple forms a SET, bottom triple does not (local tool accepts four-character codes like 1RSS across 12 card slots). dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    }
  ],
  "dcode-extras-2026-10/game-kakuro": {
    "src": "public/codeimages/source-games/kakuro-two-digit-sums.png",
    "cap": "Original dCode.fr two-digit sum table, for a single run rather than a complete Kakuro board. Unredrawn source table; CC-BY (version unspecified)."
  },
  "dancingMen": {
    "src": "public/codeimages/source-symbols/dancing-men/source-alphabet.png",
    "cap": "Original dCode.fr chart screenshot · CC-BY. Source glyphs retained; no redraw."
  },
  "bacon": {
    "src": "public/codeimages/bacon.png",
    "cap": "Bacon cipher A/B five-bit letter reference table"
  },
  "braille": [
    {
      "src": "public/codeimages/braille.png",
      "cap": "Braille 6-dot ↔ letter reference table"
    },
    {
      "src": "public/codeimages/source-dcode-edu/alphabet-braille-braille.png",
      "cap": "Braille 6-dot alphabet, number prefix (⠼), and punctuation reference chart. dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    }
  ],
  "color": [
    {
      "src": "public/codeimages/color.webp",
      "cap": "Color encoding reference"
    },
    {
      "src": "public/codeimages/source-dcode-edu/canaux-image-color-venn-diagram.png",
      "cap": "RGB additive and CMY subtractive color mixing Venn diagram. dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    }
  ],
  "dna": {
    "src": "public/codeimages/dna.webp",
    "cap": "DNA base codon ↔ letter reference table"
  },
  "foursquare": {
    "src": "public/codeimages/foursquare.webp",
    "cap": "Four-square cipher 4-grid square diagram"
  },
  "pigpen": [
    {
      "src": "public/codeimages/source-symbols/pigpen/source-alphabet.png",
      "cap": "Classic Pigpen alphabet table (source screenshot). dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    },
    {
      "src": "public/codeimages/source-dcode-edu/pigpen-cipher-pigpen-construction.png",
      "cap": "Pigpen cipher construction diagram showing two 3×3 grids and two X-crosses with distinguishing dots. dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    }
  ],
  "semaphore": {
    "src": "public/codeimages/source-symbols/semaphore/source-alphabet.png",
    "cap": "Original dCode.fr chart screenshot · CC-BY. Source glyphs retained; no redraw."
  },
  "polybius": {
    "src": "public/codeimages/polybius.svg",
    "cap": "Polybius 5×5 square (letter → row-column coordinate)"
  },
  "adfgx": {
    "src": "public/codeimages/adfgx.svg",
    "cap": "ADFGX 5×5 cipher table (letter → double code A/D/F/G/X)"
  },
  "adfgvx": {
    "src": "public/codeimages/adfgvx.svg",
    "cap": "ADFGVX 6×6 cipher table (26 letters + 10 digits → double code A/D/F/G/V/X)"
  },
  "tapCode": {
    "src": "public/codeimages/tapcode.svg",
    "cap": "Tap code 5×5 table (row taps · pause · column taps)"
  },
  "morse": [
    {
      "src": "public/codeimages/morseircle.webp",
      "cap": "Circular Morse reference dial"
    },
    {
      "src": "public/codeimages/morsemountain.webp",
      "cap": "Mountain-shape Morse reference chart"
    },
    {
      "src": "public/codeimages/source-dcode-edu/code-morse-morse.png",
      "cap": "International Morse code full letter and digit dot-dash table. dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    },
    {
      "src": "public/codeimages/source-dcode-edu/code-morse-tree-dot.png",
      "cap": "Morse binary decoding tree (dot-first branch starting at E). dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    },
    {
      "src": "public/codeimages/source-dcode-edu/code-morse-tree-dash.png",
      "cap": "Morse binary decoding tree (dash-first branch starting at T). dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    },
    {
      "src": "public/codeimages/source-dcode-edu/code-morse-morse-montagne.png",
      "cap": "Mountain-peak Morse visual alphabet chart. dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    }
  ],
  "americanMorse": {
    "src": "public/codeimages/american-morse.svg",
    "cap": "American Morse code table (. dot, - dash, _ long dash; spaces inside a code = internal gap)"
  },
  "morseRhythm": {
    "src": "public/codeimages/morse-rhythm.svg",
    "cap": "Morse dot/dash symbol variant normalization chart (·− ↔ .-)"
  },
  "wabun": {
    "src": "public/codeimages/wabun.svg",
    "cap": "Wabun (Japanese) Morse standard table (katakana/marks ↔ dots-dashes)"
  },
  "futhark": {
    "src": "public/codeimages/futhark.svg",
    "cap": "Runic reference table (Elder 24 + Younger 16 + decode variants)"
  },
  "countingRods": {
    "src": "public/codeimages/counting-rods.svg",
    "cap": "Counting rods: vertical/horizontal forms (units vertical, tens horizontal)"
  },
  "alienAlphabet": {
    "src": "public/codeimages/alien-alphabet.svg",
    "cap": "Alien alphabet 26-symbol reference table (Unicode set, dCode table)"
  },
  "chuckUnary": {
    "src": "public/codeimages/chuck-unary.svg",
    "cap": "Chuck Norris unary code rule chart (bitstream → runs → 0/00 groups)"
  },
  "cardanGrille": {
    "src": "public/codeimages/cardan-grille.svg",
    "cap": "Cardan grille principle (X solid cells, _ holes; read letters through holes)"
  },
  "tadpole": {
    "src": "public/codeimages/tadpole.svg",
    "cap": "Tadpole cipher 16 symbols ↔ hex nibble reference table"
  },
  "wingdings": {
    "src": "public/codeimages/wingdings-zapf.svg",
    "cap": "Zapf Dingbats code table (wingdings op zapf range 0x21-0x7E)"
  },
  "baudot": {
    "src": "public/codeimages/baudot.svg",
    "cap": "Baudot code table (ITA2/ITA1 letters + figures, 5-bit codes)"
  },
  "decabit": {
    "src": "public/codeimages/decabit.svg",
    "cap": "Decabit pulse code table (values 0-126 ↔ 10-symbol +/− patterns)"
  },
  "pollux": {
    "src": "public/codeimages/pollux.svg",
    "cap": "Pollux cipher symbol mapping (dot/dash/separator symbol sets)"
  },
  "morbit": {
    "src": "public/codeimages/morbit.svg",
    "cap": "Morbit cipher symbol-pair ↔ digit reference (rank from 9-char key)"
  },
  "straddleCheckerboard": {
    "src": "public/codeimages/straddle-checkerboard.svg",
    "cap": "Straddle checkerboard 3×10 board (top row 8 high-frequency letters + two blank-column prefixes)"
  },
  "dcode-extras-2026-10/num-kaktovik": [
    {
      "src": "public/codeimages/source-symbols/extended/kaktovik-numerals-complete-table-0.png",
      "cap": "Original Kaktovik digits 0..19; structural text uses [upper/lower] strokes. dCode.fr · CC-BY (version unspecified); source HTML table screenshot, not redrawn."
    }
  ],
  "dcode-extras-2026-10/num-sevenseg": [
    {
      "src": "public/codeimages/source-symbols/7-segments/7-segment.png",
      "cap": "Original 7-segment display a–g segment diagram. dCode.fr · CC-BY (version unspecified); unredrawn source image."
    }
  ],
  "scoutStick": [
    {
      "src": "public/codeimages/source-symbols/scout-stick/classic-chart.png",
      "cap": "Original image: dCode.fr · CC-BY · classic"
    },
    {
      "src": "public/codeimages/source-symbols/scout-stick/samurai-chart.png",
      "cap": "Original image: dCode.fr · CC-BY · samurai"
    }
  ],
  "dcode-extras-2026-10/d3-wordfind": [
    {
      "src": "public/codeimages/source-dcode-edu/solveur-word-bites-game-pigeon-word-bites.jpg",
      "cap": "GamePigeon Word Bites tile-layout example (horizontal blocks, vertical blocks, and single letters). dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    }
  ],
  "dcode-extras-2026-10/d3-calcspell": [
    {
      "src": "public/codeimages/source-dcode-edu/ecriture-beghilos-376006.png",
      "cap": "BEGHILOS upside-down calculator spelling example: 376006 reads as GOOGLE. dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    }
  ],
  "vigenere": [
    {
      "src": "public/codeimages/source-dcode-edu/chiffre-vigenere-table.png",
      "cap": "Vigenère 26×26 Tabula Recta square (lookup at plaintext column and key row intersection). dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    }
  ],
  "slidefair": [
    {
      "src": "public/codeimages/source-dcode-edu/chiffre-vigenere-table.png",
      "cap": "26×26 Vigenère tableau used by Slidefair for digraph rectangle lookup. dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    }
  ],
  "dcode-extras-2026-10/d1-rozier": [
    {
      "src": "public/codeimages/source-dcode-edu/chiffre-vigenere-table.png",
      "cap": "26×26 Vigenère square used by the Rozier cipher (move down plaintext column to K_i, across to K_{i+1}, and up to read ciphertext). dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    }
  ],
  "trithemius": [
    {
      "src": "public/codeimages/source-dcode-edu/chiffre-tritheme-trithemius-grid.png",
      "cap": "Trithemius progressive-shift grid (intersect plaintext column with 1-based position row). dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    }
  ],
  "turningGrille": [
    {
      "src": "public/codeimages/source-dcode-edu/chiffre-grille-tournante-grille-8x8-fill-pattern.png",
      "cap": "8×8 Fleissner turning grille 4-quadrant rotation-orbit fill pattern diagram. dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    }
  ],
  "t9Phone": [
    {
      "src": "public/codeimages/source-dcode-edu/code-t9-keypad.png",
      "cap": "Standard 3×4 telephone keypad letter layout (2=ABC … 9=WXYZ). dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    }
  ],
  "keyword9": [
    {
      "src": "public/codeimages/source-dcode-edu/code-t9-keypad.png",
      "cap": "Telephone 9-key keypad letter mapping reference (2=ABC … 9=WXYZ). dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    }
  ],
  "alberti": [
    {
      "src": "public/codeimages/source-dcode-edu/disque-chiffrant-caesar-disk.png",
      "cap": "Concentric cipher disk example (outer plaintext ring aligned to rotated inner ring, e.g. DISK → FKUM). dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    },
    {
      "src": "public/codeimages/source-dcode-edu/disque-chiffrant-empty-disk.png",
      "cap": "Printable blank 26-sector concentric cipher disk template. dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    }
  ],
  "caesar": [
    {
      "src": "public/codeimages/source-dcode-edu/disque-chiffrant-caesar-disk.png",
      "cap": "Caesar shift concentric cipher disk example (offset +2: DISK → FKUM). dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    }
  ],
  "dcode-extras-2026-10/d1-cadran": [
    {
      "src": "public/codeimages/source-dcode-edu/cadran-chiffrant-armee-mexicaine-wheel.png",
      "cap": "Mexican Army 5-ring concentric cipher wheel (outer A–Z ring and four rotating rings 01–26, 27–52, 53–78, 79–00). dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    }
  ],
  "occult": [
    {
      "src": "public/codeimages/source-dcode-edu/alphabet-celestial-celestial-page.png",
      "cap": "Original woodcut plate of the Celestial alphabet from Agrippa's De occulta philosophia, Book III, p. 439. dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    },
    {
      "src": "public/codeimages/source-dcode-edu/alphabet-malachim-malachim-page.png",
      "cap": "Original woodcut plate of the Malachim alphabet from Agrippa's De occulta philosophia, Book III, p. 440. dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    }
  ],
  "dcode-extras-2026-10/num-bibi": [
    {
      "src": "public/codeimages/source-dcode-edu/code-bibi-binaire-notation.jpg",
      "cap": "Boby Lapointe's original 1968 Bibi-binaire 16-nibble symbol chart (uses HO..DI whereas this op uses BA..FO; see article). dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    }
  ],
  "dcode-extras-2026-10/num-cistercian": [
    {
      "src": "public/codeimages/source-dcode-edu/nombres-cisterciens-cistercian-3579.png",
      "cap": "Cistercian numeral 3579 quadrant example (thousands bottom-left 3, hundreds bottom-right 5, tens top-left 7, units top-right 9). dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    },
    {
      "src": "public/codeimages/source-dcode-edu/nombres-cisterciens-cistercian-5555.png",
      "cap": "Cistercian numeral 5555 symmetry example showing digit 5 mirrored/rotated across all four quadrants. dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    }
  ],
  "huffmanCodec": [
    {
      "src": "public/codeimages/source-dcode-edu/codage-huffman-compression-huffman-tree-dcodemoi.png",
      "cap": "Huffman coding tree example for DCODEMOI (frequent symbols D/O receive shortest codes 00/01). dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    }
  ],
  "barcodeGen": [
    {
      "src": "public/codeimages/source-dcode-edu/code-barres-dcode.png",
      "cap": "1D linear barcode encoding example (bar/space widths with check digit). dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    },
    {
      "src": "public/codeimages/source-dcode-edu/code-barres-aztec-aztec.png",
      "cap": "Aztec 2D matrix barcode example (central bullseye finder pattern). dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    }
  ],
  "dcode-extras-2026-10/d4-barcode1d": [
    {
      "src": "public/codeimages/source-dcode-edu/code-barres-planet-planet.png",
      "cap": "USPS PLANET postal barcode diagram illustrating half-height and full-height bar digits. dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    }
  ],
  "qrGen": [
    {
      "src": "public/codeimages/source-dcode-edu/code-qr-qr-code.png",
      "cap": "QR Code example (ISO/IEC 18004 three-corner finder patterns). dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    }
  ],
  "imageBasic": [
    {
      "src": "public/codeimages/source-dcode-edu/canaux-image-color-venn-diagram.png",
      "cap": "RGB and CMY color channel synthesis Venn diagram. dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    },
    {
      "src": "public/codeimages/source-dcode-edu/canaux-rvb-red.png",
      "cap": "RGB red channel separation grayscale intensity example. dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    },
    {
      "src": "public/codeimages/source-dcode-edu/canaux-rvb-green.png",
      "cap": "RGB green channel separation grayscale intensity example. dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    },
    {
      "src": "public/codeimages/source-dcode-edu/canaux-rvb-blue.png",
      "cap": "RGB blue channel separation grayscale intensity example. dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    }
  ],
  "exifExtract": [
    {
      "src": "public/codeimages/source-dcode-edu/donnees-exif-exif.jpg",
      "cap": "Sample JPEG image illustrating embedded EXIF UserComment metadata. dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    }
  ],
  "imageGray": [
    {
      "src": "public/codeimages/source-dcode-edu/image-niveaux-gris-gray-scale-256.png",
      "cap": "256-level grayscale ramp (8-bit luminance levels from 0 black to 255 white). dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    }
  ],
  "imageThumb": [
    {
      "src": "public/codeimages/source-dcode-edu/miniature-exif-dcode-exif-thumbnail.jpg",
      "cap": "EXIF thumbnail steganography example: JPEG carrying a distinct embedded thumbnail. dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    }
  ],
  "dcode-extras-2026-10/d4-mirror-text": [
    {
      "src": "public/codeimages/source-dcode-edu/ecriture-speculaire-miroir-mirror.png",
      "cap": "Mirror writing (vertical-axis reflection) visual diagram. dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    },
    {
      "src": "public/codeimages/source-dcode-edu/ecriture-speculaire-miroir-edocd.png",
      "cap": "Horizontally reflected word example (mirror reflection of dCode). dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    }
  ],
  "dcode-extras-2026-10/e1-azimuth": [
    {
      "src": "public/codeimages/source-dcode-edu/azimut-azimuth.png",
      "cap": "Azimuth bearing diagram: measured clockwise from North (0° to 360°). dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    }
  ],
  "dcode-extras-2026-10/e1-antipodal": [
    {
      "src": "public/codeimages/source-dcode-edu/coordonnees-antipodales-antipodal-globe.png",
      "cap": "Global antipodal projection map: continents in yellow overlaid with their antipodes in blue. dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    }
  ],
  "geoPlusCode": [
    {
      "src": "public/codeimages/source-dcode-edu/code-open-location-open-location-world-grid.png",
      "cap": "Open Location Code (Plus Code) 18×9 global 20°×20° latitude-longitude base-20 grid. dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    },
    {
      "src": "public/codeimages/source-dcode-edu/code-open-location-open-location-grid.png",
      "cap": "Plus Code nested 20×20 subdivision and final 4×5 refinement grid diagram. dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    }
  ],
  "dcode-extras-2026-10/d2-permutations": [
    {
      "src": "public/codeimages/source-dcode-edu/generateur-permutations-permutation-tree.png",
      "cap": "Permutation enumeration tree diagram. dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    }
  ],
  "dcode-extras-2026-10/d2-function": [
    {
      "src": "public/codeimages/source-dcode-edu/periode-fonction-function-period.png",
      "cap": "Periodic function f(x+T)=f(x) period diagram. dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    }
  ],
  "dcode-extras-2026-10/d2-line": [
    {
      "src": "public/codeimages/source-dcode-edu/calcul-pente-slope.png",
      "cap": "Line slope / gradient right-triangle diagram (run, rise, and angle). dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    }
  ],
  "dcode-extras-2026-10/d2-koch": [
    {
      "src": "public/codeimages/source-dcode-edu/flocon-koch-kock-flake-1-2-3.png",
      "cap": "Koch snowflake fractal iterations 1, 2, and 3 diagram. dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    }
  ],
  "dcode-extras-2026-10/d2-triangle": [
    {
      "src": "public/codeimages/source-dcode-edu/inconnues-triangle-triangle.png",
      "cap": "Triangle side and angle labeling diagram (sides a, b, c opposite angles A, B, C). dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    }
  ],
  "dcode-extras-2026-10/d2-pick": [
    {
      "src": "public/codeimages/source-dcode-edu/theoreme-de-pick-example.png",
      "cap": "Pick's theorem lattice polygon example illustrating interior points i and boundary points b. dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    }
  ],
  "dcode-extras-2026-10/d2-matrix": [
    {
      "src": "public/codeimages/source-dcode-edu/determinant-matrice-sarrus.png",
      "cap": "Rule of Sarrus diagonal-product diagram for 3×3 matrix determinants. dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    }
  ],
  "dcode-extras-2026-10/d2-percent": [
    {
      "src": "public/codeimages/source-dcode-edu/precision-rappel-precision-recall.png",
      "cap": "Precision and Recall diagram showing TP, FP, TN, and FN sets. dCode.fr · CC-BY (version unspecified); original image retained unchanged."
    }
  ]
};
