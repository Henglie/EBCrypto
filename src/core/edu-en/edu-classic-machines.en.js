/*
 * edu-classic-machines.en.js — PURPLE / NEMA / SG-41 / Hebern / CX-52 English edu cards
 */
export default {
  purple: {
    what: "PURPLE (Japanese Type 97 O-bun In-ji-ki / Angōki Taipu B) was Japan's highest-level WWII diplomatic cipher machine (1939–1945). Instead of rotors, it used telephone stepping switches (uniselectors), completing the WWII Big Five cipher machine lineup.",
    principle:
      "PURPLE splits the 26 letters via a plugboard into two strictly isolated banks: the Sixes (6 letters, historically vowels `AEIOUY`) and the Twenties (the remaining 20 letters). Sixes always encipher to Sixes and Twenties always encipher to Twenties.\n\n" +
      "The Sixes bank uses one 25-position stepping switch (period 25). The Twenties bank cascades three 25-position switches in series (Switch 1→2→3 to encrypt, Switch 3→2→1 to decrypt) for a combined period of $25^3 = 15625$.\n\n" +
      "After every letter, the Sixes switch advances by 1 and exactly one Twenties switch advances according to the chosen fast/middle/slow order: normally the fast switch steps; when Sixes is at 25, the middle switch steps instead; when Sixes is at 24 and the middle switch is at 25, the slow switch steps. Encryption and decryption are opposite paths and not self-reciprocal.",
    usage:
      "Set `switches` in US SIS notation `sixes-tw1,tw2,tw3-fm` (e.g. `9-1,24,6-23`) or `sixes-tw1-tw2-tw3-motion` (`1`–`6`, e.g. `9-1-24-6-4`), and `plugboard` as a 26-letter permutation (first 6 = Sixes, last 20 = Twenties). Use encode to encrypt and decode to decrypt.",
    examples: [
      {
        in: "ZTXODNWKCCMAVNZXYWEETUQTCIMNVEUVIWBLUAXRRTLVA",
        param: "decode, switches=9-1,24,6-23, plugboard=NOKTYUXEQLHBRMPDICJASVWGZF",
        out: "FOVTATAKIDASINIMUIMINOMOXIWOIRUBESIFYXXFCKZZR",
        desc: "Authentic Dec 6, 1941 Pearl Harbor 14-part diplomatic message (Part 1 opening)",
      },
      {
        in: "HELLO WORLD",
        param: "encode, default switches 1-1,1,1-12 and AEIOUY... plugboard",
        out: "FOMPO ZIXQS",
        desc: "Default encryption example (vowels stay in Sixes, consonants in Twenties)",
      },
      {
        in: "FOMPO ZIXQS",
        param: "decode, default switches and plugboard",
        out: "HELLO WORLD",
        desc: "Directional decryption back to plaintext",
      },
    ],
    tips: [
      "Unlike Enigma, PURPLE has no reflector so a letter can encrypt to itself, yet no switch connects the same contact on adjacent positions—so two identical consecutive plaintext letters never produce the same ciphertext letter.",
      "The 6–20 bank separation was the decisive cryptanalytic foothold exploited by the US Army SIS (William Friedman, Frank Rowlett, Genevieve Grotjan).",
      "Encrypt and decrypt use inverse switch tables in opposite order; make sure to choose encode vs decode correctly.",
    ],
    aka: [
      "PURPLE",
      "PURPLE cipher",
      "PURPLE machine",
      "Type 97",
      "Type 97 cipher",
      "Angooki Taipu B",
      "Japanese diplomatic cipher",
      "Pearl Harbor cipher",
      "Sixes and Twenties",
      "stepping switch cipher",
      "MAGIC cipher",
      "九七式欧文印字机",
      "紫密",
    ],
  },

  nema: {
    what: "NEMA (Neue Maschine Model 45 / T-D) was Switzerland's ten-wheel electromechanical cipher machine (1945–1992), built to replace the compromised Swiss Enigma-K with four contact wheels, a movable reflector, and five separate mechanical drive wheels.",
    principle:
      "NEMA decouples electrical scrambling from mechanical stepping across 10 wheels on a shared axle (left to right): movable reflector `UKW`, four drive-and-contact pairs (`S1-C1` through `S4-C4`), and the rightmost red entry/drive wheel `ETW` (War `22/1` or Training `23/2`).\n\n" +
      "Each keypress completes mechanical stepping before closing the lamp circuit. Two-digit notch discs are sensed at $+16 \\pmod{26}$ from the visible key line, while the red wheel's single-digit disc `N0` is sensed at $+17 \\pmod{26}$ to gate secondary drive bar `T2`. `S1/S3/S5` always step, `S2/S4` step only when `N0` is notched, and each electrical wheel steps backwards (`A → Z → Y`) only when its right-hand drive wheel steps and exposes a notch (`1`), yielding an exact period of $26^3 = 17576$.\n\n" +
      "Current flows `ETW → C4 → C3 → C2 → C1 → UKW → C1⁻¹ → C2⁻¹ → C3⁻¹ → C4⁻¹ → ETW⁻¹`, making the machine strictly self-reciprocal with no fixed points.",
    usage:
      "Choose `model` (`war` for `22/1` reserve machine with wheels `A-F` and drive discs `12-15/17/18`, or `training` for `23/2` school machine with `16/19/20/21`), enter 4 `<drive>-<contact>` pairs in `rotors`, and enter the 10-letter starting key in `key`. Encryption and decryption are identical (self-reciprocal).",
    examples: [
      {
        in: "DAYIOQRBLF",
        param: "war, rotors=12-A 13-B 14-C 15-D, key=CRYPTOGRAP",
        out: "AICUGKXOSY",
        desc: "Real-hardware War-Reserve NEMA message-key derivation vector",
      },
      {
        in: "BRIDGEYQRZXDESTROYED",
        param: "war, rotors=12-A 13-B 14-C 15-D, key=AICUGKXOSY",
        out: "DNOQOTBKXBCNMKBCMWTX",
        desc: "Real-hardware War-Reserve NEMA body encryption (Y=figs, QRZ=146, X=lets)",
      },
      {
        in: "HELLOWORLD",
        param: "training, rotors=16-A 19-B 20-C 21-D, key=AAAAAAAAAA",
        out: "WCZJYYKKIR",
        desc: "Swiss Training (Schulmaschine) NEMA vector",
      },
    ],
    tips: [
      "Because NEMA uses a reflector (`UKW`), encryption and decryption are identical and no letter ever enciphers to itself.",
      "NEMA wheels step backwards (`A → Z → Y`) rather than forwards; check stepping direction first when verifying wheel traces.",
      "War (K-Mob) and Training (Schulmaschine) models share `ETW`, `UKW`, and contact wheels `A-D`, differing in extra wheels `E/F` and mechanical notch discs.",
    ],
    aka: [
      "NEMA",
      "NEMA cipher",
      "NEMA machine",
      "Neue Maschine",
      "NEMA Model 45",
      "Swiss NEMA",
      "Swiss ten-wheel cipher",
      "T-D machine",
      "Tastendrücker",
      "Zellweger NEMA",
      "movable reflector cipher",
      "瑞士十轮密码机",
      "瑞士军用密码机",
    ],
  },

  sg41: {
    what: "SG-41 (Schlüsselgerät 41, nicknamed Hitlermühle / Hitler Mill) was a WWII German six-pinwheel mechanical stream cipher designed by Fritz Menzer (1941–1945) to replace Enigma, featuring circular irregular stepping and a sixth-wheel inversion mechanism that defeated wartime Allied attacks.",
    principle:
      "The SG-41 mounts six fixed pinwheels of lengths `25, 25, 23, 23, 24, 24` (144 programmable pins). Each $360^\\circ$ crank revolution executes four stepping phases around the encryption step:\n\n" +
      "1. Pre-encryption latch at $-5$ from the window: if Wheel 6 is active (`1`), Phase I advances wheel $w+1$ in parallel for each active wheel $w \\in \\{1..5\\}$, and Phase II steps all 6 wheels by 1;\n" +
      "2. PRN generation at $+8$ from the window: Wheels 1–5 contribute fixed weights `1, 2, 4, 8, 10` to displacement $K \\in [0, 25]$; if Wheel 6's $+8$ pin is active, all 5 bits invert (yielding $25 - K$);\n" +
      "3. The four-ring Wanderer print head (outer rings `1/4` and reversed/offset inner rings `2/3`) performs a strictly self-reciprocal substitution;\n" +
      "4. Post-encryption re-latch at $-5$: Phase III advances adjacent right wheels and Phase IV steps all 6 wheels by 1.",
    usage:
      "Provide 6 lines of `0`/`1` bits in `pins` (exact lengths `25/25/23/23/24/24`; defaults to the restored Crypto Museum Table 5 settings) and 6 wheel start positions in `start` (Wheels 1–2: `A-Z` without `J`; Wheels 3–4: `A-X` without `J`; Wheel 5: `01-24`; Wheel 6: `00, 02, 05, ..., 57` or `#1`–`#24`). Self-reciprocal: encode and decode are identical.",
    examples: [
      {
        in: "SCHLUESSELGERAETVIEREINSWANDERER",
        param: "default restored-machine pins, start=A B C D 01 00",
        out: "IHEPLRETQSDSNDCWHPIVVGLYMHOWSJQS",
        desc: "Official Crypto Museum restored-SG-41 32-character verification vector",
      },
      {
        in: "IHEPLRETQSDSNDCWHPIVVGLYMHOWSJQS",
        param: "decode, default pins, start=A B C D 01 00",
        out: "SCHLUESSELGERAETVIEREINSWANDERER",
        desc: "Self-reciprocal decryption via the four-ring Wanderer print head",
      },
    ],
    tips: [
      "SG-41 wheels never actually rotate backwards—early historical accounts mistook the sixth-wheel inversion for reverse rotation.",
      "Because stepping latches at $-5$ and PRN reads at $+8$ across up to four phases per character, each wheel advances between 1 and 4 positions per keystroke.",
      "Physical SG-41 keyboards used red `J` for plaintext spaces while ciphertext spans all 26 letters; this tool preserves all 26 letters losslessly.",
    ],
    aka: [
      "SG-41",
      "SG41",
      "Schlüsselgerät 41",
      "Schluesselgeraet 41",
      "Hitler Mill",
      "Hitlermühle",
      "Fritz Menzer",
      "German pinwheel cipher",
      "SG-41 cipher",
      "SG-41 machine",
      "Wanderer SG-41",
      "希特勒磨坊",
      "德国六轮密码机",
    ],
  },

  hebern: {
    what: "The Hebern Rotor Machine (1917/1921), invented by Edward H. Hebern, was the world's first electro-mechanical wired-rotor cipher machine and established the foundational rotor principle for 20th-century cryptography.",
    principle:
      "Unlike Enigma or NEMA, the Hebern machine has no reflector: each rotor carries 26 electrical contacts per face wired as a permutation $\\pi_i$. With rotor $i$ at offset $p_i \\in [0, 25]$, encryption passes current straight from rotor $1$ to rotor $N$ via $y = (\\pi_i((x + p_i) \\bmod 26) - p_i) \\bmod 26$.\n\n" +
      "After each character, the rotor bank advances like a base-26 odometer (rotor 1 every character, carrying into rotor 2 every 26 steps, etc.) with period $26^N$.\n\n" +
      "To decrypt, early single-rotor units required physically flipping the rotor disk while multi-rotor machines used an encipher/decipher switch to drive current backwards through $\\pi_N^{-1} \\to \\dots \\to \\pi_1^{-1}$, so encode and decode are directional.",
    usage:
      "Select `preset` (`1-rotor` classic benchmark `UWYGADFPVZBECKMTHXSLRINQOJ`, `3-rotor` or `5-rotor` published ACA interval-method wirings, or `custom`), enter the starting letters in `key`, and for `custom` supply 1–8 rotor wirings (one 26-letter permutation per line) in `rotors`. Use encode to encrypt and decode to decrypt.",
    examples: [
      {
        in: "AAAA",
        param: "encode, preset=1-rotor, key=A",
        out: "UVWD",
        desc: "Single-rotor stepping demonstration across offsets 0, 1, 2, 3",
      },
      {
        in: "HELLOWORLD",
        param: "encode, preset=1-rotor, key=A",
        out: "PCIJORLHDT",
        desc: "Classic 1-rotor benchmark wiring encryption",
      },
      {
        in: "HELLOWORLD",
        param: "encode, preset=5-rotor, key=HEBER",
        out: "TTOWOIUBYK",
        desc: "5-rotor Super Code odometer encryption",
      },
    ],
    tips: [
      "Without a reflector, a Hebern machine can map a letter to itself, and encryption is not self-reciprocal—always use decode to reverse encode.",
      "William F. Friedman broke early Hebern prototypes in the 1920s by exploiting predictable odometer motion, yet Hebern's wired-rotor idea led directly to SIGABA.",
      "Commercial Hebern machines used customer-configurable wirings rather than a single factory standard; use `custom` mode to match specific challenge wirings.",
    ],
    aka: [
      "Hebern",
      "Hebern rotor",
      "Hebern rotor machine",
      "Hebern cipher",
      "Hebern Electric Code",
      "Edward Hebern",
      "Hebern Super Code",
      "first rotor machine",
      "electric rotor cipher",
      "single rotor cipher",
      "five rotor machine",
      "赫伯恩密码机",
      "赫伯恩转子密码机",
    ],
  },

  cx52: {
    what: "The Hagelin C-52 / CX-52 (Boris Hagelin / Crypto AG, 1952–1980s) was the flagship post-WWII mechanical pin-and-lug cipher machine and successor to the M-209, featuring 6 selectable wheels from a 12-wheel set and a 32-bar irregular-stepping drum.",
    principle:
      "The CX-52 mounts 6 interchangeable pinwheels chosen from the authentic 12-wheel Hagelin set (`25, 26, 29, 31, 34, 37, 38, 41, 42, 43, 46, 47`; classic coprime set `29, 31, 37, 41, 43, 47`) in front of a 32-bar revolving drum.\n\n" +
      "At the start of each cycle, the 6 guide arms latch the current active pins. The 27 cipher lug bars each contribute $+1$ to displacement $K \\in [0, 27]$ whenever any lug on that bar meets an active guide arm, and the twin reversed print wheel computes the self-reciprocal Beaufort output $c = (K + \\text{slide} - p) \\bmod 26$.\n\n" +
      "In `cx52` mode, 5 dedicated stepping bars advance wheels 2–6 irregularly (Wheel 1 always steps $+1$; the prescribed staircase pattern `1 / 1-2 / 1-2-3 / 1-2-3-4 / 1-2-3-4-5` advances wheel $w$ whenever any lower-numbered wheel is active). Switching to `c52` mode selects uniform +1 stepping on all 6 wheels.",
    usage:
      "Pick `mode` (`cx52` irregular or `c52` regular), specify 6 wheel sizes from the 12-wheel set in `wheels`, enter 6 matching binary `0`/`1` rows in `pins`, set 27 cipher bars in `lugs` (either 6 counts summing to $\\le 27$ like `13 7 3 2 1 1` or up to 27 per-bar specs `a-b`), configure the 5 stepping bars in `stepBars`, set 1-based `start` positions, and choose print-wheel offset `slide` (`0-25`). Self-reciprocal: encode and decode are identical.",
    examples: [
      {
        in: "HELLO WORLD",
        param: "cx52 irregular, default wheels 29/31/37/41/43/47, lugs 13 7 3 2 1 1",
        out: "KJLEA LKTND",
        desc: "CX-52 irregular stepping Beaufort encryption",
      },
      {
        in: "HELLO WORLD",
        param: "c52 regular stepping, same default pins/lugs/start",
        out: "KJELA EDTND",
        desc: "C-52 regular stepping comparison (diverges from CX-52 at letter 3)",
      },
      {
        in: "KJLEA LKTND",
        param: "decode, default cx52 parameters",
        out: "HELLO WORLD",
        desc: "Self-reciprocal Beaufort decryption back to plaintext",
      },
    ],
    tips: [
      "Like M-209, CX-52 uses self-reciprocal Beaufort substitution, but expands the drum from 27 to 32 bars to add 5 irregular stepping bars plus print-wheel `slide` offset.",
      "A valid cipher lugging such as `13 7 3 2 1 1` ensures all 64 6-bit pin states cover every residue `0-25` modulo 26.",
      "Operational Crypto AG manuals recommend ~50% active pins per wheel with no more than 3 identical consecutive pins; pins, lugs, and slide are daily key material.",
    ],
    aka: [
      "CX-52",
      "C-52",
      "CX52",
      "C52",
      "Hagelin CX-52",
      "Hagelin C-52",
      "Crypto AG CX-52",
      "BC-52",
      "BCX-52",
      "CX-52M",
      "pin and lug cipher",
      "哈格林 CX-52",
      "哈格林密码机",
    ],
  },
};
