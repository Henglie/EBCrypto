/*
 * fieldPatches.js — 游戏求解器多字段输入与交互编辑器补丁。
 *
 * 为游戏与多输入算子追加 fields/fieldsJoin/inputEditor（UI 自动渲染多字段框或可视化编辑器，
 * 拼回与原单框等价的输入）；归一化在 run 入口执行：_to_0（华容道 _→0）、
 * dash_to_underscore（短语 -→_，仅 === 之前）等。
 * 不改 ops 源文件；在插件 setup 注册时按 id 注入。
 */

const NORMALIZE = {
  trim_empty_sep: (t) => {
    const raw = String(t ?? "");
    if (!/^\s*={3,}\s*$/m.test(raw)) return raw.trim();
    const parts = raw.split(/^\s*={3,}\s*$/m);
    while (parts.length > 1 && !parts[parts.length - 1].trim()) parts.pop();
    if (parts.length === 1) return parts[0].trim();
    return parts.map((p) => p.trim()).join("\n===\n");
  },
  optional_wordlist_sep: (t) => {
    const raw = String(t ?? "").trim();
    if (!raw) return "";
    if (/^\s*={3,}\s*$/m.test(raw)) {
      const parts = raw.split(/^\s*={3,}\s*$/m);
      while (parts.length > 1 && !parts[parts.length - 1].trim()) parts.pop();
      if (parts.length === 1) return parts[0].trim();
      return parts.map((p) => p.trim()).join("\n===\n");
    }
    return "\n===\n" + raw;
  },
  trim_text: (t) => String(t ?? "").trim(),
  _to_0: (t) => String(t).replace(/_/g, "0"),
  dash_to_underscore: (t) => {
    const parts = String(t).split(/^\s*={3,}\s*$/m);
    parts[0] = parts[0].replace(/-/g, "_");
    return parts.join("\n===\n");
  },
};

const PATCHES = {
  "dcode-extras-2026-10/game-sudoku": {
    "fieldsJoin": "\n",
    "fields": [
      {
        "key": "r1",
        "label": "第 1 行",
        "placeholder": "如 1..4 / 53..7....",
        "rows": 1
      },
      {
        "key": "r2",
        "label": "第 2 行",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "r3",
        "label": "第 3 行",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "r4",
        "label": "第 4 行",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "r5",
        "label": "第 5 行（9 阶起填写）",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "r6",
        "label": "第 6 行",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "r7",
        "label": "第 7 行",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "r8",
        "label": "第 8 行",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "r9",
        "label": "第 9 行",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "r10",
        "label": "第 10 行（12 阶起填写）",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "r11",
        "label": "第 11 行",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "r12",
        "label": "第 12 行",
        "placeholder": "",
        "rows": 1
      }
    ]
  },
  "dcode-extras-2026-10/game-taquin": {
    "fieldsJoin": "\n",
    "fields": [
      {
        "key": "r1",
        "label": "第 1 行（空格用 0，不是 _）",
        "placeholder": "如 1 2 3",
        "rows": 1
      },
      {
        "key": "r2",
        "label": "第 2 行",
        "placeholder": "如 4 5 6",
        "rows": 1
      },
      {
        "key": "r3",
        "label": "第 3 行",
        "placeholder": "如 7 0 8",
        "rows": 1
      },
      {
        "key": "r4",
        "label": "第 4 行（4×4/5×5 填写）",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "r5",
        "label": "第 5 行（5×5 填写）",
        "placeholder": "",
        "rows": 1
      }
    ],
    "normalize": "_to_0"
  },
  "dcode-extras-2026-10/game-lightsout": {
    "fieldsJoin": "\n",
    "fields": [
      {
        "key": "r1",
        "label": "第 1 行（0/1）",
        "placeholder": "如 110",
        "rows": 1
      },
      {
        "key": "r2",
        "label": "第 2 行",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "r3",
        "label": "第 3 行",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "r4",
        "label": "第 4 行",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "r5",
        "label": "第 5 行",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "r6",
        "label": "第 6 行",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "r7",
        "label": "第 7 行",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "r8",
        "label": "第 8 行",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "r9",
        "label": "第 9 行",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "r10",
        "label": "第 10 行",
        "placeholder": "",
        "rows": 1
      }
    ]
  },
  "dcode-extras-2026-10/game-takuzu": {
    "fieldsJoin": "\n",
    "fields": [
      {
        "key": "r1",
        "label": "第 1 行（0/1/_/.）",
        "placeholder": "如 0.11",
        "rows": 1
      },
      {
        "key": "r2",
        "label": "第 2 行",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "r3",
        "label": "第 3 行",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "r4",
        "label": "第 4 行",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "r5",
        "label": "第 5 行",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "r6",
        "label": "第 6 行",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "r7",
        "label": "第 7 行",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "r8",
        "label": "第 8 行",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "r9",
        "label": "第 9 行",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "r10",
        "label": "第 10 行",
        "placeholder": "",
        "rows": 1
      }
    ]
  },
  "dcode-extras-2026-10/game-latin": {
    "fieldsJoin": "\n",
    "fields": [
      {
        "key": "r1",
        "label": "第 1 行（空格用 _）",
        "placeholder": "如 1_3",
        "rows": 1
      },
      {
        "key": "r2",
        "label": "第 2 行",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "r3",
        "label": "第 3 行",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "r4",
        "label": "第 4 行",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "r5",
        "label": "第 5 行",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "r6",
        "label": "第 6 行",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "r7",
        "label": "第 7 行",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "r8",
        "label": "第 8 行",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "r9",
        "label": "第 9 行",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "r10",
        "label": "第 10 行",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "r11",
        "label": "第 11 行",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "r12",
        "label": "第 12 行",
        "placeholder": "",
        "rows": 1
      }
    ]
  },
  "dcode-extras-2026-10/game-set": {
    "fieldsJoin": " ",
    "fields": [
      {
        "key": "c1",
        "label": "第 1 张牌",
        "placeholder": "如 1RSS",
        "rows": 1
      },
      {
        "key": "c2",
        "label": "第 2 张牌",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "c3",
        "label": "第 3 张牌",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "c4",
        "label": "第 4 张牌",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "c5",
        "label": "第 5 张牌",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "c6",
        "label": "第 6 张牌",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "c7",
        "label": "第 7 张牌",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "c8",
        "label": "第 8 张牌",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "c9",
        "label": "第 9 张牌",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "c10",
        "label": "第 10 张牌",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "c11",
        "label": "第 11 张牌",
        "placeholder": "",
        "rows": 1
      },
      {
        "key": "c12",
        "label": "第 12 张牌",
        "placeholder": "",
        "rows": 1
      }
    ],
    "inputEditor": {
      "version": 1,
      "kind": "game-puzzle",
      "game": "set",
      "archetype": "set-cards",
      "serialization": "set-codes",
      "minCards": 3,
      "maxCards": 20,
      "defaultCards": 12
    }
  },
  "dcode-extras-2026-10/d3-letterboxed": {
    "fieldsJoin": " ",
    "fields": [
      {
        "key": "top",
        "label": "上边字母",
        "placeholder": "如 abcd",
        "rows": 1
      },
      {
        "key": "left",
        "label": "左边字母",
        "placeholder": "如 efgh",
        "rows": 1
      },
      {
        "key": "right",
        "label": "右边字母",
        "placeholder": "如 ijkl",
        "rows": 1
      },
      {
        "key": "bottom",
        "label": "下边字母",
        "placeholder": "如 mnop",
        "rows": 1
      }
    ],
    "inputEditor": {
      "version": 1,
      "kind": "game-puzzle",
      "game": "letterboxed",
      "archetype": "letterbox-square",
      "serialization": "letterboxed-sides",
      "lettersPerSide": 3,
      "sideOrder": [
        "top",
        "left",
        "right",
        "bottom"
      ],
      "langParameter": "lang"
    }
  },
  "dcode-extras-2026-10/d3-phrasefilter": {
    "fieldsJoin": "\n===\n",
    "fields": [
      {
        "key": "pattern",
        "label": "短语模式",
        "placeholder": "Q--LL- -ST L- PH--S-",
        "rows": 1
      },
      {
        "key": "phrases",
        "label": "候选短语（一行一条；多行请用原单框）",
        "placeholder": "QUELLE EST LA PHRASE",
        "rows": 2
      }
    ],
    "normalize": "dash_to_underscore"
  },
  "dcode-extras-2026-10/txt-setops": {
    "fieldsMode": "slots",
    "joinMode": "eq",
    "fields": [
      {
        "key": "A",
        "label": "集合 A（一行一项）",
        "accepts": [
          "text",
          "bytes"
        ],
        "fileImport": "text",
        "required": true,
        "rows": 4
      },
      {
        "key": "B",
        "label": "集合 B（一行一项）",
        "accepts": [
          "text",
          "bytes"
        ],
        "fileImport": "text",
        "required": true,
        "rows": 4
      }
    ]
  },
  "dcode-extras-2026-10/txt-common": {
    "fieldsMode": "slots",
    "joinMode": "eq",
    "fields": [
      {
        "key": "A",
        "label": "文本 A",
        "accepts": [
          "text",
          "bytes"
        ],
        "fileImport": "text",
        "required": true,
        "rows": 4
      },
      {
        "key": "B",
        "label": "文本 B",
        "accepts": [
          "text",
          "bytes"
        ],
        "fileImport": "text",
        "required": true,
        "rows": 4
      }
    ]
  },
  "dcode-extras-2026-10/txt-diff": {
    "fieldsMode": "slots",
    "joinMode": "eq",
    "fields": [
      {
        "key": "A",
        "label": "文本 A",
        "accepts": [
          "text",
          "bytes"
        ],
        "fileImport": "text",
        "required": true,
        "rows": 4
      },
      {
        "key": "B",
        "label": "文本 B",
        "accepts": [
          "text",
          "bytes"
        ],
        "fileImport": "text",
        "required": true,
        "rows": 4
      }
    ]
  },
  "dcode-extras-2026-10/d4-text-diff": {
    "fieldsMode": "slots",
    "joinMode": "sep",
    "hideParams": ["sep"],
    "fields": [
      {
        "key": "A",
        "label": "文本 A",
        "placeholder": "粘贴第一段文本（A）",
        "accepts": [
          "text",
          "bytes"
        ],
        "fileImport": "text",
        "required": true,
        "rows": 4
      },
      {
        "key": "B",
        "label": "文本 B",
        "placeholder": "粘贴第二段文本（B）",
        "accepts": [
          "text",
          "bytes"
        ],
        "fileImport": "text",
        "required": true,
        "rows": 4
      }
    ]
  },
  "dcode-extras-2026-10/d4-plagiarism": {
    "fieldsMode": "slots",
    "joinMode": "sep",
    "hideParams": ["sep"],
    "fields": [
      {
        "key": "A",
        "label": "文本 A",
        "placeholder": "粘贴第一段待比对文本（A）",
        "accepts": [
          "text",
          "bytes"
        ],
        "fileImport": "text",
        "required": true,
        "rows": 4
      },
      {
        "key": "B",
        "label": "文本 B",
        "placeholder": "粘贴第二段待比对文本（B）",
        "accepts": [
          "text",
          "bytes"
        ],
        "fileImport": "text",
        "required": true,
        "rows": 4
      }
    ]
  },
  "dcode-extras-2026-10/d4-set-diff": {
    "fieldsMode": "slots",
    "joinMode": "sep",
    "hideParams": ["sep"],
    "fields": [
      {
        "key": "A",
        "label": "列表 A",
        "placeholder": "每行一项（集合 A）",
        "accepts": [
          "text",
          "bytes"
        ],
        "fileImport": "text",
        "required": true,
        "rows": 4
      },
      {
        "key": "B",
        "label": "列表 B",
        "placeholder": "每行一项（集合 B）",
        "accepts": [
          "text",
          "bytes"
        ],
        "fileImport": "text",
        "required": true,
        "rows": 4
      }
    ]
  },
  "dcode-extras-2026-10/d4-set-common": {
    "fieldsMode": "slots",
    "joinMode": "sep",
    "hideParams": ["sep"],
    "fields": [
      {
        "key": "A",
        "label": "列表 A",
        "placeholder": "每行一项（集合 A）",
        "accepts": [
          "text",
          "bytes"
        ],
        "fileImport": "text",
        "required": true,
        "rows": 4
      },
      {
        "key": "B",
        "label": "列表 B",
        "placeholder": "每行一项（集合 B）",
        "accepts": [
          "text",
          "bytes"
        ],
        "fileImport": "text",
        "required": true,
        "rows": 4
      }
    ]
  },
  "dcode-extras-2026-10/d4-common-substr": {
    "fieldsMode": "slots",
    "joinMode": "sep",
    "hideParams": ["sep"],
    "fields": [
      {
        "key": "A",
        "label": "文本 A",
        "placeholder": "粘贴第一段文本（A）",
        "accepts": [
          "text",
          "bytes"
        ],
        "fileImport": "text",
        "required": true,
        "rows": 4
      },
      {
        "key": "B",
        "label": "文本 B",
        "placeholder": "粘贴第二段文本（B）",
        "accepts": [
          "text",
          "bytes"
        ],
        "fileImport": "text",
        "required": true,
        "rows": 4
      }
    ]
  },
  "dcode-extras-2026-10/e3-minesweeper": {
    "inputEditor": {
      "version": 1,
      "kind": "game-puzzle",
      "game": "minesweeper",
      "archetype": "grid",
      "serialization": "minesweeper-rows",
      "minRows": 2,
      "maxRows": 24,
      "minCols": 2,
      "maxCols": 24,
      "maxCells": 400,
      "defaultRows": 5,
      "defaultCols": 5,
      "modeParameter": "mode"
    }
  },
  "dcode-extras-2026-10/e3-fillapix": {
    "inputEditor": {
      "version": 1,
      "kind": "game-puzzle",
      "game": "fillapix",
      "archetype": "grid",
      "serialization": "fillapix-rows",
      "minRows": 2,
      "maxRows": 30,
      "minCols": 2,
      "maxCols": 30,
      "maxCells": 900,
      "defaultRows": 5,
      "defaultCols": 5,
      "centerParameter": "center"
    }
  },
  "dcode-extras-2026-10/d3-boggle": {
    "inputEditor": {
      "version": 1,
      "kind": "game-puzzle",
      "game": "boggle",
      "archetype": "grid",
      "serialization": "boggle-rows",
      "minRows": 2,
      "maxRows": 8,
      "minCols": 2,
      "maxCols": 8,
      "maxCells": 64,
      "defaultRows": 4,
      "defaultCols": 4,
      "langParameter": "lang",
      "minParameter": "min"
    }
  },
  "dcode-extras-2026-10/d3-wordsearch": {
    "inputEditor": {
      "version": 1,
      "kind": "game-puzzle",
      "game": "wordsearch",
      "archetype": "grid-wordlist",
      "serialization": "wordsearch-doc",
      "minRows": 2,
      "maxRows": 20,
      "minCols": 2,
      "maxCols": 20,
      "maxCells": 400,
      "defaultRows": 5,
      "defaultCols": 5
    }
  },
  "dcode-extras-2026-10/e3-crossword": {
    "inputEditor": {
      "version": 1,
      "kind": "game-puzzle",
      "game": "crossword",
      "archetype": "grid-wordlist",
      "serialization": "crossword-doc",
      "minRows": 2,
      "maxRows": 20,
      "minCols": 2,
      "maxCols": 20,
      "maxCells": 400,
      "defaultRows": 5,
      "defaultCols": 5,
      "reuseParameter": "reuse"
    }
  },
  "dcode-extras-2026-10/lex-wordle": {
    "inputEditor": {
      "version": 1,
      "kind": "game-puzzle",
      "game": "wordle",
      "archetype": "tile-feedback",
      "serialization": "wordle-lines",
      "minLength": 2,
      "maxLength": 12,
      "defaultLength": 5,
      "maxRows": 20,
      "langParameter": "lang"
    }
  },
  "dcode-extras-2026-10/d3-motus": {
    "inputEditor": {
      "version": 1,
      "kind": "game-puzzle",
      "game": "motus",
      "archetype": "tile-feedback",
      "serialization": "motus-doc",
      "minLength": 2,
      "maxLength": 15,
      "defaultLength": 5,
      "maxRows": 20,
      "langParameter": "lang"
    }
  },
  "dcode-extras-2026-10/d3-mastermind": {
    "inputEditor": {
      "version": 1,
      "kind": "game-puzzle",
      "game": "mastermind",
      "archetype": "peg-history",
      "serialization": "mastermind-lines",
      "minLength": 1,
      "maxLength": 6,
      "defaultLength": 4,
      "minColors": 2,
      "maxColors": 8,
      "maxSpace": 1000000,
      "maxRows": 30
    }
  },
  "dcode-extras-2026-10/d3-spellingbee": {
    "inputEditor": {
      "version": 1,
      "kind": "game-puzzle",
      "game": "spellingbee",
      "archetype": "honeycomb-7",
      "serialization": "spellingbee-doc",
      "totalLetters": 7,
      "centerParameter": "center",
      "langParameter": "lang"
    }
  },
  "dcode-extras-2026-10/num-ogham": {
    "inputEditor": {
      "version": 1,
      "kind": "symbol-keyboard"
    }
  },
  "dcode-extras-2026-10/d1-mirror-digits": {
    "inputEditor": {
      "version": 1,
      "kind": "symbol-keyboard"
    }
  },
  "dcode-extras-2026-10/num-tally": {
    "inputEditor": {
      "version": 1,
      "kind": "symbol-keyboard"
    }
  },
  "dcode-extras-2026-10/num-cistercian": {
    "inputEditor": {
      "version": 1,
      "kind": "symbol-keyboard"
    }
  },
  "dcode-extras-2026-10/num-tifinagh": {
    "inputEditor": {
      "version": 1,
      "kind": "symbol-keyboard"
    }
  },
  "dcode-extras-2026-10/num-bibi": {
    "inputEditor": {
      "version": 1,
      "kind": "symbol-keyboard"
    }
  },
  "dcode-extras-2026-10/sym-hexagram": {
    "inputEditor": {
      "version": 1,
      "kind": "symbol-keyboard"
    }
  },
  "dcode-extras-2026-10/e3-staff": {
    "inputEditor": {
      "version": 1,
      "kind": "symbol-keyboard"
    }
  },
  "dcode-extras-2026-10/e3-tectonic": {
    "inputEditor": {
      "version": 1,
      "kind": "game-puzzle",
      "game": "tectonic",
      "archetype": "region-grid",
      "serialization": "tectonic-doc",
      "minSize": 2,
      "maxSize": 12,
      "defaultSize": 4,
      "maxRegionSize": 9,
      "ruleParameter": "rule",
      "budgetParameter": "budget"
    }
  },
  "dcode-extras-2026-10/e3-sudoku-regions": {
    "inputEditor": {
      "version": 1,
      "kind": "game-puzzle",
      "game": "sudoku-regions",
      "archetype": "region-grid",
      "serialization": "sudoku-regions-doc",
      "minSize": 2,
      "maxSize": 16,
      "defaultSize": 5
    }
  },
  "dcode-extras-2026-10/e2-sudoku-regions": {
    "inputEditor": {
      "version": 1,
      "kind": "game-puzzle",
      "game": "sudoku-regions-e2",
      "archetype": "region-grid",
      "serialization": "sudoku-regions-e2-rows",
      "minSize": 4,
      "maxSize": 16,
      "defaultSize": 4,
      "regionsParameter": "regions"
    }
  },
  "dcode-extras-2026-10/e2-fillapix": {
    "inputEditor": {
      "version": 1,
      "kind": "game-puzzle",
      "game": "fillapix-e2",
      "archetype": "grid",
      "serialization": "fillapix-e2-rows",
      "minRows": 2,
      "maxRows": 30,
      "minCols": 2,
      "maxCols": 30,
      "maxCells": 900,
      "defaultRows": 5,
      "defaultCols": 5,
      "squareOnly": true
    }
  },
  "dcode-extras-2026-10/d3-sudoku-n": {
    "inputEditor": {
      "version": 1,
      "kind": "game-puzzle",
      "game": "sudoku-n",
      "archetype": "grid",
      "serialization": "sudoku-n-rows",
      "minRows": 4,
      "maxRows": 16,
      "minCols": 4,
      "maxCols": 16,
      "maxCells": 256,
      "defaultRows": 4,
      "defaultCols": 4,
      "allowedSizes": [
        4,
        6,
        8,
        9,
        10,
        12,
        16
      ],
      "squareOnly": true
    }
  },
  "dcode-extras-2026-10/e3-kakuro": {
    "inputEditor": {
      "version": 1,
      "kind": "game-puzzle",
      "game": "kakuro-grid",
      "archetype": "kakuro-grid",
      "serialization": "kakuro-tokens",
      "minRows": 3,
      "maxRows": 20,
      "minCols": 3,
      "maxCols": 20,
      "maxCells": 400,
      "defaultRows": 4,
      "defaultCols": 4
    }
  },
  "dcode-extras-2026-10/e3-hexword": {
    "inputEditor": {
      "version": 1,
      "kind": "game-puzzle",
      "game": "hexword",
      "archetype": "hex-grid-wordlist",
      "serialization": "hexword-doc",
      "minRows": 2,
      "maxRows": 12,
      "minCols": 2,
      "maxCols": 12,
      "maxCells": 144,
      "defaultRows": 3,
      "defaultCols": 3,
      "minParameter": "min"
    }
  },
  "dcode-extras-2026-10/d3-chess": {
    "inputEditor": {
      "version": 1,
      "kind": "game-puzzle",
      "game": "chess",
      "archetype": "chessboard",
      "serialization": "chess-notation",
      "rows": 8,
      "cols": 8,
      "modeParameter": "mode"
    }
  },
  "dcode-extras-2026-10/d3-jotto": {
    "inputEditor": {
      "version": 1,
      "kind": "game-puzzle",
      "game": "jotto",
      "archetype": "count-history",
      "serialization": "jotto-doc",
      "minLength": 2,
      "maxLength": 15,
      "defaultLength": 5,
      "maxRows": 30,
      "langParameter": "lang"
    }
  },
  "dcode-extras-2026-10/game-cryptarithm": {
    "inputEditor": {
      "version": 1,
      "kind": "game-puzzle",
      "game": "cryptarithm",
      "archetype": "equation-builder",
      "serialization": "cryptarithm-equation",
      "operators": [
        "+",
        "-"
      ],
      "minTerms": 2,
      "maxTerms": 10,
      "maxWordLength": 15,
      "maxUniqueLetters": 10,
      "maxEquationLength": 512
    }
  },
  "dcode-extras-2026-10/game-hanoi": {
    "inputEditor": {
      "version": 1,
      "kind": "game-puzzle",
      "game": "hanoi",
      "archetype": "hanoi-pegs",
      "serialization": "hanoi-params",
      "minDiscs": 1,
      "maxDiscs": 20,
      "defaultDiscs": 3,
      "pegs": [
        "A",
        "B",
        "C"
      ],
      "discsParameter": "n",
      "fromParameter": "from",
      "toParameter": "to"
    }
  },
  "dcode-extras-2026-10/game-kakuro": {
    "inputEditor": {
      "version": 1,
      "kind": "game-puzzle",
      "game": "kakuro-combo",
      "archetype": "kakuro-pad",
      "serialization": "kakuro-params",
      "minSum": 1,
      "maxSum": 45,
      "minLen": 1,
      "maxLen": 9,
      "digits": [
        1,
        2,
        3,
        4,
        5,
        6,
        7,
        8,
        9
      ],
      "sumParameter": "sum",
      "lenParameter": "len",
      "exclParameter": "excl"
    }
  },
  "dcode-extras-2026-10/lex-pendu": {
    "inputEditor": {
      "version": 1,
      "kind": "game-puzzle",
      "game": "pendu",
      "archetype": "pattern-slots",
      "serialization": "pendu-pattern",
      "minLength": 2,
      "maxLength": 12,
      "defaultLength": 6,
      "langParameter": "lang",
      "patParameter": "pat"
    }
  },
  "dcode-extras-2026-10/lex-scrabble": {
    "inputEditor": {
      "version": 1,
      "kind": "game-puzzle",
      "game": "scrabble",
      "archetype": "letter-rack",
      "serialization": "scrabble-rack",
      "minTiles": 2,
      "maxTiles": 12,
      "maxWildcards": 2,
      "allowWildcards": true,
      "allowAccents": false,
      "langParameter": "lang",
      "rackParameter": "rack"
    }
  },
  "dcode-extras-2026-10/lex-longest": {
    "inputEditor": {
      "version": 1,
      "kind": "game-puzzle",
      "game": "longest",
      "archetype": "letter-rack",
      "serialization": "longest-rack",
      "minTiles": 3,
      "maxTiles": 15,
      "maxWildcards": 0,
      "allowWildcards": false,
      "allowAccents": true,
      "langParameter": "lang",
      "lettersParameter": "letters"
    }
  },
  "dcode-extras-2026-10/d3-wordfind": {
    "inputEditor": {
      "version": 1,
      "kind": "game-puzzle",
      "game": "wordfind",
      "archetype": "letter-rack",
      "serialization": "wordfind-doc",
      "minTiles": 2,
      "maxTiles": 15,
      "maxWildcards": 2,
      "allowWildcards": true,
      "allowAccents": true,
      "supportsLengths": true,
      "supportsWords": true,
      "langParameter": "lang"
    }
  },
  "dcode-extras-2026-10/d3-card": {
    "inputEditor": {
      "version": 1,
      "kind": "game-puzzle",
      "game": "card",
      "archetype": "card-picker",
      "serialization": "card-token",
      "ranks": [
        "A",
        "2",
        "3",
        "4",
        "5",
        "6",
        "7",
        "8",
        "9",
        "10",
        "J",
        "Q",
        "K"
      ],
      "suits": [
        "S",
        "H",
        "D",
        "C"
      ],
      "suitSymbols": {
        "S": "♠",
        "H": "♥",
        "D": "♦",
        "C": "♣"
      },
      "modeParameter": "mode"
    }
  },
  "dcode-extras-2026-10/d3-wordextend": {
    "fieldsJoin": "\n===\n",
    "normalize": "trim_empty_sep",
    "fields": [
      {
        "key": "word",
        "label": "基准单词 / Base word（≥2 字母）",
        "placeholder": "如 cat",
        "rows": 1
      },
      {
        "key": "words",
        "label": "自定义词表（可选，每行一词；留空用内置词典）",
        "placeholder": "留空使用内置 EN/FR 词典",
        "rows": 3
      }
    ]
  },
  "dcode-extras-2026-10/d3-wordpyramid": {
    "fieldsJoin": "\n===\n",
    "normalize": "trim_empty_sep",
    "fields": [
      {
        "key": "seed",
        "label": "种子词 / Seed word（1..8 字母）",
        "placeholder": "如 at",
        "rows": 1
      },
      {
        "key": "words",
        "label": "自定义词表（可选，每行一词；留空用内置词典）",
        "placeholder": "留空使用内置 EN/FR 词典",
        "rows": 3
      }
    ]
  },
  "dcode-extras-2026-10/d3-missingletters": {
    "fieldsJoin": "\n===\n",
    "normalize": "trim_empty_sep",
    "fields": [
      {
        "key": "skeleton",
        "label": "残缺骨架 / Skeleton（仅保留辅音或元音）",
        "placeholder": "如 ct",
        "rows": 1
      },
      {
        "key": "words",
        "label": "自定义词表（可选，每行一词；留空用内置词典）",
        "placeholder": "留空使用内置 EN/FR 词典",
        "rows": 3
      }
    ]
  },
  "dcode-extras-2026-10/d3-anagram-gen": {
    "fieldsJoin": "\n===\n",
    "normalize": "trim_empty_sep",
    "fields": [
      {
        "key": "letters",
        "label": "字母集 / Letters（2..8 字母）",
        "placeholder": "如 stop",
        "rows": 1
      },
      {
        "key": "words",
        "label": "过滤词表（可选，每行一词；留空输出全排列）",
        "placeholder": "留空输出全部不重复排列",
        "rows": 3
      }
    ]
  },
  "dcode-extras-2026-10/d3-anacyclic": {
    "fieldsJoin": "\n===\n",
    "normalize": "optional_wordlist_sep",
    "fields": [
      {
        "key": "words",
        "label": "自定义词表（可选，每行一词；留空扫描内置词典）",
        "placeholder": "留空扫描内置 EN/FR 词典；或每行一词（如 dog / god）",
        "rows": 4
      }
    ]
  },
  "dcode-extras-2026-10/d3-wordregex": {
    "fieldsJoin": "\n===\n",
    "normalize": "trim_empty_sep",
    "fields": [
      {
        "key": "pattern",
        "label": "匹配模式 / Pattern（通配 * ? 或正则，≤120 字符）",
        "placeholder": "如 c?t* 或 ^c[ao]t$",
        "rows": 1
      },
      {
        "key": "words",
        "label": "自定义词表（可选，每行一词；留空用内置词典）",
        "placeholder": "留空使用内置 EN/FR 词典",
        "rows": 3
      }
    ]
  },
  "dcode-extras-2026-10/d3-wordorder": {
    "fieldsJoin": "\n===\n",
    "normalize": "trim_empty_sep",
    "fields": [
      {
        "key": "word",
        "label": "目标单词 / Word",
        "placeholder": "如 cat",
        "rows": 1
      },
      {
        "key": "words",
        "label": "自定义词表（可选，每行一词；留空用内置词典）",
        "placeholder": "留空使用内置 EN/FR 词典",
        "rows": 3
      }
    ]
  },
  "dcode-extras-2026-10/lex-search": {
    "fieldsJoin": "",
    "normalize": "trim_text",
    "fields": [
      {
        "key": "q",
        "label": "检索子串 / Query（≤20 字符，按模式字面匹配）",
        "placeholder": "如 conson",
        "rows": 1
      }
    ]
  },
  "dcode-extras-2026-10/lex-isogram": {
    "fieldsJoin": "",
    "normalize": "trim_text",
    "fields": [
      {
        "key": "len",
        "label": "目标词长 / Word length（2..15）",
        "placeholder": "如 7",
        "rows": 1
      }
    ]
  },
  "dcode-extras-2026-10/lex-anagram": {
    "fieldsJoin": "",
    "normalize": "trim_text",
    "fields": [
      {
        "key": "letters",
        "label": "乱序字母串 / Letters（2..12 字母）",
        "placeholder": "如 listen",
        "rows": 1
      }
    ]
  },
  "dcode-extras-2026-10/d3-palindrome-gen": {
    "fieldsJoin": "",
    "normalize": "trim_text",
    "fields": [
      {
        "key": "text",
        "label": "种子文本 / Seed text（字符或空格分词）",
        "placeholder": "如 radar 或 hello world",
        "rows": 1
      }
    ]
  },
  // ---------- Decision 1A: 10 official dCode addon peer-slot patches (<= 3 slots) ----------
  "dcode-extras-2026-10/d2-bignum": {
    "fieldsMode": "slots",
    "slotAdapter": { "kind": "params" },
    "fields": [
      {
        "key": "a",
        "label": "整数 a / Operand a",
        "placeholder": "如 12345678901234567890",
        "accepts": ["text", "bytes"],
        "fileImport": "text",
        "mirrorParam": "a",
        "required": true,
        "allowEmpty": false,
        "rows": 2
      },
      {
        "key": "b",
        "label": "整数 b（pow 时为指数）/ Operand b",
        "placeholder": "如 98765432109876543210",
        "accepts": ["text", "bytes"],
        "fileImport": "text",
        "mirrorParam": "b",
        "required": true,
        "allowEmpty": false,
        "rows": 2
      }
    ],
    "inputToFields": (text, params = {}) => ({
      a: pickFirstText(params.a, text),
      b: pickFirstText(params.b),
    })
  },
  "dcode-extras-2026-10/d2-complex": {
    "fieldsMode": "slots",
    "slotAdapter": { "kind": "params" },
    "fields": [
      {
        "key": "z1",
        "label": "复数 z₁ / Complex z1",
        "placeholder": "如 3+4i",
        "accepts": ["text", "bytes"],
        "fileImport": "text",
        "mirrorParam": "z1",
        "required": true,
        "allowEmpty": false,
        "rows": 2
      },
      {
        "key": "z2",
        "label": "复数 z₂（二元运算 add/sub/mul/div）/ Complex z2",
        "placeholder": "如 1-i（add/sub/mul/div 用）",
        "accepts": ["text", "bytes"],
        "fileImport": "text",
        "mirrorParam": "z2",
        "mode": "add,sub,mul,div",
        "required": false,
        "allowEmpty": true,
        "rows": 2
      }
    ],
    "inputToFields": (text, params = {}) => ({
      z1: pickFirstText(params.z1, text),
      z2: pickFirstText(params.z2),
    })
  },
  "dcode-extras-2026-10/d2-modular": {
    "fieldsMode": "slots",
    "slotAdapter": { "kind": "params", "primarySlot": "a" },
    "fields": [
      {
        "key": "a",
        "label": "操作数 a / g（CRT 可填方程组或用下方 sys）/ Operand a",
        "placeholder": "如 240（bezout/inverse/congruence 为 a；dlog/dh 为 g）",
        "accepts": ["text", "bytes"],
        "fileImport": "text",
        "mirrorParam": "a",
        "required": false,
        "allowEmpty": true,
        "rows": 2
      },
      {
        "key": "b",
        "label": "操作数 b / h / 私钥 a（单目模式可留空）/ Operand b",
        "placeholder": "如 46（bezout/congruence 为 b；dlog 为 h；dh 为私钥 a）",
        "accepts": ["text", "bytes"],
        "fileImport": "text",
        "mirrorParam": "b",
        "required": false,
        "allowEmpty": true,
        "rows": 2
      }
    ],
    "inputToFields": (text, params = {}) => ({
      a: pickFirstText(params.a, text),
      b: pickFirstText(params.b),
    })
  },
  "dcode-extras-2026-10/d2-combinations": {
    "fieldsMode": "slots",
    "slotAdapter": { "kind": "params", "primarySlot": "a" },
    "fields": [
      {
        "key": "a",
        "label": "集合 A / 主输入（笛卡尔积 A，或其它模式的字符集/n）/ Set A or primary input",
        "placeholder": "如 AB（cartesian）或 ABCDE / 4",
        "accepts": ["text", "bytes"],
        "fileImport": "text",
        "mirrorParam": "a",
        "required": false,
        "allowEmpty": true,
        "rows": 2
      },
      {
        "key": "b",
        "label": "集合 B（笛卡尔积模式用）/ Set B",
        "placeholder": "如 12（cartesian 用）",
        "accepts": ["text", "bytes"],
        "fileImport": "text",
        "mirrorParam": "b",
        "mode": "cartesian",
        "required": false,
        "allowEmpty": true,
        "rows": 2
      }
    ],
    "inputToFields": (text, params = {}) => ({
      a: pickFirstText(params.a, text),
      b: pickFirstText(params.b),
    })
  },
  "dcode-extras-2026-10/d2-matrix": {
    "fieldsMode": "slots",
    "slotAdapter": { "kind": "params" },
    "fields": [
      {
        "key": "m",
        "label": "矩阵 A / Matrix A",
        "placeholder": "1 2\n3 4",
        "accepts": ["text", "bytes"],
        "fileImport": "text",
        "mirrorParam": "m",
        "required": true,
        "allowEmpty": false,
        "rows": 4
      },
      {
        "key": "m2",
        "label": "矩阵 B（二元矩阵运算用）/ Matrix B",
        "placeholder": "0 1\n1 0（add/sub/mul/div/dot/cross/kronecker/tensor/directsum/passage 用）",
        "accepts": ["text", "bytes"],
        "fileImport": "text",
        "mirrorParam": "m2",
        "mode": "add,sub,mul,div,dot,cross,kronecker,tensor,directsum,passage",
        "required": false,
        "allowEmpty": true,
        "rows": 4
      }
    ],
    "inputToFields": (text, params = {}) => ({
      m: pickFirstText(params.m, text),
      m2: pickFirstText(params.m2),
    })
  },
  "dcode-extras-2026-10/d2-poly": {
    "fieldsMode": "slots",
    "slotAdapter": { "kind": "params" },
    "fields": [
      {
        "key": "expr",
        "label": "多项式 P(x) / Polynomial 1",
        "placeholder": "如 x^2-3x+2",
        "accepts": ["text", "bytes"],
        "fileImport": "text",
        "mirrorParam": "expr",
        "required": true,
        "allowEmpty": false,
        "rows": 2
      },
      {
        "key": "expr2",
        "label": "多项式 Q(x)（二元多项式运算用）/ Polynomial 2",
        "placeholder": "如 x-1（add/sub/mul/div/gcd 用）",
        "accepts": ["text", "bytes"],
        "fileImport": "text",
        "mirrorParam": "expr2",
        "mode": "add,sub,mul,div,gcd",
        "required": false,
        "allowEmpty": true,
        "rows": 2
      }
    ],
    "inputToFields": (text, params = {}) => ({
      expr: pickFirstText(params.expr, text),
      expr2: pickFirstText(params.expr2),
    })
  },
  "dcode-extras-2026-10/d3-portmanteau": {
    "fieldsMode": "slots",
    "slotAdapter": { "kind": "joinPlus", "keys": ["wordA", "wordB"], "forbidSep": /[+,]/ },
    "fields": [
      {
        "key": "wordA",
        "label": "单词 A / Word A",
        "placeholder": "如 smoke",
        "accepts": ["text", "bytes"],
        "fileImport": "text",
        "required": true,
        "allowEmpty": false,
        "rows": 1
      },
      {
        "key": "wordB",
        "label": "单词 B / Word B",
        "placeholder": "如 fog",
        "accepts": ["text", "bytes"],
        "fileImport": "text",
        "required": true,
        "allowEmpty": false,
        "rows": 1
      }
    ],
    "inputToFields": (text) => {
      const parts = String(text ?? "").split(/[+,]/);
      return {
        wordA: (parts[0] || "").trim(),
        wordB: parts.slice(1).join("+").trim(),
      };
    }
  },
  "dcode-extras-2026-10/d4-bitcalc": {
    "fieldsMode": "slots",
    "slotAdapter": { "kind": "params", "primarySlot": "a" },
    "fields": [
      {
        "key": "a",
        "label": "整数 A / Operand A",
        "placeholder": "如 12（32 位整数）",
        "accepts": ["text", "bytes"],
        "fileImport": "text",
        "required": true,
        "allowEmpty": false,
        "rows": 1
      },
      {
        "key": "b",
        "label": "整数 B（NOT 模式可留空；SHL/SHR 为移位位数）/ Operand B",
        "placeholder": "如 10",
        "accepts": ["text", "bytes"],
        "fileImport": "text",
        "mirrorParam": "b",
        "required": false,
        "allowEmpty": true,
        "rows": 1
      }
    ],
    "inputToFields": (text, params = {}) => ({
      a: String(text ?? ""),
      b: pickFirstText(params.b),
    })
  },
  "dcode-extras-2026-10/d4-diffie-hellman": {
    "fieldsMode": "slots",
    "slotAdapter": { "kind": "params" },
    "fields": [
      {
        "key": "a",
        "label": "私钥 a（Alice）/ Private key a",
        "placeholder": "如 6",
        "accepts": ["text", "bytes"],
        "fileImport": "text",
        "mirrorParam": "a",
        "required": true,
        "allowEmpty": false,
        "rows": 1
      },
      {
        "key": "b",
        "label": "私钥 b（Bob）/ Private key b",
        "placeholder": "如 15",
        "accepts": ["text", "bytes"],
        "fileImport": "text",
        "mirrorParam": "b",
        "required": true,
        "allowEmpty": false,
        "rows": 1
      }
    ],
    "inputToFields": (_text, params = {}) => ({
      a: pickFirstText(params.a),
      b: pickFirstText(params.b),
    })
  },
  "dcode-extras-2026-10/e2-quaternion": {
    "fieldsMode": "slots",
    "slotAdapter": { "kind": "params", "primarySlot": "q1" },
    "fields": [
      {
        "key": "q1",
        "label": "四元数 q₁ / Quaternion q1",
        "placeholder": "如 1+2i+3j+4k",
        "accepts": ["text", "bytes"],
        "fileImport": "text",
        "required": true,
        "allowEmpty": false,
        "rows": 2
      },
      {
        "key": "q2",
        "label": "四元数 q₂（二元运算 add/mul 用）/ Quaternion q2",
        "placeholder": "如 1-i（add/mul 用）",
        "accepts": ["text", "bytes"],
        "fileImport": "text",
        "mirrorParam": "q2",
        "mode": "add,mul",
        "required": false,
        "allowEmpty": true,
        "rows": 2
      }
    ],
    "inputToFields": (text, params = {}) => ({
      q1: String(text ?? ""),
      q2: pickFirstText(params.q2),
    })
  },
  "dcode-extras-2026-10/d2-function": {
    "fieldsMode": "slots",
    "slotAdapter": { "kind": "params" },
    "fields": [
      {
        "key": "expr",
        "label": "函数 f(x) / Function f(x)",
        "placeholder": "如 x^2-4",
        "accepts": ["text", "bytes"],
        "fileImport": "text",
        "mirrorParam": "expr",
        "required": true,
        "allowEmpty": false,
        "rows": 2
      },
      {
        "key": "expr2",
        "label": "函数 g(x)（求交点 intersection 用）/ Function g(x)",
        "placeholder": "如 0 或 2*x（intersection 模式用）",
        "accepts": ["text", "bytes"],
        "fileImport": "text",
        "mirrorParam": "expr2",
        "mode": "intersection",
        "required": false,
        "allowEmpty": true,
        "rows": 2
      }
    ],
    "inputToFields": (text, params = {}) => ({
      expr: pickFirstText(params.expr, text),
      expr2: pickFirstText(params.expr2),
    })
  },
  "dcode-extras-2026-10/d4-android-pattern": {
    "inputEditor": { "version": 1, "kind": "game-puzzle", "game": "android-pattern", "archetype": "lockpad-3x3", "serialization": "android-pattern-digits" }
  },
  "dcode-extras-2026-10/d3-countdown": {
    "inputEditor": { "version": 1, "kind": "game-puzzle", "game": "countdown", "archetype": "number-tiles-target", "serialization": "countdown-tiles" }
  },
  "dcode-extras-2026-10/d3-holecalc": {
    "inputEditor": { "version": 1, "kind": "game-puzzle", "game": "holecalc", "archetype": "expression-slots", "serialization": "holecalc-equation" }
  },
  "dcode-extras-2026-10/d2-magic-square": {
    "inputEditor": { "version": 1, "kind": "game-puzzle", "game": "magic-square", "archetype": "magic-grid", "serialization": "magic-square-rows" }
  },
  "dcode-extras-2026-10/d2-biology": {
    "inputEditor": { "version": 1, "kind": "game-puzzle", "game": "biology", "archetype": "life-grid-or-sequence", "serialization": "biology-mode-doc" }
  },
  "dcode-extras-2026-10/d3-maze": {
    "inputEditor": { "version": 1, "kind": "game-puzzle", "game": "maze", "archetype": "maze-grid", "serialization": "maze-ascii" }
  },
  "dcode-extras-2026-10/d4-tarot": {
    "inputEditor": { "version": 1, "kind": "game-puzzle", "game": "tarot", "archetype": "tarot-picker", "serialization": "tarot-card" }
  },
  "dcode-extras-2026-10/d4-playing-cards": {
    "inputEditor": { "version": 1, "kind": "game-puzzle", "game": "playing-cards", "archetype": "playing-card-matrix", "serialization": "playing-card-code" }
  }
};

const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

function pickFirstText(...values) {
  for (const v of values) {
    if (v != null && String(v) !== "") return String(v);
  }
  return "";
}

function fieldError(code, message) {
  return Object.assign(new Error(`${code}: ${message}`), { code });
}

function slotToUtf8Text(slot, key) {
  if (!slot) throw fieldError("INPUT_FIELD_MISSING", `Missing field ${key}`);
  if (slot.kind === "text") {
    if (own(slot, "encoding") && slot.encoding !== "utf8") {
      throw fieldError("INPUT_FIELD_ADAPTER", `Unsupported encoding for field ${key}`);
    }
    return String(slot.value ?? "");
  }
  if (slot.kind === "bytes") {
    const b = slot.value instanceof Uint8Array ? slot.value : new Uint8Array(slot.value);
    try {
      return new TextDecoder("utf-8", { fatal: true }).decode(b);
    } catch {
      throw fieldError("INPUT_FIELD_ENCODING", `Field ${key} is not valid UTF-8`);
    }
  }
  throw fieldError("INPUT_FIELD_ADAPTER", `Unsupported field ${key}`);
}

/** 注册前注入字段补丁；返回（可能包装过 run 的）op。 */
export function applyFieldPatch(op) {
  const id = String(op && op.id || "");
  const PREFIX = "dcode-extras-2026-10/";
  const key = PATCHES[id]
    ? id
    : (PATCHES[PREFIX + id] ? PREFIX + id : (id.startsWith(PREFIX) && PATCHES[id.slice(PREFIX.length)] ? id.slice(PREFIX.length) : null));
  const patch = key ? PATCHES[key] : null;
  if (!patch) return op;
  const hiddenKeys = new Set([
    ...(patch.fieldsMode === "slots" && Array.isArray(patch.fields)
      ? patch.fields.map((f) => f && f.mirrorParam).filter(Boolean)
      : []),
    ...(Array.isArray(patch.hideParams) ? patch.hideParams.filter(Boolean) : []),
  ]);
  const patchedParams = hiddenKeys.size && Array.isArray(op.params)
    ? op.params.map((param) => (param && hiddenKeys.has(param.key) ? { ...param, uiHidden: true } : { ...param }))
    : undefined;
  const next = {
    ...op,
    ...(patch.fields !== undefined
      ? { fields: patch.fields.map((f) => ({ ...f, ...(Array.isArray(f.accepts) ? { accepts: [...f.accepts] } : {}) })) }
      : {}),
    ...(patch.fieldsMode ? { fieldsMode: patch.fieldsMode } : {}),
    ...(patch.fieldsJoin !== undefined ? { fieldsJoin: patch.fieldsJoin } : {}),
    ...(patch.inputEditor !== undefined ? { inputEditor: structuredClone(patch.inputEditor) } : {}),
    ...(patchedParams !== undefined ? { params: patchedParams } : {}),
    ...(typeof patch.inputToFields === "function" ? { inputToFields: patch.inputToFields } : {}),
  };
  if (patch.fieldsMode === "slots" && typeof op.run === "function") {
    const origRun = op.run;
    if (patch.slotAdapter) {
      const adapter = patch.slotAdapter;
      const descriptors = patch.fields || [];
      const allowedKeys = new Set(descriptors.map((d) => d.key));
      next.run = (t, p) => {
        const f = p && p.fields;
        if (!f || typeof f !== "object" || Object.keys(f).length === 0) {
          return origRun(t, p);
        }
        for (const k of Object.keys(f)) {
          if (!allowedKeys.has(k)) {
            throw fieldError("INPUT_FIELD_UNKNOWN", `Unknown structured field: ${k}`);
          }
        }
        if ((t != null && t !== "") || p.rawBytes != null) {
          throw fieldError("INPUT_CONFLICT", `Fields ${[...allowedKeys].join("/")} and the primary input cannot both be supplied`);
        }
        const decoded = Object.create(null);
        for (const desc of descriptors) {
          const hasSlot = own(f, desc.key);
          if (!hasSlot) {
            if (desc.required) {
              throw fieldError("INPUT_FIELD_MISSING", `Missing required field ${desc.key}`);
            }
            continue;
          }
          const text = slotToUtf8Text(f[desc.key], desc.key);
          if (desc.allowEmpty === false && text === "") {
            throw fieldError("INPUT_FIELD_EMPTY", `Field ${desc.key} cannot be empty`);
          }
          if (desc.mirrorParam) {
            const existing = p[desc.mirrorParam];
            if (existing != null && existing !== "" && String(existing) !== text) {
              throw fieldError("INPUT_CONFLICT", `Field ${desc.key} and parameter ${desc.mirrorParam} cannot both be supplied`);
            }
          }
          decoded[desc.key] = text;
        }
        const mappedP = { ...p };
        delete mappedP.fields;
        for (const desc of descriptors) {
          if (desc.mirrorParam && own(decoded, desc.key)) {
            mappedP[desc.mirrorParam] = decoded[desc.key];
          }
        }
        let mappedT = "";
        if (adapter.kind === "joinPlus") {
          const [kA, kB] = adapter.keys;
          const aText = decoded[kA] ?? "";
          const bText = decoded[kB] ?? "";
          if (adapter.forbidSep && (adapter.forbidSep.test(aText) || adapter.forbidSep.test(bText))) {
            throw fieldError("INPUT_FIELD_ADAPTER", `Slot text cannot contain separator matching ${adapter.forbidSep}`);
          }
          mappedT = `${aText}+${bText}`;
        } else if (adapter.primarySlot && own(decoded, adapter.primarySlot)) {
          mappedT = decoded[adapter.primarySlot];
        }
        return origRun(mappedT, mappedP);
      };
      return next;
    }
    next.run = (t, p = {}) => {
      const f = p && p.fields;
      if (!f || (!own(f, "A") && !own(f, "B"))) {
        return origRun(t, p);
      }
      if ((t != null && t !== "") || p.rawBytes != null) {
        throw fieldError("INPUT_CONFLICT", "Fields A/B and the primary input cannot both be supplied");
      }
      const aText = slotToUtf8Text(f.A, "A");
      const bText = slotToUtf8Text(f.B, "B");
      if (patch.joinMode === "eq") {
        if (/^\s*={3,}\s*$/m.test(aText) || /^\s*={3,}\s*$/m.test(bText)) {
          throw fieldError("INPUT_FIELD_ADAPTER", "Slot text cannot contain literal '===' separator lines");
        }
        return origRun(`${aText}\n===\n${bText}`, p);
      }
      let sep = String((p && p.sep) || "---");
      if (aText.includes(sep) || bText.includes(sep)) {
        let idx = 0;
        do {
          sep = `---SLOT_SEP_${idx++}---`;
        } while (aText.includes(sep) || bText.includes(sep));
      }
      return origRun(`${aText}\n${sep}\n${bText}`, { ...p, sep });
    };
    return next;
  }
  if (patch.normalize && typeof op.run === "function") {
    const norm = NORMALIZE[patch.normalize];
    const origRun = op.run;
    next.run = (t, p) => origRun(norm(t), p);
  }
  return next;
}

export const PATCHED_IDS = Object.keys(PATCHES);
