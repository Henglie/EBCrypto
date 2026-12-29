export default {
  "scoutStick": {
    "what": "Scout Stick Code (**Code Chinois** / **Samurai**): a traditional European Scouting woodcraft cipher representing letters with intersecting horizontal and vertical strokes (drawn on paper or laid out with twigs). Typed bar tokens like `|||-` are a linear keyboard alias and not the original intersecting glyph.",
    "principle": "Used in French and European Scout youth movements (where its overlapping strokes visually evoked East Asian brush characters, earning the nicknames *Code Chinois* and *Samurai*):\n\n1. **Classic chart**: the 6 vowels `A, E, I, O, U, Y` are encoded by $1..6$ horizontal strokes, and each following consonant adds vertical crossing strokes counting its offset after the preceding vowel (e.g. `C` = 1 horizontal + 2 vertical, `L` = 3 horizontal + 3 vertical).\n2. **Samurai variant**: swaps the horizontal and vertical roles and uses distinct calligraphic forms.\n\nWeb glyphs and text tokens are distinct carriers: `|||-` is a linear alias for `D` (three vertical strokes crossing one horizontal stroke), and `vh`/`hv` only changes token stroke ordering. Original unaltered dCode raster charts are attached without redrawing.",
    "usage": "Select `variant` (`classic` or `samurai`) and text stroke order (`vh` or `hv`), then click glyphs on the visual symbol keyboard or type `|`/`-` tokens separated by spaces (`/` marks a word space). Mixing up `classic`/`samurai` or `vh`/`hv` causes out-of-range vowel/consonant errors.",
    "examples": [
      {
        "in": "DCODE",
        "param": "classic, order=vh",
        "out": "|||- ||- ---- |||- --",
        "desc": "dCode's classic example D C O D E; default vh, vertical bars first",
        "run": {
          "dir": "encode",
          "params": {
            "variant": "classic",
            "order": "vh"
          }
        }
      },
      {
        "in": "DCODE",
        "param": "classic, order=hv",
        "out": "-||| -|| ---- -||| --",
        "desc": "Same text in horizontal-first hv; exactly the same meaning",
        "run": {
          "dir": "encode",
          "params": {
            "variant": "classic",
            "order": "hv"
          }
        }
      },
      {
        "in": "DCODE",
        "param": "samurai, order=vh",
        "out": "|--- |-- |||| |--- ||",
        "desc": "The Samurai variant swaps the roles of horizontal and vertical bars",
        "run": {
          "dir": "encode",
          "params": {
            "variant": "samurai",
            "order": "vh"
          }
        }
      },
      {
        "in": "MN",
        "param": "classic, order=vh",
        "out": "||||--- |||||---",
        "desc": "Boundary: M = 3 horizontal + 4 vertical, N = 3 horizontal + 5 vertical, both in the I group",
        "run": {
          "dir": "encode",
          "params": {
            "variant": "classic",
            "order": "vh"
          }
        }
      },
      {
        "in": "Y Z",
        "param": "classic, order=vh",
        "out": "------ / |------",
        "desc": "Y = 6 horizontal + 0 vertical, Z = 6 horizontal + 1 vertical; the plaintext space becomes /",
        "run": {
          "dir": "encode",
          "params": {
            "variant": "classic",
            "order": "vh"
          }
        }
      },
      {
        "in": "Hello, World!",
        "param": "classic, order=vh",
        "out": "|||-- -- |||--- |||--- ---- , / ||----- ---- |||---- |||--- |||- !",
        "desc": "Non-letters pass through and spaces become /; decoding always outputs uppercase",
        "run": {
          "dir": "encode",
          "params": {
            "variant": "classic",
            "order": "vh"
          }
        }
      },
      {
        "in": "|||||---",
        "param": "classic, order=vh",
        "out": "N",
        "desc": "Reverse check: 3 horizontal + 5 vertical decodes to N, not the 1st consonant after O",
        "run": {
          "dir": "decode",
          "params": {
            "variant": "classic",
            "order": "vh"
          }
        }
      }
    ],
    "formulas": [
      {
        "tex": "h=\\operatorname{rank}_{AEIOUY}(v),\\quad c=\\operatorname{rank}(L)-\\operatorname{rank}(v)",
        "caption": "Classic code: h counts horizontal strokes; c is the consonant offset after the preceding vowel v."
      }
    ],
    "tips": [
      "Source: [dCode original rules and images](https://www.dcode.fr/code-chinois). Images credited to dCode.fr under the page’s CC-BY notice.",
      "The original Samurai chart contains its own handwritten forms; a rotated reconstruction is not that source image."
    ],
    "aka": [
      "童子军木棍密码",
      "童子军密码",
      "木棍密码",
      "棍棒密码",
      "棍码",
      "童军码",
      "中国码",
      "中国密码",
      "中国木棍密码",
      "武士码",
      "武士密码",
      "Samurai code",
      "Samurai cipher",
      "Code Chinois",
      "Chinese code",
      "scout stick cipher",
      "stick cipher",
      "bâtons",
      "chinese sticks",
      "中国式密码",
      "童子军中国码",
      "scout stick code",
      "chinese stick cipher"
    ]
  },
  "pigpen": {
    "what": "Pigpen uses parts of two 3×3 grids and two X-shaped arrangements, distinguished with dots.",
    "principle": "The classic alphabet has $9+9+4+4=26$ geometric symbols. Its two grids and two X arrangements use dots to distinguish slots. Legacy tokens `1A…1I`, `2A…2I`, `3A…3H` identify these fixed source-image slots; they are not geometric names. Each layout assigns letters to the same slots. The default `variant=0` preserves existing calls.\n\nThe following slot-to-letter tables are the nine arrangements published by dCode. A dash is unassigned, not a letter:\n```text\n0  ABCDEFGHIJKLMNOPQRSTUVWXYZ\n1  ABCDEFGHIJKLMNOPQRSTVUWXZY\n2  ABCDEFGHINOPQRSTUVJKLMWXYZ\n3  NOPQRSTUVWXYZABCDEFGHIJKLM\n4  IJKLMNOPQRSTUVWXYZABCDEFGH\n5  ACEGIKMOQBDFHJLNPRSUWYTVXZ\n6  ACEGIKMOQBDFHJLNPRSUYWTVZX\n7  ABCDEFGHILMNOPRSTV--------\n8  BDFHJLNPRACEGIKMOQT-V-S-U-\n```",
    "usage": "Select a layout and click source images to enter ciphertext, or type tokens such as `1A 1B 1C`. Switching the layout preserves the ciphertext; the decoded letters change. In the encode direction, enter letters. Layouts 7 and 8 only define 18 and 22 letters. Unsupported letters and unassigned glyph tokens raise an error.\n\nThe segmented control uses `variant=0…8`; saved drafts retain this value. Unknown tokens retain the historical literal fallback, and whitespace has no dedicated glyph token.",
    "examples": [
      {
        "in": "ABC",
        "out": "1A 1B 1C",
        "desc": "Classic default: fixed glyph slots.",
        "run": {
          "dir": "encode",
          "params": {
            "variant": "0"
          }
        }
      },
      {
        "in": "ABC",
        "out": "2E 2F 2G",
        "desc": "Layout 3: the same letters use other source glyphs.",
        "run": {
          "dir": "encode",
          "params": {
            "variant": "3"
          }
        }
      },
      {
        "in": "1A 1B 1C",
        "out": "BDF",
        "desc": "La Buse layout: decode the original three glyph slots.",
        "run": {
          "dir": "decode",
          "params": {
            "variant": "8"
          }
        }
      }
    ],
    "formulas": [
      {
        "tex": "9+9+4+4=26",
        "caption": "Slots in the classic graphical alphabet, distinct from legacy token grouping."
      }
    ],
    "tips": [
      "[dCode Pigpen original alphabet, images and nine arrangements](https://www.dcode.fr/pigpen-cipher).",
      "Layouts 7 and 8 are attributed by the source page to Agrippa and La Buse. These names do not establish authorship of the entire Pigpen system or a unique invention date.",
      "The source associates layout 5 with Sandi Kotak. These are alphabet arrangements, not independently authenticated encryption schemes.",
      "A public fixed substitution provides no modern confidentiality. Switching an alphabet does not make it cryptographically secure."
    ],
    "aka": [
      "猪圈密码",
      "Pigpen cipher",
      "pigpen",
      "共济会密码",
      "朱高密码",
      "栅格密码",
      "Freemason cipher",
      "Masonic cipher",
      "共济会暗号",
      "猪栏密码",
      "井字密码",
      "方格密码"
    ]
  },
  "dancingMen": {
    "what": "The Dancing Men is a pictorial substitution in Arthur Conan Doyle’s story; a flag marks the end of a word.",
    "principle": "Only 18 letters appear in the story. The F/J/K/Q/U/W/X/Z figures and the differentiation of P/V belong to a later complete variant. dCode explicitly calls its displayed full alphabet an Internet variant of unknown origin. Legacy `WORD*` text names figure identities and word endings; it is not the pictorial ciphertext itself.",
    "usage": "Choose unflagged figures to continue a word and a flagged figure to end it. The story setting restricts available letters but does not certify these Internet-variant images as original story illustrations. The all-figures-flagged source mode is not implemented.",
    "examples": [
      {
        "in": "AM HERE",
        "out": "AM* HERE*",
        "desc": "Text names figure identities and word endings.",
        "run": {
          "dir": "encode",
          "params": {
            "variant": "story",
            "flags": "flag"
          }
        }
      },
      {
        "in": "AM* HERE*",
        "out": "AM HERE",
        "run": {
          "dir": "decode",
          "params": {
            "variant": "story"
          }
        }
      }
    ],
    "formulas": [
      {
        "tex": "\\operatorname{token}(w) = w_1 w_2 \\cdots w_n{*}",
        "caption": "A word-ending flag is written as * after its last letter; spaces separate words."
      }
    ],
    "tips": [
      "[dCode original displayed images and flag conventions](https://www.dcode.fr/dancing-men-cipher)."
    ],
    "aka": [
      "跳舞小人",
      "跳舞的小人",
      "小人密码",
      "Dancing Men",
      "Dancing Men Cipher",
      "Dancing Men Code",
      "Sherlock Holmes cipher",
      "福尔摩斯密码",
      "柯南道尔密码",
      "Conan Doyle",
      "小人简笔密码",
      "The Adventure of the Dancing Men",
      "跳舞人密码",
      "stick figure cipher",
      "旗标小人"
    ]
  },
  "semaphore": {
    "what": "Flag semaphore uses two arm angles and protocol signals to transmit letters and switch modes.",
    "principle": "The source chart shows the receiver’s front view. The tool’s historical direction strings do not consistently match standard poses, so they must not be taught as an authoritative pose table. The image keyboard maps original letter identities to those legacy tokens for compatibility; correcting the physical direction table requires a separate migration.",
    "usage": "Choose an A–Z image in front view. Numeric shifts, control signals and the back view remain unsupported by the current operation.",
    "examples": [
      {
        "in": "ABC",
        "out": "Down+UpRight Down+Right Down+DownRight",
        "desc": "Legacy text compatibility only; these strings are not an authoritative pose table.",
        "run": {
          "dir": "encode",
          "params": {}
        }
      }
    ],
    "formulas": [],
    "tips": [
      "[dCode source chart and viewing-direction explanation](https://www.dcode.fr/semaphore-flag).",
      "Semaphore arm positions and International Code of Signals flag patterns are distinct systems."
    ],
    "aka": [
      "旗语",
      "Semaphore",
      "semaphore",
      "旗语编码",
      "旗语密码",
      "信号旗语",
      "flag semaphore",
      "手旗语",
      "航海旗语",
      "Semaphore flag",
      "双旗信号",
      "海军旗语"
    ]
  }
};
