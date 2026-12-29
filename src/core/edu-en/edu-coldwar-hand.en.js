/*
 * edu-coldwar-hand.en.js — English educational cards for Cold-War & WWII hand / strip / grid / mechanical-disk ciphers.
 * Pure data, no imports or side effects. Every example output is verified directly by Node execution.
 */
export default {
  secom: {
    what: "SECOM cipher — a Cold-War manual field cipher in the VIC family capable of encrypting letters, digits, and spaces using a single passphrase, a mod-10 chain-addition keystream, a three-blank ESTONIA straddling checkerboard, and double (standard + disrupted) columnar transposition.",
    principle:
      "Key derivation (Dirk Rijmenants specification):\n" +
      "1. Take the first 20 letters of the passphrase, split into two 10-letter halves, and rank each half alphabetically (1..9 with 0 representing 10, ties broken left-to-right) to get $E_1$ and $E_2$;\n" +
      "2. Add $E_1$ and $E_2$ digit-by-digit modulo 10 (no carries) to form a 10-digit seed, then expand it via mod-10 chain addition (lagged Fibonacci) to produce 50 pseudorandom digits arranged as 5 rows of 10;\n" +
      "3. Rank row 5 under $1 < 2 < \\dots < 9 < 0$ to obtain the 10-digit checkerboard header $S$; add $E_2$ and $S$ digit-by-digit modulo 10 to form the column-readout key, and read the 50-digit block vertically by columns to form the transposition keystream;\n" +
      "4. Scan row 5 from right to left summing distinct digits until the sum exceeds 9 to obtain width $w_1$ (e.g., $7+2+3=12$), then continue left until the next distinct-digit sum exceeds 9 for $w_2$ (e.g., $5+6=11$), slicing keys $K_1$ and $K_2$ sequentially from the keystream.\n\n" +
      "Fractionation & double transposition: place 7 high-frequency letters (default ESTONIA) in the top row leaving blanks at positions 3, 6, and 9; the three header digits above those blanks label the three lower rows containing the remaining 19 letters, space ('*'), and digits 1..0, each filled cyclically starting at the column indicated by its row prefix digit. Convert plaintext into digits, apply standard columnar transposition with $K_1$, then triangular disrupted columnar transposition with $K_2$.",
    usage:
      "Two parameters: phrase (at least 20 ASCII letters; defaults to the published example MAKE NEW FRIENDS BUT KEEP THE OLD) and mnemonic (7 distinct letters; default ESTONIA).\n\n" +
      "Encrypt accepts A-Z, 0-9, and spaces and outputs 5-digit groups; Decrypt takes digits (with optional spaces) and the same parameters for lossless roundtrip recovery of letters, digits, and spaces.",
    examples: [
      {
        in: "ATTACK AT 0500",
        param: "Default passphrase + mnemonic=ESTONIA",
        out: "78972 79220 62386 86397 90",
        desc: "Letters, spaces, and digits fractionated directly via the 3-prefix checkerboard and doubly transposed",
      },
      {
        in: "78972 79220 62386 86397 90",
        param: "Default parameters, Decrypt",
        out: "ATTACK AT 0500",
        desc: "Exact lossless inversion of disrupted transposition, columnar transposition, and checkerboard",
      },
      {
        in: "RV TOMORROW AT 1400PM TO COMPLETE TRANSACTION USE DEADDROP AS USUAL",
        param: "Default parameters (Dirk Rijmenants worked example plaintext)",
        out: "37719 38622 60032 04230 60038 29683 14608 06051 78016 73776 06064 69360 69686 74036 96818 90014 02190 66626 06660 86316 0549",
        desc: "End-to-end 104-digit output (manual radio procedure pads 1 null digit to reach 105; omitted here for strict invertibility)",
      },
    ],
    formulas: [
      { tex: "d_{n} = (d_{n-10} + d_{n-9}) \\bmod 10", caption: "Mod-10 chain addition (lagged Fibonacci) generating the 50-digit pseudorandom block" },
      { tex: "B_i = (E_{2,i} + S_i) \\bmod 10", caption: "10-digit column readout key formed by mod-10 addition of half-2 ranks and checkerboard header" },
    ],
    tips: [
      "Compared with VIC: SECOM needs only a 20+ letter passphrase (no date, personal number, or 5-digit indicator group) and uses 3 blank columns so digits 0-9 and spaces live directly in the checkerboard without triplicate escape encoding.",
      "Published derivation checkpoints for MAKE NEW FRIENDS BUT KEEP THE OLD: E1=7162830495, E2=3728109645, seed=0880939030, topRow=8139065427, blockKey=1857164062, K1=848982458982 (12 cols), K2=09792855878 (11 cols).",
      "Recognition: 5-digit numeric groups combined with references to an ESTONIA checkerboard, lagged Fibonacci chain addition, and disrupted transposition point directly to SECOM.",
      "Security note: effective key strength is bounded by passphrase entropy; suitable for historical study and CTF challenges, not modern confidentiality.",
      "Reference: Dirk Rijmenants, Cipher Machines and Cryptology — SECOM Cipher (https://www.ciphermachinesandcryptology.com/en/secom.htm).",
    ],
    aka: [
      "SECOM",
      "SECOM cipher",
      "SECOM hand cipher",
      "Cold-War hand cipher",
      "ESTONIA checkerboard",
      "straddling checkerboard transposition",
      "disrupted columnar transposition",
      "VIC sibling cipher",
      "SECOM encrypt",
      "SECOM decrypt",
      "lagged Fibonacci cipher",
      "Rijmenants SECOM",
      "chain addition cipher",
      "SECOM 密码",
    ],
  },

  rs44: {
    what: "Rasterschlüssel 44 (RS44) — the WWII German Wehrmacht 1944 manual perforated stencil grid cipher (designed by Walter Fricke), using a 24×25 (600-cell) grid with 10 open cells per row, variable start coordinates, and dynamic column readout order.",
    principle:
      "Grid & operational rules (OKW Schlüsselanleitung zum Rasterschlüssel 44, March 1944):\n" +
      "1. The stencil template (Rasterschablone) is a 24-row by 25-column grid (600 cells) where every row contains exactly 10 randomly scattered open (white) cells and 15 blocked (black) cells, giving a single-grid capacity of 240 letters;\n" +
      "2. Rows and columns carry two-letter digraph labels built from a..e (aa..ee) alongside a daily permuted column numbering 1..25;\n" +
      "3. Plaintext entry: begin at a secret start coordinate (row, col) — shifting right to the next open cell if the intersection is blocked — and write plaintext row by row from left to right into open cells, wrapping from the bottom back to row 1;\n" +
      "4. Columnar readout: read occupied open cells top-to-bottom column by column in cyclic numerical order starting from a per-message start column $N$ ($N, N+1, \\dots, 25, 1, \\dots, N-1$). Historically, $N$ was derived by summing the digits of the message timestamp minutes and the message letter count, counting that many columns right from the start column, and taking that column's assigned number.",
    usage:
      "Six parameters: stencil ('.' for open white cells, '#' for blocked black cells; defaults to a balanced 24×25 demonstration daily key sheet, fully customizable to any grid dimensions); " +
      "colOrder (comma-separated permutation of 1..N); startRow / startCol (1-based numbers or historic digraphs aa..ee); " +
      "readStart (direct starting column number 1..25); minutes (optional 0..59 timestamp minutes to compute the starting column via the authentic OKW digit-sum rule).\n\n" +
      "Encrypt extracts uppercase A-Z (chunking automatically into full grid blocks if longer than 240 letters) and emits 5-letter groups; Decrypt strips whitespace and recovers the exact letter stream.",
    examples: [
      {
        in: "ANGRIFF MORGEN UM FUENF UHR BEI SONNENAUFGANG",
        param: "Default 24×25 demo stencil, startRow=1, startCol=1, readStart=1",
        out: "EIGUG USMNA FARNM FNNRF GROUO UNNIF ABEGH EFNE",
        desc: "RS44 encryption under the balanced demonstration daily grid (39 letters in 5-letter groups)",
      },
      {
        in: "EIGUG USMNA FARNM FNNRF GROUO UNNIF ABEGH EFNE",
        param: "Default parameters, Decrypt",
        out: "ANGRIFFMORGENUMFUENFUHRBEISONNENAUFGANG",
        desc: "Lossless recovery of the normalized uppercase plaintext",
      },
      {
        in: "ANGRIFF MORGEN UM FUENF UHR BEI SONNENAUFGANG",
        param: "startRow=ba, startCol=cd, minutes=25 (digraph coordinates + minute-derived readout column)",
        out: "NNRUA GFUSH NUNEF NEROA INGGB MOGIM FEEUR NAFF",
        desc: "Authentic digraph coordinate entry with minute/length offset (2+5+3+9=19 columns right)",
      },
    ],
    formulas: [
      { tex: "\\Delta = S_{10}(m) + S_{10}(L), \\quad c_{\\text{first}} = (c_0 + \\Delta) \\bmod C", caption: "Historic OKW derivation of the first readout column from minutes m and length L (C=25)" },
      { tex: "N_k = ((N_0 - 1 + k) \\bmod C) + 1, \\quad k = 0, 1, \\dots, C - 1", caption: "Cyclic traversal of column numbers starting from N_0" },
    ],
    tips: [
      "Historical lineage: RS44 was inspired by British Brigadier J. H. Tiltman's 1941 Cysquare stencil captured in North Africa and replaced Double Playfair (Doppelkastenschlüssel) in March 1944.",
      "Cryptanalytic strength: varying both the starting write cell and starting readout column thwarted multi-message anagramming; Bletchley Park typically needed ~40 letters of crib and up to two weeks to solve an RS44 traffic sheet.",
      "Daily stencil note: wartime Wehrmacht stencils changed daily with no single fixed universal template; the built-in 24×25 grid is a balanced demonstration key sheet (10 open cells/row, 9–10/column) and can be replaced with any puzzle stencil.",
      "References: OKW Schlüsselanleitung zum Rasterschlüssel 44 (1944), Dirk Rijmenants (https://www.ciphermachinesandcryptology.com/en/rs44.htm), Wikipedia (Rasterschlüssel 44).",
    ],
    aka: [
      "RS44",
      "RS 44",
      "Rasterschlüssel 44",
      "Rasterschlussel 44",
      "WWII German stencil cipher",
      "Wehrmacht grid cipher",
      "24x25 stencil cipher",
      "perforated grid transposition",
      "Walter Fricke cipher",
      "Cysquare cipher",
      "RS44 encrypt",
      "RS44 decrypt",
      "German Army 1944 cipher",
      "RS44 镂空网格密码",
    ],
  },

  m138a: {
    what: "M-138-A (U.S. Army Signal Corps / U.S. Navy CSP-845, and CSP-1088 with Alphabet Set No. 488) — the 1935–1960s American flat sliding-strip polyalphabetic cipher device used by the U.S. military and State Department.",
    principle:
      "Hardware & cipher mechanism:\n" +
      "1. Evolved from the M-94 (Navy CSP-488) cylindrical disk device, the M-138 held 25 paper strips in grooved aluminum channels while the upgraded M-138-A / CSP-845 expanded the board to 30 channels selected from a larger numbered pool;\n" +
      "2. Each paper strip printed a 26-letter mixed alphabet twice back-to-back (52 letters) so aligning a plaintext letter at column 0 exposed all 25 shifted ciphertext columns $d \\in [1, 25]$;\n" +
      "3. For plaintext letter $i$, locate it on strip $k(i) = \\text{order}[i \\bmod m]$ and read the letter $d$ positions to the right (modulo 26); decryption shifts $d$ positions to the left.\n\n" +
      "Official strips provenance: full wartime 100-strip classified master sets remain unpublished in open literature, whereas U.S. Navy archives explicitly document CSP-1088 as a CSP-845 (M-138-A) board issued with official U.S. Army/Navy Alphabet Set No. 488 (25 strips B1..Z25, including R17 beginning ARMYOFTHEUS). All 25 authentic Set 488 alphabets (cross-verified via Crypto Museum and USS Pampanito archives) are built in, and users can paste custom 26-letter or doubled 52-letter strip sets (including 30+ or 100-strip sets).",
    usage:
      "Four parameters: order (comma-separated 1-based strip numbers or labels B1..Z25, no duplicates); offset (sliding column offset 1..25, default 5); " +
      "strips (one 26-letter permutation per line, also accepting optional labels like '01:' or doubled 52-letter strips; defaults to official Set 488); " +
      "group5 (optional 5-letter output grouping).\n\n" +
      "Encrypt normalizes to uppercase A-Z; Decrypt ignores whitespace and strictly inverts Encrypt under matching strips, order, and offset.",
    examples: [
      {
        in: "ATTACK AT DAWN SEND REINFORCEMENTS",
        param: "Default official Set 488 (strips 1..25 in order), offset=5",
        out: "GVDIEAZHIDCGOSWPTPKDDVURAZKRZZ",
        desc: "30-letter message cycling across the 25 selected strips",
      },
      {
        in: "GVDIEAZHIDCGOSWPTPKDDVURAZKRZZ",
        param: "Default parameters, Decrypt",
        out: "ATTACKATDAWNSENDREINFORCEMENTS",
        desc: "Exact reverse lookup shifting left by 5 on each strip",
      },
      {
        in: "MEET AT HARBOR PIER SEVEN",
        param: "order=17,4,12,1,25,8,19,3,14,22, offset=11, group5=true",
        out: "XMCNL KPHVP PZOQH IJQEX U",
        desc: "Custom 10-strip subset order with sliding offset 11 and 5-letter military groups",
      },
    ],
    formulas: [
      { tex: "C_i = S_{k(i)}\\bigl((\\operatorname{idx}_{S_{k(i)}}(P_i) + d) \\bmod 26\\bigr), \\quad k(i) = \\text{order}[i \\bmod m]", caption: "M-138-A strip substitution with sliding offset d ∈ [1, 25]" },
      { tex: "P_i = S_{k(i)}\\bigl((\\operatorname{idx}_{S_{k(i)}}(C_i) - d + 26) \\bmod 26\\bigr)", caption: "M-138-A decryption" },
    ],
    tips: [
      "Relation to Jefferson / M-94: M-138-A implements the same generatrix sliding substitution as the M-94 cylinder, but flat interchangeable paper strips eliminated fixed metal wheel ordering and simplified key distribution.",
      "Historical easter egg: official Strip 17 (R17) opens with the phrase ARMY OF THE US (ARMYOFTHEUSZJXDPCWGQIBKLNV).",
      "Cryptanalytic caution: reusing the same strip order and fixed offset across long messages enables column-wise frequency/hill-climbing recovery; wartime doctrine varied offsets per 25/30-letter block and rotated daily strip lists.",
      "References: Crypto Museum (https://www.cryptomuseum.com/crypto/usa/m94/ & .../m138/), USS Pampanito / maritime.org (https://maritime.org/tech/csp845.htm & csp488.htm), Wikipedia (M-138-A & M-94).",
    ],
    aka: [
      "M-138-A",
      "M-138",
      "M138A",
      "M138",
      "CSP-845",
      "CSP-1088",
      "CSP-488",
      "M-94",
      "US Army strip cipher",
      "strip cipher device",
      "sliding strip cipher",
      "Signal Corps M-138-A",
      "Alphabet Set 488",
      "M-138-A 美军纸条密码",
    ],
  },

  kryha: {
    what: "Kryha mechanical stepping-disk cipher (Standard / Liliput) — Alexander von Kryha's 1924 spring-driven concentric-ring cipher machine where an irregular multi-sector control wheel advances the inner cipher ring by variable steps.",
    principle:
      "Mechanical & mathematical model:\n" +
      "1. Two concentric rings hold interchangeable 26-letter alphabet tabs: the outer ring carries the plaintext alphabet and the inner revolving ring carries the ciphertext alphabet;\n" +
      "2. After encrypting each letter, depressing the operating lever (or crown plunger on the pocket-watch-sized Liliput) triggers a spring mechanism that steps the inner ring anticlockwise by an irregular increment;\n" +
      "3. The classic early Kryha Standard uses a fixed 17-sector control gear (raw tooth counts 3,2,3,1,2,3,2,4,2,6,1,2,1,3,2,1,5 plus a constant mechanical offset of +4 per step), yielding the published effective stepping schedule [7,6,7,5,6,7,6,8,6,10,5,6,5,7,6,5,9];\n" +
      "4. One full revolution of the 17 sectors shifts the inner ring by $\\sum s_j = 111 \\equiv 7 \\pmod{26}$. Since $\\gcd(111, 26) = 1$, the polyalphabetic cycle repeats only after $17 \\times 26 = 442$ letters. Later Standard and Liliput machines replaced the fixed gear with a 52-stop adjustable screw wheel (periods up to $52 \\times 26 = 1352$), which can be modeled directly by entering custom step schedules.",
    usage:
      "Six parameters: outer (26-letter plaintext ring permutation); inner (26-letter ciphertext ring permutation); " +
      "sectors (comma-separated step integers 1..25; defaults to the classic 17-sector schedule, editable to simulate 52-stop adjustable wheels); " +
      "startShift (initial ring alignment 0..25); startSector (1-based initial sector index); stepBefore (optional pre-step convention; default is standard post-encipherment stepping).\n\n" +
      "A-Z letters are substituted and advance the control wheel; spaces and punctuation pass through unchanged without stepping. Encrypt and Decrypt are exact inverses under identical parameters.",
    examples: [
      {
        in: "ATTACK AT DAWN",
        param: "Default A-Z rings + classic 17-sector wheel, startShift=0",
        out: "AAGUBP ML DGMI",
        desc: "Standard Kryha 17-sector stepping encryption (spaces pass through without stepping)",
      },
      {
        in: "AAAAAAAAAAAAAAAAAA",
        param: "Default parameters (18 A's verifying 17-sector sum 111 ≡ 7 mod 26)",
        out: "AHNUZFMSAGQVBGNTYH",
        desc: "Index 0 gives A (shift 0) and index 17 gives H (net shift +7 after one full wheel revolution)",
      },
      {
        in: "SECRET DISPATCH",
        param: "outer=BISMARCKDEFGHJLNOPQTUVWXYZ, inner=FALSCHIRMBDEGJKNOPQTUVWXYZ",
        out: "LOTZMY UTLXUKRQ",
        desc: "Encryption using historically attested German agent keyword rings (BISMARCK / FALLSCHIRM)",
      },
    ],
    formulas: [
      { tex: "C_i = \\text{inner}\\bigl((\\operatorname{idx}_{\\text{outer}}(P_i) + \\sigma_i) \\bmod 26\\bigr), \\quad \\sigma_{i+1} = (\\sigma_i + s_{(i + r_0) \\bmod K}) \\bmod 26", caption: "Concentric ring substitution and cumulative irregular stepping" },
      { tex: "T = K \\cdot \\frac{26}{\\gcd\\bigl(\\sum_{j=0}^{K-1} s_j,\\, 26\\bigr)} = 17 \\times 26 = 442", caption: "Exact polyalphabetic period (17 sectors summing to 111, coprime to 26)" },
    ],
    tips: [
      "Famous cryptanalysis: in 1933 U.S. Army cryptanalyst William F. Friedman and team broke a 1,135-letter Kryha test message by hand in 2 hours and 41 minutes (chronicled by Lambros D. Callimahos in Q.E.D. — 2 Hours, 41 Minutes).",
      "Structural weakness: despite irregular individual steps, every revolution advances by a constant progression index (mod 26), reducing each column mod K to a progressive monoalphabetic cipher vulnerable to index-of-coincidence and shift alignment.",
      "Standard & Liliput compatibility: the pocket-sized Liliput used identical gearing logic to the desktop Standard, so matching ring alphabets and sector schedules interoperate directly.",
      "References: NSA / Friedman & Callimahos (Military Cryptanalytics Part III), John Savard (http://www.quadibloc.com/crypto/ro0205.htm), Crypto Museum (https://www.cryptomuseum.com/crypto/kryha/), Cryptologia.",
    ],
    aka: [
      "Kryha",
      "Kryha cipher",
      "Kryha Standard",
      "Kryha Liliput",
      "Kryha cryptograph",
      "Alexander von Kryha",
      "stepping disk cipher",
      "17-sector control wheel",
      "52-stop wheel",
      "mechanical cipher disk",
      "Friedman 2 hours 41 minutes",
      "Kryha encrypt",
      "Kryha decrypt",
      "Kryha 机械步进密码盘",
    ],
  },
};
