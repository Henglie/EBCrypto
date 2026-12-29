/*
 * classicMachinesExt.js — Classic WWII & Post-WWII Electro-Mechanical & Pin-and-Lug
 * Cipher Machines (cat: 'classic'):
 *
 * 1. purple — Japanese Type 97 "PURPLE" (Angōki Taipu B, 1939–1945)
 *    - Exact US Army SIS reconstructed 25×6 Sixes and 3×(25×20) Twenties stepping
 *      switch tables and switch-motion logic per Freeman, Sullivan & Weierud (2003),
 *      "PURPLE Revealed: Simulation and Computer-Aided Cryptanalysis of Angooki Taipu B",
 *      Cryptologia 27(1).
 * 2. nema   — Swiss NEMA Model 45 / T-D (Neue Maschine, 1945–1992)
 *    - Exact TD wiring (ETW, contact wheels A–F, movable reflector UKW), War (22/1,
 *      drive wheels 12–15/17/18) and Training (23/2, drive wheels 16/19/20/21) cam
 *      patterns, physical +16/+17 notch offsets, and backward stepping per Crypto Museum
 *      and Walter Schmid ("Die Chiffriermaschine Nema"). Self-reciprocal, period 17,576.
 * 3. sg41   — German Schlüsselgerät 41 / Hitlermühle (Fritz Menzer, 1941–1945)
 *    - Exact 6-pinwheel lengths [25, 25, 23, 23, 24, 24], 4-phase clock stepping with
 *      -5 latch/re-latch, +8 PRN sensing with weights [1, 2, 4, 8, 10], Wheel 6 inversion,
 *      and Wanderer 4-ring self-reciprocal print head per Kopacz & Reuvers (Crypto Museum,
 *      v1.05, 2023) and George Lasry (HistoCrypt 2021).
 * 4. hebern — Hebern Electric Rotor Machine (Edward H. Hebern, 1917/1921)
 *    - Non-reflecting directional electric rotor machine (1-rotor, 3-rotor, 5-rotor,
 *      and custom N-rotor modes) with base-26 odometer stepping. Default 1-rotor uses
 *      the classic benchmark wiring UWYGADFPVZBECKMTHXSLRINQOJ; 3/5-rotor presets use
 *      published ACA interval-method rotor wirings.
 * 5. cx52   — Hagelin C-52 / CX-52 (Boris Hagelin / Crypto AG, 1952–1980s)
 *    - 6 selectable pinwheels from the authentic 12-wheel set
 *      {25, 26, 29, 31, 34, 37, 38, 41, 42, 43, 46, 47} (default 29, 31, 37, 41, 43, 47),
 *      32-bar drum (27 cipher lug bars + 5 irregular stepping bars with guide-arm
 *      latching per Bart Wessel 2021 & Dirk Rijmenants), plus C-52 regular stepping and
 *      self-reciprocal Beaufort print-wheel offset.
 *
 * Pure frontend, zero network I/O, fully deterministic, Apache-2.0 cleanroom.
 */
import { register } from "./registry.js";

const A_CODE = 65;
const ALPHA26 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

function mod(n, m) {
  return ((n % m) + m) % m;
}

function invertPerm(arr) {
  const inv = new Array(arr.length);
  for (let i = 0; i < arr.length; i++) inv[arr[i]] = i;
  return inv;
}

function wiringToPerm(str, label) {
  const s = String(str || "").toUpperCase().replace(/\s+/g, "");
  if (!/^[A-Z]{26}$/.test(s) || new Set(s).size !== 26) {
    throw new Error(`${label}必须是包含 A-Z 各一次的 26 字母置换`);
  }
  const fwd = new Array(26);
  const inv = new Array(26);
  for (let i = 0; i < 26; i++) {
    const v = s.charCodeAt(i) - A_CODE;
    fwd[i] = v;
    inv[v] = i;
  }
  return { fwd, inv };
}

// ============================================================
// 1. PURPLE (Type 97 Angōki Taipu B, 1939–1945)
//    Exact 0-based Decipher switch tables (Freeman, Sullivan & Weierud 2003, Figs. 6–9)
// ============================================================
const PURPLE_SIXES_DEC = [
  [1,0,2,4,3,5],
  [5,2,4,1,0,3],
  [0,4,3,5,1,2],
  [3,2,1,0,5,4],
  [2,5,0,3,4,1],
  [1,0,5,4,2,3],
  [5,4,3,1,0,2],
  [2,5,0,3,4,1],
  [4,3,1,5,2,0],
  [3,4,2,1,0,5],
  [1,0,3,4,5,2],
  [4,3,5,2,1,0],
  [2,0,1,5,3,4],
  [3,1,4,0,2,5],
  [0,5,1,2,4,3],
  [4,3,2,5,0,1],
  [5,1,4,2,3,0],
  [1,2,3,0,4,5],
  [0,1,2,4,5,3],
  [2,0,5,3,1,4],
  [5,4,0,1,3,2],
  [0,2,5,3,1,4],
  [5,3,4,0,2,1],
  [3,5,0,1,4,2],
  [4,1,3,2,5,0],
];

const PURPLE_TW1_DEC = [
  [5,18,13,0,9,3,1,6,12,8,7,15,2,17,14,10,4,11,19,16],
  [3,4,15,16,13,0,19,14,2,7,17,10,11,12,9,18,1,5,8,6],
  [16,0,12,5,14,10,18,11,15,17,9,2,6,13,7,19,3,8,1,4],
  [2,13,19,3,5,15,7,18,1,11,16,8,4,0,10,9,6,12,14,17],
  [18,5,7,19,12,4,17,3,9,2,15,14,13,11,6,1,16,10,0,8],
  [1,10,8,13,6,18,5,2,17,12,11,7,9,14,15,16,19,3,4,0],
  [15,6,5,17,8,9,12,0,16,1,4,3,10,18,19,13,7,14,2,11],
  [0,19,6,15,11,13,4,17,14,9,12,5,7,2,3,8,10,16,18,1],
  [16,8,10,7,19,17,6,13,0,15,14,4,18,1,5,11,3,9,12,2],
  [11,7,16,8,2,19,3,9,13,4,6,17,1,15,12,5,0,18,14,10],
  [19,0,15,10,1,16,8,3,7,14,9,12,2,17,13,4,5,6,11,18],
  [4,3,14,1,12,18,5,15,11,13,7,6,16,9,17,2,8,0,10,19],
  [14,16,9,18,15,1,10,7,8,6,2,13,17,12,11,0,4,19,5,3],
  [10,11,6,2,7,14,15,5,3,19,1,4,0,8,18,17,9,13,16,12],
  [11,15,1,6,3,7,14,18,4,0,10,8,19,16,5,13,12,2,17,9],
  [7,14,17,0,11,10,16,13,19,15,12,18,8,6,2,3,1,4,9,5],
  [6,2,4,17,16,12,18,19,13,10,8,9,1,5,0,14,11,15,3,7],
  [9,12,3,13,17,2,1,16,10,18,19,0,5,11,8,6,14,7,4,15],
  [12,6,8,11,19,15,13,9,18,5,0,1,10,3,4,2,17,16,7,14],
  [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19],
  [8,19,11,4,9,16,0,12,6,14,3,2,15,7,17,10,18,1,13,5],
  [17,14,1,12,0,6,9,4,18,16,5,19,8,10,11,7,2,3,15,13],
  [15,17,18,9,10,19,4,8,0,3,11,12,6,5,16,1,13,14,2,7],
  [4,7,0,14,18,8,11,1,5,2,13,16,3,19,15,12,17,9,6,10],
  [13,9,3,7,8,11,2,10,16,19,18,5,14,4,1,17,15,6,0,12],
];

const PURPLE_TW2_DEC = [
  [14,8,0,4,16,18,2,1,9,7,10,17,11,15,5,12,19,3,13,6],
  [11,5,14,1,3,8,7,15,18,16,4,10,19,6,9,17,0,13,12,2],
  [3,17,4,7,15,0,11,14,19,13,12,16,10,1,6,8,5,2,9,18],
  [5,10,1,19,13,6,17,11,14,2,7,4,9,0,16,18,8,15,3,12],
  [6,1,12,2,8,3,16,13,0,11,17,19,5,10,15,14,4,7,18,9],
  [4,16,13,6,9,8,18,19,7,12,0,1,15,2,3,11,10,17,5,14],
  [7,3,2,10,18,12,1,8,11,15,9,16,13,14,19,5,17,0,6,4],
  [19,0,15,9,14,7,13,10,17,4,2,6,12,16,18,3,1,8,11,5],
  [8,7,6,14,4,1,3,12,16,0,10,5,18,17,13,9,2,19,15,11],
  [9,11,10,17,7,15,19,16,4,5,8,2,3,18,12,6,0,13,14,1],
  [10,6,13,3,17,19,5,0,12,18,11,14,4,8,15,1,16,9,7,2],
  [1,2,8,9,12,13,14,15,6,10,19,11,17,5,0,4,7,16,18,3],
  [15,9,14,0,16,2,12,8,3,6,5,7,1,13,4,10,11,18,17,19],
  [18,15,17,11,2,12,8,9,5,1,16,13,10,3,6,19,14,4,0,7],
  [17,13,11,18,0,6,9,5,10,14,4,8,7,19,16,3,2,12,1,15],
  [19,2,18,1,3,4,10,13,8,9,17,15,14,11,7,6,12,5,16,0],
  [2,5,3,13,1,11,15,4,17,19,6,18,0,14,8,7,9,10,12,16],
  [4,14,19,8,9,16,0,18,12,11,3,1,6,5,10,13,15,7,2,17],
  [13,19,12,16,4,17,7,3,1,14,15,0,8,18,2,5,6,9,11,10],
  [7,10,0,5,18,13,4,17,16,2,9,12,11,19,14,15,3,1,6,8],
  [16,18,5,0,11,14,19,6,15,8,2,10,12,9,1,17,7,3,4,13],
  [0,4,11,19,5,10,13,7,8,6,18,3,2,12,9,16,17,15,14,1],
  [15,7,9,12,10,5,18,4,2,3,14,19,16,1,17,0,13,6,8,11],
  [18,12,7,15,19,9,6,0,1,17,13,5,8,4,11,2,16,14,10,3],
  [12,0,16,14,6,3,15,2,13,4,1,9,17,7,10,8,18,11,19,5],
];

const PURPLE_TW3_DEC = [
  [6,18,10,2,19,0,9,5,15,11,16,12,7,8,3,17,4,13,14,1],
  [14,16,13,1,11,12,7,2,0,18,8,3,9,6,10,19,15,5,17,4],
  [1,10,19,11,0,18,3,9,8,13,5,14,12,2,6,15,17,7,4,16],
  [15,2,11,8,3,19,5,18,17,1,4,7,13,10,9,0,14,16,12,6],
  [11,17,15,3,8,2,14,12,5,19,7,1,6,9,4,18,13,0,16,10],
  [12,8,4,5,7,6,11,16,13,17,19,9,1,18,10,14,3,2,0,15],
  [3,6,1,14,16,9,18,4,7,15,0,11,2,12,5,13,19,8,10,17],
  [8,5,3,9,17,15,7,13,4,11,16,0,19,14,12,18,1,10,6,2],
  [4,13,17,16,12,14,10,11,6,7,2,5,0,1,19,3,8,9,15,18],
  [10,15,8,17,2,11,4,14,9,0,13,16,1,3,18,5,7,6,12,19],
  [18,7,2,14,13,4,0,10,1,9,11,15,17,19,16,6,12,3,8,5],
  [0,11,16,12,8,6,13,1,14,3,4,10,5,15,2,7,17,18,19,9],
  [2,3,9,11,0,17,1,7,13,12,18,6,15,5,14,8,16,19,4,10],
  [8,10,5,4,9,3,16,18,12,14,6,1,11,17,13,19,0,15,7,2],
  [7,12,13,15,18,11,19,6,9,2,14,8,3,16,0,10,4,1,5,17],
  [17,15,14,3,1,16,12,11,5,10,19,18,13,4,8,0,7,6,2,9],
  [13,0,6,19,5,12,15,17,11,8,3,16,4,10,1,2,9,14,18,7],
  [16,18,0,10,6,1,17,3,2,7,9,4,14,11,15,8,5,12,19,13],
  [9,14,1,13,10,5,6,0,15,19,12,2,8,7,17,16,18,4,11,3],
  [19,8,7,5,11,10,1,4,3,6,15,13,16,2,14,9,12,18,17,0],
  [10,19,12,7,15,9,17,13,18,5,14,3,0,16,6,4,2,8,1,11],
  [15,4,9,18,3,17,14,16,0,2,1,19,10,5,7,12,6,11,13,8],
  [5,9,18,15,4,8,0,19,16,3,10,17,6,13,12,1,11,7,2,14],
  [7,6,4,0,14,13,8,15,10,16,17,5,18,19,2,11,3,1,9,12],
  [12,1,16,6,13,7,2,8,19,4,15,9,5,0,11,14,10,17,3,18],
];

const PURPLE_SIXES_ENC = PURPLE_SIXES_DEC.map(invertPerm);
const PURPLE_TW_DEC = [PURPLE_TW1_DEC, PURPLE_TW2_DEC, PURPLE_TW3_DEC];
const PURPLE_TW_ENC = PURPLE_TW_DEC.map((tbl) => tbl.map(invertPerm));

// SIS Motion Indicators 1..6 -> [fast, middle, slow] (0-based switch indices)
const PURPLE_SIS_MOTIONS = {
  1: [0, 1, 2], // 123
  2: [0, 2, 1], // 132
  3: [1, 0, 2], // 213
  4: [1, 2, 0], // 231
  5: [2, 0, 1], // 312
  6: [2, 1, 0], // 321
};

const PURPLE_DEFAULT_SWITCHES = "1-1,1,1-12";
const PURPLE_DEFAULT_PLUGBOARD = "AEIOUYBCDFGHJKLMNPQRSTVWXZ";

function parsePurpleSwitches(raw) {
  const s = String(raw == null ? PURPLE_DEFAULT_SWITCHES : raw).trim().replace(/\s+/g, "");
  // Format A: a-b,c,d-ef or a-b,c,d-efs
  let m = s.match(/^(\d{1,2})-(\d{1,2}),(\d{1,2}),(\d{1,2})-([123]{2,3})$/);
  let sixes, tw, fast, middle, slow;
  if (m) {
    sixes = parseInt(m[1], 10);
    tw = [parseInt(m[2], 10), parseInt(m[3], 10), parseInt(m[4], 10)];
    const mot = m[5].split("").map((d) => parseInt(d, 10) - 1);
    if (mot.length === 2) {
      if (mot[0] === mot[1]) throw new Error(`PURPLE 步进快慢顺序不能重复: "${m[5]}"`);
      fast = mot[0];
      middle = mot[1];
      slow = 3 - fast - middle;
    } else {
      if (new Set(mot).size !== 3) throw new Error(`PURPLE 步进顺序须为 1/2/3 的排列: "${m[5]}"`);
      [fast, middle, slow] = mot;
    }
  } else {
    // Format B: SIS indicator a-b-c-d-n (n in 1..6)
    m = s.match(/^(\d{1,2})-(\d{1,2})-(\d{1,2})-(\d{1,2})-([1-6])$/);
    if (!m) {
      throw new Error(
        `PURPLE 开关设定格式无效 "${raw}"，应为 "六路-二十1,二十2,二十3-快中"（如 9-1,24,6-23）或 SIS 格式 "9-1-24-6-4"`
      );
    }
    sixes = parseInt(m[1], 10);
    tw = [parseInt(m[2], 10), parseInt(m[3], 10), parseInt(m[4], 10)];
    [fast, middle, slow] = PURPLE_SIS_MOTIONS[parseInt(m[5], 10)];
  }
  for (const [label, val] of [["六路开关", sixes], ["二十路 #1", tw[0]], ["二十路 #2", tw[1]], ["二十路 #3", tw[2]]]) {
    if (!Number.isInteger(val) || val < 1 || val > 25) {
      throw new Error(`PURPLE ${label}位置须在 1-25 之间，收到 ${val}`);
    }
  }
  return {
    sPos: sixes - 1,
    twPos: [tw[0] - 1, tw[1] - 1, tw[2] - 1],
    fast,
    middle,
    slow,
  };
}

function parsePurplePlugboard(raw) {
  const s = String(raw == null ? PURPLE_DEFAULT_PLUGBOARD : raw).toUpperCase().replace(/\s+/g, "");
  if (!/^[A-Z]{26}$/.test(s) || new Set(s).size !== 26) {
    throw new Error("PURPLE 插线板字母表必须是包含 A-Z 各一次的 26 个字母（前 6 位六路，后 20 位二十路）");
  }
  const sixAlpha = s.slice(0, 6);
  const twAlpha = s.slice(6);
  const sixMap = new Map();
  const twMap = new Map();
  for (let i = 0; i < 6; i++) sixMap.set(sixAlpha[i], i);
  for (let i = 0; i < 20; i++) twMap.set(twAlpha[i], i);
  return { sixAlpha, twAlpha, sixMap, twMap };
}

function purpleProcess(text, params = {}, decrypt = false) {
  const state = parsePurpleSwitches(params.switches != null ? params.switches : PURPLE_DEFAULT_SWITCHES);
  const plug = parsePurplePlugboard(params.plugboard != null ? params.plugboard : PURPLE_DEFAULT_PLUGBOARD);
  let { sPos } = state;
  const { twPos, fast, middle, slow } = state;

  const out = [];
  for (const ch of String(text == null ? "" : text)) {
    const up = ch.toUpperCase();
    const code = up.charCodeAt(0) - A_CODE;
    if (code < 0 || code > 25) {
      out.push(ch);
      continue;
    }
    if (plug.sixMap.has(up)) {
      const idx = plug.sixMap.get(up);
      const res = decrypt ? PURPLE_SIXES_DEC[sPos][idx] : PURPLE_SIXES_ENC[sPos][idx];
      out.push(plug.sixAlpha[res]);
    } else {
      let x = plug.twMap.get(up);
      if (decrypt) {
        // Decipher path: Switch #3 -> Switch #2 -> Switch #1
        x = PURPLE_TW_DEC[2][twPos[2]][x];
        x = PURPLE_TW_DEC[1][twPos[1]][x];
        x = PURPLE_TW_DEC[0][twPos[0]][x];
      } else {
        // Encipher path: Switch #1 -> Switch #2 -> Switch #3
        x = PURPLE_TW_ENC[0][twPos[0]][x];
        x = PURPLE_TW_ENC[1][twPos[1]][x];
        x = PURPLE_TW_ENC[2][twPos[2]][x];
      }
      out.push(plug.twAlpha[x]);
    }

    // Advance stepping switches after each processed letter (Freeman et al. 2003, p. 15–16)
    if (sPos === 23 && twPos[middle] === 24) {
      twPos[slow] = (twPos[slow] + 1) % 25;
    } else if (sPos === 24) {
      twPos[middle] = (twPos[middle] + 1) % 25;
    } else {
      twPos[fast] = (twPos[fast] + 1) % 25;
    }
    sPos = (sPos + 1) % 25;
  }
  return out.join("");
}

// ============================================================
// 2. NEMA (Neue Maschine Model 45 / T-D, Switzerland 1945–1992)
//    Exact TD wiring & notch discs (Crypto Museum & Walter Schmid)
// ============================================================
const NEMA_ETW = wiringToPerm("OBDMWLKJRIHGZAQPYVNUSCXEFT", "NEMA ETW");
const NEMA_UKW = wiringToPerm("KWPNGHEFVTAZUDYCXSRJMIBQOL", "NEMA UKW").fwd;

const NEMA_CONTACT_WHEELS = {
  A: wiringToPerm("NSKITCOYMVWAUJDRLZXHFQEGPB", "NEMA 接触轮 A"),
  B: wiringToPerm("KJYNTMEHLOZQBWPSXIRFAGUDVC", "NEMA 接触轮 B"),
  C: wiringToPerm("PNFUTEDIZYAHVRWOJSGBQMKCXL", "NEMA 接触轮 C"),
  D: wiringToPerm("WJBEYFUCMDTAZKXPIQHSVLGONR", "NEMA 接触轮 D"),
  E: wiringToPerm("HRQTYVXMNACFUJESWLZIGDPOKB", "NEMA 接触轮 E"),
  F: wiringToPerm("ZVGEQMUTWLNSHPOAFYIXKBDRJC", "NEMA 接触轮 F"),
};

// '1' = notch (gap allows adjacent wheel to step), '0' = solid cam (blocks step)
const NEMA_DRIVE_NOTCHES = {
  1:  "01000000010000000010000011", // War red wheel right side (5 notches -> T2)
  2:  "01011001000000001000000000", // Training red wheel right side (5 notches -> T2)
  12: "01111111111100011110111111", // War (21)
  13: "11011110011011011101111110", // War (19)
  14: "00101111011111111010010101", // War (17)
  15: "10011010000010111111010111", // War (15)
  16: "11111101111111101111111110", // Training (23)
  17: "01000001111000001010110110", // War (11)
  18: "11111111111110101111111011", // War (23)
  19: "11101111000111111111110111", // Training (21)
  20: "11111101110101010101101111", // Training (19)
  21: "10111011110111101110100100", // Training (17)
  22: "11001011001011011110011100", // War red wheel left side (15 notches -> C4)
  23: "10111111111101111111111110", // Training red wheel left side (23 notches -> C4)
};

const NEMA_DEFAULT_ROTORS = "12-A 13-B 14-C 15-D";
const NEMA_DEFAULT_KEY = "CRYPTOGRAP";

function parseNemaRotors(raw) {
  const toks = String(raw == null ? NEMA_DEFAULT_ROTORS : raw)
    .toUpperCase()
    .trim()
    .split(/[\s/,;]+/)
    .filter(Boolean);
  if (toks.length !== 4) {
    throw new Error(`NEMA 内部密钥须为 4 组 驱动轮-接触轮（如 12-A 13-B 14-C 15-D），收到 ${toks.length} 组`);
  }
  const drives = [];
  const contacts = [];
  const usedD = new Set();
  const usedC = new Set();
  for (const tok of toks) {
    const m = tok.match(/^(\d{2})-?([A-F])$/);
    if (!m) {
      throw new Error(`NEMA 轮组 "${tok}" 格式无效，应为 驱动轮编号-接触轮字母（如 12-A 或 16-A）`);
    }
    const d = parseInt(m[1], 10);
    const c = m[2];
    if (!NEMA_DRIVE_NOTCHES[d] || d < 12 || d > 21) {
      throw new Error(`NEMA 驱动轮 "${d}" 无效（可选 12-21）`);
    }
    if (!NEMA_CONTACT_WHEELS[c]) {
      throw new Error(`NEMA 接触轮 "${c}" 无效（可选 A-F）`);
    }
    if (usedD.has(d)) throw new Error(`NEMA 驱动轮 ${d} 不能重复使用`);
    if (usedC.has(c)) throw new Error(`NEMA 接触轮 ${c} 不能重复使用`);
    usedD.add(d);
    usedC.add(c);
    drives.push(d);
    contacts.push(c);
  }
  return { drives, contacts };
}

function parseNemaKey(raw) {
  const s = String(raw == null ? NEMA_DEFAULT_KEY : raw).toUpperCase().replace(/\s+/g, "");
  if (!/^[A-Z]{10}$/.test(s)) {
    throw new Error(`NEMA 外部初始轮位须为 10 个 A-Z 字母（左→右：UKW S1 C1 S2 C2 S3 C3 S4 C4 ETW），当前 "${raw}"`);
  }
  return s.split("").map((ch) => ch.charCodeAt(0) - A_CODE);
}

function nemaStep(pos, drives, redLeft, redRight) {
  // Physical notch offsets from visible bottom key line: +16 (2-digit discs), +17 (1-digit N0)
  const n1 = NEMA_DRIVE_NOTCHES[drives[0]][(pos[1] + 16) % 26] === "1";
  const n2 = NEMA_DRIVE_NOTCHES[drives[1]][(pos[3] + 16) % 26] === "1";
  const n3 = NEMA_DRIVE_NOTCHES[drives[2]][(pos[5] + 16) % 26] === "1";
  const n4 = NEMA_DRIVE_NOTCHES[drives[3]][(pos[7] + 16) % 26] === "1";
  const n5 = NEMA_DRIVE_NOTCHES[redLeft][(pos[9] + 16) % 26] === "1";
  const n0 = NEMA_DRIVE_NOTCHES[redRight][(pos[9] + 17) % 26] === "1";

  // Standard Swiss Army T1/T2 transmission linkage:
  // T1 drives S1, S3, S5 every keypress; T2 drives S2, S4 iff N0 has a notch.
  // Each electrical wheel steps iff the drive wheel immediately to its right steps AND has a notch.
  const moves = [
    n1,        // 0: UKW (driven by S1 on T1)
    true,      // 1: S1 (T1)
    n0 && n2,  // 2: C1 (driven by S2 on T2)
    n0,        // 3: S2 (T2)
    n3,        // 4: C2 (driven by S3 on T1)
    true,      // 5: S3 (T1)
    n0 && n4,  // 6: C3 (driven by S4 on T2)
    n0,        // 7: S4 (T2)
    n5,        // 8: C4 (driven by S5/ETW on T1)
    true,      // 9: S5/ETW (T1)
  ];
  for (let i = 0; i < 10; i++) {
    if (moves[i]) pos[i] = (pos[i] + 25) % 26; // Wheels step backwards: A -> Z -> Y
  }
}

function nemaProcess(text, params = {}) {
  const model = String(params.model || "war").toLowerCase();
  if (model !== "war" && model !== "training") {
    throw new Error(`NEMA 型号 "${params.model}" 无效（可选 war / training）`);
  }
  const redLeft = model === "war" ? 22 : 23;
  const redRight = model === "war" ? 1 : 2;
  const { drives, contacts } = parseNemaRotors(params.rotors != null ? params.rotors : NEMA_DEFAULT_ROTORS);
  const pos = parseNemaKey(params.key != null ? params.key : NEMA_DEFAULT_KEY);
  const wheels = contacts.map((c) => NEMA_CONTACT_WHEELS[c]);

  const out = [];
  for (const ch of String(text == null ? "" : text)) {
    const up = ch.toUpperCase();
    const p = up.charCodeAt(0) - A_CODE;
    if (p < 0 || p > 25) {
      out.push(ch);
      continue;
    }
    // Mechanical stepping completes before electrical circuit closes
    nemaStep(pos, drives, redLeft, redRight);

    let x = NEMA_ETW.fwd[p];
    const cPos = [pos[2], pos[4], pos[6], pos[8]];
    for (let i = 3; i >= 0; i--) {
      const sh = cPos[i];
      x = mod(wheels[i].fwd[(x + sh) % 26] - sh, 26);
    }
    const uSh = pos[0];
    x = mod(NEMA_UKW[(x + uSh) % 26] - uSh, 26);
    for (let i = 0; i < 4; i++) {
      const sh = cPos[i];
      x = mod(wheels[i].inv[(x + sh) % 26] - sh, 26);
    }
    out.push(String.fromCharCode(A_CODE + NEMA_ETW.inv[x]));
  }
  return out.join("");
}

// ============================================================
// 3. SG-41 (Schlüsselgerät 41 / Hitlermühle, Fritz Menzer 1941–1945)
//    Exact restored hardware specification (Kopacz & Reuvers, Crypto Museum v1.05)
// ============================================================
const SG41_LENS = [25, 25, 23, 23, 24, 24];
const SG41_WEIGHTS = [1, 2, 4, 8, 10];
const SG41_W12_LABELS = "ABCDEFGHIKLMNOPQRSTUVWXYZ"; // 25 letters (no J)
const SG41_W34_LABELS = "ABCDEFGHIKLMNOPQRSTUVWX";   // 23 letters (no J, Y, Z)
const SG41_W5_LABELS = Array.from({ length: 24 }, (_, i) => String(i + 1).padStart(2, "0"));
const SG41_W6_LABELS = [
  "00","02","05","07","10","12","15","17","20","22","25","27",
  "30","32","35","37","40","42","45","47","50","52","55","57",
];

// Exact 4-ring Wanderer print head (Rings 1 & 4 outer, Rings 2 & 3 inner reversed/shifted -> involutory)
const SG41_RING_14 = "PAKRHFIDZQNXMTBWJVGSOCLYUE";
const SG41_RING_23 = "FHRKAPEUYLCOSGVJWBTMXNQZDI";
const SG41_RING_14_IDX = new Map(SG41_RING_14.split("").map((c, i) => [c, i]));

// Official Crypto Museum Table 5 pin settings (used with start "A B C D 01 00")
const SG41_DEFAULT_PINS = [
  "0001101011000100010001101", // Wheel 1 (25)
  "0110100100001011100101100", // Wheel 2 (25)
  "11001001000100100100010",   // Wheel 3 (23)
  "01001000111010001110010",   // Wheel 4 (23)
  "001001001010000101011010",  // Wheel 5 (24)
  "011001100110001011010100",  // Wheel 6 (24)
].join("\n");
const SG41_DEFAULT_START = "A B C D 01 00";

function parseSg41Pins(raw) {
  const rows = String(raw == null ? SG41_DEFAULT_PINS : raw)
    .split(/[\r\n/;]+/)
    .map((s) => s.replace(/\s+/g, ""))
    .filter(Boolean);
  if (rows.length !== 6) {
    throw new Error(`SG-41 引脚设置须为 6 行（长度 25/25/23/23/24/24），当前 ${rows.length} 行`);
  }
  return rows.map((row, idx) => {
    const need = SG41_LENS[idx];
    if (row.length !== need || !/^[01]+$/.test(row)) {
      throw new Error(`SG-41 轮 ${idx + 1} 引脚须为恰好 ${need} 位 0/1 串，当前长度 ${row.length}`);
    }
    return row.split("").map((b) => (b === "1" ? 1 : 0));
  });
}

function parseSg41Start(raw) {
  const toks = String(raw == null ? SG41_DEFAULT_START : raw)
    .toUpperCase()
    .trim()
    .split(/[\s,;/-]+/)
    .filter(Boolean);
  if (toks.length !== 6) {
    throw new Error(`SG-41 起始轮位须为 6 项（如 A B C D 01 00），当前 ${toks.length} 项`);
  }
  const pos = new Array(6);
  for (let w = 0; w < 2; w++) {
    const idx = SG41_W12_LABELS.indexOf(toks[w]);
    if (idx < 0 || toks[w].length !== 1) {
      throw new Error(`SG-41 轮 ${w + 1} 起始位 "${toks[w]}" 无效（须为 A-Z 不含 J）`);
    }
    pos[w] = idx;
  }
  for (let w = 2; w < 4; w++) {
    const idx = SG41_W34_LABELS.indexOf(toks[w]);
    if (idx < 0 || toks[w].length !== 1) {
      throw new Error(`SG-41 轮 ${w + 1} 起始位 "${toks[w]}" 无效（须为 A-X 不含 J）`);
    }
    pos[w] = idx;
  }
  // Wheel 5: 01..24 (or 1..24)
  const n5 = parseInt(toks[4], 10);
  if (!/^\d{1,2}$/.test(toks[4]) || n5 < 1 || n5 > 24) {
    throw new Error(`SG-41 轮 5 起始位 "${toks[4]}" 无效（须为 01-24）`);
  }
  pos[4] = n5 - 1;

  // Wheel 6: authentic dial labels 00,02,05,07,...,57 (or #1..#24)
  const t6 = toks[5].length === 1 && /^\d$/.test(toks[5]) ? `0${toks[5]}` : toks[5];
  const idx6 = SG41_W6_LABELS.indexOf(t6);
  if (idx6 >= 0) {
    pos[5] = idx6;
  } else if (/^#\d{1,2}$/.test(toks[5])) {
    const n6 = parseInt(toks[5].slice(1), 10);
    if (n6 < 1 || n6 > 24) throw new Error(`SG-41 轮 6 索引 "${toks[5]}" 超出 #1-#24`);
    pos[5] = n6 - 1;
  } else {
    throw new Error(`SG-41 轮 6 起始位 "${toks[5]}" 无效（须为刻度 00/02/05/.../57 或 #1-#24）`);
  }
  return pos;
}

function sg41Process(text, params = {}) {
  const pins = parseSg41Pins(params.pins != null ? params.pins : SG41_DEFAULT_PINS);
  const pos = parseSg41Start(params.start != null ? params.start : SG41_DEFAULT_START);

  const out = [];
  for (const ch of String(text == null ? "" : text)) {
    const up = ch.toUpperCase();
    const inIdx = SG41_RING_14_IDX.get(up);
    if (inIdx === undefined) {
      out.push(ch);
      continue;
    }

    // Phases I & II (10-12 o'clock): latch stepping pins at -5 before PRN generation
    const stepPins1 = new Array(6);
    for (let w = 0; w < 6; w++) {
      stepPins1[w] = pins[w][mod(pos[w] - 5, SG41_LENS[w])];
    }
    if (stepPins1[5] === 1) {
      // Phase I: active pin on wheel w (1..5) advances wheel w+1 in parallel
      for (let w = 0; w < 5; w++) {
        if (stepPins1[w] === 1) pos[w + 1] = (pos[w + 1] + 1) % SG41_LENS[w + 1];
      }
      // Phase II: all 6 wheels advance by 1
      for (let w = 0; w < 6; w++) pos[w] = (pos[w] + 1) % SG41_LENS[w];
    }

    // PRN generation: sense pins at +8; Wheel 6 active inverts bits of Wheels 1..5
    const inv = pins[5][(pos[5] + 8) % SG41_LENS[5]] === 1;
    let prn = 0;
    for (let w = 0; w < 5; w++) {
      const bit = pins[w][(pos[w] + 8) % SG41_LENS[w]];
      if (inv ? bit === 0 : bit === 1) prn += SG41_WEIGHTS[w];
    }

    // Self-reciprocal Wanderer print head lookup
    out.push(SG41_RING_23[(inIdx + prn) % 26]);

    // Phases III & IV (4-6 o'clock): re-latch -5 after encryption, step for next letter
    const stepPins2 = new Array(6);
    for (let w = 0; w < 6; w++) {
      stepPins2[w] = pins[w][mod(pos[w] - 5, SG41_LENS[w])];
    }
    for (let w = 0; w < 5; w++) {
      if (stepPins2[w] === 1) pos[w + 1] = (pos[w + 1] + 1) % SG41_LENS[w + 1];
    }
    for (let w = 0; w < 6; w++) pos[w] = (pos[w] + 1) % SG41_LENS[w];
  }
  return out.join("");
}

// ============================================================
// 4. Hebern Electric Rotor Machine (1917 / 1921)
//    Non-reflecting directional electric rotor bank with odometer stepping
// ============================================================
const HEBERN_BENCHMARK_1ROTOR = "UWYGADFPVZBECKMTHXSLRINQOJ";
// Published ACA interval-method 5-rotor set
const HEBERN_ACA_5ROTORS = [
  "GADBOCTKNUZXIWHFQYJVPMELSR",
  "IZNCTKUDPJEVOWLFHXSMGQAYBR",
  "PJXFWLTAUGYBMHROVNCKSEQIZD",
  "FLVARGWCMQBXNYIOTJUPSKEDHZ",
  "FQTGXANWCJOIVZPHYBDRKUSLEM",
];

function parseHebernRotors(preset, rawRotors) {
  if (preset === "1-rotor") return [wiringToPerm(HEBERN_BENCHMARK_1ROTOR, "Hebern 1-rotor")];
  if (preset === "3-rotor") return HEBERN_ACA_5ROTORS.slice(0, 3).map((w, i) => wiringToPerm(w, `Hebern 转子 ${i + 1}`));
  if (preset === "5-rotor") return HEBERN_ACA_5ROTORS.map((w, i) => wiringToPerm(w, `Hebern 转子 ${i + 1}`));
  if (preset !== "custom") {
    throw new Error(`Hebern 预设 "${preset}" 无效（可选 1-rotor / 3-rotor / 5-rotor / custom）`);
  }
  const lines = String(rawRotors == null ? HEBERN_BENCHMARK_1ROTOR : rawRotors)
    .split(/[\r\n,;]+/)
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
  if (lines.length < 1 || lines.length > 8) {
    throw new Error(`Hebern 自定义转子数须在 1-8 之间，当前 ${lines.length} 个`);
  }
  return lines.map((w, i) => wiringToPerm(w, `Hebern 自定义转子 ${i + 1}`));
}

function parseHebernKey(raw, count) {
  const s = String(raw == null || String(raw).trim() === "" ? "A" : raw)
    .toUpperCase()
    .replace(/\s+/g, "");
  if (!/^[A-Z]+$/.test(s)) {
    throw new Error(`Hebern 初始轮位只能包含 A-Z 字母，收到 "${raw}"`);
  }
  if (s.length === 1 && count > 1) {
    const v = s.charCodeAt(0) - A_CODE;
    const arr = new Array(count).fill(0);
    arr[0] = v;
    return arr;
  }
  if (s.length !== count) {
    throw new Error(`Hebern 初始轮位需要 ${count} 个字母（或 1 个字母右补 A），当前收到 ${s.length} 个: "${raw}"`);
  }
  return s.split("").map((c) => c.charCodeAt(0) - A_CODE);
}

function hebernProcess(text, params = {}, decrypt = false) {
  const preset = String(params.preset || "1-rotor").toLowerCase();
  const rotors = parseHebernRotors(preset, params.rotors);
  const pos = parseHebernKey(params.key, rotors.length);
  const n = rotors.length;

  const out = [];
  for (const ch of String(text == null ? "" : text)) {
    const up = ch.toUpperCase();
    let x = up.charCodeAt(0) - A_CODE;
    if (x < 0 || x > 25) {
      out.push(ch);
      continue;
    }

    if (!decrypt) {
      // Forward pass: Rotor 1 -> Rotor N (non-reflecting)
      for (let i = 0; i < n; i++) {
        const sh = pos[i];
        x = mod(rotors[i].fwd[(x + sh) % 26] - sh, 26);
      }
    } else {
      // Reverse pass: Rotor N^-1 -> Rotor 1^-1 (physical rotor flip / decipher switch)
      for (let i = n - 1; i >= 0; i--) {
        const sh = pos[i];
        x = mod(rotors[i].inv[(x + sh) % 26] - sh, 26);
      }
    }
    out.push(String.fromCharCode(A_CODE + x));

    // Base-26 odometer stepping after each letter (period 26^N)
    for (let i = 0; i < n; i++) {
      pos[i] = (pos[i] + 1) % 26;
      if (pos[i] !== 0) break;
    }
  }
  return out.join("");
}

// ============================================================
// 5. Hagelin C-52 / CX-52 (1952–1980s)
//    12-wheel authentic set, 32-bar drum (27 cipher + 5 irregular stepping bars),
//    guide-arm latching (Bart Wessel 2021 & Dirk Rijmenants), self-reciprocal Beaufort.
// ============================================================
const CX52_VALID_WHEEL_SIZES = new Set([25, 26, 29, 31, 34, 37, 38, 41, 42, 43, 46, 47]);
const CX52_DEFAULT_WHEELS = "29 31 37 41 43 47";
// Balanced deterministic demo pins (~50% active, max consecutive run <= 2 even across wrap)
const CX52_DEFAULT_PINS = [
  "10110010100110100101100101100",                   // 29
  "0101100110100101101001100101101",                 // 31
  "1100101011001011001010011010110010110",           // 37
  "01101001011001010110011010010110010110101",       // 41
  "1001101010011010010110100110010110100101100",     // 43
  "01011001011010011001010110010110100101100110101", // 47
].join("\n");
// Canonical Rijmenants valid lugging (sum = 27, covers all 26 residues 0..25 mod 26)
const CX52_DEFAULT_LUGS = "13 7 3 2 1 1";
// Prescribed Crypto AG / Rijmenants CX-52M 5 irregular stepping bars (moving wheels 2..6)
const CX52_DEFAULT_STEP_BARS = "1 1-2 1-2-3 1-2-3-4 1-2-3-4-5";
const CX52_DEFAULT_START = "1 1 1 1 1 1";

function parseCx52Wheels(raw) {
  const toks = String(raw == null ? CX52_DEFAULT_WHEELS : raw)
    .trim()
    .split(/[\s,;/-]+/)
    .filter(Boolean);
  if (toks.length !== 6) {
    throw new Error(`CX-52 需要恰好 6 个轮长（来自官方 12 轮集合），当前 ${toks.length} 个`);
  }
  return toks.map((t) => {
    const n = parseInt(t, 10);
    if (!/^\d+$/.test(t) || !CX52_VALID_WHEEL_SIZES.has(n)) {
      throw new Error(
        `CX-52 轮长 "${t}" 不在官方 12 轮集合 {25,26,29,31,34,37,38,41,42,43,46,47} 中`
      );
    }
    return n;
  });
}

function parseCx52Pins(raw, wheelSizes) {
  const rows = String(raw == null ? CX52_DEFAULT_PINS : raw)
    .split(/[\r\n/;]+/)
    .map((s) => s.replace(/\s+/g, ""))
    .filter(Boolean);
  if (rows.length !== 6) {
    throw new Error(`CX-52 引脚设置须为 6 行 0/1 串，当前 ${rows.length} 行`);
  }
  return rows.map((row, idx) => {
    const need = wheelSizes[idx];
    if (row.length !== need || !/^[01]+$/.test(row)) {
      throw new Error(`CX-52 轮 ${idx + 1} 引脚须为恰好 ${need} 位 0/1 串，当前长度 ${row.length}`);
    }
    return row.split("").map((b) => b === "1");
  });
}

function parseCx52BarSpec(tok, label) {
  const parts = tok.split(/[-,+]/).filter(Boolean);
  if (!parts.length) throw new Error(`${label} "${tok}" 为空`);
  const lugs = [];
  for (const p of parts) {
    const v = parseInt(p, 10);
    if (!/^\d+$/.test(p) || v < 0 || v > 6) {
      throw new Error(`${label} "${tok}" 中包含非法轮号 "${p}"（须为 0-6）`);
    }
    if (v >= 1) lugs.push(v - 1);
  }
  return lugs;
}

function parseCx52CipherBars(raw) {
  const toks = String(raw == null ? CX52_DEFAULT_LUGS : raw)
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!toks.length) throw new Error("CX-52 加密杆 lug 配置不能为空");

  // Compact 6-wheel lug count mode (e.g. "13 7 3 2 1 1", sum <= 27)
  if (toks.length === 6 && toks.every((t) => /^\d+$/.test(t)) && toks.some((t) => parseInt(t, 10) > 6)) {
    const counts = toks.map((t) => parseInt(t, 10));
    const sum = counts.reduce((a, b) => a + b, 0);
    if (sum < 1 || sum > 27) {
      throw new Error(`CX-52 六轮 lug 总数须在 1-27 之间，当前总和为 ${sum}`);
    }
    const bars = [];
    for (let w = 0; w < 6; w++) {
      for (let k = 0; k < counts[w]; k++) bars.push([w]);
    }
    return bars;
  }

  if (toks.length > 27) {
    throw new Error(`CX-52 加密杆最多 27 根，当前收到 ${toks.length} 根`);
  }
  return toks.map((t) => parseCx52BarSpec(t, "CX-52 加密杆"));
}

function parseCx52StepBars(raw) {
  const toks = String(raw == null ? CX52_DEFAULT_STEP_BARS : raw)
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (toks.length !== 5) {
    throw new Error(`CX-52 不规则步进杆须为 5 根（分别控制轮 2-6），当前 ${toks.length} 根`);
  }
  return toks.map((t) => parseCx52BarSpec(t, "CX-52 步进杆"));
}

function parseCx52Start(raw, wheelSizes) {
  const toks = String(raw == null ? CX52_DEFAULT_START : raw)
    .trim()
    .split(/[\s,;/-]+/)
    .filter(Boolean);
  if (toks.length !== 6) {
    throw new Error(`CX-52 起始轮位须为 6 个整数（1..轮长），当前 ${toks.length} 个`);
  }
  return toks.map((t, idx) => {
    const v = parseInt(t, 10);
    if (!/^\d+$/.test(t) || v < 1 || v > wheelSizes[idx]) {
      throw new Error(`CX-52 轮 ${idx + 1} 起始位 "${t}" 超出范围 1-${wheelSizes[idx]}`);
    }
    return v - 1;
  });
}

function cx52Process(text, params = {}) {
  const mode = String(params.mode || "cx52").toLowerCase();
  if (mode !== "cx52" && mode !== "c52") {
    throw new Error(`CX-52 模式 "${params.mode}" 无效（可选 cx52 / c52）`);
  }
  const wheelSizes = parseCx52Wheels(params.wheels != null ? params.wheels : CX52_DEFAULT_WHEELS);
  const pins = parseCx52Pins(params.pins != null ? params.pins : CX52_DEFAULT_PINS, wheelSizes);
  const cipherBars = parseCx52CipherBars(params.lugs != null ? params.lugs : CX52_DEFAULT_LUGS);
  const stepBars = parseCx52StepBars(params.stepBars != null ? params.stepBars : CX52_DEFAULT_STEP_BARS);
  const pos = parseCx52Start(params.start != null ? params.start : CX52_DEFAULT_START, wheelSizes);
  const slideRaw = params.slide != null && params.slide !== "" ? Number(params.slide) : 0;
  if (!Number.isInteger(slideRaw) || slideRaw < 0 || slideRaw > 25) {
    throw new Error(`CX-52 印字轮偏移 slide 须为 0-25 的整数，收到 "${params.slide}"`);
  }

  const out = [];
  for (const ch of String(text == null ? "" : text)) {
    const up = ch.toUpperCase();
    const p = up.charCodeAt(0) - A_CODE;
    if (p < 0 || p > 25) {
      out.push(ch);
      continue;
    }

    // Latch guide arms at cycle start (Bart Wessel 2021, p. 9)
    const active = [
      pins[0][pos[0]],
      pins[1][pos[1]],
      pins[2][pos[2]],
      pins[3][pos[3]],
      pins[4][pos[4]],
      pins[5][pos[5]],
    ];

    // 27 cipher lug bars -> print-head displacement K (0..27)
    let kick = 0;
    for (const bar of cipherBars) {
      for (let j = 0; j < bar.length; j++) {
        if (active[bar[j]]) {
          kick++;
          break;
        }
      }
    }

    // Self-reciprocal Beaufort substitution: C = (K + slide - P) mod 26
    const c = mod(kick + slideRaw - p, 26);
    out.push(String.fromCharCode(A_CODE + c));

    // Wheel stepping for next cycle
    if (mode === "c52") {
      // C-52 regular stepping: all 6 wheels advance +1
      for (let w = 0; w < 6; w++) pos[w] = (pos[w] + 1) % wheelSizes[w];
    } else {
      // CX-52 irregular stepping: Wheel 1 always steps +1; 5 stepping bars control Wheels 2..6
      pos[0] = (pos[0] + 1) % wheelSizes[0];
      for (let b = 0; b < 5; b++) {
        const bar = stepBars[b];
        for (let j = 0; j < bar.length; j++) {
          if (active[bar[j]]) {
            pos[b + 1] = (pos[b + 1] + 1) % wheelSizes[b + 1];
            break;
          }
        }
      }
    }
  }
  return out.join("");
}

// ============================================================
// Operation Registrations (5 historical cipher machines)
// ============================================================
register({
  id: "purple",
  metadataVersion: 1,
  actionKind: "cipher",
  actionVerbs: { encode: "encrypt", decode: "decrypt" },
  tags: ["domain:cryptography", "purpose:confidentiality", "data:text"],
  cat: "classic",
  name: "PURPLE 九七式欧文印字机",
  desc: "二战日本外务省 PURPLE（Type 97）：六路+三联二十路 25 位电话步进开关与 6-20 插线板，加密/解密分向",
  params: [
    {
      key: "switches",
      label: "开关设定（六路-二十1,2,3-快中）",
      type: "text",
      default: PURPLE_DEFAULT_SWITCHES,
      placeholder: "如 9-1,24,6-23 或 SIS 格式 9-1-24-6-4",
    },
    {
      key: "plugboard",
      label: "26 字母插线板（前 6 六路 + 后 20 二十路）",
      type: "text",
      default: PURPLE_DEFAULT_PLUGBOARD,
      placeholder: "如 AEIOUYBCDFGHJKLMNPQRSTVWXZ",
    },
  ],
  encode: (text, p) => purpleProcess(text, p || {}, false),
  decode: (text, p) => purpleProcess(text, p || {}, true),
  detect: () => 0,
});

register({
  id: "nema",
  metadataVersion: 1,
  actionKind: "cipher",
  actionVerbs: { encode: "encrypt", decode: "decrypt" },
  tags: ["domain:cryptography", "purpose:confidentiality", "data:text"],
  cat: "classic",
  name: "NEMA 瑞士十轮密码机",
  desc: "瑞士军用 NEMA（Model 45 / T-D）：4 接触轮 + 可动反射器 UKW + 5 机械驱动轮，周期 17,576，自反",
  params: [
    {
      key: "model",
      label: "机型红轮（war=22/1 战备，training=23/2 训练）",
      type: "select",
      default: "war",
      options: ["war", "training"],
    },
    {
      key: "rotors",
      label: "内部轮序（4 组 驱动轮-接触轮）",
      type: "text",
      default: NEMA_DEFAULT_ROTORS,
      placeholder: "如 12-A 13-B 14-C 15-D 或 16-A 19-B 20-C 21-D",
    },
    {
      key: "key",
      label: "外部起始轮位（10 字母）",
      type: "text",
      default: NEMA_DEFAULT_KEY,
      placeholder: "如 CRYPTOGRAP（左→右 10 轮）",
    },
  ],
  encode: (text, p) => nemaProcess(text, p || {}),
  decode: (text, p) => nemaProcess(text, p || {}),
  detect: () => 0,
});

register({
  id: "sg41",
  metadataVersion: 1,
  actionKind: "cipher",
  actionVerbs: { encode: "encrypt", decode: "decrypt" },
  tags: ["domain:cryptography", "purpose:confidentiality", "data:text"],
  cat: "classic",
  name: "SG-41 希特勒磨坊密码机",
  desc: "二战德国 Schlüsselgerät 41：6 针轮（25/25/23/23/24/24）四相不规则步进 + 6 号轮取反 + 四环印字头，自反",
  params: [
    {
      key: "pins",
      label: "6 轮引脚（6 行 0/1，长 25/25/23/23/24/24）",
      type: "text",
      default: SG41_DEFAULT_PINS,
      placeholder: "6 行 0/1 比特串",
    },
    {
      key: "start",
      label: "起始轮位（6 轮）",
      type: "text",
      default: SG41_DEFAULT_START,
      placeholder: "如 A B C D 01 00",
    },
  ],
  encode: (text, p) => sg41Process(text, p || {}),
  decode: (text, p) => sg41Process(text, p || {}),
  detect: () => 0,
});

register({
  id: "hebern",
  metadataVersion: 1,
  actionKind: "cipher",
  actionVerbs: { encode: "encrypt", decode: "decrypt" },
  tags: ["domain:cryptography", "purpose:confidentiality", "data:text"],
  cat: "classic",
  name: "Hebern 赫伯恩转子密码机",
  desc: "世界首台电动转子密码机（1917/1921）：无反射器单向多转子直通 + 26 进制里程表步进，支持 1/3/5 轮与自定义接线",
  params: [
    {
      key: "preset",
      label: "转子规格",
      type: "select",
      default: "1-rotor",
      options: ["1-rotor", "3-rotor", "5-rotor", "custom"],
    },
    {
      key: "key",
      label: "初始轮位（A-Z）",
      type: "text",
      default: "A",
      placeholder: "如 A / ABC / HEBER",
    },
    {
      key: "rotors",
      label: "自定义转子接线（custom 模式每行 26 字母）",
      type: "text",
      default: HEBERN_BENCHMARK_1ROTOR,
      placeholder: "每行一个 26 字母置换",
    },
  ],
  encode: (text, p) => hebernProcess(text, p || {}, false),
  decode: (text, p) => hebernProcess(text, p || {}, true),
  detect: () => 0,
});

register({
  id: "cx52",
  metadataVersion: 1,
  actionKind: "cipher",
  actionVerbs: { encode: "encrypt", decode: "decrypt" },
  tags: ["domain:cryptography", "purpose:confidentiality", "data:text"],
  cat: "classic",
  name: "Hagelin C-52 / CX-52 密码机",
  desc: "战后哈格林旗舰六轮密码机：12 选 6 针轮 + 32 杆转鼓（27 加密杆 + 5 不规则步进杆），Beaufort 自反",
  params: [
    {
      key: "mode",
      label: "步进模式（cx52 不规则 / c52 规则）",
      type: "select",
      default: "cx52",
      options: ["cx52", "c52"],
    },
    {
      key: "wheels",
      label: "6 轮齿数（官方 12 轮集合选 6）",
      type: "text",
      default: CX52_DEFAULT_WHEELS,
      placeholder: "如 29 31 37 41 43 47 或 47 47 47 47 47 47",
    },
    {
      key: "pins",
      label: "6 轮引脚（6 行 0/1，长度匹配轮齿数）",
      type: "text",
      default: CX52_DEFAULT_PINS,
      placeholder: "6 行 0/1 比特串",
    },
    {
      key: "lugs",
      label: "27 加密杆 lug（6 轮计数或逐杆 a-b）",
      type: "text",
      default: CX52_DEFAULT_LUGS,
      placeholder: "如 13 7 3 2 1 1（总和≤27）或逐杆 1-0 2-3 ...",
    },
    {
      key: "stepBars",
      label: "5 步进杆 lug（控制轮 2-6 不规则步进）",
      type: "text",
      default: CX52_DEFAULT_STEP_BARS,
      placeholder: "如 1 1-2 1-2-3 1-2-3-4 1-2-3-4-5",
    },
    {
      key: "start",
      label: "起始轮位（6 个 1-based 位置）",
      type: "text",
      default: CX52_DEFAULT_START,
      placeholder: "如 1 1 1 1 1 1",
    },
    {
      key: "slide",
      label: "印字轮偏移（0-25）",
      type: "number",
      default: 0,
      placeholder: "0",
    },
  ],
  encode: (text, p) => cx52Process(text, p || {}),
  decode: (text, p) => cx52Process(text, p || {}),
  detect: () => 0,
});

export {
  purpleProcess,
  nemaProcess,
  sg41Process,
  hebernProcess,
  cx52Process,
  PURPLE_SIXES_DEC,
  PURPLE_TW1_DEC,
  PURPLE_TW2_DEC,
  PURPLE_TW3_DEC,
  NEMA_ETW,
  NEMA_UKW,
  NEMA_CONTACT_WHEELS,
  NEMA_DRIVE_NOTCHES,
  SG41_LENS,
  SG41_WEIGHTS,
  SG41_RING_14,
  SG41_RING_23,
  HEBERN_BENCHMARK_1ROTOR,
  HEBERN_ACA_5ROTORS,
  CX52_VALID_WHEEL_SIZES,
};
