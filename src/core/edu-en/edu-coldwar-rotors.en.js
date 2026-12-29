/*
 * edu-coldwar-rotors.en.js — Fialka M-125 / TSEC KL-7 English edu cards
 */
export default {
  fialka: {
    what: "Fialka M-125 (Russian: Фиалка, meaning 'Violet') was the Soviet Union's Cold-War ten-rotor electromechanical cipher machine, fielded from 1956 into the 1990s across the USSR and Warsaw Pact. It combines a 30-contact Cyrillic alphabet, alternating counter-rotating irregular stepping, a 30-channel punched-card plugboard, and a transistorized 'Magic Circuit' that enables self-encryption.",
    principle:
      "On each keypress, current flows from the keyboard through the 30-channel punched-card reader (Kommutator, a static single-ended substitution matrix), the entry disc, and right-to-left across 10 thirty-contact rotors (Slot 10 down to Slot 1) to the reflector, then returns in reverse through all 10 rotors, entry disc, card reader, and keyboard. Rotor stepping occurs after each character.\n\nKey cryptographic innovations:\n\n1. 30-contact alphabet: ordered as `АБВГДЕЖЗИКЛМНОПРСТУФХЦЧШЩЫЬЮЯЙ` (omitting `Ё`, `Ъ`, `Э`). Multilingual Warsaw Pact models (M-125-3) also map 30-symbol Latin keyboards onto the same 30 contacts.\n2. Counter-rotating blocking-pin stepping: the 10 rotors split into two opposite-direction cascades. Even-slot rotors (2→4→6→8→10) decrement their window letter (top rotating away from the keyboard) with Rotor 2 always stepping and advance blocking pins probed at $(b_i + 17) \\bmod 30 + 1$ (contact 18 at base `А`). Odd-slot rotors (9→7→5→3→1) increment their window letter (top rotating toward the keyboard) with Rotor 9 always stepping and blocking pins probed at $(b_i + 20) \\bmod 30 + 1$ (contact 21 at base `А`), where $b_i = (p_i - r_i) \\bmod 30$. A pin at the probe point blocks all downstream rotors in that parity chain.\n3. Magic Circuit (Dreipunktschaltung): standard Enigma reflectors pair every contact, forbidding a letter from encrypting to itself. Fialka breaks two reflector pairs (13–16 and 18–24): contact 13 is isolated as a plaintext-enable override (giving every character an exact $\\frac{1}{30}$ chance of self-encryption), while contacts 16, 18, and 24 feed a three-transistor cyclic rotator ($16 \\to 18 \\to 24 \\to 16$ in coding mode; $16 \\to 24 \\to 18 \\to 16$ in decoding mode via the mode switch). Because of this 3-cycle, Fialka is non-reciprocal.\n4. PROTON-2 adjustable rotors: later M-125-3 upgrades introduced rotatable outer rings and removable, flippable wiring cores (30 rotations × 2 sides = 60 effective wirings per core).",
    usage:
      "Select a documented historical rotor set in `series`: `3K` (Poland, default), `68` (USSR), `6K` (Czechoslovakia), or `5K` (Hungary). `charset` defaults to `auto` (detecting Cyrillic vs. 30-symbol Latin `A-Z` + `1234`), or can be locked to `cyrillic`, `latin`, or `latin_cz` (M-125-3MR2 Warsaw Pact keyboard). Configure `rotorOrder`, `startPos`, and `ringSettings` with 10 positions each; optionally supply 10 `core:side:offset` tokens in `coreSettings` for PROTON-2 cores and a 30-symbol bijection in `card` for the punched-card Kommutator (blank = identity test triangle). Because the Magic Circuit is non-reciprocal, use encode for encryption and decode for decryption.",
    examples: [
      { in: "ПРИВЕТ ФИАЛКА", param: "series=3K, charset=auto, default order & all-А window", out: "ЗЬЬУТФ ШГЗПФБ", desc: "Polish 3K historical rotor set (Cyrillic)" },
      { in: "COLD WAR FIALKA", param: "series=3K, charset=latin (A-Z + 1234)", out: "VOCI 4OS WK1ZSI", desc: "30-symbol Latin transliteration mode" },
      { in: "МОСКВА ВАРШАВА", param: "series=68 (USSR), startPos=ФИАЛКАМОСК", out: "ХЮЫЙВЙ ЗФСЗСЖД", desc: "Soviet 68 rotor set with custom window positions" },
    ],
    tips: [
      "Because the Magic Circuit introduces a directional 3-cycle on reflector contacts 16/18/24 (10% of characters), Fialka is NOT self-reciprocal: running encode twice will not recover plaintext; always use decode.",
      "Roughly 1 in 30 letters encrypts to itself via reflector contact 13 — this is an intentional cryptographic strength fixing Enigma's no-self-encryption flaw.",
      "This cleanroom implementation embeds authentic Crypto Museum 3K, 68, 6K, and 5K rotor wirings, blocking pins, and M-125-3MR2 machine wirings for standard 30-character operation; the M-125-3 hardware 10-digit numbers-only switch (30↔10) is not modeled.",
    ],
    aka: [
      "Fialka",
      "Fialka M-125",
      "M-125",
      "M-125-MN",
      "M-125-3MN",
      "M-125-3MR2",
      "Фиалка",
      "М-125",
      "Violet cipher machine",
      "Soviet ten-rotor cipher",
      "Warsaw Pact rotor machine",
      "Dreipunktschaltung",
      "Magic Circuit",
      "PROTON-2",
      "Fialka 3K",
      "Fialka 68",
      "紫罗兰密码机",
      "苏联十转子密码机",
    ],
  },

  kl7: {
    what: "TSEC/KL-7 (codenamed ADONIS for high-grade traffic and POLLUX in early/export use; often mistyped as K7-L) was the United States and NATO's Cold-War eight-rotor electromechanical cipher machine (1953–1983), and the first tactical offline rotor machine to incorporate vacuum-tube electronics.",
    principle:
      "Instead of an Enigma-style reflector, the KL-7 uses an asymmetric, non-reciprocal 8-rotor basket (KLK-7) built around Albert W. Small's 36-contact re-entry (re-flexing) principle.\n\nCore architecture:\n\n1. Eight rotors with a stationary 4th wheel: eight 36-contact rotors are selected from a 13-rotor pool (`A–M`). Slot 4 holds a stationary rotor fitted with an unnotched wide metal ring (conventionally rotor `L`). The other seven movable rotors (slots 1, 2, 3, 5, 6, 7, 8) carry 36-position alphabet rings (26 letters plus 10 blanks denoted `B+`..`Z+`) and seven 36-bit white plastic notch rings selected from rings 1–11.\n2. KLA-7 irregular stepping logic: seven actuator switches sense the notch rings 10 positions ahead of the viewing window (window `A` senses `H`), producing bits $R_1,\\dots,R_7 \\in \\{0,1\\}$. Verified against the declassified KLA-7 stepping schematic, the seven stepping magnets fire when:\n- Slot 1: $R_7 = 0 \\land (R_2 = 0 \\lor R_3 = 0)$\n- Slot 2: $R_5 = 0 \\lor R_6 = 0$\n- Slot 3: $R_2 = 1 \\lor R_6 = 1$\n- Slot 5: $R_2 = 0 \\lor R_3 = 0$\n- Slot 6: $R_1 = 0 \\lor R_3 = 1$\n- Slot 7: $R_1 = 1 \\lor R_5 = 1$\n- Slot 8: $R_4 = 0 \\land (R_2 = 0 \\lor R_3 = 0)$\nThis logic mathematically guarantees that at least two rotors step on every keypress, making rotor-halt deadlocks impossible.\n3. 36-contact re-entry bijection: both end plates share the declassified pin layout `QP0NFC3YOM9GR8UI7BH2VTW6XS4JLZ5DKEA1` (26 letters + 10 straight-through re-entry wires `0–9`). Current enters on the left, traverses all 8 rotors, and exits immediately if it lands on a letter pin; if it hits one of the 10 re-entry pins, it loops back to the matching entry pin for another pass (up to 11 passes maximum). Because each single pass is a bijection on all 36 contacts, the finite orbit is guaranteed to exit cleanly and induces a strict bijection on A–Z; decryption reverses rotor traversal and retraces the exact re-entry loop losslessly.\n4. Hardware piggyback keyboard (`kl7`): to encode letters, digits, and spaces into 26-letter groups, the physical keyboard maps `Z`→`X`, `SPACE`→`Z`, `J`→`Y`, `FIG`→`J`, `LET`→`V`, and digits `1234567890`↔`QWERTYUIOP` in figures mode.",
    usage:
      "Default parameters load the classic ADONIS 27 Oct 1962 exercise key (`rotors=E H F L I A G B`, `alphaRings=4 28 4 16 9 32 8 11`, `notchRings=5 10 6 7 1 8 3`, `notchSets=C M+ E B E+ Y K`). Keep `keyboard=raw` (default) for a 100% lossless bijection across all 26 letters including `J` and `Z`, or choose `kl7` for authentic hardware piggybacking (compatible with classic simulator training messages and 5-letter groups). Supply `customWirings` lines (`A=<36-char perm>`, `01=<36-bit mask>`, or `P=<36-char end plate>`) to substitute custom rotor or notch-ring wiring.",
    examples: [
      { in: "ELXNO", param: "default ADONIS key, startPos=A A A A A A A, keyboard=raw", out: "BHLDO", desc: "standard 5-letter message indicator vector" },
      { in: "COLD WAR ADONIS JAZZ", param: "default key, keyboard=raw (lossless J/Z)", out: "CLOM MAK XXFCKT ASDE", desc: "lossless 26-letter raw bijection mode" },
      { in: "TOP SECRET MESSAGE 123 TEST ", param: "startPos=BHLDOBH, keyboard=kl7, group5=true", out: "GOATJ ZPFJZ RGDET FKCSB TCMTD XTQLP", desc: "hardware piggyback mode with digits, spaces, and 5-letter groups" },
    ],
    tips: [
      "Honest disclosure: original NSA/NATO wartime physical KL-7 rotor wiring cores and secret notch rings were destroyed or sanitized upon retirement and remain classified. This cleanroom implementation combines the declassified KLK-7 end plate, 36-position alphabet ring, re-entry topology, and March 2021 verified KLA-7 stepping circuit with documented open-research / simulator-standard A–M rotor wirings and 1–11 notch rings for interoperability, plus full custom wiring support.",
      "If a CTF challenge or reference mentions 'K7-L', it is a common transposition typo for TSEC/KL-7 — use this operation directly.",
      "Hardware `kl7` keyboard mode intentionally converts `Z` to `X`, `J` to `Y`, and inserts a space when leaving figures mode; use `raw` mode whenever exact 26-letter round-trip fidelity is required.",
    ],
    aka: [
      "KL-7",
      "kl-7",
      "kl7",
      "K7-L",
      "k7-l",
      "k7l",
      "TSEC/KL-7",
      "ADONIS",
      "POLLUX",
      "AFSAM-7",
      "KLK-7",
      "KLA-7",
      "US eight-rotor cipher machine",
      "NATO rotor cipher",
      "Albert Small re-entry",
      "KL-7 re-entry cipher",
      "美国八转子密码机",
      "北约八转子密码机",
    ],
  },
};
