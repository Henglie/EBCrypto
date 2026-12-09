// Verified bilingual encyclopedic provenance and boundary overlays for extension operations.
export default {
  "d1-ascii-controls": {
    "zh": {
      "what": "**ASCII 控制字符编解码**：依据 **ASA X3.4-1963 / ISO/IEC 646** C0 控制码标准（`0`–`31`、`32 SP`、`127 DEL`）与 **Unicode Control Pictures**（`U+2400`–`U+2421`），在原始控制字节与标准短名（`NUL`/`SOH`/`LF`/`ESC`/`DEL`）、控制图符及十进制码号间互转。",
      "tips": [
        "`encode` 时 `U+0020` 空格字符本身保持原样作为分隔符而不展开为 `SP`/`␠`，但 `decode` 支持显式输入 `SP`、`␠` 或 `32` 还原空格。",
        "`decode` 要求各控制记号之间以空白分隔，不支持直接粘贴无空格粘连的混合正文。",
        "历史上 C0 控制码用于电传打字机与串行通信链路控制（如 `SOH`/`STX`/`ETX`/`ACK`/`NAK`），在 CTF 中也常与 A1Z26（`1`–`26` 对应 `SOH`–`SUB`）套用。"
      ],
      "aka": [
        "ASCII控制字符",
        "ASCII控制码",
        "C0控制字符",
        "NUL SOH ETX",
        "Unicode控制图符",
        "ASCII control characters",
        "Caractères de Contrôle ASCII",
        "不可见控制字符",
        "控制字符短名",
        "DEL控制码",
        "ASCII C0 编码",
        "Control Pictures"
      ]
    },
    "en": {
      "what": "**ASCII Control Characters**: grounded in **ASA X3.4-1963 / ISO/IEC 646** C0 controls (`0`–`31`, `32 SP`, `127 DEL`) and **Unicode Control Pictures** (`U+2400`–`U+2421`), translating between raw bytes and mnemonics (`NUL`, `SOH`, `LF`), symbols (`␀`–`␡`), or decimal codes.",
      "tips": [
        "`encode` keeps literal space (`0x20`) unexpanded so output tokens stay space-separated, while `decode` accepts `SP`, `␠`, or `32`.",
        "`decode` expects whitespace-delimited tokens rather than unseparated prose.",
        "Originally defined for teleprinter and link-layer framing (`SOH`/`STX`/`ETX`/`ACK`/`NAK`); in puzzles, codes `1`–`26` (`SOH`–`SUB`) sometimes double as A1Z26 letter ranks."
      ],
      "aka": [
        "ASCII control characters",
        "Caractères de Contrôle ASCII",
        "C0 control codes",
        "Unicode control pictures",
        "NUL SOH LF",
        "ASCII mnemonics",
        "control character table",
        "non-printable ASCII",
        "ASCII DEL NUL",
        "ISO 646 C0 controls",
        "teleprinter control codes"
      ]
    }
  },
  "d1-ascii-shift": {
    "zh": {
      "what": "**ASCII 表移位密码（ASCII Shift Cipher）**：将古典凯撒移位从 26 英文字母推广至完整 7 位标准 ASCII 表（**ASA X3.4-1963**，`0`–`127` 共 128 码位）的模 128 循环移位密码。",
      "aka": [
        "ASCII 移位",
        "ASCII 凯撒密码",
        "全 ASCII 偏移",
        "模 128 移位",
        "7位ASCII移位",
        "ASCII表移位",
        "ASCII shift cipher",
        "ASCII Caesar",
        "Chiffre décalage ASCII",
        "ASCII 字符偏移",
        "ASCII 轮转密码"
      ]
    },
    "en": {
      "what": "**ASCII Shift Cipher**: generalizes the classical Caesar shift from 26 letters to the complete 7-bit **ASA X3.4-1963** ASCII table (`0`–`127`, modulo `128`).",
      "tips": [
        "Unlike ROT47 (which cycles over the 94 printable ASCII characters `33`–`126`), ASCII Shift operates modulo `128` across `0`–`127`.",
        "Shifts can land inside non-printable control codes `0`–`31` or `127`; inspect or transport via hex/decimal if characters appear invisible.",
        "Non-ASCII characters (`> 127`) throw an explicit range error."
      ],
      "aka": [
        "ASCII shift cipher",
        "ASCII Caesar cipher",
        "Chiffre décalage ASCII",
        "Modulo 128 shift",
        "Byte-table shift",
        "7-bit ASCII offset",
        "ASCII table shift",
        "ASCII rotation cipher",
        "full ASCII shift",
        "mod 128 Caesar",
        "ASCII codepoint shift"
      ]
    }
  },
  "d1-chinese-zodiac": {
    "zh": {
      "what": "**中国生肖 / 五行计算**：源自中国传统**干支纪年法**（十天干配十二地支成 60 甲子，汉代以来通行），按公元年份计算对应十二生肖与五行属性，或由英文生肖名反查 `1900`–`2100` 年份列表。",
      "tips": [
        "本工具仅按公历整年对 `12` 与 `10` 取模，未按每年农历春节（1 月 21 日至 2 月 20 日之间）切分跨年边界；1–2 月出生者按传统农历可能属上一年生肖。",
        "负整数年份按数学非负模计算（未区分历史纪年无公元 0 年与天文纪年 0 年=公元前 1 年）；反查动物名固定枚举 `1900`–`2100` 区间。",
        "十天干两两配属五行（甲乙木、丙丁火、戊己土、庚辛金、壬癸水），与十二地支（子鼠至亥猪）组合形成 60 年一循环。"
      ],
      "aka": [
        "中国生肖",
        "十二生肖",
        "干支五行",
        "十二生肖年份",
        "生肖查询",
        "天干地支生肖",
        "甲子五行",
        "Chinese zodiac",
        "Astrologie Chinoise",
        "Wu Xing year",
        "属相年份计算"
      ]
    },
    "en": {
      "what": "**Chinese Zodiac & Five Elements**: rooted in the traditional Chinese **sexagenary cycle** (10 Heavenly Stems × 12 Earthly Branches = 60-year cycle, formalized by the Han dynasty), mapping a Gregorian year to its animal sign and Wu Xing element or listing matching years in `1900`–`2100`.",
      "tips": [
        "Lunar New Year boundaries (between January 21 and February 20) are not split; the whole Gregorian year maps to a single sign.",
        "Negative years use mathematical non-negative modulo (no historical year-zero skip); reverse animal lookup is bounded to `1900`–`2100`.",
        "The 10 Heavenly Stems pair into the 5 Wu Xing elements (`Wood`, `Fire`, `Earth`, `Metal`, `Water`), forming a 60-year cycle with the 12 animals."
      ],
      "aka": [
        "Chinese zodiac",
        "Astrologie Chinoise",
        "Wu Xing elements",
        "lunar zodiac year",
        "12-year animal cycle",
        "sexagenary cycle",
        "Chinese astrology sign",
        "Heavenly Stems Earthly Branches",
        "Chinese New Year animal",
        "zodiac year calculator",
        "Five Elements zodiac"
      ]
    }
  },
  "d1-code-claw": {
    "zh": {
      "what": "**爪之密码（Code of Claw）**：出自美国作家 **Suzanne Collins**《地底世界历险记》（*The Underland Chronicles*）第 5 部《*Gregor and the Code of Claw*》（`2007`）。真正的「爪之密码」是字母替换，而「传输树」（Transmission Tree）是把字母表示为点击、刮擦或敲击信号的独立编码层。",
      "tips": [
        "传输树单独编码未替换明文的模式尚未提供；固定字母表不含秘密密钥，易被频率分析破译。",
        "此类固定字符映射表无需强行附会数学公式。"
      ]
    },
    "en": {
      "what": "**Code of Claw**: from **Suzanne Collins's** novel *Gregor and the Code of Claw* (`2007`, Book 5 of *The Underland Chronicles*). The cipher itself is a fixed letter substitution, while the Transmission Tree is a separate click/scratch/tap signaling layer.",
      "tips": [
        "Standalone Transmission Tree encoding without the G/O/R/E-fixed substitution is not implemented; with no secret key, the fixed substitution is easily analyzed.",
        "This fixed lookup table needs no artificial mathematical formula."
      ]
    }
  },
  "d1-four-elements": {
    "zh": {
      "what": "**四元素炼金符号**：源自古希腊哲人**恩培多克勒**（Empedocles，约公元前 `460`–`450` 年《论自然》）提出的「四根」（土、水、气、火），经**柏拉图**《蒂迈欧篇》（约公元前 `360` 年，对应正六/二十/八/四面体）与**亚里士多德**冷热干湿学说定型，后为西方炼金术沿用，并于 `2010` 年收入 **Unicode 6.0** 炼金符号区（`U+1F701`–`U+1F704`）。四元素属古代哲学与炼金观念，而非现代化学元素；本工具提供英/法元素名与 Unicode 炼金三角符号的互转。",
      "tips": [
        "解码仅按空格透传并统一输出小写英文名（即使编码时输入法文 `feu`/`terre`/`eau`/`vent` 亦如此）；未用空格分隔的连续符号会拼成无空格英文串。",
        "四元素符号本质为固定概念记号表，无密钥或现代保密意义；标准码表见 Unicode `Alchemical Symbols`（`U+1F700` 区块）。"
      ]
    },
    "en": {
      "what": "**Four Classical Elements (Alchemical Symbols)**: rooted in **Empedocles's** four roots (*On Nature*, c. `460`–`450` BCE), linked to Platonic solids in **Plato's** *Timaeus* (c. `360` BCE) and codified by **Aristotle** (*On Generation and Corruption*), later adopted into European alchemy and standardized in **Unicode 6.0** (`2010`, Alchemical Symbols block `U+1F701`–`U+1F704`). These belong to historical philosophy rather than modern chemistry; this tool converts English/French element names to and from the four Unicode glyphs.",
      "tips": [
        "Decoding always outputs lowercase English names (`air`, `fire`, `earth`, `water`), even when encoded from French (`vent`, `feu`, `terre`, `eau`), and unspaced glyphs concatenate without recovered word boundaries.",
        "This is a fixed symbolic lookup table with no cryptographic key; official code points are defined in the Unicode `Alchemical Symbols` block (`U+1F700`–`U+1F77F`)."
      ],
      "aka": [
        "four elements",
        "alchemical elements",
        "earth water air fire",
        "alchemical symbols",
        "classical elements",
        "Empedocles four roots",
        "Platonic elements",
        "quatre elements",
        "alchemical triangles",
        "Unicode U+1F701",
        "air fire earth water glyphs",
        "hermetic element symbols"
      ]
    }
  },
  "d1-grandpre": {
    "zh": {
      "what": "**Grandpré 密码（Méthode de Carré 10×10）**：由法国密码学家 **A. de Grandpré** 于 `1905` 年在其专著《*Cryptographie pratique*》（巴黎）中提出的经典同音（Homophonic）坐标替换密码。原制选取 `10` 个 `10` 字母关键词构成 `100` 格方阵（且各行首字母纵向拼成第 `11` 个助记词），让高频字母拥有多个两位坐标以抹平单表频率特征。",
      "tips": [
        "**实现差异声明**：本工具固定采用「先行后列 `(行, 列)`」编号 `1..9, 0`、编码时确定性取字母在方阵中的**首次出现**坐标（而非像原制那样在多个同音坐标间随机抽取），且解码要求两位数字以空格分隔；不支持原站或变体中的「先列后行 `(col, row)`」、无空格连写及 ACA 推广的 `8×8` 方阵。",
        "解码时任何合法同音坐标（如默认 Damier 1 中的 `73` 与 `45` 均对应 `G`）都会正确还原同一明文字母；连写数字串请先每 2 位插入空格。"
      ],
      "aka": [
        "Grandpré 密码",
        "10×10 同音密码",
        "十词方阵密码",
        "格兰普雷密码",
        "大百格同音替换",
        "Grandpré 坐标密码",
        "百格双位坐标密码",
        "Grandpré cipher",
        "Chiffre de Grandpré",
        "Méthode de Carré 10×10",
        "10x10 homophonic square"
      ]
    },
    "en": {
      "what": "**Grandpré Cipher (*Méthode de Carré 10×10*)**: a classic homophonic substitution cipher published by French cryptographer **A. de Grandpré** in *Cryptographie pratique* (Paris, `1905`). Ten 10-letter keywords form a `10×10` square (with their initial letters spelling an 11th mnemonic word) so high-frequency letters map to multiple two-digit coordinates.",
      "tips": [
        "**Implementation divergence**: this tool fixes `(row, col)` order numbered `1..9, 0`, deterministically encodes each letter to its **first** grid occurrence (rather than choosing a random homophone), and requires space-separated 2-digit tokens on decode; `(col, row)` order, unspaced streams, and the ACA `8×8` variant are not included.",
        "Decoding accepts any valid homophonic coordinate pair from the grid (e.g., both `73` and `45` decode to `G` in Grandpré's default Damier 1); insert spaces every 2 digits if decoding a concatenated stream."
      ],
      "aka": [
        "Grandpré cipher",
        "Grandpre cipher",
        "Chiffre de Grandpré",
        "10x10 homophonic cipher",
        "Méthode de Carré 10x10",
        "Cryptographie pratique 1905",
        "homophonic coordinates",
        "ten-word grid cipher",
        "Grandpre checkerboard",
        "damier de Grandpre",
        "10x10 coordinate substitution"
      ]
    }
  },
  "d1-greek-rank": {
    "zh": {
      "what": "**希腊字母秩（α=1..ω=24）**：按公元前 `403` 年雅典欧几里得执政官时期正式定型的 `24` 字母爱奥尼亚/现代希腊字母表顺序编号（`α=1` 至 `ω=24`）。它属于顺序位次编码（相当于希腊版 A1Z26），不同于古代米利都/爱奥尼亚数字记数法（`α'=1, ι'=10, ρ'=100` 且含古字母 digamma/koppa/sampi），也不同于按数值求和的等值字母学（Isopsephy）。",
      "tips": [
        "编码折叠大小写且将词尾 `ς` 与 `σ/Σ` 均编为 `18`；解码统一输出小写字母（含 `σ`）且不恢复词间空格。",
        "本工具仅支持 `α=1..ω=24` 固定顺位，不支持 `α=0` 零起或乱序字母表；请勿混入视觉相近的拉丁字母（如 `A/B/E/O`）或数学变体字形 `ϕ`（`U+03D5`）。"
      ]
    },
    "en": {
      "what": "**Greek Alphabet Rank (`α=1..ω=24`)**: numbers the 24 letters of the Ionic/modern Greek alphabet standardized in Athens in `403` BCE (archonship of Eucleides) sequentially from `α=1` to `ω=24`. It is a positional rank cipher (a Greek counterpart to A1Z26), distinct from Milesian/Ionic Greek numerals (`α'=1, ι'=10, ρ'=100` with obsolete letters) and isopsephy.",
      "tips": [
        "Case is folded and final sigma `ς` shares rank `18` with `σ/Σ`; decoding always emits lowercase (`σ`) and does not preserve word spaces.",
        "Only fixed 1-based `α=1..ω=24` is implemented (no `α=0` or shuffled-alphabet switch); visually similar Latin lookalikes (`A, B, E, O`) or mathematical glyph variants such as `ϕ` (`U+03D5`) are not accepted as Greek letters."
      ],
      "aka": [
        "Greek alphabet rank",
        "Greek letter position",
        "alpha omega numbering",
        "24-letter Greek alphabet",
        "rang alphabet grec",
        "Greek A1Z26",
        "alpha 1 omega 24",
        "Ionic Greek order",
        "Greek letter to number",
        "Greek ordinal cipher",
        "Greek rank decoder",
        "sigma 18 Greek code"
      ]
    }
  },
  "d1-mac-option": {
    "zh": {
      "what": "**Mac Option 键符号码**：源于 `1984` 年初代 **Apple Macintosh** 键盘引入的 `Option`（`⌥`）修饰键与经典 **Mac OS Roman（美式 US QWERTY）** 快捷符号映射表。将按住 `Option` 输入的特殊符号序列作为趣味固定替换编码；实际 macOS 键位还会因输入法布局（如 AZERTY/QWERTZ）与死键组合而异。",
      "tips": [
        "**不可逆与实现差异**：表中 `e/E`（`´`）、`i/I`（`ˆ`）、`n/N`（`˜`）、`u/U`（`¨`）四组大小写共用同一输出符号，解码固定还原为小写，无法恢复原始大小写。",
        "实际 macOS 中 `´`/`ˆ`/`˜`/`¨` 属于组合死键（dead key），而本工具按字面字符逐一替换且未覆盖非美式键盘布局；固定表无密钥，不具现代保密性。"
      ]
    },
    "en": {
      "what": "**Mac Option Key Code**: based on the `Option` (`⌥`) modifier key introduced with the original **Apple Macintosh (`1984`)** and the classic **Mac OS Roman (US QWERTY)** special-character mapping. Treating `Option+key` outputs as a fixed novelty substitution does not reflect non-US layouts or interactive macOS dead-key composition.",
      "tips": [
        "**Non-injectivity & divergence**: four pairs (`e/E -> ´`, `i/I -> ˆ`, `n/N -> ˜`, `u/U -> ¨`) collide onto identical symbols; decoding always chooses lowercase so original case is lost for those letters.",
        "On real macOS keyboards `´`, `ˆ`, `˜`, and `¨` act as dead keys for accented letters, whereas this codec maps literal characters from the 93-pair US table with no cryptographic key."
      ],
      "aka": [
        "Mac Option code",
        "Option-key substitution",
        "Apple Option symbols",
        "Macintosh symbol table",
        "Option key cipher",
        "Mac OS Roman Option",
        "Option dead-key symbols",
        "code touche Option Mac",
        "Alt Option Mac keyboard",
        "Apple keyboard cipher",
        "US Mac Option map",
        "Option case ambiguity"
      ]
    }
  },
  "d1-modulo": {
    "zh": {
      "what": "**模 N 同音密码（Modulo Cipher）**：基于 **Carl Friedrich Gauss**（《算术研究》*Disquisitiones Arithmeticae*，`1801`）建立的整数同余类理论，利用「同余于 $r \\pmod N$ 的整数无穷多」的同音特性隐藏字母序号（如 A1Z26）或字符编码，使明文呈现为看似无规律的大数序列。",
      "tips": [
        "**实现差异声明**：编码端为保持确定性，对整段明文统一加上固定倍数 $k \\cdot N$（`rank + k*N`），而非像同音原制那样为每个字母独立随机选取不同倍数；但解密端不依赖 $k$，对任意随机同余密文（如 `654 965 561 732 941`）均可直接模 $N$ 还原。",
        "仅当 `N=26` 时解码会自动将余数还原为字母（`1..25 -> A..Y`，`0 -> Z`）；若使用 `N=27/36/37/128` 等其他模数，本工具仅输出十进制余数序列，不会自动映射 ASCII 或含空格字母表。"
      ],
      "aka": [
        "模 N 同音密码",
        "同余密码",
        "Modulo 密码",
        "取模替换密码",
        "模 26 同音编码",
        "剩余类密码",
        "大数取余密码",
        "Modulo cipher",
        "Congruence homophonic cipher",
        "Chiffre modulo",
        "A1Z26 modulo encoding"
      ]
    },
    "en": {
      "what": "**Modulo Cipher**: grounded in modular congruence classes formalized by **Carl Friedrich Gauss** (*Disquisitiones Arithmeticae*, `1801`), hiding letter ranks (such as A1Z26) behind arbitrary integers congruent to $r \\pmod N$ to produce homophonic numeric ciphertexts.",
      "tips": [
        "**Implementation divergence**: for determinism, encoding adds a single constant multiple $k\\cdot N$ (`rank + k*N`) to every letter instead of sampling an independent random multiple per letter; decoding ignores `k` and works on arbitrarily randomized homophonic ciphertexts such as `654 965 561 732 941`.",
        "Only `N=26` maps residues back to `A..Z` (`1..25 -> A..Y`, `0 -> Z`); other moduli (`27`, `36`, `37`, `128`, etc.) output raw decimal residues rather than auto-decoding ASCII or extended alphabets."
      ],
      "aka": [
        "Modulo cipher",
        "Chiffre modulo",
        "Modular congruence cipher",
        "Homophonic modulo A1Z26",
        "Residue class cipher",
        "Modulo 26 numbers",
        "Euclidean remainder cipher",
        "Gauss congruence encoding",
        "Mod N substitution",
        "Modular homophonic code",
        "Remainder letter cipher"
      ]
    }
  },
  "d1-naknak": {
    "zh": {
      "what": "**Nak-Nak 鸭子码（DuckSpeak）**：流行于 `2000` 年代寻宝解谜（Geocaching）与互联网趣味密码社区的十六进制半字节替换编码，用大小写与标点各异的 `16` 个鸭叫词分别表示 `0`–`F`。本工具以 **UTF-8** 字节流为底层（兼容 ASCII 并扩展支持中文），属趣味编码而非现代加密。",
      "tips": [
        "**实现差异声明**：支持完整 UTF-8 字节（超出传统仅限 ASCII 的描述），但未实现法语 `Coin`/`Couin` 拟声变体；且按真实字节流解释 `44 75 63 6B` 为 `Duck`（而非全大写 `DUCK`）。",
        "大小写与末尾 `?`、`.`、`!` 均为有效区分特征，不可统一转小写或删去标点；奇数个 token 或非法 UTF-8 字节序列解码会显式报错。"
      ]
    },
    "en": {
      "what": "**Nak-Nak Code (DuckSpeak)**: a humorous hexadecimal-nibble encoding popularized in `2000`s internet and geocaching puzzle communities, mapping hex digits `0`–`F` to `16` case- and punctuation-sensitive duck-call tokens. This codec operates over **UTF-8** bytes (supporting ASCII and Unicode text alike) and is an encoding, not encryption.",
      "tips": [
        "**Implementation divergence**: extends traditional ASCII-only Nak-Nak to full UTF-8 bytes and preserves the exact byte meaning of `44 75 63 6B` (`Duck` rather than uppercase `DUCK`), while omitting French `Coin`/`Couin` syllable variants.",
        "Case and trailing `?`, `.`, `!` punctuation are significant—normalizing case or stripping punctuation breaks decoding; odd token counts or invalid UTF-8 byte sequences are rejected."
      ],
      "aka": [
        "Nak-Nak",
        "Nak Nak code",
        "DuckSpeak encoding",
        "hexadecimal duck code",
        "UTF-8 Nak-Nak",
        "duck-call cipher",
        "nibble duck encoding",
        "Nak Nanak code",
        "geocaching duck code",
        "code Nak-Nak",
        "duck-call tokens",
        "Nak-Nak decoder"
      ]
    }
  },
  "d1-nomenclature": {
    "zh": {
      "what": "**Nomenclature 词表替换（代号本 / Substitution par Mots）**：历史上的「代号密本」（Nomenclator）起源于 `14` 世纪末意大利城邦外交（如 **Gabriele de Lavinde** 于 `1379` 年为教廷编写的密本手册），在 `17` 世纪法国 **Rossignol** 父子为路易十四设计的「大密码」（*Grand Chiffre*）达到顶峰；按单字母查词替换也与 **Johannes Trithemius**《多表密写法》（*Polygraphia*，`1518`）中的 *Ave Maria* 伪装词表同源。",
      "tips": [
        "**实现差异声明**：历史上外交 Nomenclature 密本同时包含单字母替换与整词/人名/地名专有编号，且可能为每字母备多个伪装词（如 *Ave Maria* 藏头句）；本工具专注严格一一对应的单字母 `A`–`Z` 词表替换，且编码会跳过空格与非字母字符。",
        "自定义 `map` 时须保证每个代号词不含空格且互不重复；解码按空白/逗号/分号切分并严格区分代号词大小写。"
      ],
      "aka": [
        "Nomenclature 词表替换",
        "词汇替换密码",
        "代号对照替换",
        "代号密本密码",
        "单词替换字母",
        "字典替换密码",
        "Nomenclature cipher",
        "Word substitution cipher",
        "Chiffre nomenclature",
        "Substitution par mots",
        "Diplomatic nomenclator"
      ]
    },
    "en": {
      "what": "**Nomenclature (Word-List Substitution)**: historical *nomenclator* ciphers emerged in late-14th-century Italian diplomacy (e.g., **Gabriele de Lavinde**, `1379`), culminated in the 17th-century **Rossignol** *Grand Chiffre* of Louis XIV, and relate to letter-to-word camouflage schemes such as **Johannes Trithemius's** *Ave Maria* cipher (*Polygraphia*, `1518`).",
      "tips": [
        "**Implementation divergence**: historical diplomatic nomenclators combined cipher alphabets with whole-word/proper-noun codebooks and homophonic word choices, whereas this tool enforces strict 1-to-1 single-letter (`A`–`Z`) word substitution and strips spaces/non-letters on encode.",
        "Code words in `map` must be unique without internal spaces, and decoding matches code words case-sensitively."
      ],
      "aka": [
        "Nomenclature cipher",
        "Nomenclator codebook",
        "Word substitution cipher",
        "Substitution par mots",
        "Chiffre nomenclature",
        "Codebook letter map",
        "Dictionary substitution",
        "Letter-to-word cipher",
        "Trithemius Ave Maria style",
        "Diplomatic word cipher",
        "Acrostic word map"
      ]
    }
  },
  "d1-playfair": {
    "zh": {
      "what": "**Playfair 密码**：由英国物理学家 **Charles Wheatstone** 于 `1854` 年 `3` 月发明，因好友 **Lyon Playfair** 勋爵向英国政府大力推广而得名，曾广泛用于第二次布尔战争（`1899`–`1902`）、一战英军通信及二战太平洋战区（包括 `1943` 年 PT-109 救援电报），是密码史上最早实用的双字母组（digraph）多字符替换密码。",
      "tips": [
        "**实现差异声明**：本工具固定采用 `J -> I` 合并与填充字母 `X`（未提供自定义删去字母如 `W->V`/`Q` 省略或改用 `Q` 填充的开关）；若明文恰好含连续 `XX`，插 `X` 规则仍会产生双字母对 `XX` 并按同行右移一格加密。",
        "标准 Playfair 密文长度必为偶数且不含 `J`；若原始明文本身含 `AXA` 夹心 `X` 或以 `X` 结尾（如 `BOX`），开启 `cleanup=true` 会误删真实 `X`，此时请关闭 `cleanup` 手动核对。"
      ],
      "aka": [
        "Playfair 密码",
        "双字母方阵密码",
        "5×5 普莱费尔密码",
        "惠斯通双字母密码",
        "波菲密码",
        "双字符替换方阵",
        "Playfair cipher",
        "Wheatstone cipher",
        "Chiffre Playfair",
        "5x5 digraph cipher",
        "Playfair square"
      ]
    },
    "en": {
      "what": "**Playfair Cipher**: invented by **Sir Charles Wheatstone** in March `1854` and promoted by **Lord Lyon Playfair**, becoming the first practical digraph substitution cipher—fielded by British forces in the Second Boer War (`1899`–`1902`), WWI, and famously in the `1943` PT-109 WWII rescue dispatch.",
      "tips": [
        "**Implementation divergence**: this codec hardcodes `J -> I` merging and `X` as the filler letter (custom omitted letters such as `Q` or `W->V` and alternate fillers like `Q` are not configurable); repeated `XX` pairs still form `['X','X']` and shift right along their row.",
        "Ciphertext always has even length and never contains `J`; disable `cleanup` if genuine plaintext contains `AXA` patterns or ends with `X` (e.g., `BOX`)."
      ],
      "aka": [
        "Playfair cipher",
        "Chiffre Playfair",
        "Wheatstone cipher",
        "Wheatstone digraph cipher",
        "5x5 square cipher",
        "Digraphic substitution",
        "Bigram cipher",
        "Playfair table",
        "Polygraphic 5x5 cipher",
        "PT-109 cipher",
        "Keyed Playfair square"
      ]
    }
  },
  "d1-prime-mult": {
    "zh": {
      "what": "**素数乘法密码（Prime Multiplication Cipher）**：以**算术基本定理**（唯一质因数分解，欧几里得《几何原本》约公元前 `300` 年；高斯《算术研究》`1801` 年完备证明）与 **Kurt Gödel** 于 `1931` 年提出的**哥德尔配数**（Gödel numbering）为数学基础，将整个英文单词压缩为单个素数幂乘积整数。",
      "tips": [
        "**实现差异声明**：本工具实现可逆的 `expLetter`（字母素数^位置）与 `expPos`（位置素数^字母秩，即哥德尔配数），**未提供**仅把素数直接相乘的「纯乘积」模式（因乘法交换律丢失字母顺序，无法唯一解码）；且单词长度上限为 `26`（受前 `26` 个素数表 `2..101` 限制），非 `A`–`Z` 字符按词切分丢弃。",
        "`expLetter` 无法无损还原含重复字母的单词（如 `HELLO` 的两个 `L` 合并为 $37^{3+4}=37^7$ 导致解码报错），含重复字母请拆词或改用 `expPos`。"
      ],
      "aka": [
        "素数乘法密码",
        "质数乘法密码",
        "哥德尔配数编码",
        "质因数分解密码",
        "素数幂词编码",
        "唯一分解密码",
        "素数连乘密码",
        "Prime multiplication cipher",
        "Gödel numbering cipher",
        "Chiffre multiplication nombres premiers",
        "Prime power word code"
      ]
    },
    "en": {
      "what": "**Prime Multiplication Cipher**: encodes an English word as a single integer product of prime powers, grounded in the **Fundamental Theorem of Arithmetic** (Euclid, *Elements*, c. `300` BCE; Gauss, `1801`) and **Kurt Gödel's** `1931` **Gödel numbering** technique.",
      "tips": [
        "**Implementation divergence**: implements the two invertible modes `expLetter` ($\\prod p_{\\text{letter}}^i$) and `expPos` ($\\prod p_i^{\\text{rank}}$, Gödel numbering), omitting plain order-losing prime multiplication ($\\prod p_{\\text{letter}}$) because commutativity destroys letter order; word length is capped at `26` (primes `2..101`).",
        "Use `expPos` whenever words contain repeated letters (such as `HELLO` or `DCODE`), because `expLetter` merges exponents on identical primes and rejects decoding."
      ],
      "aka": [
        "Prime multiplication cipher",
        "Gödel numbering cipher",
        "Godel number encoding",
        "Prime factorization code",
        "Chiffre multiplication nombres premiers",
        "Prime exponent cipher",
        "Unique factorization code",
        "Prime power word cipher",
        "Fundamental theorem of arithmetic code",
        "Prime product cipher",
        "Letter prime exponentiation"
      ]
    }
  },
  "d1-prime-subst": {
    "zh": {
      "what": "**素数替换（A=2..Z=101）**：将 `26` 个拉丁字母按顺序一一对应到素数序列（**OEIS `A000040`**）的前 `26` 项（$p_1=2, p_2=3, \\dots, p_{26}=101$）的固定单表数字替换编码。它与 `d1-prime-mult` 素数乘积编码以及现代 RSA 公钥密码完全不同。",
      "tips": [
        "**实现差异声明**：本工具采用固定升序前 `26` 素数表（不支持自定义乱序素数映射或乘积分解），大于 `101` 的素数（如 `107`）解码时直接报错拒绝。",
        "编码统一转大写且解码不保留词间空格；使用素数作为符号标签不会带来任何现代密码学安全性，极易被频率分析破译。"
      ]
    },
    "en": {
      "what": "**Prime Substitution (`A=2..Z=101`)**: a fixed monoalphabetic numeric substitution mapping `A`–`Z` sequentially to the first `26` prime numbers (**OEIS `A000040`**: $p_1=2, p_2=3, \\dots, p_{26}=101$). It is unrelated to RSA cryptography or prime-product encoding (`d1-prime-mult`).",
      "tips": [
        "**Implementation divergence**: uses the fixed ascending 26-prime table only (no shuffled prime table or product factoring); any prime above `101` (such as `107`) is rejected on decode.",
        "Letters are uppercased and word spaces are not preserved on decode; using prime numbers as symbols adds no security against frequency analysis."
      ],
      "aka": [
        "prime substitution",
        "prime number cipher",
        "first 26 primes",
        "A=2 B=3 cipher",
        "Z=101 prime code",
        "OEIS A000040 cipher",
        "prime alphabet mapping",
        "substitution nombres premiers",
        "prime rank alphabet",
        "monoalphabetic prime code",
        "prime list cipher",
        "2 3 5 7 letter code"
      ]
    }
  },
  "d1-progressive-caesar": {
    "zh": {
      "what": "**递进移位密码（Progressive Shift / Trithemius 推广）**：将古罗马凯撒固定移位（苏埃托尼乌斯《十二凯撒传》记述）与德国修道院长 **Johannes Trithemius** 在《多表密写法》（*Polygraphia*，`1508` 年撰、`1518` 年出版）中提出的 `Tabula Recta` 逐位递进移位（`start=0, step=1`）推广至任意等差数列移位 $s_i = \\text{start} + i\\cdot\\text{step} \\pmod{26}$。",
      "tips": [
        "**功能口径差异**：经典「移位密码」（*Chiffre par Décalage*）指固定步长替换，而本算子默认执行逐字母线性递进移位（`step=1, start=0` 即标准 Trithemius 密码）；若需普通固定移位请设 `step=0`（并将位移填在 `start`）。",
        "空格与标点原样保留且不推进字母计数器 $i$；当 $\\gcd(\\text{step}, 26) = 1$ 时移位序列周期为 `26`，等价于 26 位等差密钥的维吉尼亚密码；输出统一大写，不保留原大小写。"
      ],
      "aka": [
        "递进移位密码",
        "等差凯撒移位",
        "Trithemius 递进密码",
        "特里特米乌斯移位",
        "递增凯撒密码",
        "线性多表移位",
        "渐进移位密码",
        "Progressive Caesar shift",
        "Chiffre par décalages",
        "Trithemius progressive cipher",
        "Arithmetic shift cipher"
      ]
    },
    "en": {
      "what": "**Progressive Shift Cipher**: generalizes the fixed Caesar shift (recorded by Suetonius) and **Johannes Trithemius's** *tabula recta* progressive shift (*Polygraphia*, written `1508`, published `1518`, corresponding to `start=0, step=1`) into an arbitrary arithmetic progression $s_i = \\text{start} + i\\cdot\\text{step} \\pmod{26}$.",
      "tips": [
        "**Scope divergence**: whereas a generic shift cipher (*Chiffre par Décalage*) uses a constant shift, this operator defaults to per-letter progressive shifting (`step=1, start=0`, classical Trithemius); set `step=0` with `start` as the shift to obtain a fixed Caesar shift.",
        "Non-letters pass through without advancing letter index $i$, and output is uppercased. When $\\gcd(\\text{step}, 26) = 1$, the cipher has period `26` (equivalent to a 26-letter arithmetic Vigenère key)."
      ],
      "aka": [
        "Progressive shift cipher",
        "Progressive Caesar cipher",
        "Chiffre par décalages",
        "Trithemius cipher",
        "Tabula recta progressive shift",
        "Arithmetic Caesar",
        "Incremental shift cipher",
        "Linear polyalphabetic cipher",
        "Stepping Caesar shift",
        "Gradual shift cipher",
        "Polygraphia 1518 shift"
      ]
    }
  },
  "d1-rank-anchor": {
    "zh": {
      "what": "**锚定字母秩密码族（D3 / K7 / K6 / Indienne）**：流行于法语童子军与户外解谜（*codes scouts*）的 A1Z26 移位锚定变体族，名称均源自法语谐音双关：**D3**（*Détroit* 谐音 *D-trois*，锚定 `D=3`）、**K7**（*Cassette* 谐音 *K-sept*，`K=7`）、**K6**（*Cassis* 谐音 *K-six*，`K=6`）与 **Indienne**（*1 dit N* 谐音 *un-dit-N*，`N=1`），并非古代民族密码。",
      "tips": [
        "本工具要求 `value` 为 `1`–`26` 整数，支持循环 `1`–`26`（`cyclic`/`reverse`）与不取模可出现 `0` 或负数的有符号编号（`zero`/`reverseZero`）。",
        "输入统一转大写、空白被归并，解码不恢复原词间空格；若原文混有纯数字，解码时可能与编码后的秩数字冲突。"
      ]
    },
    "en": {
      "what": "**Anchored Letter-Rank Cipher Family (`D3` / `K7` / `K6` / `Indienne`)**: a French scouting (*codes scouts*) and puzzle family of shifted A1Z26 codes named after French phonetic puns—**D3** (*Détroit* = *D-trois*, `D=3`), **K7** (*Cassette* = *K-sept*, `K=7`), **K6** (*Cassis* = *K-six*, `K=6`), and **Indienne** (*1 dit N* = *un-dit-N*, `N=1`)—rather than ancient ethnic ciphers.",
      "tips": [
        "`value` accepts integers `1`–`26`; `cyclic`/`reverse` wrap within `1`–`26`, whereas `zero`/`reverseZero` emit unwrapped signed integers (which may include `0` or negatives).",
        "Text is uppercased, whitespace is normalized, and decoding does not recover word spaces; literal digits in plaintext can collide with encoded ranks."
      ],
      "aka": [
        "D3 code",
        "Detroit D3 cipher",
        "K7 code",
        "Cassette K7 cipher",
        "K6 code",
        "Cassis K6 cipher",
        "Indienne code",
        "1ditN cipher",
        "anchored A1Z26",
        "shifted letter rank",
        "French scout rank codes",
        "A1Z26 anchor cipher"
      ]
    }
  },
  "d1-scream": {
    "zh": {
      "what": "**Scream 尖叫码（Scream Cipher）**：由漫画家 **Randall Munroe** 于 `2025` 年 `2` 月 `21` 日在 **xkcd #3054** 发布的趣味单表替换字母表，将 `A`–`Z` 全部映射为带不同 Unicode 组合附加符（变音符）的大写 `A`，视觉上形如一串尖叫 `Aaaa...`，不含密钥亦与音频无关。",
      "tips": [
        "**实现差异声明**：编码会透传空格与标点，但当前解码端仅接受表内 `26` 种带变音符的 `A`（遇到空格或标点会直接报错），请仅输入纯尖叫字母串进行解码。",
        "去除变音符会彻底丢失信息，且不同字体下相似字形不代表 Unicode 码位相同；原作出处：[xkcd #3054](https://xkcd.com/3054/)。"
      ]
    },
    "en": {
      "what": "**Scream Cipher**: a novelty monoalphabetic substitution created by **Randall Munroe** in **xkcd #3054** (`February 21, 2025`), mapping every letter `A`–`Z` to uppercase `A` bearing a distinct Unicode diacritic so the ciphertext looks like a written scream. It is unkeyed and unrelated to audio.",
      "tips": [
        "**Implementation divergence**: encoding passes spaces and punctuation through, whereas decoding strictly rejects any character outside the 26-entry Scream table (including spaces)—decode pure Scream letter runs only.",
        "Stripping diacritics destroys the message, and visually similar glyphs may have different Unicode code points; original comic: [xkcd #3054](https://xkcd.com/3054/)."
      ],
      "aka": [
        "Scream Cipher",
        "xkcd 3054",
        "xkcd Scream Cipher",
        "Randall Munroe Scream",
        "diacritic A alphabet",
        "combining-mark cipher",
        "NFD scream decoding",
        "code a cris",
        "all-A substitution",
        "accented A cipher",
        "A variants substitution",
        "Unicode diacritic cipher"
      ]
    }
  },
  "d1-swagman": {
    "zh": {
      "what": "**Swagman 密码**：由**美国密码协会（ACA）**在《*The Cryptogram*》经典密码体系中推广的周期换位密码（得名于澳大利亚流浪汉 *swagman*），利用 $N \\times N$ 拉丁方阵（每行每列均为 `1..N` 的排列）周期性控制每列的行读取顺序。",
      "tips": [
        "**实现差异声明**：尽管错误提示写 `2..12`，因网格解析按单数字 `1..9` 逐字符切分，实际仅支持 $2 \\le N \\le 9$ 阶拉丁方阵；此外编码仅去除空白而**保留标点与数字**（与 ACA 纯字母惯例略有不同）。",
        "若原始明文尾部恰好带有与 `pad` 相同的字母（默认 `X`），开启 `strip=true` 会一并剥除；需要精确保留尾部字符时请关闭 `strip`。"
      ],
      "aka": [
        "Swagman 密码",
        "拉丁方阵换位",
        "斯瓦格曼换位密码",
        "流浪汉换位密码",
        "周期列行序换位",
        "ACA 拉丁方阵密码",
        "Swagman cipher",
        "Swagman transposition",
        "Latin square cipher",
        "Chiffre Swagman",
        "Row-permutation transposition"
      ]
    },
    "en": {
      "what": "**Swagman Cipher**: a periodic transposition cipher popularized by the **American Cryptogram Association (ACA)** in *The Cryptogram* (named after the Australian itinerant *swagman*), using an $N \\times N$ Latin square to permute row readout order across each column.",
      "tips": [
        "**Implementation divergence**: single-digit parsing (`1..9`) restricts practical Latin-square keys to $2 \\le N \\le 9$ (even though the validator mentions `2..12`), and encoding strips whitespace while retaining punctuation/digits (unlike strict letter-only ACA format).",
        "Disable `strip` whenever genuine plaintext ends with the `pad` character (default `X`)."
      ],
      "aka": [
        "Swagman cipher",
        "Chiffre Swagman",
        "Latin square transposition",
        "Periodic column permutation",
        "Row-order transposition",
        "ACA Swagman",
        "Latin square key cipher",
        "Swagman transposition",
        "Periodic row transposition",
        "N-by-N Latin cipher",
        "The Cryptogram Swagman"
      ]
    }
  },
  "d1-tomtom": {
    "zh": {
      "what": "**A-Tom-Tom 斜杠码**：署名 **Hayden**、收录于 **Simon Ager 的 Omniglot** 人工文字档案馆的 `A`–`Z` 正反斜杠（`/` 与 `\\`）替换字母表。并无可靠文献证明其源自历史部族鼓语或军用通信标准，也与导航品牌 TomTom 无关。",
      "tips": [
        "**实现差异声明**：编码表不满足前缀码性质（如 `//` 既可是 `B` 也可是 `AA`）；无空格解码时本工具仅做最长匹配贪心输出单一结果（不枚举多义候选），且未提供正反斜杠互换开关。",
        "为避免歧义，传输密文时请务必保留字母间的空格分隔；固定字母表不含秘密密钥。"
      ]
    },
    "en": {
      "what": "**A-Tom-Tom Code**: a constructed `A`–`Z` slash/backslash (`/` and `\\`) alphabet attributed to **Hayden** and catalogued on **Simon Ager's Omniglot** archive. No evidence establishes an ancient tribal drum language or formal telegraphic standard, and it is unrelated to the TomTom navigation brand.",
      "tips": [
        "**Implementation divergence**: the variable-length code is not prefix-free (e.g., `//` can mean `B` or `AA`); without spaces, this decoder returns only one greedy longest-match result (rather than enumerating candidates) and omits the slash/backslash swap variant.",
        "Preserve space separators between letter tokens whenever unambiguous round-trip decoding is required; the fixed table has no secret key."
      ],
      "aka": [
        "A-Tom-Tom",
        "Tom-Tom code",
        "TomTom cipher",
        "Hayden alphabet",
        "slash backslash alphabet",
        "slash cipher",
        "Omniglot Tom-Tom",
        "code Tom-Tom",
        "variable-length slash code",
        "Tom-Tom token boundaries",
        "Tom-Tom greedy ambiguity",
        "Hayden slash code"
      ]
    }
  },
  "d1-unicode-shift": {
    "zh": {
      "what": "**Unicode 码位移位（Unicode Shift）**：将凯撒移位推广至 **Unicode 标准 / ISO/IEC 10646** 全 `17` 平面码位空间（`U+0000`–`U+10FFFF`，`1996` 年 Unicode `2.0` 确立），对每个字符的码位直接加减整数偏移量，可将拉丁文字移入亚美尼亚文、西里尔文或绘文字等区块以改变视觉外观。",
      "tips": [
        "**边界与实现差异**：本工具采用**不回绕**线性平移（越出 `0..0x10FFFF` 直接报错），且底层 `String.fromCodePoint` 不拦截落在 UTF-16 代理区（`U+D800`–`U+DFFF`）的非法标量值——移位命中代理区或私有区会导致复制/UTF-8 传输损坏。",
        "若 ASCII 英文密文集中落在某一外文字母区块（如 `U+0530` 亚美尼亚区），用密文码位均值减去 ASCII 均值（约 `100`）通常可快速反推 `shift`。"
      ],
      "aka": [
        "Unicode 码位移位",
        "码位偏移密码",
        "Unicode 凯撒",
        "统一码移位密码",
        "UTF 码点平移",
        "Unicode 区块偏移",
        "多平面码位加密",
        "Unicode shift cipher",
        "Code point shift",
        "Chiffre décalage Unicode",
        "ISO 10646 shift"
      ]
    },
    "en": {
      "what": "**Unicode Shift Cipher**: generalizes the Caesar shift across the 21-bit **Unicode Standard / ISO/IEC 10646** code space (`U+0000`–`U+10FFFF`, 17 planes standardized in Unicode `2.0`, `1996`), adding an integer offset to every code point to move text into distant script blocks.",
      "tips": [
        "**Boundary & surrogate caveat**: shifts do **not** wrap modulo `0x110000` (out-of-range values throw), and `String.fromCodePoint` does not block the UTF-16 surrogate range (`U+D800`–`U+DFFF`), which corrupts UTF-8 serialization and clipboard copy-paste.",
        "When ASCII plaintext clusters in a foreign block, estimating `cp(cipher) - cp('e')` quickly reveals the secret offset."
      ],
      "aka": [
        "Unicode shift cipher",
        "Code point shift",
        "Chiffre décalage Unicode",
        "Unicode Caesar",
        "UTF codepoint offset",
        "Script-block shift",
        "ISO 10646 code shift",
        "Unicode scalar offset",
        "Unicode rotation cipher",
        "Codepoint arithmetic cipher",
        "Unicode translation cipher"
      ]
    }
  },
  "d1-wolseley": {
    "zh": {
      "what": "**Wolseley 密码**：得名于维多利亚时代英国陆军元帅 **Garnet Wolseley** 爵士（`1833`–`1913`，第一代沃尔斯利子爵），是一种将关键词乱序字母表与首尾反转（Atbash 式对合）结合的经典可逆单表替换密码，原制删去 `J` 保留 `25` 字母以便排成 `5×5` 速查表。",
      "tips": [
        "因 $L - 1 - (L - 1 - i) = i$，Wolseley 是严格自逆对合密码（加解密完全相同）；**密码分析提示**：在奇数长度 `25` 字母版（`remove=J/V/W`）中，乱序表正中第 `13` 位（下标 `12`，例如 `key=SECRET` 时的 `K`）永远映射为自身（存在不动点）。",
        "标准 `remove=J` 会把明文中的 `J` 归并成 `I`（同理 `V->U`、`W->V`），解密无法自动区分归并前的原字母；如需 `26` 字母无损可逆请改选 `remove=none`。"
      ],
      "aka": [
        "Wolseley 密码",
        "沃尔斯利密码",
        "Wolseley 对合替换",
        "关键词镜像替换",
        "带密钥阿特巴什",
        "25 字母可逆替换",
        "Wolseley cipher",
        "Chiffre Wolseley",
        "Keyed Atbash involution",
        "Reciprocal keyed substitution",
        "Garnet Wolseley cipher"
      ]
    },
    "en": {
      "what": "**Wolseley Cipher**: named after Victorian British Field Marshal **Sir Garnet Wolseley** (`1833`–`1913`, 1st Viscount Wolseley), combining a deduplicated keyed alphabet (`25` letters omitting `J` in the original `5×5` table) with an Atbash-style end-to-end reciprocal involution.",
      "tips": [
        "Because $T[L - 1 - (L - 1 - i)] = T[i]$, encryption and decryption are identical. **Cryptanalytic note**: in 25-letter modes (`remove=J/V/W`), the middle letter at index `12` (e.g., `K` for `key=SECRET`) is always a fixed point encrypting to itself.",
        "With `remove=J`, `I` and `J` collapse to the same slot and cannot be distinguished on decode; select `remove=none` for a lossless 26-letter involution."
      ],
      "aka": [
        "Wolseley cipher",
        "Chiffre Wolseley",
        "Garnet Wolseley cipher",
        "Reciprocal keyed substitution",
        "Keyed Atbash",
        "Involution alphabet cipher",
        "Victorian military cipher",
        "Self-inverse keyed cipher",
        "25-letter reciprocal cipher",
        "Keyed reverse alphabet",
        "Wolseley 5x5 table"
      ]
    }
  },
  "d1-word-pattern": {
    "zh": {
      "what": "**单词模式 / 同构指纹（Word Pattern / Idiomorph）**：古典密码分析中由 **William F. Friedman** 与**美国密码协会（ACA，1930 年代）**系统化的单表替换破译工具，将单词按字母首次出现顺序编号为结构指纹（例如 `BOB -> 010`、`HELLO -> 01223`、`DCODE -> 01203`），用于在已知密文结构时从候选词表中筛选同模式单词。",
      "usage": "参数 `words` 为解码时使用的候选词表（逗号、分号或换行分隔）。`encode` 输入英文词输出 `0`-起结构指纹（如 `BOB DCODE -> 010 01203`）；`decode` 输入指纹串并在 `words` 中筛选同构词（例如 `010` 命中 `BOB, EVE`，而 `01234` 要求五字母互异故不匹配 `DCODE`）。\n\n```text\n编码: BOB DCODE -> 010 01203\n解码: 010 01234 (words=BOB,EVE,DCODE,HELLO)\n```",
      "tips": [
        "**实现差异声明**：本工具不内置大型英/法语词典，`decode` 仅在用户通过 `words` 参数传入的候选词表中匹配；且解码输出中的「无匹配」等提示标签固定为中文。",
        "当单词含超过 `10` 种不同字母时，编号会继续拼接两位数 `10, 11…`（无分隔符），长词可能出现多位数拼接歧义；模式匹配仅适用于单表替换密码，不适用于维吉尼亚等多表密码。"
      ],
      "aka": [
        "单词模式",
        "同构词指纹",
        "单表替换模式匹配",
        "去替换词模式",
        "重复字母模式",
        "密码模式词分析",
        "Word pattern",
        "Motif de Mot",
        "Isomorphic word pattern",
        "Idiomorph matcher",
        "Pattern word cryptanalysis"
      ]
    },
    "en": {
      "what": "**Word Pattern (Idiomorph / Isomorphic Pattern)**: a classical monoalphabetic cryptanalysis technique systematized by **William F. Friedman** and the **American Cryptogram Association (1930s)**, encoding each word's letter-repetition structure as a `0`-based signature (`BOB -> 010`, `HELLO -> 01223`, `DCODE -> 01203`) to filter matching candidates.",
      "tips": [
        "**Implementation divergence**: no built-in English/French dictionary is bundled—`decode` strictly searches the user-supplied `words` parameter (and emits Chinese status labels on unmatched patterns).",
        "Words with more than `10` distinct letters concatenate multi-digit indices (`10`, `11`, …) without delimiters; pattern matching applies only to monoalphabetic substitutions, not polyalphabetic ciphers."
      ],
      "aka": [
        "Word pattern",
        "Motif de Mot",
        "isomorphic pattern",
        "idiomorph cipher analysis",
        "pattern word matcher",
        "cipher word pattern",
        "letter pattern matcher",
        "monoalphabetic desubstitution",
        "desubstitution de mot",
        "Friedman isomorph",
        "ACA pattern words"
      ]
    }
  },
  "d2-angle": {
    "zh": {
      "what": "**角度单位换算器**：在源自古巴比伦六十进制天文传统的**角度制**（`deg`，$360^{\\circ}$）、由 **Roger Cotes**（`1714`）提出并由 **James Thomson**（`1873`）定名且纳入国际单位制的**弧度制**（`rad`）、法国公制改革（`1790` 年代）确立的**百分度/梯度**（`grad/gon`，直角 $=100$）与**整圆转数**（`turn`）之间同步换算，统一输出 `12` 位有效数字。",
      "tips": [
        "**实现差异声明**：本工具仅支持十进制实数 `deg` / `rad` / `grad` / `turn` 互转，不支持度分秒（DMS `° ′ ″`）格式与军用密位（`mil` / 毫弧度）解析。",
        "直角恒等式：$90^{\\circ} = \\frac{\\pi}{2}\\text{ rad} = 100\\text{ grad} = 0.25\\text{ turn}$；所有换算在 IEEE-754 双精度浮点下完成。"
      ],
      "aka": [
        "角度换算",
        "角度单位转换",
        "弧度制转角度",
        "角度转弧度",
        "百分度梯度",
        "转数换算",
        "圆周角单位",
        "angle unit converter",
        "degrees radians gradians",
        "deg rad grad turn",
        "gon angle conversion"
      ]
    },
    "en": {
      "what": "**Angle Unit Converter**: transforms planar angles across Babylonian sexagesimal **degrees** (`deg`, $360^{\\circ}$), SI **radians** (concept by **Roger Cotes**, `1714`; named by **James Thomson**, `1873`), French metric **gradians/gon** (`1790`s, right angle $= 100\\text{ grad}$), and full **turns** (`turn`), reporting all four equivalents to `12` significant digits.",
      "tips": [
        "**Implementation divergence**: accepts decimal `deg`, `rad`, `grad`, and `turn` values only; sexagesimal DMS (`° ′ ″`) and angular mils (`mrad`/NATO mil) are not supported.",
        "A right angle equals $90^{\\circ} = \\frac{\\pi}{2}\\text{ rad} = 100\\text{ grad} = 0.25\\text{ turn}$; calculations run in IEEE-754 double precision."
      ],
      "aka": [
        "angle converter",
        "angle unit conversion",
        "degree to radian",
        "radian to degree",
        "gradian gon converter",
        "turn revolution angle",
        "angular units",
        "rad deg grad",
        "planar angle units",
        "SI radian converter",
        "circle angle units"
      ]
    }
  },
  "d2-atomic": {
    "zh": {
      "what": "**化学元素周期表、电子排布与原子序数密码**：基于 **Dmitri Mendeleev**（`1869`）周期律、**Henry Moseley**（`1913`）原子序数定义、**Niels Bohr** / **Erwin Madelung**（`1936`）构造原理及 **IUPAC `2016`** 完整 `118` 号元素标准，支持元素互查、含 `20` 种实验基态特例校正的电子排布推算，以及元素符号串与原子序数序列的编码/解码。",
      "principle": "内置 `1`–`118` 号 IUPAC 元素符号与英文名表：`config` 按 Madelung 能量顺序 `1s..7p` 填充，并对实测 `20` 种 $d/f/p$ 轨道例外（`Cr, Cu, Nb, Mo, Ru, Rh, Pd, Ag, La, Ce, Gd, Pt, Au, Ac, Th, Pa, U, Np, Cm, Lr`；含 `2015` 年实验证实的 `Lr` `[Rn] 5f14 7s2 7p1`）逐项覆写后输出稀有气体原子实与最外层电子数；`encode` 对去空格字母串做「2 字母优先、再 1 字母」贪心分词并输出连字符分隔的原子序数。",
      "tips": [
        "**实现差异声明**：`config` 仅支持「元素→电子排布」单向查询（不支持由电子排布字符串反查元素）；`encode` 采用固定 2 字母优先贪心分词而非回溯枚举全部拆分（如遇到歧义串时可能因贪心选走两字母符号导致后续无法匹配而报错）。",
        "在 CTF 脑洞题中，形如 `56-27-7`（`BaCoN`）或 `1`–`118` 整数序列常对应原子序数密码，可用 `decode` 快速还原元素符号拼词。"
      ],
      "aka": [
        "元素周期表查询",
        "电子排布",
        "基态电子构型",
        "原子序数密码",
        "元素符号替换",
        "门捷列夫周期表密码",
        "Aufbau 构造原理",
        "periodic table cipher",
        "electron configuration",
        "atomic number substitution",
        "Madelung rule"
      ]
    },
    "en": {
      "what": "**Periodic Table, Electron Configuration & Atomic Number Cipher**: grounded in **Dmitri Mendeleev's** periodic law (`1869`), **Henry Moseley's** atomic number $Z$ (`1913`), the **Bohr–Madelung** (`1936`) Aufbau rule, and the complete **IUPAC `2016`** 118-element table. Supports element lookups, ground-state electron configurations with `20` experimental exceptions, and element-symbol ↔ atomic-number coding.",
      "principle": "`config` fills subshells in Madelung order `1s..7p` and overrides `20` experimentally established exceptions (`Z = 24, 29, 41, 42, 44, 45, 46, 47, 57, 58, 64, 78, 79, 89, 90, 91, 92, 93, 96, 103`, including Lawrencium `[Rn] 5f14 7s2 7p1`), then extracts the noble-gas core and outermost shell count. `encode` performs greedy 2-letter-first symbol matching into hyphenated atomic numbers.",
      "tips": [
        "**Implementation divergence**: `config` is forward-only (element to configuration, no reverse lookup from orbital strings); `encode` uses non-backtracking greedy 2-char-first matching, which may fail on strings whose valid element spelling requires a 1-letter split instead of a 2-letter prefix.",
        "In CTF challenges, sequences of integers in `1..118` or mixed-case spellings like `BaCoN` often represent atomic-number substitution."
      ],
      "aka": [
        "periodic table lookup",
        "electron configuration",
        "Aufbau exceptions",
        "Madelung rule",
        "atomic number cipher",
        "element symbol encode",
        "chemistry cipher",
        "Mendeleev periodic cipher",
        "IUPAC 118 elements",
        "orbital filling calculator",
        "atomic number substitution"
      ]
    }
  },
  "d2-baseconv": {
    "zh": {
      "what": "**任意进制与补码转换器**：涵盖位置制进位法（**Leibniz** 于 `1703` 年系统阐述二进制）、**Vittorio Grünwald**（`1885`）提出的负进制（如负二进制）、**John von Neumann**（`1945`，《EDVAC 报告草案》）定型的定宽二进制补码，以及 `2009` 年比特币推广的 Base58 字母表，支持正进制 `2..62`、负进制 `-2..-36` 与定宽补码的 `BigInt` 精确互转。",
      "tips": [
        "**实现差异与边界声明**：① `base=26` 采用零起 `A=0..Z=25`（非 Excel 式双射 `A=1..Z=26`），且输入十进制 `0` 时因特判分支会输出 `0` 而非 `A`；② `base=37` 第 37 符号固定为下划线 `_`（不接受空格）；③ `base=58` 为纯大整数基数转换，不等同保留前导零字节 `1` 的 Base58Check；④ `complement` 按 $\\bmod 2^w$ 直接截断，不报错拦截超出 $[-2^{w-1}, 2^{w-1}-1]$ 的越界输入。",
        "负进制反向解析（`mode=from` 且 `base < 0`）不接受前置负号；正进制 `base > 36`（除 `37` 外）严格区分大小写（小写 `a..z` 表示 `36..61`）。"
      ],
      "aka": [
        "任意进制转换",
        "Base62 转换",
        "Base58 整数",
        "Base26 进制",
        "Base37 进制",
        "负进制转换",
        "负二进制",
        "二进制补码",
        "base converter",
        "negabinary converter",
        "two's complement"
      ]
    },
    "en": {
      "what": "**Arbitrary Base & Complement Converter**: unites positional radix systems (**Gottfried Wilhelm Leibniz**, `1703` binary), negative-radix arithmetic (**Vittorio Grünwald**, `1885`), fixed-width two's complement (**John von Neumann**, `1945` EDVAC report), and the Bitcoin Base58 alphabet (**Satoshi Nakamoto**, `2009`), converting `BigInt` values across bases `2..62`, `-2..-36`, and `w`-bit two's complement.",
      "tips": [
        "**Implementation divergences**: (1) `base=26` uses 0-based `A=0..Z=25` (not bijective `A=1..Z=26`), and `n=0` returns `\"0\"` rather than `\"A\"`; (2) `base=37` fixes `_` (not space) as digit `36`; (3) `base=58` is pure integer radix conversion rather than byte-oriented Base58Check; (4) `complement` wraps modulo $2^w$ without throwing on out-of-range signed inputs.",
        "Negative-base decoding rejects leading `-`; positive bases `> 36` (except `37`) are case-sensitive (`a..z` = `36..61`)."
      ],
      "aka": [
        "base converter",
        "arbitrary radix converter",
        "Base62 converter",
        "Base58 integer",
        "Base26 hexavigesimal",
        "Base37 alphanumeric",
        "negative radix",
        "negabinary base -2",
        "two's complement",
        "binary octal hex converter",
        "arbitrary radix BigInt"
      ]
    }
  },
  "d2-bignum": {
    "zh": {
      "what": "**大整数精确运算工具**：基于 **ECMAScript 2020**（ECMA-262 第 11 版）原生 `BigInt`、古希腊**欧几里得**（《几何原本》第七卷，约公元前 `300` 年）除法与辗转相除法及二进制平方求幂（Pingala 约公元前 `200` 年），执行任意精度加减乘除、商余、非负取模、幂运算及最大公约数/最小公倍数计算。",
      "tips": [
        "**实现差异声明**：当被除数 $a < 0$ 时，`div`/`euclid` 遵循 JS 向零截断语义（如 `-7 ÷ 5` 得商 `-1` 余 `-2`，而非数论标准欧几里得除法要求的非负余数 $0 \\le r < |b|$）；若需标准非负最小剩余，请使用 `mod` 模式（`-7 mod 5 = 3`）。",
        "`div` 附带的 `20` 位小数采用 `BigInt` 截断而非四舍五入；`pow` 仅接受非负整数指数，并在超 `20M` 字符预算前显式拒收。"
      ],
      "aka": [
        "大整数计算",
        "大数四则运算",
        "BigInt 四则运算",
        "任意精度整数",
        "大数幂与取模",
        "欧几里得除法",
        "大数 GCD LCM",
        "arbitrary precision integer",
        "BigInt calculator",
        "Euclidean division",
        "big integer modulo"
      ]
    },
    "en": {
      "what": "**Arbitrary-Precision Integer Arithmetic**: combines **ECMAScript 2020** native `BigInt`, **Euclidean** division and GCD (*Elements* Book VII, c. `300` BCE), and binary exponentiation (*Pingala*, c. `200` BCE) for exact addition, subtraction, multiplication, division (quotient, remainder, and 20-digit decimal truncation), non-negative modulo, exponentiation, and `gcd`/`lcm`.",
      "tips": [
        "**Implementation divergence**: for negative dividends $a < 0$, `div`/`euclid` follow JS truncation toward zero (`-7 = 5*(-1) + (-2)`) rather than mathematical Euclidean division ($0 \\le r < |b|$); use `mod` for the canonical non-negative residue (`-7 mod 5 = 3`).",
        "`div`'s 20-decimal-place preview truncates rather than rounds; `pow` requires a non-negative integer exponent and checks the 20M-character output budget before squaring."
      ],
      "aka": [
        "BigInt calculator",
        "arbitrary precision arithmetic",
        "big integer calculator",
        "big integer modulo",
        "Euclidean division",
        "big GCD LCM",
        "binary exponentiation",
        "large number multiplication",
        "exact integer division",
        "unbounded integer ops",
        "ECMAScript BigInt math"
      ]
    }
  },
  "d2-biology": {
    "zh": {
      "what": "**遗传密码子翻译与 Conway 生命游戏**：集成两大经典生物与计算模型——其一为 **Nirenberg、Khorana 与 Holley** 于 `1961`–`1966` 年破译（获 `1968` 年诺贝尔生理学或医学奖）的标准 `64` 三联体遗传密码子表（DNA/RNA ↔ 单字母氨基酸）；其二为英国数学家 **John Horton Conway** 设计并由 **Martin Gardner** 于 `1970` 年 `10` 月在《科学美国人》发表的 `B3/S23` 生命游戏细胞自动机。",
      "tips": [
        "**实现差异声明**：① `codon`/`translate` 从第 `0` 碱基起按固定步长 `3` 翻译整条序列（自动丢弃末尾不足 `3` 碱基的残余，遇到终止密码子 `*` 会继续翻译而不截断 ORF）；② `reverse` 对简并氨基酸仅按表首输出单一代表 RNA 密码子；③ `life` 固定执行 `B3/S23` 规则且采用**硬边界**（网格边缘外视为死细胞，不支持周期环绕或自定义 B/S 规则）。",
        "CTF 生物隐写与 DNA 密码题常把单字母英文明文伪装成氨基酸序列再反译为三联体核酸序列（注意字母 `B/J/O/U/X/Z` 在标准 `20` 种氨基酸表中无对应编码）。"
      ],
      "aka": [
        "遗传密码子翻译",
        "DNA 密码子解码",
        "RNA 氨基酸翻译",
        "逆向密码子编码",
        "标准遗传密码表",
        "Conway 生命游戏",
        "康威生命游戏",
        "B3/S23 细胞自动机",
        "codon translation",
        "genetic code cipher",
        "Conway Game of Life"
      ]
    },
    "en": {
      "what": "**Genetic Code Translator & Conway's Game of Life**: pairs the standard 64-codon genetic code deciphered by **Marshall Nirenberg**, **Har Gobind Khorana**, and **Robert Holley** (`1961`–`1966`; `1968` Nobel Prize) with **John Horton Conway's** `B3/S23` cellular automaton popularized by **Martin Gardner** in *Scientific American* (October `1970`).",
      "tips": [
        "**Implementation divergences**: (1) `codon`/`translate` decodes frame 0 straight through (`T -> U`, dropping `<3` trailing bases and continuing past `*` stop codons without ORF clipping); (2) `reverse` emits only the first synonymous RNA codon per residue; (3) `life` runs fixed `B3/S23` on a strictly bounded non-toroidal grid (no wraparound or custom B/S rules).",
        "Standard 20 amino-acid single-letter codes omit `B, J, O, U, X, Z`, which is a useful clue when solving DNA/protein CTF puzzles."
      ],
      "aka": [
        "genetic code translator",
        "DNA RNA codon",
        "mRNA amino acid",
        "reverse translation",
        "triplet codon table",
        "Conway Game of Life",
        "John Conway 1970",
        "amino acid cipher",
        "B3/S23 cellular automaton",
        "DNA steganography decoder",
        "bioinformatics codon"
      ]
    }
  },
  "d2-boolean": {
    "zh": {
      "what": "**布尔代数与逻辑化简套件**：源自 **George Boole**（`1847`/`1854`《思维规律》）创立的布尔代数、**Maurice Karnaugh**（`1953`，结合 **Frank Gray** 反射格雷码）提出的卡诺图，以及 **Willard V. Quine**（`1952`）与 **Edward J. McCluskey**（`1956`）的逻辑化简法，支持表达式求值、真值表、最小项/最大项、对偶式、卡诺图与 SOP 化简。",
      "tips": [
        "**实现差异声明**：① `dual` 仅对源码字符串做 `&`/`|` 与 `0`/`1` 字符互换，**不**自动补充括号维护优先级（例如 `A&B|C` 互换后得 `A|B&C` 而非 `(A|B)&C`，建议先显式加全括号），亦不将异或 `^` 转为同或；② `simplify` 输出固定将按字母排序后的第 $1,2,\\dots$ 个变量重命名为 `A, B, C...`（如输入 `X&Y|!Z` 会输出 `!C | AB`），且蕴含项覆盖采用贪心近似（非 Petrick 严格全局最小覆盖）。",
        "变量识别为单个英文字母（自动转大写，支持隐式相邻与运算如 `AB`）；真值表行数按 $2^n$ 增长，逻辑化简建议 $n \\le 8$。"
      ],
      "aka": [
        "布尔代数",
        "真值表生成",
        "卡诺图",
        "Quine-McCluskey 化简",
        "逻辑表达式化简",
        "最小项最大项",
        "布尔对偶式",
        "格雷码卡诺图",
        "Boolean algebra",
        "Karnaugh map",
        "logic simplifier"
      ]
    },
    "en": {
      "what": "**Boolean Algebra Suite**: rooted in **George Boole's** algebra of logic (`1847`/`1854`), **Maurice Karnaugh's** map (`1953`, indexed by **Frank Gray's** reflected binary code), and **Quine–McCluskey** minimization (`1952`/`1956`). Evaluates `& | ! ^` expressions, builds truth tables, minterms/maxterms, duals, Gray-coded Karnaugh maps, and SOP simplifications.",
      "tips": [
        "**Implementation divergences**: (1) `dual` performs literal character swapping (`& <-> |`, `0 <-> 1`) without inserting parentheses to preserve precedence (`A&B|C` becomes `A|B&C` instead of `(A|B)&C`—fully parenthesize first) and leaves `^` (XOR) unchanged; (2) `simplify` always relabels sorted input variables as canonical `A, B, C, ...` (e.g., `X&Y|!Z` prints `!C | AB`) and selects prime implicants greedily rather than via Petrick's exact method.",
        "Variables are single uppercase letters (adjacent letters imply `&`); keep $n \\le 8$ for fast truth-table and minimization runs."
      ],
      "aka": [
        "Boolean algebra",
        "truth table generator",
        "Karnaugh map",
        "K-map Gray code",
        "Quine-McCluskey",
        "minterms maxterms",
        "Boolean dual",
        "logic minimizer",
        "SOP DNF CNF",
        "switching function simplifier",
        "George Boole logic"
      ]
    }
  },
  "d2-color": {
    "zh": {
      "what": "**光物理量与数字颜色编码换算器**：依据 **Max Planck**（`1900`）与 **Albert Einstein**（`1905`）的光子能量关系 $E = h\\nu = hc/\\lambda$、**2019 年国际单位制（第 26 届 CGPM）**精确物理常数以及 **IEC 61966-2-1**（`1999`）24 位 sRGB 表示法，完成波长（nm）、频率（THz）、光子能量（eV / J）三向互转及 `#RRGGBB` / `(R,G,B)` / 24 位整数编码转换。",
      "tips": [
        "**实现差异声明**：本工具将精确物理光学换算（$\\lambda \\leftrightarrow \\nu \\leftrightarrow E$）与数字颜色打包（Hex/RGB/24 位整数）严格分离，**不**做「波长/频率/eV → 近似可见光 RGB 色块」的主观色度拟合；此外 `rgb2int` 不校验通道超过 `255` 的越界值，请确保输入合法 `0..255` 分量。",
        "人眼可见光谱约在 $380\\text{--}750\\text{ nm}$（约 $400\\text{--}789\\text{ THz}$、$1.65\\text{--}3.26\\text{ eV}$）；24 位大端整数打包常用于图像隐写与配置文件解析。"
      ],
      "aka": [
        "波长频率光子能量",
        "光子能量换算",
        "光波波长转频率",
        "RGB 转 Hex",
        "Hex 转 RGB",
        "24 位颜色整数",
        "sRGB 整数打包",
        "photon energy calculator",
        "wavelength frequency eV",
        "RGB hex int converter",
        "Planck Einstein optics"
      ]
    },
    "en": {
      "what": "**Photon Optics & Color Code Converter**: applies the **Planck–Einstein** relation $E = h\\nu = hc/\\lambda$ (`1900`/`1905`) with exact **2019 SI** constants (26th CGPM) for wavelength (`nm`), frequency (`THz`), and photon energy (`eV`/`J`), alongside **IEC 61966-2-1** (`1999`) 24-bit `#RRGGBB` / `(R,G,B)` / integer conversions.",
      "tips": [
        "**Implementation divergence**: physical optics conversions (`wavelength`/`frequency`/`energy`) stay purely quantitative without attempting subjective spectral-to-RGB color approximation; `int2rgb` enforces `[0, 16777215]`, whereas `rgb2int` bit-shifts raw numbers without checking `> 255`.",
        "Visible light spans roughly $380\\text{--}750\\text{ nm}$ ($1.65\\text{--}3.26\\text{ eV}$)."
      ],
      "aka": [
        "wavelength to eV",
        "photon energy frequency",
        "wavelength to THz",
        "hex to RGB",
        "RGB to hex",
        "24-bit color integer",
        "color to number",
        "optics color converter",
        "Planck Einstein relation",
        "SI 2019 photon constants",
        "sRGB integer packing"
      ]
    }
  },
  "d2-combinations": {
    "zh": {
      "what": "**组合、重复组合、笛卡尔积与整数分拆套件**：涵盖杨辉（`1261`）与 **Blaise Pascal**（`1654`《算术三角形论》）确立的二项式系数 $C(n,k)$、**D. H. Lehmer**（`1964`）组合数系统字典序秩与反秩、**René Descartes**（`1637`）笛卡尔积，以及 **Leonhard Euler**（`1748`）与 **Hardy–Ramanujan**（`1918`）研究的整数分拆列举。",
      "tips": [
        "**实现差异与边界声明**：① `cartesian` 仅支持两个字符串 `a`、`b` 按**单字符**逐对做二元笛卡尔积（不支持多字符选项或三组以上多重选择）；② `rank` 要求传入 `1..n` 的严格递增编号（超过 `9` 时用逗号/空格分隔），未严格递增或重复不会报错拦截；③ `unrank` 未校验 `value <= C(n,k)`，超界将输出残缺子集。",
        "组合秩从 **1** 起（`{1,2}` 秩为 `1`）；若只需统计大整数分拆个数 $p(n)$ 而不展开方案列表，可使用专用的整数分拆计数算子。"
      ],
      "aka": [
        "组合枚举",
        "组合数计算",
        "二项式系数",
        "重复组合",
        "组合字典序秩",
        "组合反秩",
        "笛卡尔积",
        "整数分拆列表",
        "combinations unrank",
        "binomial coefficient",
        "Cartesian product"
      ]
    },
    "en": {
      "what": "**Combinations, Cartesian Product & Partitions**: covers binomial coefficients (**Yang Hui**, `1261`; **Blaise Pascal**, `1654`), lexicographic combination ranking (**D. H. Lehmer**, `1964`), multiset combinations, **Descartes'** Cartesian product (`1637`), and integer partitions (**Leonhard Euler**, `1748`; **Hardy–Ramanujan**, `1918`).",
      "tips": [
        "**Implementation divergences**: (1) `cartesian` splits exactly two strings `a` and `b` character-by-character (no multi-char word options or $\\ge 3$-way choice lists); (2) `rank` expects strictly ascending 1-based indices in `1..n` (space/comma-separated for `n > 9`) and does not reject duplicates/unsorted input; (3) `unrank` does not throw when `value > C(n,k)`.",
        "Combination rank is 1-based (`{1,2}` has rank `1`); to compute $p(n)$ without listing every partition, use the dedicated partition-count operator."
      ],
      "aka": [
        "combinations calculator",
        "binomial coefficient nCr",
        "multiset combinations",
        "combinations with repetition",
        "combinatorial rank unrank",
        "Cartesian product",
        "integer partitions list",
        "k-subset enumerator",
        "Pascal binomial",
        "Euler integer partitions",
        "combinatorial number system"
      ]
    }
  },
  "d2-complex": {
    "zh": {
      "what": "**复数运算与极坐标工具**：基于 **Gerolamo Cardano**（`1545`）与 **Rafael Bombelli**（`1572`）引入的虚数概念、**Wessel–Argand–Gauss**（`1799`–`1831`）复平面几何表示以及 **Leonhard Euler**（`1748`）欧拉指数公式 $z = r e^{i\\theta}$，支持复数四则、非负整数次幂、模长、主值辐角、共轭及极坐标/指数形式转换。",
      "tips": [
        "**输入格式与实现差异**：解析器仅接受虚数单位 `i` 置于末尾的代数写法（如 `3+4i`、`1-i`、`-5i`、`7`），**不支持**法语常见 `a+ib`、工程记号 `j` 或直接输入极坐标 $r e^{i\\theta}$；`pow` 仅支持非负整数次幂且幅度不可超过 IEEE-754 双精度上限 $10^{308}$。",
        "辐角 $\\arg(z)$ 固定返回主值区间 $(-\\pi, \\pi]$（对应 $(-180^{\\circ}, 180^{\\circ}]$），模长采用 `Math.hypot` 防止中间平方溢出。"
      ],
      "aka": [
        "复数运算",
        "复数四则计算",
        "复数极坐标",
        "复数模与辐角",
        "复数共轭",
        "欧拉指数形式",
        "阿甘平面",
        "complex arithmetic",
        "complex polar form",
        "De Moivre power",
        "Argand plane"
      ]
    },
    "en": {
      "what": "**Complex Arithmetic & Polar Form**: rooted in **Cardano** (`1545`) and **Bombelli** (`1572`), the **Wessel–Argand–Gauss** complex plane (`1799`–`1831`), and **Leonhard Euler's** exponential identity $z = r e^{i\\theta}$ (`1748`). Computes `add`, `sub`, `mul`, `div`, non-negative integer `pow`, modulus, principal `argument`, `conjugate`, and `polar` form.",
      "tips": [
        "**Input & scope limits**: expects rectangular `a+bi` with trailing `i` (`3+4i`, `1-i`, `-5i`, `7`); does not parse `a+ib`, engineering `j`, or polar inputs, and `pow` only accepts non-negative integers within IEEE-754 finite range ($\\le 10^{308}$).",
        "Principal argument $\\theta$ is returned in $(-\\pi, \\pi]$ radians and $(-180^{\\circ}, 180^{\\circ}]$."
      ],
      "aka": [
        "complex numbers",
        "complex arithmetic",
        "polar coordinates",
        "complex modulus",
        "complex argument",
        "Euler exponential form",
        "complex conjugate",
        "Argand plane arithmetic",
        "De Moivre power",
        "affixe complex number",
        "imaginary number calculator"
      ]
    }
  },
  "d2-constants": {
    "zh": {
      "what": "**数学常数高精度展开与检索器**：基于纯 `BigInt` 定点大数算术计算四大核心常数——使用 **John Machin** 公式（`1706`）计算圆周率 $\\pi$ 与 $\\tau = 2\\pi$（Michael Hartl `2010` 推广）、使用 **Jacob Bernoulli**（`1683`）与 **Leonhard Euler**（`1748`）倒数阶乘级数计算自然常数 $e$、使用整数平方根计算欧几里得（约公元前 `300` 年）黄金比例 $\\varphi = \\frac{1+\\sqrt{5}}{2}$，并支持在 $\\pi$ 数字串中检索子串。",
      "tips": [
        "**索引口径与范围差异声明**：① `search` 模式**仅在 $\\pi$ 中检索**（至少前 `5000` 位，若 `digits > 5000` 则取 `digits` 位），不支持在 $e, \\tau, \\varphi$ 中检索；② 底层先去掉小数点形成字符串 `\"31415926535...\"` 再调用 `indexOf`——因此首位整数 `3` 为索引 `0`、小数点后第 1 位 `1` 为索引 `1`、子串 `926535` 对应 `5`（即按「含首位 `3` 从 `0` 起」计，等价于不含 `3` 时从 `1` 起计，输出文中的「小数点后（0 起）」表述以此为准）。",
        "展开结果经 `10`–`20` 位保护位后直接截断（非四舍五入），故末位与四舍五入值至多差 `1`。"
      ],
      "aka": [
        "圆周率小数位",
        "圆周率检索",
        "Machin 公式",
        "自然常数 e",
        "欧拉数小数位",
        "黄金比例 φ",
        "Tau 常数 2π",
        "pi digits",
        "search digits of pi",
        "Euler number e",
        "golden ratio phi"
      ]
    },
    "en": {
      "what": "**High-Precision Constants & Digit Search**: computes arbitrary `BigInt` decimal expansions of $\\pi$ and $\\tau = 2\\pi$ (**John Machin's** formula, `1706`; $\\tau$ popularized by **Michael Hartl**, `2010`), $e$ (**Jacob Bernoulli**, `1683`; **Leonhard Euler**, `1748`), and the golden ratio $\\varphi = (1+\\sqrt{5})/2$ (**Euclid**, c. `300` BCE), plus substring search inside $\\pi$.",
      "tips": [
        "**Index & scope divergence**: (1) `search` scans **only $\\pi$** (at least 5,000 digits, or `digits` if larger)—not $e$, $\\tau$, or $\\varphi$; (2) internally it searches the dot-stripped string `\"31415926535...\"`, so integer digit `3` is index `0`, the first decimal digit `1` is index `1`, and `926535` reports `5` (0-based including `3`, equivalently 1-based after the decimal point).",
        "Results are truncated after removing 10–20 guard digits rather than rounded."
      ],
      "aka": [
        "digits of pi",
        "Machin formula",
        "Euler number e",
        "Napier constant e",
        "golden ratio phi",
        "tau constant 2pi",
        "pi digit search",
        "find substring in pi",
        "high precision constants",
        "BigInt pi calculator",
        "mathematical constants decimals"
      ]
    }
  },
  "d2-coords": {
    "zh": {
      "what": "**2D / 3D 坐标系变换器**：基于 **René Descartes**（《几何学》，`1637`）直角坐标、**Isaac Newton**（`1671`）极坐标与 **Clairaut / Euler** 建立的三维柱/球坐标体系，支持平面直角 ↔ 极坐标、三维直角 ↔ 柱坐标及三维直角 ↔ 球坐标双向数值转换。",
      "tips": [
        "**符号约定与实现差异**：本工具球坐标采用**数学界惯例**（$\\theta = \\operatorname{atan2}(y,x)$ 为方位角、$\\phi = \\arccos(z/r) \\in [0^{\\circ}, 180^{\\circ}]$ 为与 $+z$ 轴夹角/极角），与 **ISO 80000-2** 物理惯例（$\\theta$ 表极角、$\\varphi$ 表方位角）字母刚好互换；且反变换（`polar2cart`/`cyl2cart`/`sph2cart`）仅接受**角度制（度）**输入。",
        "柱坐标与球坐标之间不设直连模式，需经三维直角坐标中转一步；当 `x=y=z=0` 时球坐标极角按 `0°` 返回。"
      ],
      "aka": [
        "坐标变换",
        "2D 3D 坐标转换",
        "直角坐标转极坐标",
        "极坐标转换",
        "球坐标转换",
        "柱坐标转换",
        "笛卡尔坐标变换",
        "coordinate conversion",
        "polar spherical cylindrical",
        "Cartesian to spherical",
        "atan2 coords"
      ]
    },
    "en": {
      "what": "**2D/3D Coordinate Converter**: rooted in **René Descartes's** Cartesian system (*La Géométrie*, `1637`), **Isaac Newton's** polar coordinates (`1671`), and **Clairaut/Euler** 3D cylindrical and spherical systems. Converts Cartesian ↔ polar (`2D`), Cartesian ↔ cylindrical (`3D`), and Cartesian ↔ spherical (`3D`).",
      "tips": [
        "**Convention & scope disclosure**: spherical coordinates follow the **mathematics convention** ($\\theta$ = azimuth in $xy$-plane, $\\phi \\in [0^{\\circ}, 180^{\\circ}]$ = polar/zenith angle from $+z$), which swaps $\\theta$ and $\\varphi$ relative to **ISO 80000-2** physics notation. Inverse modes expect **degrees** only, and direct cylindrical ↔ spherical conversion requires passing through Cartesian.",
        "Forward cylindrical and spherical outputs print angles in degrees (only `cart2polar` prints both degrees and radians)."
      ],
      "aka": [
        "coordinate converter",
        "2D 3D coordinates",
        "Cartesian to polar",
        "polar coordinates",
        "spherical coordinates",
        "cylindrical coordinates",
        "Cartesian transform",
        "ISO 80000-2 spherical",
        "zenith azimuth converter",
        "3D geometry coordinates",
        "rectangular to polar"
      ]
    }
  },
  "d2-cryptarithm": {
    "zh": {
      "what": "**字母算术求解器（Cryptarithm / Alphametic）**：最著名的代表是英国谜题大师 **Henry Ernest Dudeney** 于 `1924` 年 `7` 月在《*The Strand Magazine*》发表的 `SEND + MORE = MONEY`；术语 *Cryptarithm* 由 **Simon Vatriquant** 于 `1931` 年在《*Sphinx*》创制，*Alphametic* 由 **J. A. H. Hunter** 于 `1955` 年提出。求解每个不同字母对应唯一数字 `0..9` 且首位非零的竖式加法等式。",
      "tips": [
        "**实现差异声明**：本工具仅支持**十进制纯加法**等式（`A+B+...=R`，至多 `10` 个不同字母），且找到**首个可行解**即停止返回（多解谜题不会列出全部解）；不支持减/乘/除法与非十进制底数（减法 `A-B=C` 可移项改写为 `B+C=A`）。",
        "采用从个位向高位逐列带进位回溯与模 `10` 剪枝（受 `2M` 节点预算保护），比盲目枚举 $10!$ 种排列快数个数量级。"
      ],
      "aka": [
        "字母算术",
        "字母算术求解器",
        "虫食算",
        "竖式字母谜",
        "文字加法谜题",
        "Cryptarithm",
        "Alphametic solver",
        "SEND+MORE=MONEY",
        "verbal arithmetic",
        "Dudeney puzzle",
        "cryptarithmetic"
      ]
    },
    "en": {
      "what": "**Cryptarithm / Alphametic Solver**: solves classic verbal-arithmetic puzzles popularized by **Henry Ernest Dudeney's** `SEND + MORE = MONEY` (*The Strand Magazine*, July `1924`; term *cryptarithm* coined by **Simon Vatriquant** in *Sphinx*, `1931`; *alphametic* by **J. A. H. Hunter**, `1955`), assigning distinct digits `0..9` to up to `10` letters with no leading zeros.",
      "tips": [
        "**Implementation divergences**: supports base-10 **addition-only** equations (`A+B+...=R`) and stops at the **first** valid solution found (multi-solution puzzles do not enumerate all answers, and `-`/`*`/`/` or non-decimal bases are unsupported; rewrite `A-B=C` as `B+C=A`).",
        "Right-to-left column backtracking with carry propagation solves 8–10 letter puzzles in milliseconds under the 2M-node budget."
      ],
      "aka": [
        "cryptarithm",
        "cryptarithm solver",
        "alphametic",
        "alphametic solver",
        "verbal arithmetic",
        "cryptarithmetic",
        "SEND+MORE=MONEY",
        "Dudeney arithmetic puzzle",
        "word addition puzzle",
        "letter arithmetic solver",
        "digit substitution cipher"
      ]
    }
  },
  "d2-dft": {
    "zh": {
      "what": "**离散傅里叶变换（DFT / IDFT）**：源于 **Alexis Clairaut**（`1754`）与 **Carl Friedrich Gauss**（`1805`）的离散三角插值思想及 **Joseph Fourier**（`1822`《热的解析理论》）的频谱分析理论，对有限长离散信号按定义计算 $O(n^2)$ 复数频谱 $X_k$ 及逆变换时域序列。",
      "tips": [
        "**功能口径差异声明**：不同于符号连续傅里叶积分变换 $\\int_{-\\infty}^{\\infty} f(t)e^{-i\\omega t}dt$，本算子执行的是**离散数值** $n$ 点 DFT/IDFT（采用前向系数 $1$、逆向系数 $1/n$ 的工程归一化约定）；`dft` 仅接受实数输入序列，`idft` 要求偶数个交错 `re, im` 数值且仅输出还原结果的实部。",
        "采用直接 $O(n^2)$ 求和而非 2 的幂基 FFT，因此支持任意长度（含素数长度）信号，并受 `steps` 与 `chars` 预算保护。"
      ],
      "aka": [
        "离散傅里叶变换",
        "傅里叶频谱分析",
        "DFT 频谱",
        "IDFT 逆变换",
        "频域幅值计算",
        "离散频谱变换",
        "信号频域分析",
        "discrete Fourier transform",
        "inverse DFT",
        "Fourier spectrum",
        "DFT IDFT calculator"
      ]
    },
    "en": {
      "what": "**Discrete Fourier Transform (DFT / IDFT)**: grounded in discrete trigonometric interpolation (**Clairaut**, `1754`; **Gauss**, `1805`) and **Joseph Fourier's** spectral analysis (*Théorie analytique de la chaleur*, `1822`). Evaluates the direct $O(n^2)$ $n$-point complex DFT of real sequences and reconstructs real time-domain samples via IDFT.",
      "tips": [
        "**Scope divergence**: unlike a continuous symbolic Fourier integral $\\int_{-\\infty}^{\\infty} f(t)e^{-i\\omega t}dt$, this tool computes the **discrete numerical** $n$-point DFT/IDFT using $(1, 1/n)$ normalization. `dft` takes real-only time samples, and `idft` requires interleaved `re0,im0,...` pairs while printing only the reconstructed real part.",
        "Because it sums the definition directly in $O(n^2)$, any sequence length $n$ (including primes) works up to step and output budgets."
      ],
      "aka": [
        "discrete Fourier transform",
        "DFT calculator",
        "DFT spectrum",
        "inverse DFT",
        "IDFT reconstruction",
        "Fourier transform discrete",
        "signal frequency analysis",
        "spectral magnitude",
        "frequency domain transform",
        "Gauss Clairaut DFT",
        "spectral transform"
      ]
    }
  },
  "d2-eigen": {
    "zh": {
      "what": "**矩阵特征值、特征向量与对角化求解器**：基于 **Augustin-Louis Cauchy**（`1829`）特征方程理论与 **Weierstrass–Durand–Kerner**（`1891`/`1960`/`1966`）多项式求根法，先在精确有理数域构造特征多项式 $\\chi_A(\\lambda)$，再求取特征值、实特征向量基、谱半径 $\\rho(A)$ 及实特征值互异时的对角化分解 $P^{-1}AP = D$。",
      "tips": [
        "**重要实现边界声明**：① 对**存在共轭复特征值的 `2×2` 矩阵**（如旋转矩阵 $\\begin{pmatrix}0&-1\\\\1&0\\end{pmatrix}$，判别式 $\\Delta < 0$），当前 `polyRootsNumeric` 二次分支会返回空列表导致特征值为空；此类矩阵请结合二次方程或复三角化工具核对；② 本工具**未实现 Jordan 标准形**，`diagonalize` 仅支持 $n$ 个互异实特征值（重根或复特征值将提示不可实对角化），`vectors` 亦只输出实特征向量。",
        "高重数特征根在特征多项式求根中受 Wilkinson 病态影响较大；对称矩阵求正交特征分解建议同时核对 Schur/Jacobi 算子。"
      ],
      "aka": [
        "特征值特征向量",
        "矩阵特征值",
        "特征空间基",
        "谱半径",
        "矩阵对角化",
        "特征多项式求根",
        "eigenvalues eigenvectors",
        "spectral radius",
        "matrix diagonalization",
        "Durand-Kerner eigen",
        "characteristic polynomial"
      ]
    },
    "en": {
      "what": "**Eigenvalues, Eigenvectors & Diagonalization**: builds the exact rational characteristic polynomial $\\chi_A(\\lambda)$ (**Cauchy**, `1829`), finds roots via **Weierstrass–Durand–Kerner** (`1891`/`1960`/`1966`), extracts real nullspace eigenvectors, computes spectral radius $\\rho(A)$, and constructs $P, D$ ($P^{-1}AP=D$) when real eigenvalues are distinct.",
      "tips": [
        "**Important implementation limitations**: (1) for `2×2` matrices with complex conjugate eigenvalues (e.g., `0 -1; 1 0`, $\\Delta < 0$), the quadratic branch in `polyRootsNumeric` returns an empty list rather than complex roots; (2) **Jordan normal form is not implemented**, `diagonalize` requires $n$ distinct real eigenvalues, and `vectors`/`espaces` compute real eigenvectors only.",
        "High-multiplicity characteristic roots are numerically ill-conditioned (Wilkinson phenomenon); for symmetric matrices prefer Jacobi/Schur decomposition."
      ],
      "aka": [
        "eigenvalues",
        "eigenvectors",
        "eigenspace basis",
        "spectral radius",
        "matrix diagonalization",
        "Durand-Kerner",
        "characteristic polynomial",
        "PDP inverse",
        "Cauchy characteristic equation",
        "real eigen decomposition",
        "linear algebra spectrum"
      ]
    }
  },
  "d2-equation": {
    "zh": {
      "what": "**方程、不等式与恒等式求解器**：承袭巴比伦泥板二次方程算法（约公元前 `1800` 年）、花拉子米《代数学》（*Al-Jabr*，约 `820` 年）及 **Viète**（`1591`）/ **Descartes**（`1637`）符号代数体系，支持一元一次与二次精确有理根/复根、多项式不等式区间、多项式恒等式验证以及 $[0, 2\\pi]$ 内的三角方程数值求根。",
      "tips": [
        "**重要实现边界与已知差异**：① 在 `inequality` 模式下，非严格不等号**必须使用 Unicode `≤`/`≥`**（当前版本输入 ASCII `<=`/`>=` 会落入反向分支并得出相反区间），严格不等号 `<`/`>` 正常；② 仅支持单变量 `x`（不支持多未知数方程组）；③ `equation` 对 $\\ge 3$ 次多项式调用复根求解器后按实数格式化，可能输出 `[object Object]`，高次有理根建议改用多项式 `factor` 模式。",
        "一次方程与判别式为完全平方有理数的二次方程均使用 `BigInt` 精确分数输出；`trig` 在 $[0, 2\\pi]$ 按 `4000` 等分扫描变号并二分精化，通解需加 $2k\\pi$。"
      ],
      "aka": [
        "方程求解",
        "一元二次方程",
        "不等式求解",
        "不等式解集区间",
        "恒等式验证",
        "三角方程求根",
        "代数方程求解器",
        "polynomial equation solver",
        "inequality interval",
        "trigonometric equation",
        "algebraic identity check"
      ]
    },
    "en": {
      "what": "**Equation, Inequality & Identity Solver**: rooted in Babylonian quadratics (~`1800` BCE), **al-Khwarizmi's** *Al-Jabr* (c. `820` CE), and symbolic algebra (**Viète**, `1591`; **Descartes**, `1637`). Solves univariate linear/quadratic equations (exact `BigInt` rationals or complex conjugates), polynomial inequalities, polynomial identities, and trigonometric equations on $[0, 2\\pi]$.",
      "principle": "Subtracts RHS from LHS after parenthesized polynomial expansion: degree `0` detects identity vs inconsistency; degree `1` returns exact `BigInt` ratio; degree `2` uses exact `BigInt` discriminant $b^2-4ac$ for rational roots or float/complex conjugates; `inequality` partitions $\\mathbb{R}$ at sorted real roots; `trig` scans `4000` subintervals across $[0, 2\\pi]$.",
      "tips": [
        "**Important implementation caveats**: (1) in `inequality` mode, always use Unicode `≤`/`≥` for non-strict bounds—ASCII `<=`/`>=` triggers the inverted sign branch in the current build (strict `<` and `>` work normally); (2) univariate `x` only (no multi-variable systems); (3) degree $\\ge 3$ roots return complex objects that format poorly as `[object Object]`—use rational polynomial factoring for exact higher-degree roots.",
        "Degree-1 and square-discriminant degree-2 equations use exact `BigInt` rationals; `trig` scans $[0, 2\\pi]$ at 4000 grid points (add $2k\\pi$ for general periodic solutions)."
      ],
      "aka": [
        "equation solver",
        "quadratic equation solver",
        "polynomial inequality",
        "inequality interval solver",
        "algebraic identity",
        "trig equation solver",
        "quadratic rational roots",
        "solve for x",
        "linear equation solver",
        "al-Khwarizmi algebra",
        "numeric root finder"
      ]
    }
  },
  "d2-expression": {
    "zh": {
      "what": "**安全数值表达式计算器**：采用 **Edsger W. Dijkstra**（`1961`）调度场算法解析四则、幂模、**Napier / Briggs**（`1614`/`1617`）对数函数、**Euler**（`1748`）指数与三角/双曲函数、特殊函数（`erf`/`erfc`/`dawson`/`gamma`/`fact`）、常数（$\\pi, e, \\varphi, \\tau$）及自定义变量赋值求值。",
      "tips": [
        "**重要约定与功能差异声明**：① 本工具中 **`log(x)` 固定为以 `10` 为底的常用对数 $\\log_{10}(x)$**（如 `log(100)=2`），自然对数请使用 **`ln(x)`**（`ln(e)=1`），切勿与法语/数学文献中 `log = ln` 的习惯混淆；② 本工具是**纯数值**双精度求值器（非符号 CAS 化简器），表达式中所有未知变量必须在 `vars` 赋实数值，否则报错。",
        "仅支持白名单数学函数（无 `eval`/`Function` 注入风险）；乘幂 `^` 为右结合，支持隐式乘法（如 `2x`）与 `−`/`×`/`÷` 符号。"
      ],
      "aka": [
        "表达式计算器",
        "科学计算器",
        "安全公式求值",
        "指数对数计算",
        "调度场解析器",
        "多变量数学求值",
        "自然对数常用对数",
        "expression evaluator",
        "math parser",
        "exponential logarithm",
        "variable calculator"
      ]
    },
    "en": {
      "what": "**Safe Numerical Expression Evaluator**: parses formulas via **Edsger W. Dijkstra's** shunting-yard algorithm (`1961`), supporting arithmetic, **Napier/Briggs** logarithms (`1614`/`1617`), **Euler** exponentials (`1748`), trig/hyperbolic and special functions (`erf`, `erfc`, `dawson`, `gamma`, `fact`), constants (`pi`, `e`, `phi`, `tau`), and numeric variable bindings.",
      "tips": [
        "**Critical convention & scope disclosures**: (1) here **`log(x)` is base-10 $\\log_{10}(x)$** (`log(100)=2`), whereas **`ln(x)` is natural logarithm $\\ln(x)$** (`ln(e)=1`)—do not confuse with French/CAS conventions where `log = ln`; (2) this is a **numerical** IEEE-754 evaluator rather than a symbolic CAS, so every variable must be bound numerically in `vars`.",
        "Only whitelisted math functions run (no `eval`/`Function`); `^` is right-associative and Unicode `−`, `×`, `÷` are accepted."
      ],
      "aka": [
        "expression evaluator",
        "scientific calculator",
        "safe formula parser",
        "shunting-yard parser",
        "math expression solver",
        "exponential calculator",
        "logarithm ln log10",
        "variable evaluator",
        "special function evaluator",
        "numeric formula calculator",
        "symbolic constant calculator"
      ]
    }
  },
  "d2-factor-tools": {
    "zh": {
      "what": "**因子、倍数、费马分解与四平方和工具箱**：集合 `8` 项经典数论运算，涵盖欧几里得正因子与互素缩系枚举、**Pierre de Fermat**（`1643` 年致梅森书信）平方差分解法、两因子拆解、倍数表、固定尾数与回文数筛选，以及基于 **Joseph-Louis Lagrange**（`1770`）四平方和定理的最少平方数拆解。",
      "tips": [
        "**实现差异声明**：`two-factors` 仅返回最小的一组非平凡因子对（不列出全部乘积对）；`multiples` 仅枚举正整数倍数（不含负倍数）；`sumsquares` 限制在 JS 安全整数范围（$< 2^{53}$）内并按 $k=1\\to 4$ 优先寻找最少平方数个数。",
        "在 RSA 攻击中，若两素因子 $|p - q|$ 较小，$a \\approx (p+q)/2$ 极接近 $\\sqrt{N}$，`fermat` 模式（最多 `100` 万次预算迭代）可迅速攻破。"
      ],
      "aka": [
        "费马分解",
        "费马平方差分解",
        "因子枚举",
        "正约数列表",
        "倍数表",
        "拉格朗日四平方和",
        "互素表",
        "回文数枚举",
        "Fermat factorization",
        "divisors multiples",
        "Lagrange four-square"
      ]
    },
    "en": {
      "what": "**Factors, Multiples, Fermat Factorization & Sum of Squares**: bundles eight bounded number-theoretic tools including **Pierre de Fermat's** difference-of-squares factorization (`1643`), **Joseph-Louis Lagrange's** four-square decomposition (`1770`), `divisors`, `multiples`, `two-factors`, `coprime`, `endings`, and `palindromes`.",
      "tips": [
        "**Implementation divergences**: `two-factors` returns only the smallest nontrivial pair `(d, n/d)` rather than all factor pairs; `multiples` lists positive multiples only; `sumsquares` requires JS safe integers ($< 2^{53}$) and searches $k=1..4$ in order to minimize the square count.",
        "`fermat` breaks RSA moduli rapidly whenever $|p - q|$ is small relative to $N^{1/4}$ (up to 1M budgeted iterations)."
      ],
      "aka": [
        "Fermat factorization",
        "difference of squares",
        "divisor enumeration",
        "positive multiples list",
        "two-factor decomposition",
        "Lagrange four squares",
        "sum of squares",
        "coprime list",
        "palindromic numbers",
        "number endings filter",
        "RSA close primes attack"
      ]
    }
  },
  "d2-fraction-periodic": {
    "zh": {
      "what": "**分数与循环小数精确互转**：结合 **Simon Stevin**（`1585`《论十进》）十进制小数与 **Carl Friedrich Gauss**（`1801`《算术研究》§312–318）循环节阶理论，用纯 `BigInt` 实现最简分数（及带分数）与无限循环小数 `0.(142857)` / `0.1(6)` 的无损双向转换并报告循环节长度。",
      "tips": [
        "最简分数 $p/q$ 的循环节长度 $\\ell$ 等于 $10$ 模 $q'$（$q$ 除去全部因子 $2, 5$ 后的部分）的乘法阶，必整除 $\\varphi(q')$（例如 `1/7` 循环节长 `6`，`1/97` 为全周期 `96` 位）。",
        "**格式约定**：`decimal` 模式要求用圆括号标出循环节（如 `0.(3)`、`0.1(6)`、`1.2(34)`），不支持省略号 `0.333...` 自动猜测周期或上划线符号。"
      ],
      "aka": [
        "分数转循环小数",
        "循环小数化分数",
        "混循环小数转分数",
        "循环节长度",
        "最简分数约分",
        "带分数转换",
        "有理数小数展开",
        "repeating decimal",
        "recurring decimal to fraction",
        "repetend length",
        "full reptend prime"
      ]
    },
    "en": {
      "what": "**Fraction ↔ Repeating Decimal Converter**: rooted in **Simon Stevin's** decimal fractions (*De Thiende*, `1585`) and **Carl Friedrich Gauss's** theory of repeating-decimal periods (*Disquisitiones Arithmeticae*, `1801`, §§312–318), performing exact `BigInt` conversions between reduced/mixed fractions and parenthesized repeating decimals.",
      "tips": [
        "The repetend length $\\ell$ equals the multiplicative order of $10$ modulo $q'$ (the denominator after stripping factors of $2$ and $5$), always dividing $\\varphi(q')$.",
        "**Input convention**: `decimal` mode requires parentheses around the repeating block (e.g., `0.(3)`, `0.1(6)`, `1.2(34)`); trailing ellipses (`0.333...`) or Unicode overlines are not heuristically parsed."
      ],
      "aka": [
        "repeating decimal",
        "recurring decimal",
        "periodic decimal expansion",
        "fraction to decimal",
        "decimal to fraction",
        "repetend length",
        "irreducible fraction",
        "mixed number converter",
        "Gauss decimal period",
        "full reptend",
        "rational decimal cycle"
      ]
    }
  },
  "d2-function": {
    "zh": {
      "what": "**单变量函数数值分析器**：基于 **Leibniz–Euler–Dirichlet**（`1673`–`1837`）现代函数分析框架、中心有限差分与 **Jack Kiefer**（`1953`）黄金分割搜索，对实函数 $f(x)$ 提供 `24` 种数值分析模式（求值、值表、零点/原像、1–3 阶导数、极值、单调区间、奇偶、极限、渐近线、切线、交点、均值、反函数值表、定义域与周期探测）。",
      "tips": [
        "**重要数值折衷与模式差异声明**：① 所有分析均为有限采样数值启发式而非符号证明（且 `expr` 中 `log` 为 $\\log_{10}$、自然对数为 `ln`）；② `extremum`/`maximum`/`critical`/`stationary` 均仅执行单峰黄金分割**极大值**搜索（仅 `minimum` 搜索极小值，不会列出全部驻点 $f'(x)=0$ 或拐点）；③ `domain-deriv` 与 `domain` 执行相同的 `f(x)` 有限性采样，不会检出 $|x|$ 在 $x=0$ 等不可导尖点；④ `inverse` 输出 `21` 点数值对照表而非解析反函数。",
        "`parity` 仅采样 `[0.3, 0.7, 1.3, 2.1]` 四点对称性；`period` 仅检测 $T \\in [0.005, 10]$ 及 $\\pi/k, 2\\pi/k$ 候选周期；适当缩小 `[a, b]` 可显著提高零点与极值分辨率。"
      ],
      "aka": [
        "函数分析",
        "数值求导",
        "函数零点求解",
        "极值与单调性",
        "函数极限渐近线",
        "切线方程",
        "函数奇偶性与周期",
        "黄金分割极值",
        "function analyzer",
        "numerical derivative",
        "function period asymptote"
      ]
    },
    "en": {
      "what": "**Univariate Function Analyzer**: applies classical real analysis (**Leibniz**, `1673`; **Euler**, `1748`; **Dirichlet**, `1837`), central finite differences, and **Jack Kiefer's** golden-section search (`1953`) across `24` numerical modes for $f(x)$ (evaluation, tables, roots/preimages, 1st–3rd derivatives, extrema, monotonicity, parity, limits, asymptotes, tangents, intersections, average, inverse table, domain, and period search).",
      "tips": [
        "**Important numerical compromises**: (1) every mode is a sampled numerical heuristic rather than a symbolic proof (and `log` = $\\log_{10}$ while `ln` = $\\ln$); (2) `extremum`, `maximum`, `critical`, and `stationary` all run unimodal golden-section **maximum** search (only `minimum` searches minima; multi-root $f'(x)=0$ enumeration is not performed); (3) `domain-deriv` mirrors `domain`'s finiteness scan without detecting non-differentiable corners such as $|x|$ at `0`; (4) `inverse` prints a 21-point `(x, f(x))` table rather than a symbolic inverse.",
        "`parity` checks 4 probe points `[0.3, 0.7, 1.3, 2.1]`, and `period` scans candidates in `0.005..10` plus $\\pi/k, 2\\pi/k$; narrow `[a, b]` to avoid missing oscillations."
      ],
      "aka": [
        "function analyzer",
        "numerical derivative",
        "root finder",
        "preimage antecedent",
        "extrema monotonicity",
        "golden section search",
        "tangent line calculator",
        "asymptote limit",
        "function parity even odd",
        "periodic function finder",
        "curve intersection"
      ]
    }
  },
  "d2-graph": {
    "zh": {
      "what": "**网格最短路径与数字金字塔动态规划**：集合两项经典图论与最优化算法——基于 **Edward F. Moore**（`1959`，《迷宫最短路径》）的二维四连通网格广度优先搜索（BFS），以及基于 **Richard Bellman**（`1950` 年代）动态规划的数字三角形自顶向下最大路径和求解。",
      "tips": [
        "**功能口径差异声明**：① `grid` 模式求解带 `#` 障碍迷宫从 `S` 到 `E` 的四连通最短路径（不计算无障碍格网的单调北/东路径组合数 $\\binom{a+b}{a}$）；② `pyramid` 模式固定求解**最大**路径和（当前版本未开放最小路径和选项；若求最小路径和可将全部数字取相反数后求最大和再取反）。",
        "`grid` 必须包含唯一 `S` 和 `E` 且仅支持上下左右四方向移动；`pyramid` 严格校验第 $i$ 行（0 起）恰好包含 $i+1$ 个数字。"
      ],
      "aka": [
        "迷宫最短路径",
        "网格 BFS 最短路",
        "四连通迷宫求解",
        "数字三角形 DP",
        "数字金字塔最大路径和",
        "最大路径和动态规划",
        "grid shortest path",
        "BFS maze solver",
        "number pyramid DP",
        "triangle maximum path",
        "Moore BFS labyrinth"
      ]
    },
    "en": {
      "what": "**Grid Shortest Path & Number Pyramid DP**: combines **Edward F. Moore's** Breadth-First Search (`1959`, *The Shortest Path Through a Maze*) for 4-neighbor shortest paths from `S` to `E` around `#` obstacles with **Richard Bellman's** dynamic programming (`1950`s) for top-down maximum path sum on triangular number arrays.",
      "tips": [
        "**Scope divergences**: (1) `grid` finds a 4-neighbor BFS shortest path around `#` walls rather than counting monotone N/E lattice paths $\\binom{a+b}{a}$; (2) `pyramid` always computes the **maximum** path sum (minimum-path mode is not exposed—negate all entries and negate the output to obtain the minimum sum).",
        "`grid` requires orthogonal 4-way moves with unique `S` and `E`; `pyramid` requires row `i` (0-based) to contain exactly `i + 1` numbers."
      ],
      "aka": [
        "grid BFS shortest path",
        "Moore maze algorithm",
        "maze solver",
        "number pyramid DP",
        "triangle path sum",
        "maximum path sum triangle",
        "dynamic programming path",
        "orthogonal labyrinth",
        "Project Euler 18 67",
        "4-neighbor grid BFS",
        "shortest path grid"
      ]
    }
  },
  "d2-holecalc": {
    "zh": {
      "what": "**填空算式求解器（Calculs à Trous / 算式还原）**：源于古典趣味数学中的算式还原题（如 **W. W. Rouse Ball** `1892`《数学游戏与论文》与 **W. E. H. Berwick** `1906` 残缺算式问题），用于补全算式中单个 `?` 缺失的四则运算符（`+ - × ÷`）或缺失数位/整数。",
      "tips": [
        "**实现差异声明**：本工具每条等式**仅支持一个 `?` 空位**（`operator` 仅支持二元 `a ? b = c`，`number` 遇到两个及以上 `?` 会直接报错），且 `number` 模式找到**首个**满足 $|L-R| < 10^{-9}$ 的整数解即停止返回（不会枚举多解）。",
        "在 `number` 模式下，`?` 紧邻数字（如 `1?+5=19`）仅枚举 `0..9` 单个数字位；独立占位（如 `2+?=5`）则按步数预算在对称正负整数区间 `[-radius, radius]` 内搜索。"
      ],
      "aka": [
        "填空算式",
        "残缺算式还原",
        "填运算符号",
        "填缺失数字",
        "缺数位等式",
        "算式补全",
        "missing operator",
        "missing digit solver",
        "fill-in equation",
        "calculs a trous",
        "arithmetic restoration"
      ]
    },
    "en": {
      "what": "**Fill-in Equation Solver (*Calculs à Trous*)**: rooted in classical recreational arithmetic restoration puzzles (**W. W. Rouse Ball**, `1892`; **W. E. H. Berwick**, `1906`), filling a single `?` placeholder with either the missing binary operator (`+ - × ÷`) in `a ? b = c` or the missing digit/integer in an equation.",
      "tips": [
        "**Implementation divergences**: strictly **one `?`** is supported per equation (`operator` requires binary `a ? b = c`, and `number` rejects multi-hole equations like `78?+4?6=?321`), and `number` returns the **first** integer satisfying $|L-R| < 10^{-9}$ rather than enumerating all solutions.",
        "When `?` touches another digit (`1?+5=19`), only digits `0..9` are tested; a standalone `?` searches a budgeted symmetric range `[-radius, radius]`."
      ],
      "aka": [
        "missing operator",
        "missing digit solver",
        "fill-in equation",
        "calculs a trous",
        "equation hole solver",
        "unknown arithmetic placeholder",
        "restoration puzzle arithmetic",
        "blank arithmetic equation",
        "find missing sign",
        "find missing number",
        "fill in the blank math"
      ]
    }
  },
  "d2-integral": {
    "zh": {
      "what": "**数值积分与多项式原函数工具**：结合 **Newton–Leibniz** 微积分基本定理与 **Thomas Simpson**（`1743`；亦见 **Kepler** `1615` 桶体积法）复合辛普森求积法则，提供固定网格一元定积分（`1000` 段）、矩形域二重积分（`80×80`）、长方体域三重积分（`30×30×30`）以及一元多项式精确有理原函数。",
      "tips": [
        "**实现差异声明**：① 二重/三重积分仅支持常数上下限构成的矩形/长方体域（不支持变限区域或无穷广义积分）；② `primitive` 仅支持关于 `x` 的**一元多项式**精确原函数，不支持 $\\sin x, e^x$ 等超越函数符号积分；③ 数值模式表达式中 `log(x)` 为 $\\log_{10}$，自然对数请写 `ln(x)`。",
        "复合 Simpson 直接在区间端点与内部等距节点求值，若被积函数在 `[a, b]` 上含奇点或剧烈震荡将导致精度下降或触发 `NaN`。"
      ],
      "aka": [
        "数值积分",
        "定积分计算",
        "Simpson 积分",
        "辛普森求积",
        "二重积分",
        "三重积分",
        "多项式原函数",
        "不定积分",
        "definite integral",
        "Simpson quadrature",
        "antiderivative primitive"
      ]
    },
    "en": {
      "what": "**Numerical Integration & Polynomial Antiderivative**: pairs **Thomas Simpson's** quadrature rule (`1743`, anticipated by **Johannes Kepler**, `1615`) with the **Newton–Leibniz** Fundamental Theorem of Calculus to evaluate 1D (`1000` segments), 2D box (`80×80`), and 3D box (`30×30×30`) definite integrals plus exact rational antiderivatives of univariate polynomials.",
      "tips": [
        "**Implementation divergences**: (1) double and triple integrals support constant box bounds only (no variable region bounds or improper $\\pm\\infty$ limits); (2) `primitive` is restricted to **univariate polynomials in `x`** (transcendental symbolic integration is unsupported); (3) inside numeric `expr`, `log(x)` is $\\log_{10}(x)$ and natural log is `ln(x)`.",
        "Avoid endpoint or interior singularities because composite Simpson evaluates boundary nodes directly."
      ],
      "aka": [
        "numerical integration",
        "definite integral",
        "Simpson rule",
        "Simpson quadrature",
        "double integral",
        "triple integral",
        "polynomial primitive",
        "antiderivative",
        "indefinite integral",
        "Kepler Simpson rule",
        "box quadrature"
      ]
    }
  },
  "d2-interpolation": {
    "zh": {
      "what": "**多项式插值工具（Lagrange / Newton / Neville）**：汇集数值分析三大经典插值算法——**Isaac Newton**（`1687`《自然哲学的数学原理》第三卷引理五）均差商法、**Edward Waring**（`1779`）与 **Joseph-Louis Lagrange**（`1795`）基多项式插值法，以及 **Eric Harold Neville**（`1934`，改进 **Aitken** `1932`）递推求值法，用于由离散点列构造唯一次数 $\\le n-1$ 的插值多项式或单点求值。",
      "tips": [
        "**实现差异声明**：本工具全部在**实数双精度浮点**下计算（`poly` 展开系数亦为浮点并裁去 $< 10^{-10}$ 项），不输出精确有理分数系数，亦不工作在 Shamir 秘密分享所需的有限域 $\\mathbb{F}_p$ 上。",
        "等距高次节点（$n > 20$）在实数域易产生 **Runge 现象**（端点剧烈振荡）及 Vandermonde 条件数恶化；所有输入点的横坐标 $x_i$ 必须互异。"
      ],
      "aka": [
        "多项式插值",
        "拉格朗日插值",
        "牛顿插值",
        "牛顿均差商",
        "Neville 插值",
        "艾特肯内维尔递推",
        "点列拟合多项式",
        "Lagrange interpolation",
        "Newton divided differences",
        "Neville algorithm",
        "polynomial interpolant"
      ]
    },
    "en": {
      "what": "**Polynomial Interpolation (Lagrange / Newton / Neville)**: implements three cornerstone algorithms—**Isaac Newton's** divided differences (*Principia*, `1687`), **Waring–Lagrange** basis interpolation (`1779`/`1795`), and **Eric Harold Neville's** recursion (`1934`, refining **Aitken**, `1932`)—to evaluate or expand the unique degree $\\le n-1$ interpolant through distinct-abscissa points.",
      "tips": [
        "**Implementation divergence**: all four modes run in IEEE-754 floating-point reals (power-basis `poly` drops terms $< 10^{-10}$), without exact rational $\\mathbb{Q}$ fractions or finite-field $\\mathbb{F}_p$ arithmetic used in Shamir Secret Sharing.",
        "High-degree equispaced nodes ($n > 20$) suffer from **Runge's phenomenon** and floating-point ill-conditioning; abscissas $x_i$ must be distinct."
      ],
      "aka": [
        "polynomial interpolation",
        "Lagrange interpolation",
        "Waring Lagrange polynomial",
        "Newton divided difference",
        "Neville algorithm",
        "Aitken Neville recursion",
        "curve fitting polynomial",
        "interpolant coefficients",
        "polynomial through points",
        "Runge interpolation",
        "discrete point interpolation"
      ]
    }
  },
  "d2-koch": {
    "zh": {
      "what": "**Koch 雪花分形计算器**：由瑞典数学家 **Helge von Koch** 于 `1904` 年在《*Arkiv för Matematik*》提出，是历史上最早以初等几何构造的「处处连续但处处不可微」经典分形曲线之一。输入初始等边三角形边长 $s$ 与迭代阶数 $n \\in [0, 20]$，计算边数、周长、当前面积及极限面积 $\\frac{8}{5}A_0$。",
      "tips": [
        "Koch 雪花是「有限面积包围无限周长」的著名范例，其边界 Hausdorff 维数为 $\\frac{\\ln 4}{\\ln 3} \\approx 1.2619$。",
        "本工具仅输出数值几何指标（不生成分形图形），并将迭代次数限制在 `0..20`（$n=20$ 时边数已达 $3\\cdot 4^{20} \\approx 3.3\\times 10^{12}$）。"
      ],
      "aka": [
        "Koch 雪花",
        "科赫雪花分形",
        "科赫曲线",
        "雪花分形周长面积",
        "豪斯多夫维数",
        "处处连续不可微曲线",
        "Koch snowflake",
        "Helge von Koch 1904",
        "Koch fractal curve",
        "fractal geometry",
        "Hausdorff dimension"
      ]
    },
    "en": {
      "what": "**Koch Snowflake Calculator**: introduced by Swedish mathematician **Helge von Koch** (`1904`, *Arkiv för Matematik*) as an elementary continuous yet nowhere-differentiable fractal curve. Computes edge count, perimeter, enclosed area at iteration $n \\in [0, 20]$, and the infinite-limit area $\\frac{8}{5}A_0$.",
      "tips": [
        "A landmark example of finite area bounded by an infinite curve of Hausdorff dimension $\\frac{\\ln 4}{\\ln 3} \\approx 1.2619$.",
        "Outputs numerical geometric metrics only (no fractal SVG rendering) and bounds iteration count to `0..20`."
      ],
      "aka": [
        "Koch snowflake",
        "Koch curve",
        "Helge von Koch 1904",
        "fractal perimeter area",
        "geometric series fractal",
        "Hausdorff dimension",
        "snowflake iteration",
        "flocon de Koch",
        "nowhere differentiable curve",
        "fractal triangle",
        "infinite perimeter finite area"
      ]
    }
  },
  "d2-laplace": {
    "zh": {
      "what": "**前向 Laplace 变换数值积分器**：得名于法国数学家 **Pierre-Simon Laplace**（`1812`《概率解析理论》）并经 **Oliver Heaviside**（`1890` 年代）与 **Gustav Doetsch**（`1937`）系统应用于线性系统分析。本工具对时域表达式 $f(t)$ 与实衰减参数 $s > 0$，在截断区间 $[0, T]$ 上以 `2000` 段复合 Simpson 求积近似计算单边拉氏变换值 $F(s)$。",
      "tips": [
        "**功能口径差异声明**：本工具仅提供实参数 $s > 0$ 的**数值前向**单边拉普拉斯积分（不输出如 $1/(s+1)$ 的符号解析式、不支持复数 $s$ 与逆 Laplace 变换）；且表达式变量必须写作 `t`（`log` 表示 $\\log_{10}$，自然对数为 `ln`）。",
        "当 $s$ 较小或 $f(t)$ 增长较快时须增大截断上界 $T$（通常保证 $sT \\gg 30$ 使截尾 $e^{-sT}$ 可忽略），同时注意固定 `2000` 段网格对高频振荡函数的采样分辨率限制。"
      ],
      "aka": [
        "拉普拉斯变换",
        "拉氏变换数值计算",
        "前向 Laplace 积分",
        "单边拉普拉斯变换",
        "Simpson 拉氏变换",
        "数值拉普拉斯",
        "s 域积分",
        "Laplace transform",
        "forward Laplace integral",
        "numerical Laplace",
        "unilateral Laplace"
      ]
    },
    "en": {
      "what": "**Numerical Forward Laplace Transform**: named after **Pierre-Simon Laplace** (*Théorie analytique des probabilités*, `1812`) and operationalized by **Oliver Heaviside** (`1890`s) and **Gustav Doetsch** (`1937`). Approximates $F(s) = \\int_0^{\\infty} f(t)e^{-st}\\,dt$ for real $s > 0$ on $[0, T]$ via `2000`-segment composite Simpson quadrature.",
      "tips": [
        "**Scope divergence**: computes **numerical forward** integrals for real $s > 0$ only—no symbolic closed-form formulas (e.g., $1/(s+1)$), no complex $s$, and no inverse Laplace transform. Always write the time variable as `t` (`ln` for natural log, `log` for $\\log_{10}$).",
        "Increase truncation limit `T` when `s` is small so the tail $e^{-sT}$ vanishes, while keeping oscillations well resolved across the fixed `2000` grid steps."
      ],
      "aka": [
        "Laplace transform",
        "forward Laplace integral",
        "numerical Laplace",
        "Simpson Laplace",
        "s-domain integral",
        "unilateral Laplace",
        "Pierre-Simon Laplace 1812",
        "Heaviside operational calculus",
        "time to s domain",
        "Laplace quadrature",
        "truncated Laplace integral"
      ]
    }
  },
  "d2-line": {
    "zh": {
      "what": "**二维解析几何直线工具**：基于 **René Descartes**（《几何学》，`1637`）与 **Pierre de Fermat**（`1636`）创立的平面解析几何及切线微分思想，支持两点斜率/方向系数、斜截式与一般式方程、坐标轴截距、过定点垂线、两直线交点及曲线 $f(x)$ 在指定点处的数值切线方程。",
      "tips": [
        "**边界与实现差异声明**：① `slope`/`coefficient` 输出笛卡尔斜率比 $m = \\Delta y / \\Delta x$（不换算为工程坡度百分比 $100\\%\\cdot h/w$ 或倾角）；② `intercepts`/`abscissa` 对水平线（$y_1 = y_2, m=0$）未拦截除零会输出无穷或 `NaN`；③ `intersection` 若其中一条为垂直线，务必放在第二条线（`x3..y4`），否则第一条线 $m_1=\\infty$ 会得不到有限交点。",
        "`perpendicular` 会自动特判水平线（返回垂直线 $x = p_x$）与垂直线（返回水平线 $y = p_y$）；`tangent` 以步长 $h=10^{-5}$ 中心差分估算斜率。"
      ],
      "aka": [
        "直线方程",
        "两点求直线方程",
        "斜率与方向系数",
        "坐标轴截距",
        "垂线方程",
        "两直线交点",
        "曲线切线方程",
        "line equation",
        "slope and intercepts",
        "perpendicular intersection",
        "curve tangent line"
      ]
    },
    "en": {
      "what": "**2D Analytic Line Geometry**: rooted in **René Descartes's** *La Géométrie* (`1637`) and **Pierre de Fermat's** analytic lines and tangents (`1636`), computing two-point slope, slope-intercept/standard equations, x/y intercepts, perpendiculars through a point, line intersections, and numeric curve tangents.",
      "tips": [
        "**Boundary & scope disclosures**: (1) `slope`/`coefficient` reports the Cartesian ratio $m = \\Delta y / \\Delta x$ (not road-grade percent $100\\cdot h/w$ or angle); (2) `intercepts`/`abscissa` does not guard horizontal lines ($m=0$), yielding `Infinity`/`NaN`; (3) in `intersection`, assign any vertical line to `(x3,y3)-(x4,y4)` so `m1` remains finite.",
        "`perpendicular` handles horizontal and vertical base lines cleanly; `tangent` uses central difference with $h=10^{-5}$."
      ],
      "aka": [
        "line equation",
        "two-point slope",
        "direction coefficient",
        "x y intercepts",
        "abscissa ordinate intercept",
        "perpendicular line",
        "line intersection",
        "curve tangent",
        "Cartesian line geometry",
        "slope-intercept form",
        "Descartes analytic line"
      ]
    }
  },
  "d2-listcalc": {
    "zh": {
      "what": "**整数列表求和、连乘、子集和与硬币找零**：基于 **Euler**（`1755` $\\Sigma$）与 **Gauss**（`1812` $\\Pi$）记号、**Richard M. Karp**（`1972`）21 个 NP 完全问题之一的子集和问题，以及 **Richard Bellman**（`1957`）完全背包动态规划，提供 `BigInt` 列表求和/连乘、子集和全解枚举与硬币找零最少枚数/方案数计算。",
      "tips": [
        "**功能口径差异声明**：`sum` 与 `product` 对显式输入的整数列表直接累加/连乘，**不支持**符号通项级数（如 $\\sum_{i=1}^{n} i^2$ 或无穷级数）；`subsetsum` 按下标区分重复元素（列表中含重复数字时可能输出值相同的多个子集）。",
        "`coinchange` 外层遍历硬币面值故统计**无序组合数**（`1+2` 与 `2+1` 计为同一方案），最少枚数采用精确 DP 而非贪心（能正确处理 `{1,3,4}` 凑 `6` 得 `2` 枚等非规范币制）；高密度背包密码请改用 LLL 格归约。"
      ],
      "aka": [
        "列表求和乘积",
        "大整数求和连乘",
        "子集和问题",
        "子集和求解器",
        "硬币找零 DP",
        "最少硬币找零",
        "完全背包找零",
        "subset sum solver",
        "coin change DP",
        "list sum product",
        "knapsack subset sum"
      ]
    },
    "en": {
      "what": "**List Arithmetic, Subset Sum & Coin Change**: combines `BigInt` list reductions (**Euler** `1755` $\\Sigma$; **Gauss** `1812` $\\Pi$), exact backtracking for the NP-complete Subset Sum Problem (**Richard M. Karp**, `1972`), and **Bellman** (`1957`) unbounded knapsack DP for minimum-coin and total-ways change making.",
      "tips": [
        "**Scope divergence**: `sum` and `product` reduce explicit integer lists rather than symbolic indexed expressions ($\\sum_{i=a}^b f(i)$); `subsetsum` indexes elements by position (duplicate numbers in `nums` can produce value-identical subset outputs).",
        "`coinchange` iterates coins in the outer loop to count **unordered** combinations and uses exact DP for minimum coins (handling non-canonical coin sets like `{1, 3, 4}` for `6 -> 3+3`)."
      ],
      "aka": [
        "subset sum",
        "subset sum solver",
        "coin change DP",
        "minimum coins calculator",
        "list sum product",
        "Sigma Pi list calculator",
        "knapsack coin combinations",
        "Karp subset sum",
        "BigInt list reduction",
        "change making problem",
        "numeric list reducer"
      ]
    }
  },
  "d2-magic-square": {
    "zh": {
      "what": "**幻方生成与校验器**：最早的 `3` 阶幻方见于中国汉代文献《大戴礼记》记载的**洛书（九宫图）**，`4` 阶幻方闻名于 **Albrecht Dürer** 版画《忧郁 I》（`1514`）。本工具集成 **Simon de la Loubère**（`1691`）奇数阶暹罗法、双偶 $4k$ 阶对角互补法与 **Ralph Strachey**（`1918`）单偶 $4k+2$ 阶四象限法，可构造任意 $n \\ge 3$ 阶正常幻方并逐项校验全部行列对角线和。",
      "tips": [
        "**功能范围声明**：本工具专注于生成并校验含 `1..n²` 的标准正常幻方（幻和 $M_n = \\frac{n(n^2+1)}{2}$），不支持对「残缺幻方填空」或自定义非标准幻和进行反解。",
        "数学上不存在 `2` 阶正常幻方（`1` 阶为平凡 `[1]`），故要求 $n \\ge 3$；三种模 `4` 分支覆盖全部 $n \\ge 3$ 整数阶。"
      ],
      "aka": [
        "幻方生成",
        "幻方校验",
        "洛书九宫图",
        "纵横图",
        "Siamese 暹罗法",
        "Strachey 单偶幻方",
        "幻和公式",
        "magic square",
        "Lo Shu square",
        "De la Loubere method",
        "magic constant"
      ]
    },
    "en": {
      "what": "**Magic Square Generator & Verifier**: traces back to the ancient Chinese **Lo Shu** `3×3` square (*Da Dai Liji*, c. 1st c. BCE) and **Albrecht Dürer's** `4×4` square (*Melencolia I*, `1514`). Combines **Simon de la Loubère's** odd Siamese method (`1691`), doubly-even $4k$ complementation, and **Ralph Strachey's** singly-even $4k+2$ method (`1918`) to construct and verify normal magic squares for any $n \\ge 3$.",
      "tips": [
        "**Scope disclosure**: constructs and verifies canonical normal magic squares containing `1..n²` (constant $M_n = \\frac{n(n^2+1)}{2}$); does not solve partially filled magic squares or arbitrary non-standard magic constants.",
        "No normal magic square exists for $n = 2$; together, odd, $4k$, and $4k+2$ branches cover every integer $n \\ge 3$."
      ],
      "aka": [
        "magic square",
        "magic square generator",
        "Lo Shu square",
        "Durer magic square",
        "Siamese method",
        "De la Loubere method",
        "Strachey method",
        "magic constant",
        "carre magique",
        "normal magic square",
        "odd doubly singly even magic square"
      ]
    }
  },
  "d2-matrix": {
    "zh": {
      "what": "**有理数精确矩阵全能工具箱**：承袭《九章算术》（约公元 `1`–`2` 世纪）方程消元、**Gauss–Jordan**（`1809`/`1888`）、**Arthur Cayley**（`1858`）矩阵代数、**Sarrus**（`1833`）法则、**Turing**（`1948`）LU 分解、**Gram–Schmidt**（`1883`/`1907`）正交化及 **Herbert J. Ryser**（`1963`）积和式算法，在精确分数域 $\\mathbb{Q}$ 上提供 `26` 种运算（`27` 个模式选项，其中 `tensor` 为 `kronecker` 别名）。",
      "principle": "输入支持整数、分数 `a/b` 与有限小数（最大 `12×12`）。除 `gramschmidt`（将矩阵每一**行**视为输入向量并在浮点下归一化）与 `norm`（浮点输出 $L_2$ 与 $L_1$ 范数）外，其余 `24` 项运算全程基于 `BigInt` 精确有理数执行零舍入误差计算：`permanent` 采用 **Ryser** $O(2^n n^2)$ 容斥公式、`charpoly` 精确计算特征多项式、`lu` 执行行主元分解并现场验证 $PA = LU$。",
      "tips": [
        "**约定与边界声明**：① 矩阵阶数上限 `12×12`；② `gramschmidt` 按**行向量**正交化（列向量请先转置）；③ `lu` 仅支持非奇异方阵（奇异矩阵直接报错）；④ `norm` 仅输出 $L_2$ 与 $L_1$ 范数（不含 $L_\\infty$）；⑤ `div` 计算 $AB^{-1}$、`passage` 计算基变换矩阵 $B^{-1}A$。",
        "除 `gramschmidt` 与 `norm` 外，包括 `inverse`、`nullspace`、`echelon`、`charpoly`、`permanent` 在内全部保持精确分数输出，无浮点漂移。"
      ],
      "aka": [
        "矩阵计算器",
        "精确矩阵代数",
        "行列式与逆矩阵",
        "RREF 简化行阶梯",
        "零空间核空间",
        "LU 分解",
        "Gram-Schmidt 正交化",
        "Kronecker 张量积",
        "矩阵积和式 Permanent",
        "萨吕斯法则",
        "matrix algebra RREF LU"
      ]
    },
    "en": {
      "what": "**Exact Rational Matrix Algebra**: rooted in *Jiuzhang Suanshu* (c. 1st–2nd c. CE), **Gauss–Jordan** elimination, **Arthur Cayley's** matrix algebra (`1858`), **Sarrus's** rule (`1833`), **Turing's** LU decomposition (`1948`), **Gram–Schmidt** (`1883`/`1907`), and **Herbert J. Ryser's** permanent formula (`1963`). Provides `26` distinct operations (`27` mode options, with `tensor` aliasing `kronecker`) over $\\mathbb{Q}$ up to `12×12`.",
      "principle": "Except `gramschmidt` (treating each **row** as a vector in IEEE-754 float) and `norm` (reporting $L_2$ and $L_1$ norms in float), all `24` remaining operations run in exact `BigInt` fractions via Gauss–Jordan elimination, binary matrix exponentiation, partial-pivoted $PA=LU$, exact characteristic polynomial, and **Ryser's** $O(2^n n^2)$ inclusion-exclusion permanent.",
      "tips": [
        "**Conventions & limits**: (1) capped at `12×12`; (2) `gramschmidt` orthonormalizes **rows** (transpose first for column vectors); (3) `lu` rejects singular matrices; (4) `norm` reports $L_2$ and $L_1$ only (no $L_\\infty$); (5) `div` computes $AB^{-1}$ and `passage` computes $B^{-1}A$.",
        "Inputs accept integers, `p/q` rationals, and terminating decimals; exact modes avoid floating-point rounding completely."
      ],
      "aka": [
        "matrix calculator",
        "exact rational matrix",
        "matrix determinant Sarrus",
        "matrix inverse rank",
        "exact RREF nullspace",
        "LU decomposition",
        "Gram-Schmidt orthonormalization",
        "matrix permanent Ryser",
        "characteristic polynomial",
        "Kronecker tensor product",
        "change of basis matrix"
      ]
    }
  },
  "d2-modular": {
    "zh": {
      "what": "**模算术与密码学基础套件**：以纯 `BigInt` 汇聚六大数论与现代公钥密码学基石——扩展欧几里得与 **Bachet–Bézout**（`1624`/`1779`）恒等式、模逆元、源自《孙子算经》（约公元 `3`–`5` 世纪）与秦九韶（`1247`）的中国剩余定理（CRT）、线性同余方程、**Daniel Shanks**（`1971`）大步小步离散对数（BSGS），以及 **Whitfield Diffie & Martin Hellman**（`1976`）密钥交换协议。",
      "principle": "全部运算基于 `BigInt`：`bezout` 用迭代扩展欧几里得求 $ax+by=\\gcd(a,b)$；`crt` 按经典构造 $x \\equiv \\sum r_i M_i (M_i^{-1} \\bmod m_i) \\pmod M$（$M = \\prod m_i$，**严格要求模数两两互素**）；`congruence` 求解 $ax \\equiv b \\pmod m$ 先检验 $g=\\gcd(a,m) \\mid b$ 再枚举全部 $g$ 个解；`dlog` 用 $O(\\sqrt{p})$ BSGS（步长 $m=\\lceil\\sqrt{p}\\rceil$ 受 `2M` 表项预算限制，约支持 $p \\lesssim 4\\times 10^{12}$）；`dh` 演示 $A=g^a, B=g^b, s=B^a=A^b \\pmod p$。",
      "tips": [
        "**关键实现边界声明**：① `crt` 采用标准两两互素构造公式，**务必保证所有模数两两互素**——若传入非互素模数（例如 `1,4;1,4`），当前公式可能报错或得出错误余数（非互素同余组请先拆分为互素素数幂再检验相容性后合并）；② `dh` 直接执行模幂运算，不强制校验 `p` 为素数或 `g` 为原根。",
        "在 CTF RSA 密码题中：共模攻击用 `bezout`、Hastad 低指数广播攻击用 `crt`、小阶光滑群离散对数可用 `dlog`。"
      ],
      "aka": [
        "模运算套件",
        "扩展欧几里得",
        "贝祖等式",
        "模逆元",
        "中国剩余定理",
        "孙子定理 CRT",
        "BSGS 离散对数",
        "线性同余方程",
        "Diffie-Hellman 密钥交换",
        "Bezout CRT discrete log",
        "modular inverse solver"
      ]
    },
    "en": {
      "what": "**Modular Arithmetic & Cryptography Suite**: implements six `BigInt` primitives spanning classical number theory and public-key cryptography—extended Euclidean / **Bachet–Bézout** identity (`1624`/`1779`), modular inverse, **Chinese Remainder Theorem** (*Sunzi Suanjing*, c. 3rd–5th c. CE; **Qin Jiushao**, `1247`), linear congruences, **Daniel Shanks's** BSGS discrete logarithm (`1971`), and **Diffie–Hellman** key exchange (`1976`).",
      "principle": "`bezout` computes $ax+by=g$; `inverse` requires $\\gcd(a,m)=1$; `crt` evaluates $\\sum r_i M_i(M_i^{-1}\\bmod m_i)\\bmod M$ (**requiring pairwise coprime moduli**); `congruence` checks $\\gcd(a,m)\\mid b$ and lists all $g$ solutions mod $m$; `dlog` runs $O(\\sqrt{p})$ Shanks BSGS under the 2M-item cap ($p \\lesssim 4\\times 10^{12}$); `dh` verifies $B^a \\equiv A^b \\pmod p$.",
      "tips": [
        "**Critical implementation boundary**: (1) `crt` **strictly requires pairwise coprime moduli**—passing non-coprime moduli (such as `1,4;1,4`) either throws on inversion or returns a wrong residue (decompose non-coprime systems into prime powers first); (2) `dh` does not validate primality of `p` or generator order of `g`.",
        "Essential primitives for RSA common-modulus attacks (`bezout`), Hastad broadcast (`crt`), and small-order discrete logs (`dlog`)."
      ],
      "aka": [
        "modular arithmetic",
        "extended Euclidean algorithm",
        "Bezout identity",
        "Chinese Remainder Theorem",
        "Sunzi theorem CRT",
        "BSGS discrete log",
        "Shanks baby-step giant-step",
        "Diffie-Hellman key exchange",
        "modular inverse",
        "linear congruence solver",
        "CRT Bezout solver"
      ]
    }
  },
  "d2-numbertheory": {
    "zh": {
      "what": "**数论算术函数套件**：提供九种经典数论函数与关系计算——**Leonhard Euler**（`1763`）欧拉总计函数 $\\varphi(n)$、**August Ferdinand Möbius**（`1832`）莫比乌斯函数 $\\mu(n)$、**Robert Daniel Carmichael**（`1910`）卡迈克尔约化指数函数 $\\lambda(n)$、因子个数 $\\tau(n)$、因子 $k$ 次幂和 $\\sigma_k(n)$、不同素因子数 $\\omega(n)$、无平方因子核 $\\operatorname{rad}(n)$、互素判定 `coprime` 与真因子和 `aliquot`。",
      "principle": "所有模式（**包括 `coprime`**）在入口处均先调用 `factorizeBounded(n)` 获取 $n = \\prod p_i^{e_i}$ 的完全质因数分解（无法完全分解的大合数会显式拒收），随后按积性公式精确计算各函数值：其中 $\\lambda(2^e) = 2^{e-2}$ ($e \\ge 3$)、其余取 $\\operatorname{lcm}(\\varphi(p_i^{e_i}))$；`coprime` 再调用 `gcdB(n, m)` 判定是否互素。",
      "tips": [
        "**实现差异声明**：① 即使在 `coprime` 模式下，入口仍会先尝试对 `n` 做质因数分解，因此检验超大不可分解合数是否互素请改用大整数算子的 `gcd` 模式；② 本工具仅支持正向计算 $\\varphi(n)$，不含反求欧拉函数 $\\varphi(x)=k$ 功能。",
        "在 RSA 分析中，$\\lambda(N) = \\operatorname{lcm}(p-1, q-1)$ 给出的最小通用私钥指数 $d \\equiv e^{-1} \\pmod{\\lambda(N)}$ 常严格小于按 $\\varphi(N)$ 算出的值；`omega(n)` 统计互异素因子数（$\\omega(12)=2$，区别于计重数 $\\Omega(12)=3$）。"
      ],
      "aka": [
        "数论函数",
        "欧拉函数 φ(n)",
        "莫比乌斯函数 μ(n)",
        "卡迈克尔函数 λ(n)",
        "因子个数 τ(n)",
        "因子幂和 σ_k(n)",
        "互素判定",
        "真因子和 aliquot",
        "Euler totient",
        "Mobius Carmichael function",
        "radical of integer"
      ]
    },
    "en": {
      "what": "**Arithmetic & Number-Theory Functions**: computes nine classical functions—**Euler's** totient $\\varphi(n)$ (`1763`), **Möbius** $\\mu(n)$ (`1832`), **Carmichael's** $\\lambda(n)$ (`1910`), divisor count $\\tau(n)$, divisor power sum $\\sigma_k(n)$, distinct prime count $\\omega(n)$, radical $\\operatorname{rad}(n)$, coprimality, and aliquot sum $s(n)$.",
      "principle": "Every mode—**including `coprime`**—first runs `factorizeBounded(n)` to obtain the complete `BigInt` prime factorization $n = \\prod p_i^{e_i}$ (rejecting unfactored large composites), then evaluates exact multiplicative formulas (with $\\lambda(2^e) = 2^{e-2}$ for $e \\ge 3$ and $\\lambda(n) = \\operatorname{lcm}(\\lambda(p_i^{e_i}))$); `coprime` then checks `gcdB(n, m) === 1n`.",
      "tips": [
        "**Implementation divergences**: (1) because `factorizeBounded(n)` executes before mode dispatch, `coprime` fails on huge composites that cannot be factored—use big-integer `gcd` instead for pure coprimality checks on huge numbers; (2) inverse totient solving ($\\varphi(x)=k$) is not included.",
        "RSA private exponents modulo $\\lambda(N)$ are valid and often smaller than modulo $\\varphi(N)$; $\\omega(n)$ counts distinct primes without multiplicity ($\\omega(12)=2$)."
      ],
      "aka": [
        "Euler totient",
        "Euler phi function",
        "Mobius function",
        "Carmichael lambda",
        "divisor count tau",
        "divisor sum sigma",
        "radical of integer",
        "aliquot sum",
        "coprime check",
        "arithmetic functions",
        "number theory functions"
      ]
    }
  },
  "d2-numfmt": {
    "zh": {
      "what": "**数值格式、区间、数集与比例尺工具箱**：集成十项基础数学转换与归属判定——IEEE-754 四舍五入（`round`）、源于阿基米德《沙粒计算》思想的科学计数法（`scientific`）、`BigInt` 10 的幂（`powers10`）、区间与不等式互转（`interval`）、步长夹逼（`encadrement`）、符号（`sign`）、大数奇偶（`parity`）、数位索引（`digitrank`）、**Bourbaki** 数集归属（`set`）及地图 `1:M` 比例尺换算（`scale`）。",
      "tips": [
        "**实现差异声明**：① `set` 采用词法启发式判定——任何有限小数均归为 $\\mathbb{Q}$、任何含 `sqrt`/`pi`/`π`/`e` 的非纯数字串均直接标为无理数 $\\mathbb{R}\\setminus\\mathbb{Q}$（如 `sqrt(4)` 也会被误判为无理数），且不支持复数 $\\mathbb{C}$ 识别；② `scale` 仅支持 `1:M` 缩小比例尺（不支持 `2:1` 放大比例尺）；③ `round` 使用 JS `toFixed`（受 IEEE-754 二进制表示影响，小数位限 `0..15`）。",
        "`powers10` 与 `parity` 全程使用精确 `BigInt`，可处理超长整数（受 `20M` 字符预算保护）。"
      ],
      "aka": [
        "数值格式化",
        "科学计数法",
        "四舍五入",
        "区间与不等式互转",
        "步长夹逼 encadrement",
        "十的幂",
        "数集归属 NZQR",
        "地图比例尺换算",
        "scientific notation",
        "interval inequality",
        "map scale converter"
      ]
    },
    "en": {
      "what": "**Number Format, Intervals, Sets & Scale Suite**: bundles ten numeric utilities rooted in **IEEE 754** rounding, **Archimedes-inspired** scientific notation, **BigInt** powers of `10` and parity, interval ↔ inequality notation, step *encadrement*, sign, digit rank, **Bourbaki** number-set classification, and cartographic `1:M` map scale.",
      "tips": [
        "**Implementation divergences**: (1) `set` is a syntactic heuristic—any finite float is classified as $\\mathbb{Q}$, any non-numeric string matching `/sqrt|π|pi|e/i` is blindly labeled irrational $\\mathbb{R}\\setminus\\mathbb{Q}$ (even `sqrt(4)`!), and complex numbers $\\mathbb{C}$ throw an error; (2) `scale` accepts reduction ratios `1:M` only (no enlargement scales like `2:1`); (3) `round` uses JS `toFixed` (`0..15` decimal places).",
        "`powers10` and `parity` use exact `BigInt` up to the 20M-character output budget."
      ],
      "aka": [
        "scientific notation",
        "decimal rounding",
        "powers of 10",
        "interval notation",
        "encadrement bracketing",
        "number sets NZQR",
        "sign parity check",
        "digit rank position",
        "map scale 1:M",
        "cartographic scale",
        "number formatting utilities"
      ]
    }
  },
  "d2-percent": {
    "zh": {
      "what": "**百分比、置信区间与分类评估指标**：涵盖比例百分比与变化率、**Edwin B. Wilson**（`1927`，《美国统计学会杂志》）二项比例得分置信区间与经典 Wald 区间、抽样误差边际（MOE），以及信息检索与机器学习中的 **Precision / Recall**（**Allen Kent 等**，`1955`）与 **$F_1$ 分数**（**C. J. van Rijsbergen**，`1979`）。",
      "tips": [
        "**重要近似口径声明**：本工具不计算连续正态分位 $\\Phi^{-1}(1-\\alpha/2)$，而是将置信水平 `level` 离散分档映射至标准 $z$ 值：`confidence` 支持 `≥0.99 (2.575829)`、`≥0.95 (1.959964)`、`≥0.90 (1.644854)` 与其余退化为 `80% (1.281552)`；`margin` 仅分三档（`≥0.99`、`≥0.95`、其余均按 `90%` 的 `1.644854`）。例如输入 `0.98` 会按 `95%` 档计算。",
        "小样本或 $\\hat{p}$ 接近 `0`/`1` 时请优先采用 Wilson 区间（Wald 区间可能越出 $[0, 1]$）；`rappel` 为 `precision` 的法语别名，同步输出 `Precision`、`Recall` 与 `F1`。"
      ],
      "aka": [
        "百分比与变化率",
        "比例换算",
        "置信区间计算",
        "Wald 置信区间",
        "Wilson 得分区间",
        "抽样误差边际 MOE",
        "精确率召回率",
        "F1 分数计算",
        "Precision Recall F1",
        "confidence interval calculator",
        "margin of error"
      ]
    },
    "en": {
      "what": "**Percentage, Confidence Interval & Classification Metrics**: combines percentage/ratio change, **Edwin B. Wilson's** (`1927`) binomial score interval alongside the Wald normal interval and margin of error, plus **Precision**, **Recall** (**Allen Kent et al.**, `1955`), and **$F_1$** (**C. J. van Rijsbergen**, `1979`).",
      "tips": [
        "**Critical quantile-step disclosure**: `level` is NOT evaluated via continuous $\\Phi^{-1}(1-\\alpha/2)$; instead, `confidence` snaps onto 4 discrete thresholds (`>=0.99 -> 2.575829`, `>=0.95 -> 1.959964`, `>=0.90 -> 1.644854`, else `80% -> 1.281552`), and `margin` snaps onto 3 thresholds (`>=0.99`, `>=0.95`, else `90% -> 1.644854`). Intermediate levels like `0.98` silently use the `95%` quantile.",
        "Prefer Wilson over Wald when $n$ is small or $\\hat{p}$ is near `0` or `1`; `rappel` aliases `precision` and prints all three metrics (`Precision`, `Recall`, `F1`)."
      ],
      "aka": [
        "percentage calculator",
        "percentage change",
        "Wilson confidence interval",
        "Wald binomial interval",
        "margin of error MOE",
        "precision recall F1",
        "F1 score calculator",
        "binary classification metrics",
        "proportion confidence interval",
        "survey error margin",
        "binomial interval"
      ]
    }
  },
  "d2-permutations": {
    "zh": {
      "what": "**排列、错排与字典序秩工具集**：基于 **Blaise Pascal**（`1654`）与 **Jacob Bernoulli**（`1713`《猜度术》）排列计数、**Pierre Raymond de Montmort**（`1708`）与 **Euler**（`1751`）全错排问题（*problème des rencontres*）以及 **Laisant–Lehmer**（`1888`/`1960`）阶乘进制秩映射，支持全排列、排列数、带重复序列、全错排与 1 起 `BigInt` 字典序秩/反秩。",
      "tips": [
        "**实现差异声明**：① `list` 与 `derangements` 把输入字符按位置视为互异元素，**不会对重复字符去重**（如 `AAB` 会输出 `6` 项含重复的 `AAB ABA AAB ABA BAA BAA`，而非多重集去重后的 `3` 项）；② `arrangements` 与 `arrangements-rep` 仅输出排列计数 $A(n,k)$ 与 $n^k$，不展开列表（带重复 $k$ 元组列举请选 `withrep`）。",
        "`rank`/`unrank` 要求元素互异且序号从 **1** 起（`ABC` 秩为 `1`，区别于 0 起 Cantor 展开）；`list`/`derangements` 全集呈 $n!$ 增长，受 `2M` 预算限制实际约 $n \\le 9$。"
      ],
      "aka": [
        "排列组合",
        "全排列列举",
        "排列数 nPr",
        "错排生成器",
        "全错位排列",
        "带重复排列",
        "字典序秩与反秩",
        "Lehmer 阶乘进制",
        "permutations",
        "derangements generator",
        "lexicographic rank unrank"
      ]
    },
    "en": {
      "what": "**Permutation, Derangement & Lehmer Rank Toolkit**: builds on **Pascal** (`1654`), **Jacob Bernoulli** (*Ars Conjectandi*, `1713`), **Montmort** (`1708`) and **Euler** (`1751`) derangements, and the **Laisant–Lehmer** factorial number system (`1888`/`1960`). Supports `count`/`arrangements`, `arrangements-rep`/`withrep`, `list`, `derangements`, and 1-based `BigInt` `rank`/`unrank`.",
      "tips": [
        "**Implementation divergences**: (1) `list` does **not deduplicate** repeated characters (e.g., `AAB` outputs `6` strings with duplicates rather than `3` unique multiset permutations); (2) `arrangements` and `arrangements-rep` return counts only ($A(n,k)$, $n^k$) without listing tuples (use `withrep` to list $n^k$ tuples).",
        "`rank`/`unrank` require distinct characters and are **1-based** (`ABC` has rank `1`); full enumeration fits the 2M-item budget up to $n = 9$."
      ],
      "aka": [
        "permutations",
        "permutation generator",
        "nPr arrangements",
        "arrangements with repetition",
        "k-tuples with repetition",
        "lexicographic rank unrank",
        "Lehmer code rank",
        "derangement generator",
        "Montmort derangements",
        "factoradic permutation",
        "full permutations list"
      ]
    }
  },
  "d2-pick": {
    "zh": {
      "what": "**Pick 定理（皮克定理）格点多边形计算器**：依据奥地利数学家 **Georg Alexander Pick** 于 `1899` 年发表的格点几何定理（经 **Hugo Steinhaus** `1950` 年《数学快照》广为传播）及 **Meister–Gauss**（`1769`）鞋带面积公式，使用纯 `BigInt` 计算整点简单多边形的面积 $A$、边界格点数 $B$ 与内部格点数 $I = A - \\frac{B}{2} + 1$。",
      "tips": [
        "**重要实现边界声明**：数学上皮克定理允许边界格点数 $B$ 为奇数（此时面积 $A$ 为半整数，如单位直角三角形 `(0,0);(1,0);(0,1)` 有 $B=3, I=0, A=0.5$），但**本工具当前仅接受面积为整数（即 $2A$ 与 $B$ 均为偶数）的格点多边形**，遇到半整数面积多边形会以「鞋带面积非整数」报错拒收。",
        "顶点坐标必须为整数且按顺时针或逆时针边界顺序排列（不可自交）；大坐标下采用 `BigInt` 鞋带与 GCD 计算，无浮点误差。"
      ],
      "aka": [
        "Pick 定理",
        "皮克定理",
        "格点多边形面积",
        "网格多边形内点",
        "鞋带公式",
        "边界格点计数",
        "整点多边形",
        "Pick's theorem",
        "Georg Pick 1899",
        "lattice polygon area",
        "shoelace GCD lattice"
      ]
    },
    "en": {
      "what": "**Pick's Theorem Calculator**: implements **Georg Alexander Pick's** `1899` lattice-polygon theorem ($A = I + \\frac{B}{2} - 1$, popularized by **Hugo Steinhaus**, `1950`) together with the **Meister–Gauss** (`1769`) shoelace formula in exact `BigInt` arithmetic to compute area $A$, boundary points $B$, and interior points $I$.",
      "tips": [
        "**Important implementation limitation**: while Pick's theorem mathematically holds for polygons with **odd** $B$ and half-integer area (such as unit triangle `(0,0);(1,0);(0,1)` with $A=0.5, B=3, I=0$), **this implementation currently requires integer area (even $2A$ and even $B$)** and throws on valid half-integer-area lattice polygons.",
        "Vertices must be integers ordered consecutively around a non-self-intersecting boundary; `BigInt` avoids large-coordinate floating-point drift."
      ],
      "aka": [
        "Pick's theorem",
        "Georg Pick 1899",
        "theoreme de Pick",
        "lattice polygon area",
        "shoelace formula",
        "interior lattice points",
        "boundary grid points",
        "integer polygon area",
        "grid polygon calculator",
        "Steinhaus Pick theorem",
        "2D lattice geometry"
      ]
    }
  },
  "d2-plot": {
    "zh": {
      "what": "**SVG 散点与函数绘图工具**：结合 **René Descartes**（`1637`）笛卡尔坐标图与 **W3C SVG 1.0**（`2001`）可缩放矢量图形标准，将离散二维点列 `(x,y)` 或区间 $[a, b]$ 上的等距采样函数 $f(x)$ 自动映射至 `600×360` 视口，输出完整的独立 `<svg>` 折线与散点代码。",
      "tips": [
        "**实现差异声明**：横纵轴按各自极值独立仿射缩放铺满画布（**非等比例正交坐标**，圆形数据可能被拉成椭圆），且点列默认按输入顺序用折线 `<polyline>` 依次连线（纯散点云观察请关注红色 `<circle>` 节点）；函数模式下 `log` 表示 $\\log_{10}$、`ln` 表示自然对数。",
        "输出为标准 `<svg>` XML 文本，可另存为 `.svg` 文件查看，适合 CTF 坐标隐写点云或鼠标轨迹还原；含无穷极点函数请避开奇点区间。"
      ],
      "aka": [
        "SVG 绘图",
        "矢量绘图生成",
        "函数图像生成",
        "二维散点绘图",
        "坐标点云可视化",
        "折线图 SVG",
        "坐标隐写绘图",
        "SVG function plotter",
        "point cloud SVG",
        "2D scatter plotter",
        "W3C SVG grapher"
      ]
    },
    "en": {
      "what": "**SVG Point & Function Plotter**: combines Cartesian plotting (**René Descartes**, `1637`) with the **W3C SVG 1.0** standard (`2001`), scaling 2D point lists or uniformly sampled univariate functions $f(x)$ on $[a,b]$ into a self-contained `600×360` `<svg>` polyline and scatter markup.",
      "tips": [
        "**Implementation disclosures**: `x` and `y` axes scale independently to fill the `600×360` viewport (non-orthonormal aspect ratio, so circles may appear stretched), and all points are connected in input order by `<polyline>` in addition to red `<circle>` dots; in `function` mode, `log` is $\\log_{10}$ and `ln` is natural log.",
        "Helpful for visualizing CTF `(x,y)` coordinate steganography or mouse-trace leaks directly as `.svg`; avoid sampling directly across poles where `evalF` is non-finite."
      ],
      "aka": [
        "SVG plot",
        "SVG plotter",
        "function grapher",
        "scatter plot SVG",
        "coordinate visualization",
        "point cloud plotter",
        "polyline generator",
        "2D point plotter",
        "W3C SVG chart",
        "traceur de points",
        "CTF coordinate plot"
      ]
    }
  },
  "d2-poly": {
    "zh": {
      "what": "**有理系数一元多项式代数套件**：融合 **Simon Stevin**（`1585`）多项式欧几里得除法、**René Descartes**（`1637`）有理根定理与 **Brook Taylor**（`1715`）泰勒展开，在精确有理多项式环 $\\mathbb{Q}[x]$ 上提供 `19` 项运算（求值、次数、1–3 阶导数、积分、四则、带余除法、首一 GCD、判别式、配方法、Taylor 展开、化简展开、有理因式分解与求根）。",
      "tips": [
        "**重要实现边界声明**：① `roots` 模式对三次及以上多项式因复根对象格式化缺陷当前会输出 `[object Object]`，高次有理根请改用 `factor` 模式（二次复根请用二次方程算子）；② `factor` 仅通过有理根定理拆分**有理一次因子**，不会分解无有理根的高次乘积（如 $(x^2+1)(x^2+2)$）；③ 仅支持关于 `x` 的一元多项式与 `1`–`3` 阶导数（不支持一般函数或任意 $n$ 阶符号求导）。",
        "`gcd` 返回 $\\mathbb{Q}[x]$ 上唯一的首一（monic）最大公因式；支持简写乘号（如 `3x^2`）与括号展开。"
      ],
      "aka": [
        "多项式运算",
        "多项式除法",
        "多项式带余除法",
        "多项式 GCD",
        "有理因式分解",
        "多项式导数积分",
        "多项式泰勒展开",
        "配方法判别式",
        "polynomial calculator",
        "polynomial GCD division",
        "Q[x] algebra"
      ]
    },
    "en": {
      "what": "**Rational Polynomial Algebra ($\\mathbb{Q}[x]$)**: implements `19` univariate operations grounded in **Simon Stevin's** polynomial Euclidean algorithm (`1585`), **René Descartes's** Rational Root Theorem (`1637`), and **Brook Taylor's** series (`1715`), including evaluation, degree, 1st–3rd derivatives, integral, arithmetic, division, monic GCD, quadratic discriminant/canonical form, shifted Taylor expansion, rational factoring, and roots.",
      "tips": [
        "**Important implementation caveats**: (1) in `roots` mode, degree $\\ge 3$ polynomials currently format complex root objects as `[object Object]`—use `factor` to recover exact rational roots (and the quadratic solver for complex quadratic roots); (2) `factor` extracts rational **linear** factors only and leaves products of higher-degree irreducibles like $(x^2+1)(x^2+2)$ unfactored; (3) restricted to univariate polynomials in `x` and derivatives up to order `3`.",
        "`gcd` returns the unique monic greatest common divisor over $\\mathbb{Q}[x]$."
      ],
      "aka": [
        "polynomial calculator",
        "polynomial GCD",
        "Euclidean polynomial division",
        "rational polynomial factoring",
        "Rational Root Theorem",
        "polynomial derivative integral",
        "polynomial Taylor expansion",
        "quadratic completing square",
        "polynomial discriminant",
        "polynomial expand simplify",
        "univariate Q[x] algebra"
      ]
    }
  },
  "d2-primes": {
    "zh": {
      "what": "**素数综合工具箱**：汇集从古希腊 **Eratosthenes**（约公元前 `240` 年）筛法到现代计算数论的八项核心运算——基于 **Miller–Rabin**（`1976`/`1980`；前 `12` 素数底在 $3.317\\times 10^{24}$ 内由 **Sorenson & Webster** `2015`/`2017` 证为确定性）的大数素性判定、**John M. Pollard**（`1975`）rho 质因数分解、埃氏筛素数表/计数 $\\pi(x)$、第 $n$ 个素数及前驱/后继/最近邻素数。",
      "tips": [
        "**边界与实现说明**：前 `12` 个素数底 Miller–Rabin 对所有 $< 3.317\\times 10^{24}$ 的整数 100% 确定，超过该阈值则属高置信概率素性测试；`next`/`prev`/`nearest` 仅返回紧邻单个素数（不支持直接求「后第 $k$ 个素数」）；`factor` 遇超大合数未完全分解时会明确标注「部分分解」。",
        "`list`/`count`/`nth` 直接建立全量埃氏筛表，受 `items=2M` 预算限制；更大范围的 $\\pi(x)$ 素数计数可使用基于 Lehmer 算法的专用计数算子。"
      ],
      "aka": [
        "素性测试",
        "质数判定",
        "质因数分解",
        "埃拉托斯特尼筛法",
        "素数表生成",
        "素数计数 π(x)",
        "第 n 个素数",
        "相邻素数查询",
        "Miller-Rabin primality",
        "Pollard rho factorization",
        "prime toolkit"
      ]
    },
    "en": {
      "what": "**Prime Number Toolkit**: spans from the **Sieve of Eratosthenes** (c. `240` BCE) to modern computational number theory—12-base **Miller–Rabin** primality (`1976`/`1980`, proven deterministic below $3.317\\times 10^{24}$ by **Sorenson & Webster**, `2015`/`2017`), **Pollard's rho** factorization (`1975`), sieve `list`/`count`, `nth` prime, and `next`/`prev`/`nearest` primes.",
      "tips": [
        "**Boundary disclosures**: 12-base Miller–Rabin is 100% deterministic below $3.317\\times 10^{24}$ and probabilistic above; `next`/`prev`/`nearest` return the immediate neighbor only (not the $k$-th next/previous prime); incomplete `factor` runs explicitly warn about unfactored cofactors.",
        "`list`, `count`, and `nth` materialize a full sieve capped by the `2M`-item budget; for $\\pi(x)$ beyond $2\\times 10^6$, use the dedicated Lehmer prime-counting operator."
      ],
      "aka": [
        "primality test",
        "Miller-Rabin test",
        "prime factorization",
        "Pollard rho",
        "sieve of Eratosthenes",
        "prime counting pi(x)",
        "nth prime",
        "next prime",
        "previous prime",
        "nearest prime",
        "BigInt prime checker"
      ]
    }
  },
  "d2-probability": {
    "zh": {
      "what": "**离散概率分布与期望套件**：汇集概率论五大奠基模型——**Thomas Bayes**（`1763`）与 **Laplace**（`1774`）条件概率 $P(A\\mid B)$、**Huygens / de Moivre**（`1657`/`1711`）无放回抽签超几何分布、**Jacob Bernoulli**（`1713`《猜度术》）二项分布、**Richard von Mises**（`1939`）生日悖论碰撞概率，以及 **Pascal–Fermat–Huygens**（`1654`/`1657`）离散期望与方差。",
      "principle": "针对大参数组合溢出做了数值加固：`draw`（超几何分布）先检验可行域 $[\\max(0,n-(N-K)), \\min(n,K)]$，中小规模用 `BigInt` 组合数比值 128 位定标求值，大规模退化为 Kahan 补偿 $\\log_{10}$ 下降阶乘比并标注 `< 1e-308` 下溢；`binomial` 在 $\\log_{10}$ 域计算 `P(X=k)`——当 $n \\le 20$ 时同时输出全部 $x=0..n$ 分布表，当 $n > 20$ 时改为输出期望 $np$ 与方差 $np(1-p)$；`birthday` 计算 $1 - \\prod_{i=0}^{n-1}(D-i)/D$。",
      "tips": [
        "**参数与模型假设说明**：① 超几何 `draw` 中 `n` 为总体 $N$、`k` 为成功个体 $K$、`draws` 为抽取数、`hits` 为命中数；② `birthday` 假设全年 `days` 天（默认 `365`）等概率均匀分布（忽略闰年与季节出生偏差），循环受 `steps` 预算限 $n \\le 200\\text{M}$；③ `expectation` 严格校验所有概率非负且之和在 $10^{-9}$ 内等于 `1`。",
        "CTF 与密码学评估 $b$ 位哈希碰撞时，由生日悖论可在约 $n \\approx \\sqrt{2^b} = 2^{b/2}$ 次采样附近快速估出 50% 碰撞风险。"
      ],
      "aka": [
        "条件概率",
        "超几何分布",
        "无放回抽签概率",
        "二项分布",
        "伯努利试验概率",
        "生日悖论",
        "哈希碰撞概率",
        "离散期望与方差",
        "hypergeometric binomial",
        "birthday paradox",
        "conditional probability"
      ]
    },
    "en": {
      "what": "**Discrete Probability & Expectation Suite**: covers five foundational models—conditional probability (**Bayes**, `1763`; **Laplace**, `1774`), hypergeometric urn drawing (**Huygens**, `1657`; **de Moivre**, `1711`), the binomial law (**Jacob Bernoulli**, *Ars Conjectandi*, `1713`), the birthday paradox (**Richard von Mises**, `1939`), and discrete expectation/variance (**Pascal–Fermat–Huygens**, `1654`/`1657`).",
      "principle": "`draw` validates feasible support $[\\max(0,n-(N-K)), \\min(n,K)]$ and switches between exact 128-bit scaled `BigInt` ratios and Kahan-compensated $\\log_{10}$ falling ratios (flagging `< 1e-308` underflow). `binomial` evaluates log-space `P(X=k)`, printing the full $x=0..n$ PMF table when $n \\le 20$ and switching to mean $np$ and variance $np(1-p)$ when $n > 20$.",
      "tips": [
        "**Parameter & model assumptions**: (1) in `draw`, `n` is population $N$, `k` is population successes $K$, `draws` is sample size, and `hits` is observed successes; (2) `birthday` assumes uniform `days` (default `365`, ignoring leap years); (3) `expectation` requires non-negative probabilities summing to `1` within $10^{-9}$.",
        "In cryptography, the birthday bound predicts ~50% hash-collision probability around $\\sqrt{D}$ samples."
      ],
      "aka": [
        "conditional probability",
        "hypergeometric distribution",
        "lottery draw probability",
        "binomial distribution",
        "Bernoulli trials PMF",
        "birthday problem",
        "birthday paradox von Mises",
        "hash collision probability",
        "discrete expectation variance",
        "expected value calculator",
        "Bayes probability calculator"
      ]
    }
  },
  "d2-quadratic": {
    "zh": {
      "what": "**一元二次方程 / 判别式 / 配方法**：源于古巴比伦数学（BM 13901，约公元前 1800 年）与花拉子米《代数学》（*Al-Jabr*，约公元 820 年）的配方法传统，「判别式」（discriminant）一词由 **J. J. Sylvester** 于 `1851` 年定名。本工具对有理系数二次方程 $a x^2 + b x + c = 0$（$a \\ne 0$）计算精确有理判别式 $\\Delta = b^2 - 4ac$、实根或共轭复根、配方法顶点式 $a(x-h)^2 + k$ 与顶点坐标 $(h, k)$。",
      "tips": [
        "系数直接从参数 `a`、`b`、`c` 读取（不解析主文本框中的多项式表达式），支持整数、分数 `p/q` 与小数。",
        "当 $\\Delta > 0$ 且为有理完全平方时输出精确最简分数根；当 $\\Delta < 0$ 时即使 $-\\Delta$ 为完全平方（如 $-16$），虚部仍经 IEEE-754 双精度 `Math.sqrt` 计算并标注「虚部近似」。",
        "本工具仅针对二次多项式（$a \\ne 0$），不含三次及以上高次判别式或一般 Tschirnhaus 消元变换。"
      ],
      "aka": [
        "二次方程求解",
        "一元二次方程",
        "判别式求根",
        "配方法顶点式",
        "二次函数标准形",
        "抛物线顶点",
        "求根公式",
        "共轭复根求解",
        "quadratic equation",
        "completing the square",
        "discriminant vertex"
      ]
    },
    "en": {
      "what": "**Quadratic Equation / Discriminant / Completing the Square**: rooted in Babylonian tablets (BM 13901, c. 1800 BCE) and al-Khwarizmi's *Al-Jabr* (c. 820 CE), with the term *discriminant* coined by **J. J. Sylvester** (`1851`). For rational $ax^2 + bx + c = 0$ ($a \\ne 0$), computes the exact rational discriminant $\\Delta = b^2 - 4ac$, real or complex conjugate roots, vertex form $a(x-h)^2 + k$, and vertex $(h, k)$.",
      "tips": [
        "Coefficients are read strictly from parameters `a`, `b`, and `c` (not parsed from a free-form polynomial string in the main box).",
        "Real rational roots ($\\Delta > 0$ a rational square) are emitted as exact fractions; for $\\Delta < 0$, the imaginary part is evaluated via IEEE-754 `Math.sqrt(-D)` even when $-\\Delta$ is a rational square.",
        "Covers degree-2 quadratics only; cubic/higher-degree discriminants and general Tschirnhaus reductions are not included."
      ],
      "aka": [
        "quadratic equation solver",
        "quadratic formula",
        "completing the square",
        "polynomial discriminant",
        "parabola vertex form",
        "canonical quadratic form",
        "complex quadratic roots",
        "rational quadratic solver",
        "second-degree equation",
        "delta discriminant",
        "formule quadratique"
      ]
    }
  },
  "d2-radioactivity": {
    "zh": {
      "what": "**放射性衰变计算器**：基于 **Ernest Rutherford** 与 **Frederick Soddy** 于 `1902–1903` 年确立的一阶指数衰变定律（以及 **Willard Libby** 于 `1949` 年创立的碳-14 定年法），按半衰期 $T_{1/2}$ 与时间 $t$ 计算剩余核素量 $N(t)$、活度 $A(t)$、衰变耗时 $t$ 及由观测残余比反推半衰期。",
      "tips": [
        "半衰期 `half` 与经过时间 `time` 仅需保持单位一致（秒、天、年均可）；`time` 模式要求目标剩余量满足 $0 < \\text{target} \\le N_0$。",
        "`halflife` 模式的观测剩余比例 `ratio` 须填写小数区间 $(0, 1)$（如 `0.25` 表示 25%），不可直接填百分数 `25`。",
        "`activity` 模式独立读取初始活度 `a0`（默认 `1000`），且不会把 `N₀` 乘以衰变常数 $\\lambda$ 自动换算为活度。"
      ],
      "aka": [
        "放射性衰变",
        "半衰期计算",
        "衰变常数",
        "放射性活度",
        "碳14定年",
        "指数衰变定律",
        "核素剩余量",
        "放射性测年",
        "radioactive decay",
        "half-life calculator",
        "radiometric dating"
      ]
    },
    "en": {
      "what": "**Radioactive Decay Calculator**: grounded in the first-order exponential decay law established by **Ernest Rutherford** and **Frederick Soddy** (`1902–1903`) and applied to radiometric dating by **Willard Libby** (`1949`). Computes remaining nuclei $N(t)$, activity $A(t)$, elapsed time $t$ to a target level, and half-life $T_{1/2}$ from an observed survival ratio.",
      "tips": [
        "Keep `half` and `time` in identical units (seconds, days, or years); `time` requires $0 < \\text{target} \\le N_0$.",
        "`halflife` expects `ratio` as a decimal fraction in $(0, 1)$ (e.g. `0.25` for 25%), not a percentage `25`.",
        "`activity` scales `a0` (default `1000`) directly by $e^{-\\lambda t}$ rather than deriving $A_0 = \\lambda N_0$ from `n0`."
      ],
      "aka": [
        "radioactive decay",
        "half-life calculator",
        "decay constant lambda",
        "nuclear activity",
        "exponential decay",
        "radiocarbon dating",
        "radiometric age",
        "isotope decay law",
        "remaining nuclei",
        "radioactivity period",
        "calcul radioactivite"
      ]
    }
  },
  "d2-random": {
    "zh": {
      "what": "**随机数 / 抽签 / 不放回抽样**：留空 `seed` 时使用密码学安全随机源（CSPRNG）与无偏拒绝采样；填写整数 `seed` 时切换为源于 **D. H. Lehmer**（`1949`）思想、采用 *Numerical Recipes*（`1992`）参数的 32 位可复现线性同余生成器（LCG），支持区间整数（`numbers`）、有放回抽签（`pick`）与无放回抽样（`draw`）。",
      "usage": "选择 `mode`：`numbers`（区间随机整数）、`pick`（从 `items` 有放回抽样）或 `draw`（从 `items` 无放回抽样）；可选填写 `seed` 以锁定可复现序列。\n\n```text\n可复现整数: mode=numbers, count=5, min=1, max=49, seed=12345 → 13, 26, 30, 18, 16\n可复现抽签: mode=draw, count=3, items=A B C D E, seed=12345 → D, E, C\n```",
      "tips": [
        "指定 `seed` 仅用于可复现模拟或测试向量；安全抽签或密钥场景请留空 `seed` 以启用 CSPRNG 拒绝采样。",
        "`seed` 只保留 `BigInt` 低 32 位（`uint32`），因此 `seed` 与 `seed + 2^32` 序列完全一致。",
        "有种子模式下以 `state % n` 取值：模 $2^{32}$ 的 LCG 低位比特周期较短（例如区间长度为 `2` 时会严格交替 `0,1,0,1`），且当 $n$ 不整除 $2^{32}$ 时存在轻微取模偏差。"
      ],
      "aka": [
        "可复现随机数",
        "LCG 随机序列",
        "线性同余生成器",
        "有放回抽签",
        "无放回抽样",
        "区间随机整数",
        "抽签工具",
        "伪随机数生成",
        "seeded PRNG",
        "LCG random numbers",
        "lottery draw"
      ]
    },
    "en": {
      "what": "**Random Numbers & Draw**: generates integers in `[min, max]` (`numbers`), sampling with replacement (`pick`), or sampling without replacement (`draw`), using either rejection-sampled CSPRNG (blank `seed`) or a reproducible 32-bit linear congruential generator (**D. H. Lehmer**, `1949`; *Numerical Recipes*, `1992`, $a=1664525, c=1013904223, m=2^{32}$) when `seed` is given.",
      "tips": [
        "Leave `seed` empty for unbiased CSPRNG output; use `seed` only for reproducible simulations or test vectors.",
        "`seed` masks to the low 32 bits (`uint32`), so `seed` and `seed + 2^32` produce identical streams.",
        "Seeded mode reduces via `state % n` directly from the low bits of a mod-$2^{32}$ LCG, which exhibits short low-bit periods for power-of-two spans (e.g., `n=2` alternates `0,1,0,1`) and slight modulo bias when $n \\nmid 2^{32}$."
      ],
      "aka": [
        "seeded random generator",
        "LCG PRNG",
        "linear congruential generator",
        "random integer sample",
        "draw without replacement",
        "pick with replacement",
        "reproducible PRNG",
        "random lottery draw",
        "CSPRNG sampler",
        "nombre aleatoire",
        "tirage au sort"
      ]
    }
  },
  "d2-relativity": {
    "zh": {
      "what": "**狭义相对论计算器**：基于 **Hendrik Lorentz**（`1904`）变换与 **Albert Einstein**（`1905`，《论动体的电动力学》）狭义相对论，由无量纲速度比 $\\beta = v/c \\in [0, 1)$ 计算洛伦兹因子 $\\gamma$、运动系时间膨胀 $t = \\gamma t_0$ 与长度收缩 $L = L_0 / \\gamma$。",
      "usage": "在 `beta`（或主输入框）输入速度与光速比值 $\\beta = v/c$（$0 \\le \\beta < 1$），并可选设置固有时间 `t0` 与固有长度 `L0`。\n\n```text\nbeta=0.8, t0=1, L0=1 -> γ = 1.6666666667, t = 1.6666666667, L = 0.6\n```",
      "tips": [
        "本工具仅接受无量纲光速比 $\\beta = v/c \\in [0, 1)$，拒绝负值或 $\\beta \\ge 1$；若需直接输入 `m/s` 速度请使用 `d3-timedilation`。",
        "固有时间 $t_0$ 与固有长度 $L_0$ 可采用任意一致单位；$\\gamma, t, L$ 在双精度浮点下按最多 10 位小数输出，当 $\\beta$ 极接近 `1`（如 $1 - 10^{-15}$）时 $1 - \\beta^2$ 会受浮点相消影响。"
      ],
      "aka": [
        "狭义相对论",
        "洛伦兹因子",
        "时间膨胀",
        "长度收缩",
        "尺缩钟慢",
        "爱因斯坦相对论",
        "双生子佯谬计算",
        "相对论速度比",
        "Lorentz factor",
        "time dilation",
        "length contraction"
      ]
    },
    "en": {
      "what": "**Special Relativity Calculator**: based on **Hendrik Lorentz** (`1904`) and **Albert Einstein** (`1905`, *On the Electrodynamics of Moving Bodies*), computing the Lorentz factor $\\gamma$, time dilation $t = \\gamma t_0$, and length contraction $L = L_0 / \\gamma$ from dimensionless speed $\\beta = v/c \\in [0, 1)$.",
      "usage": "Enter speed ratio `beta` ($0 \\le \\beta < 1$) and optional proper time `t0` and proper length `L0`.\n\n```text\nbeta=0.8, t0=1, L0=1 -> γ = 1.6666666667, t = 1.6666666667, L = 0.6\n```",
      "tips": [
        "Velocity must be passed as a dimensionless fraction of $c$ ($0 \\le \\beta < 1$); use `d3-timedilation` for direct `m/s` velocity input.",
        "`t0` and `L0` may use any consistent physical units; near $\\beta \\to 1^-$, IEEE-754 double evaluation of $1 - \\beta^2$ loses precision to catastrophic cancellation."
      ],
      "aka": [
        "special relativity",
        "Lorentz factor",
        "time dilation",
        "length contraction",
        "relativistic gamma",
        "beta speed of light",
        "Einstein relativity calculator",
        "Lorentz contraction",
        "proper time dilation",
        "dilatation du temps",
        "twin paradox calculator"
      ]
    }
  },
  "d2-root": {
    "zh": {
      "what": "**平方根 / 立方根 / $n$ 次根计算器**：承袭自古巴比伦（YBC 7289，约公元前 1800 年）与亚历山大里亚海伦（*Metrica*，约公元 60 年）的开方传统。对任意大整数支持 `BigInt` 精确整根判定（突破 $2^{53}$ 浮点限制），对非完全幂整数给出基于对数的科学计数近似，并支持小数浮点开方与负数奇次实根。",
      "principle": "对纯整数字符串先计算位数并校核 `bigSteps` 预算，调用 `irootB(|n|, k)`：**通过指数倍增定位上界（`hi <<= 1n`）再执行 `BigInt` 二分搜索**求下取整整数 $k$ 次根 $r = \\lfloor |n|^{1/k} \\rfloor$。若 $r^k = |n|$ 则输出完全精确整数根；否则截取前 15 位有效数字配合 $\\log_{10}$ 换算输出 12 位小数科学计数近似，避免大整数转 `Number` 溢出；`nth` 模式限定根指数 $n \\in [1, 64]$。",
      "tips": [
        "在 RSA 小公钥指数攻击（如 $e=3$ 且 $m^3 < N$）中，可用 `cbrt` 或 `nth` 对大整数密文精确开根恢复明文。",
        "本工具仅返回实数主根：负数偶次根报错，不输出复数根（如立方根的 2 个共轭复根），也不做符号根式化简（如 $\\sqrt{8} = 2\\sqrt{2}$）。"
      ],
      "formulas": [
        {
          "tex": "r = \\lfloor N^{1/k} \\rfloor \\iff r^k \\le N < (r+1)^k, \\qquad k \\in \\{1, \\dots, 64\\}",
          "caption": "BigInt 整数 k 次根精确判定与二分搜索目标"
        }
      ],
      "aka": [
        "大整数开方",
        "平方根计算",
        "立方根计算",
        "n 次方根",
        "精确整数开根",
        "RSA 小指数开根",
        "BigInt iroot",
        "sqrt cbrt",
        "nth root calculator",
        "exact integer root",
        "radical root"
      ]
    },
    "en": {
      "what": "**Square, Cube & $n$-th Root Calculator**: continuing the root-extraction tradition from Babylonian tablet YBC 7289 (c. 1800 BCE) and Heron of Alexandria (*Metrica*, c. 60 CE). Computes exact `BigInt` integer roots beyond the $2^{53}$ double limit, log-mantissa scientific approximations for non-perfect powers, floating-point roots, and odd real roots of negatives.",
      "principle": "For integer inputs, checks `bigSteps` from digit count and runs `irootB(|n|, k)` using **exponential galloping (`hi <<= 1n`) followed by `BigInt` binary search** to find $r = \\lfloor |n|^{1/k} \\rfloor$. Returns an exact `BigInt` when $r^k = |n|$; otherwise computes a base-10 log-mantissa approximation (`12` decimal places + exponent) from the top 15 digits to avoid IEEE-754 overflow. `nth` supports $n \\in [1, 64]$.",
      "tips": [
        "Ideal for small-exponent RSA attacks ($m^e < N$) because `BigInt` integer roots stay exact far beyond $2^{53}$.",
        "Computes principal real roots only: even roots of negative numbers error, complex roots of unity are omitted, and symbolic surd simplification (e.g., $\\sqrt{8} = 2\\sqrt{2}$) is not performed."
      ],
      "formulas": [
        {
          "tex": "r = \\lfloor N^{1/k} \\rfloor \\iff r^k \\le N < (r+1)^k, \\qquad k \\in \\{1, \\dots, 64\\}",
          "caption": "Exact integer k-th root invariant solved by BigInt binary search"
        }
      ],
      "aka": [
        "square root calculator",
        "cube root calculator",
        "nth root calculator",
        "BigInt integer root",
        "exact perfect power root",
        "RSA small exponent root",
        "radical calculator",
        "principal real root",
        "racine carree",
        "racine cubique",
        "racine nieme"
      ]
    }
  },
  "d2-schedule": {
    "zh": {
      "what": "**赛程编排综合工具**：基于经典圆桌轮转法（**Richard Schurig** `1886` / 贝格尔表）与淘汰树结构，支持四种赛制：单循环赛（`roundrobin`，自动补奇数 `BYE`）、相邻配对汇总（`pairs`）、$4k$ 人双打轮转（`americano`）及顺序单败淘汰树（`bracket`）。",
      "tips": [
        "**实现差异声明**：`americano` 采用固定首人循环移位，在 $n=4$ 时每位选手恰与其余 3 人各搭档一次；但在 $n=4k \\ge 8$ 时（如 8 人 7 轮）相邻编号会重复搭档且部分组合不会成为搭档，**并非**严格均衡的 Whist 双打全搭档赛程。",
        "`pairs` 模式仅将名单两两分组并报告循环总场次，不展开具体每轮对阵（固定搭档逐轮对阵见 `e4-pairs`，每 4 人独立成组见 `d4-americano`）；`bracket` 按输入顺序在末尾补 `BYE`，不含种子避让排位。",
        "所有模式受 $n^2 \\le 2\\text{M}$ 预算约束，最大可编排上千名选手。"
      ],
      "aka": [
        "赛程生成",
        "单循环赛程",
        "贝格尔编排法",
        "圆桌轮转赛",
        "单败淘汰签表",
        "淘汰赛树",
        "双打配对赛程",
        "Americano 轮转",
        "tournament schedule",
        "round-robin bracket",
        "fixture generator"
      ]
    },
    "en": {
      "what": "**Tournament Schedule Generator**: built on the classical circle method (**Richard Schurig**, `1886`; **Johann Berger** tables) and knockout trees, supporting four modes: single `roundrobin` (with automatic `BYE`), adjacent `pairs` team summary, cyclic $4k$-player `americano` doubles rotation, and sequential single-elimination `bracket`.",
      "tips": [
        "**Implementation note**: `americano` rotates `[0, ...rotatedRest]` over $4k-1$ rounds—exact for $n=4$, but for $n=4k \\ge 8$ adjacent indices partner repeatedly while some pairs never partner (it is not a balanced Whist tournament design).",
        "`pairs` only forms adjacent teams and prints the total match count (use `e4-pairs` for full fixed-team rounds, and `d4-americano` for independent 4-player pods).",
        "`bracket` appends trailing `BYE` slots in input order without tournament seeding placement."
      ],
      "aka": [
        "tournament scheduler",
        "round-robin generator",
        "Berger tables",
        "circle method schedule",
        "elimination bracket",
        "knockout tree generator",
        "Americano doubles",
        "fixture generator",
        "match pairing scheduler",
        "all-play-all league",
        "generateur championnat"
      ]
    }
  },
  "d2-series": {
    "zh": {
      "what": "**经典数列与连分数工具**：涵盖 **Fibonacci**（《算盘书》`1202`）与 **Édouard Lucas**（`1878`）大整数数列、调和数 $H_n$ 精确分数（**Nicole Oresme** 约 `1350` 年证其发散）、有理数欧几里得连分数展开、二次无理数 $\\sqrt{D}$ 周期连分数（**Joseph-Louis Lagrange** `1770` 定理）以及连分数数值求值。",
      "principle": "`fibonacci`/`lucas` 采用 $O(\\log n)$ 快速倍增（`fibPairBig`）精确计算大整数（受 `chars`/`bigSteps` 预算约束）；`harmonic` 用有理 `BigInt` 累加 $1/1 + \\dots + 1/n$ 输出最简分数及 12 位小数预览；`cf` 对 `a/b` 执行辗转相除；`sqrtcf` 运行整数三元组递推 $(m,d,a)$ 直到 $a = 2\\lfloor\\sqrt{D}\\rfloor$ 捕获最小周期；`evalcf` 在 IEEE-754 双精度下自末项倒推求值。",
      "tips": [
        "在 RSA Wiener 小解密指数攻击（`1990`）中，将 $e/N$ 经 `cf` 展开为连分数即可检查其渐近分数候选；`sqrtcf` 周期可用于求解 Pell 方程 $x^2 - Dy^2 = \\pm 1$。",
        "**实现边界披露**：`cf` 模式使用 JS `BigInt` 向零截断除法，对负分数（如 `-7/3`）会输出非规范负偏商 `[-2; -3]` 而非下取整规范连分数 `[-3; 1, 2]`。",
        "`sqrtcf` 内置步数守卫 $2\\lfloor\\sqrt{D}\\rfloor + 2$：绝大多数 $D$ 均能收敛，但极少数周期超过 $2\\sqrt{D}$ 的特例（如 $D = 1726$，真实周期为 `88`）会触发收敛上限报错。"
      ],
      "aka": [
        "斐波那契数列",
        "卢卡斯数列",
        "调和数精确分数",
        "调和级数",
        "连分数展开",
        "周期连分数",
        "佩尔方程连分数",
        "Wiener 攻击连分数",
        "continued fraction",
        "Fibonacci fast doubling",
        "Lucas sequence"
      ]
    },
    "en": {
      "what": "**Sequences & Continued Fractions**: computes arbitrary-precision **Fibonacci** (*Liber Abaci*, `1202`) and **Lucas** (`1878`) numbers, exact rational harmonic numbers $H_n$ (**Oresme**, c. `1350`), Euclidean continued fractions (`cf`), periodic continued fractions of $\\sqrt{D}$ (**Lagrange**, `1770`), and numeric continued-fraction evaluation (`evalcf`).",
      "principle": "`fibonacci`/`lucas` uses $O(\\log n)$ `fibPairBig` fast doubling with digit-budget checks; `harmonic` sums $1/k$ in exact reduced `BigInt` rationals plus a 12-decimal preview; `cf` runs `BigInt` Euclidean division; `sqrtcf` iterates $(m,d,a)$ until $a = 2\\lfloor\\sqrt{D}\\rfloor$ to capture the period of $\\sqrt{D}$; `evalcf` evaluates bottom-up in IEEE-754 double.",
      "tips": [
        "Use `cf` on `e/N` for RSA Wiener's attack (`1990`), and `sqrtcf` for Pell's equation $x^2 - D y^2 = \\pm 1$.",
        "**Implementation disclosures**: `cf` uses truncating `BigInt` division (`/`), so negative inputs like `-7/3` yield non-canonical `[-2; -3]` rather than canonical floor-division `[-3; 1, 2]`.",
        "`sqrtcf` caps period search at $2\\lfloor\\sqrt{D}\\rfloor + 2$ steps, which rejects rare discriminants whose true period exceeds $2\\sqrt{D}$ (for example, $D = 1726$ has period `88`)."
      ],
      "aka": [
        "Fibonacci sequence",
        "Lucas numbers",
        "harmonic number fraction",
        "continued fraction",
        "sqrt periodic continued fraction",
        "Pell equation CF",
        "Wiener attack CF",
        "fast doubling Fibonacci",
        "Euclidean continued fraction",
        "fractions continues",
        "nombre harmonique"
      ]
    }
  },
  "d2-solver24": {
    "zh": {
      "what": "**24 点 / Krypto / Mathador 算术表达式搜索器**：面向经典 24 点（**Robert Sun** `1988` 推广）、Krypto（**Daniel Yovich** `1963`）与法国教学游戏 Mathador（**Éric Trouillot** `1999`），使用 `+ − × ÷` 与括号将给定的全部数字各用一次，搜索满足目标值（默认 `24`）的算式。",
      "tips": [
        "支持分数与负值中间结果，可求解 `3 3 8 8`、`1 5 5 5`、`4 4 10 10` 等经典难题；输入数字会经 `Math.round` 取整。",
        "**规则边界披露**：本工具要求**全部输入数字各用一次**且仅返回首个命中式，不计算 Mathador 运算得分（`+`1/`−`2/`×`1/`÷`3 及 13 分全运算符 *coup Mathador*），也不允许仅用部分数字凑数。",
        "若需无浮点误差的 `BigInt` 精确有理数搜索或强制整数中间值（Le Compte Est Bon / Countdown 规则），请使用 `d3-countdown`。"
      ],
      "aka": [
        "24 点求解器",
        "算 24 点",
        "Krypto 求解",
        "Mathador 算术",
        "四则运算凑数",
        "目标数算式搜索",
        "扑克 24 点",
        "24 game solver",
        "Krypto card game",
        "Mathador solver",
        "target arithmetic solver"
      ]
    },
    "en": {
      "what": "**24 Game / Krypto / Mathador Solver**: covers the 24 Game (popularized by **Robert Sun**, `1988`), Krypto (**Daniel Yovich**, `1963`), and Mathador (**Éric Trouillot**, `1999`), finding a parenthesized `+ − × ÷` expression combining every supplied number once to reach a target value (default `24`).",
      "tips": [
        "Allows fractional and negative intermediates (solving `3 3 8 8`, `1 5 5 5`, etc.); input numbers are rounded via `Math.round`.",
        "**Rule divergences**: every input number must be used once, only the first matching expression is returned, and Mathador operator scoring (`+`1/`-`2/`*`1/`/`3, 13-pt *coup Mathador*) is not computed.",
        "For exact `BigInt` rational search or strict integer-only intermediate rules (Countdown / *Le Compte Est Bon*), use `d3-countdown`."
      ],
      "aka": [
        "24 game solver",
        "make 24 calculator",
        "Krypto solver",
        "Mathador solver",
        "arithmetic puzzle solver",
        "four-operation target solver",
        "card 24 solver",
        "expression search",
        "target number arithmetic",
        "solveur 24",
        "coup Mathador"
      ]
    }
  },
  "d2-special": {
    "zh": {
      "what": "**数学特殊函数计算器**：提供高斯误差函数 $\\operatorname{erf}(x)$（**J. W. L. Glaisher** `1871` 年命名）、补误差函数 $\\operatorname{erfc}(x)$、道森积分 $F(x)$（**H. G. Dawson** `1897`）、欧拉伽马函数 $\\Gamma(x)$（**Leonhard Euler** `1729–1730`，**Legendre** `1809` 定记号）与实数广义阶乘 $\\Gamma(x+1)$ 的双精度数值近似。",
      "principle": "`erf` 采用 **Abramowitz & Stegun (1964) 公式 7.1.26** 五项有理逼近（最大绝对误差 $\\le 1.5\\times 10^{-7}$），`erfc` 直接计算 $1 - \\operatorname{erf}(x)$；`dawson` 在 $|x|\\le 4$ 用 1000 等分 Simpson 积分、在 $|x|>4$ 改用三项渐近级数 $\\frac{1}{2x}(1 + \\frac{1}{2x^2} + \\frac{3}{4x^4})$；`gamma` 对正整数 $1..171$ 精确连乘，其余实数用 **Lanczos (1964)**（$g=7$）逼近与欧拉反射公式 $\\Gamma(x)=\\pi/(\\sin(\\pi x)\\Gamma(1-x))$，`factorial` 调用 $\\Gamma(x+1)$。输出统一格式化为最多 12 位小数。",
      "tips": [
        "**精度与分段边界披露**：输出虽显示至多 12 位小数，但 `erf` 真实精度约 7 位有效数字（如 `erf(1) = 0.842700689748`，真值 `0.842700792950`）；`erfc(x) = 1 - erf(x)` 在 $x \\gtrsim 4$ 时相对误差显著放大；`dawson` 在 $|x|=4$ 处因切换渐近展开存在约 $8\\times 10^{-5}$ 的轻微跳变。",
        "**极点实现边界披露**：$\\Gamma(x)$ 在 $0, -1, -2, \\dots$ 理论上均为简单极点；本工具对 `x = 0` 会正常报错，但对负整数（如 `-1, -2`）因 IEEE-754 下 `Math.sin(-k\\pi)` 非严格为零，会返回量级约 $10^{15}\\sim 10^{16}$ 的有限浮点伪值而非抛错，输入时请主动避开非正整数。",
        "$\\Gamma(0.5) = \\sqrt{\\pi} \\approx 1.772453850906$；$x > 171$ 时超出 double 上界报错；大整数精确 $n!$ 请使用 `math-factorial`。"
      ],
      "aka": [
        "特殊函数计算",
        "高斯误差函数",
        "误差函数 erf",
        "补误差函数 erfc",
        "道森积分",
        "欧拉伽马函数",
        "实数广义阶乘",
        "Lanczos 逼近",
        "special functions",
        "gamma erf dawson",
        "Dawson integral"
      ]
    },
    "en": {
      "what": "**Special Mathematical Functions**: numerically evaluates the Gaussian error function $\\operatorname{erf}(x)$ (named by **J. W. L. Glaisher**, `1871`), complementary error function $\\operatorname{erfc}(x)$, **H. G. Dawson**'s integral (`1897`), **Leonhard Euler**'s Gamma function $\\Gamma(x)$ (`1729–1730`, notation by **Legendre**, `1809`), and generalized real factorial $\\Gamma(x+1)$.",
      "principle": "`erf` uses **Abramowitz & Stegun (1964) 7.1.26** (max abs error $\\le 1.5 \\times 10^{-7}$) and `erfc` evaluates $1 - \\operatorname{erf}(x)$; `dawson` uses 1000-step Simpson quadrature on $|x|\\le 4$ and a 3-term asymptotic series for $|x|>4$; `gamma` uses an exact loop for integers $1..171$ and **Lanczos (1964)** ($g=7$) with Euler reflection otherwise; `factorial` evaluates $\\Gamma(x+1)$. Results are formatted to up to 12 decimal places.",
      "tips": [
        "**Accuracy disclosures**: although printed to 12 decimals, `erf` is accurate to ~7 digits (A&S 7.1.26), `erfc(x) = 1 - erf(x)` loses severe relative accuracy for $x \\gtrsim 4$, and `dawson` exhibits a $\\sim 8\\times 10^{-5}$ seam at $|x|=4$.",
        "**Pole behavior disclosure**: mathematically $\\Gamma(x)$ has poles at all $x \\in \\{0, -1, -2, \\dots\\}$; while `gamma(0)` throws, negative integers such as `-1` or `-2` do not throw because IEEE-754 `Math.sin(-k\\pi) \\ne 0`, yielding huge finite artifacts ($\\sim 10^{16}$)—avoid non-positive integers.",
        "For exact large integer $n!$ beyond $170!$, use `math-factorial`."
      ],
      "aka": [
        "special functions",
        "error function erf",
        "Gauss error function",
        "complementary erfc",
        "Dawson integral",
        "Dawson function",
        "Euler gamma function",
        "Lanczos gamma",
        "fractional factorial",
        "fonction erreur",
        "fonction Dawson"
      ]
    }
  },
  "d2-stats": {
    "zh": {
      "what": "**描述性统计分析器**：整合经典毕达哥拉斯三均值（算术/几何/调和平均）、加权算术平均、中位数、众数、极差、总体与 **Bessel** 校正（`1838`）样本方差/标准差（**Karl Pearson** `1894`、**R. A. Fisher** `1918`）、四分位数（$Q_1,Q_2,Q_3,\\mathrm{IQR}$）、任意分位数 `q` 与频数表（`draws`）共 14 项模式。",
      "tips": [
        "四分位数与 `quantile` 采用连续线性插值 `pos = (n-1)*q`（即 R/NumPy 默认的 **Hyndman & Fan 1996 Type-7** 约定），与部分教材按 $N/4$ 取中点的离散分位法在偶数样本上可能略有差异。",
        "`n = 1` 时样本方差与样本标准差按 `0` 返回（而非未定义）；`summary` 输出总体方差与总体/样本标准差，单独查看样本方差请选 `mode=variance`。",
        "`weighted` 仅计算加权算术平均（不含加权几何/调和平均）；`draws` 仅输出经验频次与占比，不做期望偏差或卡方显著性检验。"
      ],
      "aka": [
        "描述性统计",
        "算术几何调和平均",
        "加权平均",
        "均值方差标准差",
        "样本方差",
        "中位数众数",
        "四分位数 IQR",
        "分位数计算",
        "频数分布统计",
        "descriptive statistics",
        "variance standard deviation"
      ]
    },
    "en": {
      "what": "**Descriptive Statistics Suite**: combines the classical Pythagorean means (arithmetic, geometric, harmonic), weighted arithmetic mean, median, mode, population and **Bessel**-corrected (`1838`) sample variance/stddev (**Karl Pearson**, `1894`; **R. A. Fisher**, `1918`), quartiles (`Q1/Q2/Q3/IQR`), arbitrary quantiles `q`, and empirical frequencies (`draws`).",
      "tips": [
        "Quantiles and quartiles follow linear `(n-1)*q` interpolation (**Hyndman & Fan 1996** Type-7), which can differ slightly from discrete $N/4$-index textbook conventions.",
        "For `n = 1`, sample variance and standard deviation return `0` rather than `NaN`; use `mode=variance` to view both population and sample variance.",
        "`weighted` computes weighted arithmetic mean only (not weighted geometric/harmonic); `draws` prints counts and percentages without statistical hypothesis tests."
      ],
      "aka": [
        "descriptive statistics",
        "mean median mode",
        "variance standard deviation",
        "Bessel corrected variance",
        "quartiles IQR",
        "quantile percentile",
        "geometric harmonic mean",
        "weighted average",
        "frequency distribution",
        "ecart type",
        "moyenne ponderee"
      ]
    }
  },
  "d2-triangle": {
    "zh": {
      "what": "**三角形全要素求解器**：综合欧几里得《几何原本》与 **Jamshid al-Kashi**（`1427`）余弦定理、正弦定理及**亚历山大里亚海伦**（*Metrica*，约公元 `60` 年）面积公式，支持已知三边（`sss`）、两边夹角（`sas`）、两角夹边（`asa`）或直角三角形任意两边（`right`），求解三边 $a,b,c$、三角 $A,B,C$（度）、面积、周长与外接圆半径 $R$。",
      "principle": "键名经 `parseKeyVals` 统一转小写后联立余弦定理与正弦定理解算：`sss` 校验三角不等式后由三边求角；`sas` 以 `a,b` 为两边、`c` 为夹角 $C^\\circ$；`asa` 以 `a,b` 为角 $A^\\circ, B^\\circ$、`c` 为夹边；`right` 固定 $C = 90^\\circ$，自动识别两直角边（`a,b`）或一直角边与斜边（`a,c` / `b,c`）；最后由 Heron 公式求面积 $S$ 及 $R = abc/(4S)$。",
      "tips": [
        "参数键名一律小写：`sas` 里 `c` 是夹角 $C$（度），`asa` 里 `a,b` 是两底角 $A,B$（度），`right` 里 `c` 为斜边（对应参考示意图中顶点 $A,B,C$ 处的内角 $\\alpha,\\beta,\\gamma$ 与对边 $a,b,c$）。",
        "**实现边界披露**：`right` 模式未对斜边大于直角边做前置校验，若误填 $a \\ge c$ 或 $b \\ge c$ 将输出 `NaN`。",
        "不含存在双解歧义的 SSA（两边一对角）及已知面积反推边角模式。"
      ],
      "aka": [
        "三角形求解",
        "解三角形",
        "余弦定理计算",
        "正弦定理计算",
        "海伦公式面积",
        "外接圆半径",
        "直角三角形求解",
        "SSS SAS ASA",
        "triangle solver",
        "Heron area formula",
        "law of cosines"
      ]
    },
    "en": {
      "what": "**Triangle Solver**: applies the Law of Cosines (**Euclid** *Elements*; **Jamshid al-Kashi**, `1427`), Law of Sines, and **Heron of Alexandria**'s area formula (*Metrica*, c. `60` CE) to solve all three sides $a,b,c$, angles $A,B,C$ (degrees), area, perimeter, and circumradius $R$ from SSS, SAS, ASA, or right-triangle inputs.",
      "tips": [
        "Keys are lowercased and overloaded: `c` is angle $C^\\circ$ in `sas`, `a,b` are angles $A^\\circ, B^\\circ$ in `asa`, and `c` is the hypotenuse ($C=90^\\circ$) in `right` (matching $\\alpha,\\beta,\\gamma$ at vertices $A,B,C$ opposite $a,b,c$ in the reference diagram).",
        "**Boundary disclosure**: `right` mode does not guard against `a >= c` or `b >= c`, which yields `NaN` from `Math.sqrt`.",
        "Ambiguous SSA and area-based inverse triangle problems are omitted."
      ],
      "aka": [
        "triangle solver",
        "law of cosines",
        "law of sines",
        "Heron formula",
        "triangle circumradius",
        "SSS SAS ASA solver",
        "right triangle calculator",
        "triangle area perimeter",
        "trigonometry solver",
        "inconnues triangle",
        "Pythagorean triangle"
      ]
    }
  },
  "d2-zeckendorf": {
    "zh": {
      "what": "**Zeckendorf 表示 / 斐波那契编码**（OEIS A014417）：基于比利时数学家 **Édouard Zeckendorf**（`1939` 年证出、`1972` 年发表；**Gerrit Lekkerkerker** `1952` 年亦独立陈述）的唯一分解定理，将任意正整数唯一表示为互不相邻的 Fibonacci 数（$F_2=1, F_3=2, F_4=3, F_5=5, \\dots$）之和，编码为不含连续 `1` 的二进制位串。",
      "tips": [
        "**格式区分**：本工具输出从高位到低位（大端序）的纯 Zeckendorf 位串（如 $19 = 13+5+1 \\to \\texttt{101001}$，禁止 `11`）；信息论中 **Fraenkel & Klein**（`1996`）通用斐波那契前缀码会将其反序并追加终止位 `1`（如 `1001011`）以 `11` 作为自同步帧尾。",
        "仅接受正整数 $n \\ge 1$（`0` 报错）；需要编码 `0` 或负整数时可使用负下标斐波那契编码 `e2-negafib` / `d4-negafib-coding`。"
      ],
      "aka": [
        "Zeckendorf 表示",
        "齐肯多夫定理",
        "斐波那契编码",
        "斐波那契进制",
        "无连续1位串",
        "不相邻斐波那契和",
        "OEIS A014417",
        "Zeckendorf representation",
        "Fibonacci coding",
        "Fibonacci base",
        "codage Fibonacci"
      ]
    },
    "en": {
      "what": "**Zeckendorf / Fibonacci Representation** (OEIS A014417): grounded in **Édouard Zeckendorf**'s theorem (proved `1939`, published `1972`; independently stated by **Gerrit Lekkerkerker**, `1952`), uniquely expressing every positive integer as a sum of non-consecutive Fibonacci numbers ($F_2=1, F_3=2, F_4=3, F_5=5, \\dots$) without adjacent `1`s.",
      "tips": [
        "**Format distinction**: this op emits canonical big-endian Zeckendorf bits without `11` (e.g., $19 \\to \\texttt{101001}$), whereas universal **Fraenkel & Klein** (`1996`) Fibonacci prefix coding reverses those bits and appends a terminating `1` (`1001011`).",
        "Requires positive integers $n \\ge 1$ (`0` is rejected); use `e2-negafib` or `d4-negafib-coding` to represent zero or negative integers."
      ],
      "aka": [
        "Zeckendorf representation",
        "Zeckendorf theorem",
        "Fibonacci base",
        "Fibonacci numeral system",
        "non-consecutive Fibonacci sum",
        "OEIS A014417",
        "Fibonacci coding",
        "Zeckendorf decomposition",
        "golden ratio integer base",
        "codage de Fibonacci",
        "representation Zeckendorf"
      ]
    }
  },
  "d3-ami": {
    "zh": {
      "what": "**AMI 交替传号反转码（Alternate Mark Inversion）**：源于 `1962` 年美国贝尔实验室 T1 数字载波系统并载入 **ITU-T G.703** 的经典三电平双极性基带线路编码，通过令连续比特 `1` 正负交替消除直流分量。",
      "tips": [
        "编码端首个比特 `1` 固定输出正极性 `+`（不提供以负极性 `-` 起始的切换开关）；非 `0/1` 字符会被自动忽略，全非 `0/1` 输入报错。",
        "解码端将 `+`/`-`/`+1`/`-1`/`1` 一律还原为 `1`，刻意不校验连续极性违例（bipolar violation），也不执行 B8ZS/HDB3 长连零替换解扰或时钟恢复。"
      ],
      "aka": [
        "AMI 编码",
        "交替传号反转码",
        "双极性归零码",
        "三电平线路码",
        "T1 线路编码",
        "传号交替反转",
        "基带线路码",
        "AMI encoding",
        "Alternate Mark Inversion",
        "bipolar line code",
        "DS1 E1 AMI"
      ]
    },
    "en": {
      "what": "**AMI (Alternate Mark Inversion)**: a bipolar three-level baseband line code introduced for the **Bell Labs T1** digital carrier (`1962`) and standardized in **ITU-T G.703**, alternating the polarity of consecutive `1` bits to suppress DC bias.",
      "tips": [
        "Encoding always starts the first `1` bit with positive polarity `+` (no initial-negative toggle) and ignores non-binary characters.",
        "Decoding maps `+`, `-`, `+1`, `-1`, and `1` to `1` without checking bipolar alternation violations or decoding B8ZS/HDB3 zero-substitution sequences."
      ],
      "aka": [
        "AMI code",
        "Alternate Mark Inversion",
        "bipolar line code",
        "three-level line coding",
        "T1 carrier AMI",
        "DS1 E1 line code",
        "ITU-T G.703 AMI",
        "bipolar RZ encoding",
        "telecommunications line code",
        "codage AMI",
        "DC-free bipolar code"
      ]
    }
  },
  "d3-anacyclic": {
    "zh": {
      "what": "**异词倒读对（Anacyclique / Semordnilap）**：法语文字游戏称倒读仍成有效词为 *anacyclique*，英语中特指倒读成**另一不同单词**的术语 *semordnilap*（`palindromes` 倒拼）由 **Dmitri Borgmann** 于 `1965` 年在《*Language on Vacation*》中提出。本工具在词典中列举所有互为倒序的不同单词对（如 `dog ↔ god`、`star ↔ rats`），并刻意排除自身对称的回文词。",
      "usage": "界面已提供独立的**自定义词表**（`words`）输入框：留空时按参数 `lang`（`en`/`fr`）扫描内置词典，填写每行一词时自动按自定义词表查找；`min` 设置最短词长（至少 `2`）。传统单框调用亦兼容在 `===` 后附词表：\n\n```text\n===\ndog\ngod\nlevel\n```",
      "tips": [
        "本工具仅筛选互为倒序的**不同单词对**（$v = \\operatorname{reverse}(w)$ 且 $v \\ne w$），不包含 `level`/`radar` 等回文词。",
        "不支持提取单个长词或整句内部的局部倒序子串，亦不做重音折叠；带重音字符按原码点逐字符反转比对。",
        "若以传统单框调用且在 `===` 前留有普通文本，输出头部会提示已忽略首段、仅以词表为准。"
      ],
      "aka": [
        "异词倒读",
        "倒序单词对",
        "反转成词",
        "非回文倒序词",
        "词典反向匹配",
        "半回文词对",
        "双向可读词",
        "Anacyclique",
        "Semordnilap",
        "reverse word pair",
        "reversed dictionary words"
      ]
    },
    "en": {
      "what": "**Anacyclique / Semordnilap Pair Finder**: in French wordplay, *anacyclique* denotes words that read meaningfully backwards; the English term *semordnilap* (*palindromes* reversed) for pairs of **distinct** words was coined by **Dmitri Borgmann** in *Language on Vacation* (`1965`). This tool enumerates distinct dictionary pairs ($v = \\operatorname{reverse}(w),\\ v \\ne w$, e.g. `dog ↔ god`) while excluding palindromes.",
      "usage": "Leave the dedicated **custom word list** (`words`) field empty to scan the bundled `en`/`fr` dictionary via `lang`, or enter one word per line to override it; `min` sets the minimum length (at least `2`). Legacy single-box calls also accept a word list after `===`:\n\n```text\n===\ndog\ngod\nlevel\n```",
      "tips": [
        "Only distinct reversed word pairs ($v \\ne w$) are returned; self-symmetric palindromes such as `level` or `radar` are excluded.",
        "Does not search for reversed substrings inside a single word or multi-word phrase, and performs code-point reversal without accent folding.",
        "In legacy single-box invocations, any text before `===` is ignored and reported in the output header."
      ],
      "aka": [
        "Anacyclique",
        "Semordnilap",
        "reverse word pair",
        "reversed dictionary words",
        "heteropalindrome",
        "levidrome",
        "reversible words",
        "backwards word pairs",
        "non-palindrome reversals",
        "anacyclic word finder",
        "dog god pair"
      ]
    }
  },
  "d3-anagram-gen": {
    "zh": {
      "what": "**变位词 / 字母多重集全排列**：变位词（anagram）传统可追溯至公元前 3 世纪古希腊诗人 **Lycophron**，近代亦曾被 **Galileo Galilei**（`1610` 年）用于以拉丁变位词声明土星光环与金星盈亏的发现优先权。本工具对 `2`–`8` 个字母生成全部不重复排列（无词表时含无意义串），也可提供自定义词表仅保留表内单词。",
      "usage": "界面提供**字母集**（`letters`，`2`–`8` 个字母，非字母自动过滤）与可选**过滤词表**（`words`，留空则输出全部不重复排列，填写则仅保留命中词）；无额外配置参数。传统单框模式用 `===` 分隔：\n\n```text\naab\n```",
      "tips": [
        "留空过滤词表时不会自动查内置词典，而是输出全部 $n!/\\prod_c n_c!$ 个不同字符串排列（如 `aab` 得 `aab`、`aba`、`baa`）。",
        "为防止组合爆炸，字母数严格限制在 `2`–`8`（位置递归上限 $8! = 40320$）；仅生成单词排列，不支持多词短语拆词或通配符。",
        "若需从更大字母架中筛选内置词典里的完整或子集单词，请改用「字母架找词」。"
      ],
      "aka": [
        "变位词生成",
        "字母全排列",
        "去重变位词",
        "字母重排生成",
        "重复字母排列",
        "词表限定排列",
        "多重集排列",
        "anagram generator",
        "anagram permutations",
        "multiset permutations",
        "Générateur d’anagrammes"
      ]
    },
    "en": {
      "what": "**Anagram / Multiset Permutation Generator**: anagrammatizing dates back to the Hellenistic poet **Lycophron** (3rd c. BCE) and was famously used by **Galileo Galilei** (`1610`) to record astronomical discoveries in Latin anagrams. This tool generates all distinct permutations of `2`–`8` letters (including non-words when unfiltered), or filters them against an optional user-supplied word list.",
      "usage": "Enter `2`–`8` letters in **Letters** (`letters`; non-letters are stripped) and optionally supply one word per line in **Filter word list** (`words`) to retain only listed words. No extra parameters. Legacy single-box input uses `===` before the filter list:\n\n```text\naab\n```",
      "tips": [
        "Leaving the filter list empty outputs all $n!/\\prod_c n_c!$ distinct letter permutations rather than querying a built-in dictionary.",
        "Input length is bounded to `2`–`8` letters ($8! = 40320$ recursive leaves) to keep execution instantaneous; multi-word phrase anagrams and wildcards are not supported.",
        "For larger letter racks filtered against bundled EN/FR dictionaries (including partial subsets), use the Letter Rack Word Finder."
      ],
      "aka": [
        "anagram generator",
        "anagram permutations",
        "distinct letter permutations",
        "multiset permutations",
        "letter rearranger",
        "word unscrambler",
        "anagrammeur",
        "Générateur d’anagrammes",
        "permutation filter",
        "repeated-letter permutations",
        "letter jumble solver"
      ]
    }
  },
  "d3-boggle": {
    "zh": {
      "what": "**Boggle 八邻接网格搜词**：经典字母网格游戏 *Boggle* 由 **Allan Turoff** 发明并于 `1972` 年由 Parker Brothers 推出（后衍生 5×5 Big Boggle、6×6 Super Big Boggle 以及 Ruzzle、Wordament、Word Hunt、Squaredle 等电子变体）。本工具在矩形字母网格中沿八邻接方向、单路径不重复用格检索词表内全部单词。",
      "principle": "先将有效词表构造成前缀树（Trie），再从每个格子出发做八邻接深度优先搜索，只沿合法前缀推进并标记已访问格子；命中词去重后按词长降序输出。本实现仅涵盖静态单字符格八邻接核心规则，不包含传统 Boggle 的 `Qu` 双字母骰面、通配格、空洞障碍、环绕边界、双/三倍计分格，也不模拟 WordBrain 的消词重力下落。",
      "usage": "界面内置交互式**字母网格编辑器**（支持 `2`–`8` 行列、总格数 $\\le 64$，默认 `4×4`），亦支持直接输入等宽多行字母。参数 `min` 为最短词长（默认 `3`，夹紧至 `2`–`6`），`lang` 选内置 `en`/`fr` 词典；在单行 `===` 后附每行一词可覆盖为自定义词表：\n\n```text\nCA\nTR\n===\ncat\ncar\ncart\ndog\n```",
      "tips": [
        "路径搜索预算上限为 `2,000,000` 个递归节点，超限时提示缩小网格或精简词表；校验按总格数 $R \\times C \\le 64$ 限制（含非方阵矩形）。",
        "结果严格取决于当前所选词典（内置 EN/FR 或自定义词表），不代表特定手游官方关卡的精选词库或最高分路线。",
        "若棋盘需要直线不拐弯找词（Word Search / Mots-Mêlés），请改用「找词网格」。"
      ],
      "aka": [
        "Boggle 搜词",
        "八邻接搜词",
        "字母网格搜词",
        "Boggle 词表过滤",
        "拼字网格求解",
        "Boggle",
        "Big Boggle",
        "Super Big Boggle",
        "Ruzzle",
        "Word Hunt",
        "Squaredle",
        "Wordament"
      ]
    },
    "en": {
      "what": "**Boggle Eight-Neighbour Word Grid Solver**: *Boggle* was invented by **Allan Turoff** and published by Parker Brothers in `1972` (later expanded to 5×5 Big Boggle, 6×6 Super Big Boggle, and digital games such as Wordament, Ruzzle, Word Hunt, and Squaredle). Finds all dictionary words traceable along eight-neighbour paths without reusing any cell within a word.",
      "principle": "A prefix tree (trie) built from the active dictionary prunes dead prefixes during eight-neighbour DFS; discovered words are deduplicated and sorted by descending length. Single-letter static grids only: `Qu` multi-letter tiles, wildcards, blocked holes, wraparound edges, letter/word bonus multipliers, and WordBrain gravity-collapse mechanics are not implemented.",
      "usage": "Use the interactive **letter-grid editor** (`2`–`8` rows/columns, at most `64` cells, default `4×4`) or type equal-width letter rows directly. `min` defaults to `3` (clamped to `2`–`6`) and `lang` selects bundled `en`/`fr`; append `===` followed by one word per line to use a custom dictionary:\n\n```text\nCA\nTR\n===\ncat\ncar\ncart\ndog\n```",
      "tips": [
        "DFS is capped at `2,000,000` visited nodes; area is bounded by $R \\times C \\le 64$ (rectangular grids allowed).",
        "Matches depend strictly on the active dictionary and do not reproduce proprietary mobile-game bonus scores or curated level answer lists.",
        "For straight-line non-turning puzzles (Word Search / Mots-Mêlés), use the Word Search Grid tool instead."
      ],
      "aka": [
        "Boggle",
        "Big Boggle 5x5",
        "Super Big Boggle 6x6",
        "Boggle NxN",
        "Boggle word finder",
        "Ruzzle solver",
        "Squaredle solver",
        "Word Hunt solver",
        "Wordament solver",
        "Word Blitz solver",
        "eight-neighbour word grid",
        "nonrepeating word path"
      ]
    }
  },
  "d3-card": {
    "zh": {
      "what": "**法式 52 张扑克牌对照与人物名查询**：现行红桃/黑桃/方块/梅花四花色起源于约 `1480` 年法国卢昂与里昂制牌传统，人头牌上的历史与神话人物名定型于 `16`–`17` 世纪「巴黎牌型」（*Portrait de Paris*），取材自中世纪「九伟人」（*Neuf Preux*，如四王 Charles、David、César、Alexandre，四后 Judith、Rachel、Pallas、Argine，四杰克 Lahire、Hector、Ogier、Lancelot）。本工具支持单张牌法英名称、人物名与缩写查询，或列出全部 52 张牌（不含大小王）。",
      "principle": "查询解析支持四类输入：① 点数+花色符号（如 `V♥`、`Q♠`、`10♦`、`A♣`）；② 法语牌名（如 `Dame de Pique`、`Valet de Coeur`，注意 `Coeur` 写双字母 `oe`、`Trèfle` 须带重音符 `è`）；③ 英语牌名（如 `Queen of Hearts`）；④ 传统人物名（如 `Lahire`、`Judith`、`Charles`）。输出缩写以 `P/C/K/T` 区分四花色（用 `K` 表示 `Carreau` 以避免与 `Coeur` 同首字母），并把 `A` 记为 `14` 作统一排序值（并非所有牌类游戏的固定分值）。",
      "usage": "界面内置交互式**扑克牌选择器**（`card-picker`，可点选点数 `A`–`K` 与四花色 `♠ ♥ ♦ ♣`），亦支持直接键入法英牌名或人物名。参数 `mode=lookup`（默认）查询单张牌详情（留空时自动列出全副 52 张牌），`mode=list` 直接输出 52 张完整清单：\n\n```text\nQueen of Hearts\n```",
      "tips": [
        "桥牌中的「大牌」（honors）指 `10、J、Q、K、A` 五档，不等同于仅含 `J、Q、K` 的三类人物牌（figures / court cards）。",
        "输出中的双字母缩写（如 `VP`、`DC`、`RK`）仅供法式记谱参考，暂不可直接作为查询输入反向解析。",
        "人物命名仅属法国传统巴黎牌型约定，英美标准牌面通常不印制人物名；本表不含红黑双王（Jokers）。"
      ],
      "aka": [
        "法式扑克牌",
        "扑克牌人物名",
        "扑克牌花色",
        "法英牌名对照",
        "扑克牌缩写查询",
        "巴黎牌型人物",
        "扑克牌人头牌",
        "九伟人扑克牌",
        "French playing cards",
        "Cartes à jouer",
        "card figure names"
      ]
    },
    "en": {
      "what": "**French 52-Card Deck & Court-Figure Reference**: the four French suits (Pique/Cœur/Carreau/Trèfle) originated in France c. `1480`, and the traditional court-card names crystallized in the 16th–17th c. *Portrait de Paris* pattern inspired by the medieval *Nine Worthies* (*Neuf Preux*: Kings Charles, David, César, Alexandre; Queens Judith, Rachel, Pallas, Argine; Jacks Lahire, Hector, Ogier, Lancelot). Looks up individual cards or lists the 52-card deck (excluding jokers).",
      "usage": "Use the interactive **card picker** (`A`–`K` × `♠ ♥ ♦ ♣`) or enter a card token (`V♥`), French name (`Dame de Pique`; note ASCII `Coeur` and accented `Trèfle`), English name (`Queen of Hearts`), or court figure (`Lahire`). `mode=lookup` (default) inspects a single card (empty input lists all 52 cards); `mode=list` always outputs the full 52-card table:\n\n```text\nQueen of Hearts\n```",
      "tips": [
        "In bridge, *honors* comprise `10, J, Q, K, A`, which is broader than the three court/figure ranks (`J, Q, K`).",
        "Two-letter output abbreviations (`VP`, `DC`, `RK`) distinguish `Coeur` (`C`) from `Carreau` (`K`) and are output-only reference codes (not accepted as lookup input).",
        "Court-figure names belong to the traditional French Paris pattern and are not universal across Anglo-American decks; Jokers are omitted."
      ],
      "aka": [
        "French playing cards",
        "Cartes à jouer",
        "card figure names",
        "Portrait de Paris cards",
        "French card abbreviations",
        "52-card reference",
        "court card names",
        "Nine Worthies playing cards",
        "playing card suits French",
        "Valet Dame Roi lookup",
        "playing card lookup"
      ]
    }
  },
  "d3-chartype": {
    "zh": {
      "what": "**字符类型 / 特殊字符分析器**：依据 **Unicode 标准**（`1991` / ISO/IEC 10646）通用类别与码位区间，逐一识别文本字符的 `U+XXXX` 码位、字符类（大写/小写/数字/空白/标点/符号/组合符/控制符）与所属文字系统，便于排查零宽隐写字符、同形字混排与隐藏控制符。",
      "tips": [
        "排查西里尔/希腊字母同形字或零宽控制符（`\\p{C}`）时，`type` 模式可直接暴露真实码位与文字系统。",
        "**实现边界披露**：文字系统按简化码段判定，凡 `U+0000..U+024F`（含 ASCII 数字与标点）均标作 `Latin` 而非 Unicode 严格的 `Common`；且本工具仅做只读检测与计数，不直接执行特殊字符删除或转义替换。",
        "`type` 模式限制最多 500 个唯一字符，超大文本请改用 `count` 模式汇总。"
      ],
      "aka": [
        "字符类型分析",
        "特殊字符检测",
        "Unicode 码位检查",
        "Unicode 文字系统",
        "隐藏控制符识别",
        "码位分类统计",
        "非字母数字提取",
        "Character type",
        "Type de Caractères",
        "Unicode script inspector",
        "special character detector"
      ]
    },
    "en": {
      "what": "**Character Type & Special-Character Inspector**: grounded in the **Unicode Standard** (`1991` / ISO/IEC 10646), reporting each character's `U+XXXX` code point, general category (letter, digit, whitespace, combining mark, punctuation, symbol, control), and script block.",
      "tips": [
        "Ideal for spotting mixed Cyrillic/Greek homoglyphs or zero-width format/control characters (`\\p{C}`).",
        "**Implementation disclosures**: the simplified script table labels all code points `<= U+024F` (including ASCII digits and punctuation) as `Latin` rather than Unicode `Common`; this op performs read-only inspection rather than stripping or replacing characters.",
        "`type` caps unique characters at 500; use `count` for larger texts."
      ],
      "aka": [
        "character type inspector",
        "Type de Caracteres",
        "special character finder",
        "Unicode script inspector",
        "code point classifier",
        "Unicode general category",
        "invisible character detector",
        "non-alphanumeric extractor",
        "control character scanner",
        "caracteres speciaux",
        "ISO 10646 character audit"
      ]
    }
  },
  "d3-chess": {
    "zh": {
      "what": "**国际象棋记谱解析（FEN / UCI / SAN）**：涵盖三种国际通用象棋记谱体系——**FEN**（David Forsyth `1883` 年首创，Steven J. Edwards `1994` 年扩展为计算机 6 字段标准）、**UCI**（Stefan Meyer-Kahlen 与 Rudolf Huber 于 `2000` 年设计的引擎通信坐标格式）与 **SAN**（源于 Philipp Stamma `1737` 年代数记谱并由国际棋联 FIDE 标准化）。本工具仅做记谱语法解析与局面渲染，不作棋规合法性引擎校验。",
      "principle": "以白方视角为准：列（file）从左至右记 `a`–`h`，行（rank）从下至上记 `1`–`8`。FEN 首字段自第 8 行向下至第 1 行编码，大写字母（`KQRBNP`）代表白棋、小写字母（`kqrbnp`）代表黑棋，数字 `1`–`8` 表示连续空格；易位权字段中 `KQ` 属白方王翼/后翼、`kq` 属黑方王翼/后翼。UCI 以起止格 4 字符加可选升变子力表示走法，SAN 以国际英文子力字母（兵省略）加吃子 `x`、升变 `=` 及将军 `+`/`#` 表示。",
      "usage": "界面内置交互式 **8×8 棋盘编辑器**（`chessboard`），亦支持直接输入记谱文本。参数 `mode` 切换 `fen`（默认）、`uci` 或 `san`：FEN 读取首行并要求完整 6 字段（半回合数 $\\ge 0$、完整回合数 $\\ge 1$）；UCI 支持空格或逗号分隔的多步走法（如 `e2e4 e7e8q`）；SAN 使用国际子力字母（如 `Nf3 exd5 O-O`）：\n\n```text\n8/8/8/8/8/8/8/8 w - - 0 1\n```",
      "tips": [
        "FEN 模式仅校验 6 字段格式并渲染 ASCII 棋盘（输出标注「未核局面合法性」），因此无王空棋盘亦可通过语法校验，不代表合法对局局面。",
        "不支持带回合序号与注释的完整 PGN 棋谱、以数字零书写的 `0-0` 易位记法，或法语/德语等本地化子力字母（如 `R/D/T/F/C`）。",
        "交互式棋盘用于可视化编辑与查看 FEN 局面，不模拟走法合法性、牵制或胜负裁决。"
      ],
      "aka": [
        "国际象棋记谱",
        "FEN 局面解析",
        "UCI 走法坐标",
        "SAN 代数记谱",
        "象棋局面文本",
        "国际象棋代数记法",
        "Forsyth-Edwards 记谱",
        "FEN",
        "UCI move notation",
        "Standard Algebraic Notation",
        "SAN parser"
      ]
    },
    "en": {
      "what": "**Chess Notation Parser (FEN / UCI / SAN)**: supports three standard chess notations—**FEN** (devised by David Forsyth in `1883` and standardized for computing by Steven J. Edwards in `1994`), **UCI** (Universal Chess Interface, designed by Stefan Meyer-Kahlen and Rudolf Huber in `2000`), and **SAN** (Standard Algebraic Notation, rooted in Philipp Stamma `1737` and standardized by FIDE). Parses syntax only; does not validate chess legality.",
      "principle": "From White’s perspective, files `a`–`h` run left to right and ranks `1`–`8` bottom to top. FEN encodes ranks 8 down to 1 with uppercase White (`KQRBNP`) and lowercase Black (`kqrbnp`) pieces, digits `1`–`8` for empty squares, and `KQ`/`kq` for White/Black castling rights. UCI records `from+to` coordinates plus optional promotion (`e7e8q`), while SAN parses international piece letters, captures (`x`), promotions (`=`), and check/mate (`+`/`#`).",
      "usage": "Use the interactive **8×8 chessboard editor** (`chessboard`) or paste notation directly. `mode` selects `fen` (default), `uci`, or `san`: FEN reads the first line and requires all six fields (halfmove $\\ge 0$, fullmove $\\ge 1$); UCI accepts space/comma-separated moves (`e2e4 e7e8q`); SAN expects international tokens (`Nf3`, `exd5`, `O-O`):\n\n```text\n8/8/8/8/8/8/8/8 w - - 0 1\n```",
      "tips": [
        "FEN validation checks syntax only (output explicitly notes legality is unchecked), so a kingless empty board passes syntax without being a legal game position.",
        "Numbered PGN games, comments, digit-zero `0-0` castling, and localized non-English piece letters (`R/D/T/F/C`) are not supported.",
        "The interactive board is a visual notation editor and viewer, not a legal-move chess engine."
      ],
      "aka": [
        "FEN",
        "Forsyth-Edwards Notation",
        "UCI move notation",
        "Universal Chess Interface",
        "Standard Algebraic Notation",
        "SAN chess parser",
        "chess notation parser",
        "FEN board renderer",
        "algebraic chess moves",
        "Notation Forsyth-Edwards",
        "Notation algébrique échecs"
      ]
    }
  },
  "d3-countdown": {
    "zh": {
      "what": "**算术凑数求解器（Le Compte Est Bon / 24 点 / Mathador / Krypto / All Ten）**：涵盖法国电视益智节目《*Des chiffres et des lettres*》（**Armand Jammot**，1965/1972；英国版 *Countdown* `1982`）中的「Le Compte Est Bon」、**Daniel Yovich** 的 *Krypto*（`1963`）、**Robert Sun** 推广的 24 点（`1988`）、**Éric Trouillot** 的 *Mathador*（`1999`）以及 4 数凑 `1..10` 的 *All Ten*。",
      "tips": [
        "经典 `3 3 8 8 = 24` 须设 `frac=oui` 或 `mode=mathador` 才允许分数中间值；`allten` 模式固定按整数中间值搜索（忽略 `frac=oui`），且不支持数字拼接或乘方。",
        "**规则边界披露**：本求解器使用 `BigInt` 精确有理数且**必须用完所有给定数字**、允许负中间值，且无精确解时不返回「最接近目标值」；而传统电视 *Le Compte Est Bon* / *Countdown* 允许只用 6 张牌中的部分牌、禁止负中间值并在无解时取最接近整数。",
        "6 个数字在难解目标下可能触发默认 `300000` 节点上限，可调高 `budget`（上限 `2000000`）；界面同时配备数字牌槽交互输入器。"
      ],
      "aka": [
        "24 点求解",
        "数字凑目标",
        "Le Compte Est Bon",
        "Countdown 算术",
        "Mathador 求解",
        "Krypto 求解",
        "All Ten 求解",
        "精确分数凑数",
        "四则运算目标求解",
        "All Ten solver",
        "Countdown numbers solver"
      ]
    },
    "en": {
      "what": "**Arithmetic Target Solver**: unifies *Le Compte Est Bon* from **Armand Jammot**'s *Des chiffres et des lettres* (`1965`/`1972`; UK *Countdown*, `1982`), **Daniel Yovich**'s *Krypto* (`1963`), the *24 Game* (**Robert Sun**, `1988`), **Éric Trouillot**'s *Mathador* (`1999`), and *All Ten* (`1..10` from four numbers).",
      "tips": [
        "Classic `3 3 8 8 = 24` requires `frac=oui` (or `mode=mathador`); `allten` always enforces integer-only intermediates regardless of `frac` and disallows concatenation or exponentiation.",
        "**Rule divergences**: this exact `BigInt`-rational solver consumes **all** supplied numbers, allows negative intermediates, and reports no solution rather than a closest approximation—whereas broadcast *Le Compte Est Bon* / *Countdown* allows using a subset of tiles and forbids negative intermediates.",
        "For 6-number puzzles that exceed the default `300000` node budget, increase `budget` up to `2000000`; an interactive number-tile editor is available in the UI."
      ],
      "aka": [
        "24 Game solver",
        "Le Compte Est Bon",
        "Countdown numbers solver",
        "Mathador solver",
        "Krypto solver",
        "All Ten solver",
        "exact rational arithmetic solver",
        "target number game",
        "Des chiffres et des lettres",
        "four operations puzzle",
        "number tiles target"
      ]
    }
  },
  "d3-date": {
    "zh": {
      "what": "**日期计算器**：遵循格里高利公历（`1582`）、**ISO 8601**（`1988`）与 Unix UTC 纪元规范，提供星期查询、两日期间隔天数、日期加减（年/月/日）、年内第几天及闰年判定、公元世纪计算以及 ISO/Unix 时间戳多格式转换。",
      "tips": [
        "`add` 模式支持负数偏移（如 `days=-10`），顺序为先加减年月（目标月不足时截断到月末）再加减天数。",
        "**实现边界披露**：全程采用外推格里高利历（Proleptic Gregorian）与 UTC 零时区，不支持 1582 年前儒略历切换、公元前负年份或地区自然语言日期格式解析；`diff` 模式当首日期晚于次日期导致负天数时，因 `Math.floor(days/7)` 与 `%` 符号规则，会出现如 `-1 天（-1 周 -1 天）` 的负周数拆解，建议保持早日期在前。"
      ],
      "aka": [
        "日期计算器",
        "两日期间隔天数",
        "日期加减",
        "星期查询",
        "年内第几天",
        "闰年判断",
        "世纪计算",
        "ISO 8601 时间戳",
        "Date calculator",
        "day of year",
        "Calcul avec des Dates"
      ]
    },
    "en": {
      "what": "**Date Calculator**: built on the proleptic Gregorian calendar (`1582`), **ISO 8601** (`1988`), and UTC Unix time, providing weekday lookup, days between two dates, date addition/subtraction, day-of-year & leap-year check, CE century calculation, and ISO/Unix timestamp formatting.",
      "tips": [
        "`add` accepts negative offsets (clamping day-of-month after year/month shifts before applying day offsets).",
        "**Implementation disclosures**: uses proleptic Gregorian UTC only (no pre-1582 Julian transition, BCE years, or localized natural-language date formats); in `diff` mode, passing a later first date produces a negative `Math.floor(days/7)` week count alongside a negative remainder (e.g., `-1` day renders as `-1` week `-1` day), so place the earlier date first."
      ],
      "aka": [
        "date calculator",
        "Calcul avec des Dates",
        "date difference days",
        "day of week calculator",
        "day of year ordinal",
        "quantieme",
        "century of year",
        "ISO 8601 date converter",
        "date add subtract",
        "leap year checker",
        "jour de la semaine"
      ]
    }
  },
  "d3-fakeid": {
    "zh": {
      "what": "**虚构身份 / 假名生成（Fausse Identité / Pseudo）**：采用 CSPRNG 与 **RFC 2606**（`1999`）保留示例域名（`example.com`/`example.fr`），生成明确标注「非真实身份」的测试用虚构姓名、出生日期、地址、邮箱、电话或随机网络昵称。",
      "tips": [
        "所有邮箱均指向保留测试域 `example.com`/`example.fr` 且输出顶部附显式虚构声明，仅用于开发测试占位。",
        "**实现范围披露**：当 `lang=en` 时仅切换英文名姓与 `example.com` 域名，街道、城市、手机区号（`+33 6`）以及 `pseudo` 模式的形容词/名词池仍沿用法语内置表；每次运行均由 CSPRNG 随机生成。"
      ],
      "aka": [
        "虚构身份生成",
        "测试人物档案",
        "随机假名生成",
        "随机昵称工具",
        "占位测试数据",
        "虚拟资料生成",
        "Fake identity",
        "Fausse Identité",
        "Pseudonym generator",
        "dummy persona",
        "mock user generator"
      ]
    },
    "en": {
      "what": "**Fake Identity & Pseudonym Generator**: uses the CSPRNG and **RFC 2606** (`1999`) reserved `example.*` domains to assemble clearly labeled synthetic QA test personas (name, birthdate, address, email, phone) or random nicknames.",
      "tips": [
        "All outputs carry an explicit dummy-data disclaimer and use reserved `example.*` domains; values randomize on every run.",
        "**Locale disclosure**: setting `lang=en` switches first/last names and `example.com`, while street/city names, `+33 6` phone formatting, and `pseudo` word pools remain French."
      ],
      "aka": [
        "fake identity generator",
        "Fausse Identite",
        "pseudonym generator",
        "nickname generator",
        "dummy profile",
        "mock user data",
        "synthetic test persona",
        "placeholder identity",
        "random handle generator",
        "RFC 2606 test profile",
        "generateur pseudo"
      ]
    }
  },
  "d3-homoglyph": {
    "zh": {
      "what": "**同形异义字生成（Homoglyphes / Homographes）**：关联 **Gabrilovich & Gontmakher**（`2002`）提出的 IDN 同形异义域名攻击与 **Unicode UTS #39** 混淆字符规范，将拉丁字母替换为外观近似的西里尔（Cyrillic）Unicode 字母（如 `a→а`、`e→е`、`o→о`、`d→ԁ`）并支持可逆还原。",
      "tips": [
        "内置 29 项拉丁↔西里尔单射映射互不碰撞，在覆盖范围内可严格无损往返；不含希腊字母或数字同形字（如 `0/O`、`1/l`），亦非完整 UTS #39 `confusables.txt` 全集。",
        "注意 `d3-homoglyph` 覆盖 `d/q/w` 而 `d4-homoglyph` 侧重 `l`；肉眼难辨的同形串可用 `d3-chartype` 直接按码位与文字系统识破。"
      ],
      "aka": [
        "同形异义字",
        "同形字混淆",
        "西里尔同形字",
        "IDN 钓鱼字形",
        "视觉混淆字符",
        "Unicode 混淆字",
        "UTS 39 同形字",
        "Homoglyphs",
        "Homographes",
        "Cyrillic lookalikes",
        "IDN homograph"
      ]
    },
    "en": {
      "what": "**Homoglyph Generator**: rooted in **Gabrilovich & Gontmakher**'s (`2002`) IDN homograph attack and **Unicode UTS #39** security confusables, substituting Latin letters with visually similar Cyrillic Unicode characters (`a→а`, `e→е`, `o→о`, `d→ԁ`) with exact inverse decoding.",
      "tips": [
        "All 29 Latin-to-Cyrillic pairs are bijective and lossless; Greek lookalikes, digit substitutions (`0/O`), and the full UTS #39 `confusables.txt` table are not included.",
        "Note `d4-homoglyph` covers `l` rather than `d/q/w`; use `d3-chartype` to reveal mixed scripts and code points."
      ],
      "aka": [
        "homoglyphs generator",
        "homographes",
        "homograph spoofing",
        "IDN homograph attack",
        "Cyrillic confusables",
        "Unicode lookalike text",
        "UTS 39 confusables",
        "visual spoofing characters",
        "Latin to Cyrillic lookalikes",
        "homoglyph decoder",
        "generateur homoglyphes"
      ]
    }
  },
  "d3-jotto": {
    "zh": {
      "what": "**Jotto 共同字母数猜词过滤**：*Jotto* 由 **Morton Rosenfeld** 于 `1955` 年发明，是一种经典的双人五字母逻辑猜词游戏。每次猜词后仅返回猜词与目标词的共同字母数、不告知位置；重复字母按两词出现次数的较小值（多重集交集基数）计分，而非集合去重计数。",
      "principle": "保留词表中与首条猜测等长、且对每条历史记录均满足多重集交集计数 $s(g,w) = \\sum_c \\min(n_g(c), n_w(c))$ 的候选词。经典桌面版多采用五字母词，本工具按首条猜测长度自动泛化，并显式拒绝混用不同词长或分数超出 $0 \\dots L$ 的输入。",
      "usage": "界面内置**猜词与共同数记录编辑器**（`count-history`，支持词长 `2`–`15`、最多 `30` 条历史），亦可直接按每行 `猜词:分数` 输入；可在 `===` 后附自定义词表，否则按参数 `lang`（`en`/`fr`）使用内置词典。候选超过 `5000` 条时提示补充反馈：\n\n```text\ncat:3\n===\ncat\nact\ndog\n```",
      "tips": [
        "传统 Jotto 多用五字母无重复词（isogram），本工具按首条猜测长度泛化且允许含重复字母的词按多重集计数。",
        "所有历史猜测必须等长且分数在 $0 \\dots L$ 之间；本工具仅输出一致候选词，不计算信息熵最优下一猜，也不内置禁用重复字母开关。",
        "若需同时区分「位置正确（绿）」与「位置错（黄）」反馈，请改用 Motus 或 Wordle 类求解器。"
      ],
      "aka": [
        "Jotto 猜词",
        "共同字母数",
        "字母交集反馈",
        "重复字母计数",
        "无位置猜词",
        "Jotto 候选过滤",
        "Jotto",
        "Jotto solver",
        "shared-letter count",
        "word multiset overlap"
      ]
    },
    "en": {
      "what": "**Jotto Candidate Filter**: *Jotto* was invented by **Morton Rosenfeld** in `1955` as a classic five-letter word-deduction game. Each guess returns only the count of shared letters without position hints, where repeated letters contribute the minimum multiplicity in the two words (multiset intersection) rather than distinct-set overlap.",
      "usage": "Use the interactive **guess/count history editor** (`count-history`, word length `2`–`15`, up to `30` rows) or type one `guess:count` line per turn. Append `===` plus a custom word list or select bundled `en`/`fr` via `lang`. More than `5000` matching candidates prompts for additional feedback:\n\n```text\ncat:3\n===\ncat\nact\ndog\n```",
      "tips": [
        "Classic Jotto uses five-letter isograms, whereas this filter generalizes to the width of the first guess and scores repeated letters by exact multiset intersection.",
        "Mixed guess lengths and out-of-range counts ($<0$ or $>L$) are rejected; no optimal next-guess ranker or no-repeat-letter toggle is implemented.",
        "For positional green/yellow feedback games, use the Motus or Wordle candidate filter instead."
      ],
      "aka": [
        "Jotto",
        "Jotto solver",
        "Jotto candidate filter",
        "shared-letter count",
        "word multiset overlap",
        "Jotto feedback filter",
        "positionless word deduction",
        "common letter word game",
        "Rosenfeld Jotto",
        "word overlap solver"
      ]
    }
  },
  "d3-latin-date": {
    "zh": {
      "what": "**拉丁语日期（Date en Latin）**：基于古罗马历法（公元前 `45` 年恺撒儒略历改革定型）及瓦罗罗马建城纪年（*Ab Urbe Condita*，以公元前 `753` 年为元年），将公历日期转换为以朔日（Kalendae）、弦日（Nonae）、望日（Idus）为锚点的古典拉丁文包含计数表达。",
      "usage": "参数 `epoch` 可选 `ad`（公元纪年，默认）或 `auc`（附加瓦罗罗马建城纪年 `year + 753 AUC`）。输入 `YYYY-MM-DD` 格式日期（仅取首行）。\n\n```text\n2024-03-15 (epoch=ad)  -> Idibus Martiis\n2024-03-15 (epoch=auc) -> Idibus Martiis 2777 AUC\n```",
      "tips": [
        "古罗马采用「包含计数」（inclusive counting），起止两天皆计入，故锚点前 2 天记作 `tertium`（第 3 日），前 1 天记作 `Pridie`。",
        "**历法边界披露**：下月 `Kalendas` 倒数按现代公历月份天数计算（闰年 2 月按 29 天顺排，未采用古罗马在 2 月 24 日重复 `a.d. VI Kal. Mart.` 的 *bis sextum* 规则）；`auc` 模式采用瓦罗传统 `year + 753`（仅支持公元正年份，且不提供拉丁文反解析公历）。"
      ],
      "aka": [
        "拉丁语日期",
        "古罗马历法",
        "罗马日期转换",
        "朔日弦日望日",
        "三月望日",
        "罗马建城纪年 AUC",
        "包含计数日期",
        "Latin date",
        "Date en Latin",
        "Kalendae Nonae Idus",
        "Ides of March"
      ]
    },
    "en": {
      "what": "**Latin Date Converter**: formats `YYYY-MM-DD` dates into classical Roman calendar notation (standardized under Julius Caesar's `45` BCE Julian reform) using Kalendae, Nonae, Idus, inclusive counting, and optional Varronian *Ab Urbe Condita* (`753` BCE) year numbering.",
      "usage": "Parameter `epoch` selects `ad` (default) or `auc` (appends `year + 753 AUC`). Enter a `YYYY-MM-DD` date on the first line.\n\n```text\n2024-03-15 (epoch=ad)  -> Idibus Martiis\n2024-03-15 (epoch=auc) -> Idibus Martiis 2777 AUC\n```",
      "tips": [
        "Roman inclusive counting counts both the current day and target anchor, so two days before is `tertium` (3rd) and the eve is `Pridie`.",
        "**Calendar disclosures**: uses Gregorian month lengths rather than classical Roman *bis sextum* (repeating Feb 24 in leap years); `auc` adds `753` (CE years only), and reverse Latin-to-Gregorian parsing is not implemented."
      ],
      "aka": [
        "Latin date converter",
        "Date en Latin",
        "Roman calendar date",
        "Kalends Nones Ides",
        "Kalendae Nonae Idus",
        "Ides of March",
        "Ab Urbe Condita AUC",
        "classical Roman dating",
        "Ante diem converter",
        "Julian Roman date",
        "inclusive Roman date"
      ]
    }
  },
  "d3-letterboxed": {
    "zh": {
      "what": "**Letter Boxed 四边字母链条求解**：*Letter Boxed* 由 **Sam Ezersky** 设计并于 `2019` 年在《纽约时报》文字游戏栏目（*The New York Times Games*）推出。玩家需在方框四边的字母中连词：词内相邻字母必须来自不同边，相邻单词首尾字母相接，最终用尽可能少的词覆盖全部字母（允许重复使用字母）。",
      "principle": "先从词表中筛选长度 $\\ge 3$ 且相邻字母不同边的合法词，再以「末字母 + 已覆盖字母位掩码」为状态执行广度优先搜索（BFS），并在进入多词扩展前优先检查是否存在单词直接覆盖全部字母的 1 词解，从而在词表与状态预算内保证找到最短词链。标准日题为每边 3 字母（共 12 字母），本工具泛化支持每边 $\\ge 2$ 字母、互不重复且总数 $\\le 16$ 字母。",
      "usage": "界面提供交互式**四边字母方框编辑器**（`letterbox-square`，默认每边 3 字母）及上/左/右/下四个输入框，参数 `lang` 选内置 `en`/`fr` 词典。若需覆盖为自定义词表，可使用传统单框在首行空格分隔四边并在 `===` 后附每行一词：\n\n```text\nab cd ef gh\n```",
      "tips": [
        "搜索上限为最多 `5000` 个合法词、广度优先扩展 `50000` 个状态、链长 $\\le 8$ 词；无解仅表示在当前词表与搜索界限内未找到覆盖链。",
        "《纽约时报》每日官题经过人工筛选以确保存在 2 词解，但用户任意构造的四边字母组合并不保证必有 2 词解或任何解。",
        "同一字母不能同时出现在两条边上，重复输入于同一边内会自动去重。"
      ],
      "aka": [
        "四边字母游戏",
        "字母方框",
        "首尾词链",
        "全部字母覆盖",
        "Letter Boxed 最短链",
        "纽约时报字母框",
        "交替边连词",
        "Letter Boxed",
        "Letterboxed solver",
        "four-side letter puzzle",
        "word-chain coverage"
      ]
    },
    "en": {
      "what": "**Letter Boxed Word-Chain Solver**: *Letter Boxed* was created by **Sam Ezersky** and launched in *The New York Times* Games in `2019`. Players form words whose consecutive letters lie on different sides of a square, chain each word from the previous word’s final letter, and cover every letter on the box (letter reuse is allowed).",
      "principle": "Valid dictionary words of length $\\ge 3$ obeying the alternating-side rule feed a breadth-first search over `(lastLetter, coveredBitmask)` states, checking 1-word full-coverage solutions before multi-word expansion to guarantee a shortest chain within bounds. While classic puzzles use 3 letters per side (12 total), this solver generalizes to $\\ge 2$ letters per side and up to `16` disjoint letters total.",
      "usage": "Use the interactive **four-side square editor** (`letterbox-square`) or the four fields (`top`, `left`, `right`, `bottom`), selecting bundled `en`/`fr` via `lang`. Legacy single-box input takes four space-separated sides and an optional custom dictionary after `===`:\n\n```text\nab cd ef gh\n```",
      "tips": [
        "Bounded to `5000` valid words, `50000` BFS states, and chains of at most `8` words; an empty result reflects the active dictionary and search budget.",
        "Daily published puzzles are curated to have 2-word solutions, whereas arbitrary user-supplied letter sets have no such guarantee.",
        "Each letter may belong to only one side; duplicate letters on the same side are deduplicated automatically."
      ],
      "aka": [
        "Letter Boxed",
        "Letterboxed solver",
        "NYT Letter Boxed",
        "four-side letter puzzle",
        "alternating-side words",
        "word-chain coverage",
        "letter square word chain",
        "two-word Letter Boxed",
        "square letter puzzle",
        "shortest covering word chain",
        "Letter Boxed BFS"
      ]
    }
  },
  "d3-mastermind": {
    "zh": {
      "what": "**Mastermind 珠玑妙算候选枚举**：*Mastermind*（珠玑妙算）由以色列电信工程师 **Mordecai Meirowitz** 于 `1970` 年发明（取材自更早的纸笔游戏 *Bulls and Cows*），`1977` 年计算机科学家 **Donald E. Knuth** 证明标准 4 孔 6 色局面总可在 5 步内破译。本工具根据历史猜测的黑白钉反馈枚举全部一致的颜色组合（黑钉 = 颜色与位置均对，白钉 = 颜色对但位置错，重复颜色按剩余次数精确扣减）。",
      "principle": "对给定颜色字母表 $\\Sigma$ 的全部长度 $L$ 组合（允许重复颜色）逐一计算与每轮猜测的 $(B, W)$ 反馈，保留全部一致项。本工具执行确定性候选过滤而非 Knuth 极小极大最优下一步推荐，亦不含「禁止重复颜色」或「未知反馈」模式。",
      "usage": "界面内置交互式**颜色猜测记录编辑器**（`peg-history`，长度 `1`–`6`、颜色数 `2`–`8`、最多 `30` 轮），亦可直接输入文本：首行写 `长度 颜色字母表`（2–8 个不同英文字母），随后每行 `猜测:黑,白`。总空间 $\\le 10^6$、最多输出 `5000` 候选，未知颜色或 $B+W > L$ 会报错：\n\n```text\n2 RG\nRG:2,0\n```",
      "tips": [
        "标准桌面版为 4 孔 6 色（$6^4 = 1296$ 种组合），本工具支持任意 $1 \\le L \\le 6$、$2 \\le |\\Sigma| \\le 8$ 且 $|\\Sigma|^L \\le 10^6$ 的通用参数。",
        "黑钉与白钉之和恒满足 $B + W \\le L$，白钉计数会自动扣除已计入黑钉的位置及超出目标词频次的重复颜色。",
        "若需无重复数字且带词典约束的猜词版本，可参考 Jotto（无位置计数）或 Motus（逐位颜色反馈）。"
      ],
      "aka": [
        "珠玑妙算",
        "猜颜色密码",
        "黑白反馈枚举",
        "颜色密码候选",
        "Mastermind 求解",
        "重复颜色计数",
        "公牛母牛猜码",
        "Mastermind",
        "Mastermind solver",
        "Bulls and Cows",
        "black white feedback"
      ]
    },
    "en": {
      "what": "**Mastermind Candidate Enumerator**: *Mastermind* was invented by **Mordecai Meirowitz** in `1970` (adapting *Bulls and Cows*), and **Donald E. Knuth** proved in `1977` that classic 4-peg, 6-color Mastermind is always solvable in at most five guesses. Enumerates all color codes consistent with black/white peg feedback (black = exact color and position; white = right color in wrong position, matching multiplicity once).",
      "usage": "Use the interactive **peg-history editor** (`peg-history`, length `1`–`6`, `2`–`8` colors, up to `30` turns) or enter plain text: first line `length alphabet` (`2`–`8` distinct ASCII letters), followed by `guess:black,white` rows. Search space is capped at $10^6$ and output at `5000` candidates; unknown colors or $B + W > L$ are rejected:\n\n```text\n2 RG\nRG:2,0\n```",
      "tips": [
        "Classic Mastermind uses 4 pegs and 6 colors ($6^4 = 1296$ codes); this tool generalizes to $1 \\le L \\le 6$, $2 \\le |\\Sigma| \\le 8$, and $|\\Sigma|^L \\le 10^6$ with repetition allowed.",
        "Exact candidate filtering is performed without Knuth’s minimax next-guess recommender, no-repeat-color mode, or unknown-feedback mode.",
        "Duplicate-color white pegs never exceed the remaining unmatched multiplicity in the secret code."
      ],
      "aka": [
        "Mastermind",
        "Mastermind solver",
        "Bulls and Cows",
        "black white peg feedback",
        "color-code candidate filter",
        "codebreaker puzzle",
        "Meirowitz Mastermind",
        "Knuth five-guess puzzle",
        "peg deduction solver",
        "color combination filter",
        "Mastermind enumerator"
      ]
    }
  },
  "d3-maze": {
    "zh": {
      "what": "**迷宫生成（Générateur de Labyrinthe）**：基于图论生成树与随机深度优先搜索（Recursive Backtracker）构造完美迷宫（Perfect Maze——无孤岛与环路、任意两点间恰有唯一简单路径，可用 **Trémaux** `1882` 算法或单侧贴墙法必出）。",
      "tips": [
        "每个 $w \\times h$ 完美迷宫均为无环连通树，恰含 $wh - 1$ 条打通边；由于采用 CSPRNG 随机 DFS，无固定种子参数，每次运行拓扑均不同且偏向长迂回走廊。",
        "本工具仅负责生成迷宫（左上入口、右下出口），不执行自定义迷宫路径求解。"
      ],
      "aka": [
        "迷宫生成",
        "完美迷宫生成",
        "ASCII 迷宫",
        "DFS 迷宫算法",
        "生成树迷宫",
        "随机回溯迷宫",
        "字符迷宫图",
        "Maze generator",
        "Générateur de Labyrinthe",
        "perfect maze",
        "recursive backtracker maze"
      ]
    },
    "en": {
      "what": "**Maze Generator**: constructs a randomized ASCII perfect maze (an acyclic spanning tree with a unique path between every pair of cells, solvable by wall-following or **Trémaux**'s `1882` algorithm) via iterative randomized Depth-First Search.",
      "tips": [
        "Every $w \\times h$ perfect maze is acyclic with $wh - 1$ carved edges; CSPRNG DFS has no seed parameter and naturally produces long winding corridors.",
        "This tool generates mazes (fixed top-left entry and bottom-right exit) and does not solve custom input mazes."
      ],
      "aka": [
        "maze generator",
        "Generateur de Labyrinthe",
        "ASCII maze",
        "DFS maze generator",
        "recursive backtracker maze",
        "perfect maze",
        "spanning tree maze",
        "labyrinth generator",
        "grid maze builder",
        "random ASCII labyrinth",
        "simply connected maze"
      ]
    }
  },
  "d3-midi": {
    "zh": {
      "what": "**MIDI 音符 / SMF 文件解析工具**：依据 **MIDI 1.0**（`1983`）、标准 MIDI 文件规范 **SMF 1.0**（`1988`）、**ISO 16** 国际标准音（`A4 = 440 Hz`）与拉丁唱名传统，在英/法音名、MIDI 编号（`0..127`）与十二平均律频率之间换算，并支持解析十六进制/Base64 编码的 SMF 二进制文件。",
      "tips": [
        "MIDI 编号须为 `0..127` 整数（`C-1` 至 `G9`）；`mode=freq` 同样接收 MIDI 编号并输出音名与频率（不支持由 Hz 频率反查最近音名）。",
        "`file` 模式仅解析节拍时间基准（不支持 SMPTE 帧率基准），上限 64 轨 / 10 万音符且每轨最多显示前 500 个音符。",
        "仅支持英美字母记谱与法语唱名（`do/ré/mi/fa/sol/la/si/ut`），未覆盖德国 `H` 记谱或非十二平均律律制。"
      ],
      "aka": [
        "MIDI 音符转换",
        "MIDI 文件解析",
        "MIDI 音轨提取",
        "音名转 MIDI",
        "十二平均律频率",
        "法语唱名换算",
        "SMF 解析器",
        "MIDI notes",
        "Notes MIDI",
        "SMF parser",
        "pitch to frequency"
      ]
    },
    "en": {
      "what": "**MIDI Note & SMF Extractor**: grounded in **MIDI 1.0** (`1983`), Standard MIDI File **SMF 1.0** (`1988`), and **ISO 16** (`A4 = 440 Hz`), converting between English/French solfège pitch names, MIDI note numbers (`0..127`), and 12-TET frequencies, and extracting tracks/notes from hex or Base64 SMF files.",
      "tips": [
        "MIDI numbers must be integers in `0..127` (`C-1` to `G9`); `mode=freq` takes a MIDI number (same as `mode=midi`) rather than reverse-converting Hz to pitch.",
        "`file` mode rejects SMPTE time division, caps at 64 tracks / 100k notes, and displays up to 500 notes per track.",
        "Covers English pitch letters and French solfège under 12-TET; German `H` notation and non-12-TET temperaments are not handled."
      ],
      "aka": [
        "MIDI note converter",
        "Notes MIDI",
        "Standard MIDI File parser",
        "SMF track extractor",
        "pitch to frequency",
        "12-TET frequency calculator",
        "solfege to MIDI",
        "MIDI note numbers",
        "MThd MTrk decoder",
        "A4 440 Hz converter",
        "MIDI event extractor"
      ]
    }
  },
  "d3-missingletters": {
    "zh": {
      "what": "**缺元音 / 缺辅音骨架找词**：在去元音缩写（*disemvoweling*，类似闪米特语族辅音音素文字 *abjad* 的阅读机理）或反向去辅音谜题中，仅保留单词的有序辅音骨架（如 `ct` → `cat`/`cot`/`cut`）或元音骨架。本工具按选定类别从词典逐词剥离元音或辅音后做精确有序匹配，返回单个词的全部候选。",
      "principle": "`vowels` 模式删除词表中每个词的全部元音后与骨架比对，`consonants` 模式只保留元音后比对。本实现将 `Y/y` 及常见法语重音元音（`àâäéèêëîïôöùûüÿ`）固定划入元音集合，不提供 `Y` 按辅音切换或指定缺失空位下标的开关。",
      "usage": "界面提供**残缺骨架**（`skeleton`）与可选**自定义词表**（`words`）两栏，参数 `mode` 选 `vowels`（缺元音，默认）或 `consonants`（缺辅音），`lang` 选内置 `en`/`fr` 词典。传统单框亦支持 `===` 后附词表；候选超过 `2000` 条时报错提示缩小词表：\n\n```text\nct\n===\ncat\ncot\ncut\ndog\n```",
      "tips": [
        "仅恢复单个词典词，不根据上下文自动重建完整去元音句子，亦不内置正向删除元音/辅音编码方向。",
        "输入中的非字母字符会被自动忽略，且不做重音归一化（带重音元音仅与同样带重音的骨架精确匹配）。",
        "因辅音承载大部分词汇辨识信息，「缺元音」通常候选较少，而「缺辅音」往往返回大量候选，必要时请提供缩小后的自定义词表。"
      ],
      "aka": [
        "缺元音找词",
        "缺辅音找词",
        "辅音骨架",
        "元音骨架找词",
        "去元音还原",
        "去辅音还原",
        "缺失字母骨架",
        "missing vowels",
        "missing consonants",
        "consonant skeleton",
        "disemvoweled word solver"
      ]
    },
    "en": {
      "what": "**Missing Vowels / Missing Consonants Skeleton Finder**: inspired by *disemvoweling* word puzzles (mirroring consonant-heavy *abjad* scripts) and their dual vowel-only puzzles, recovers candidate dictionary words whose ordered consonant or vowel skeleton matches the input (`ct` → `cat`, `cot`, `cut`). Operates word-by-word rather than on full sentences.",
      "principle": "In `vowels` mode all vowels are stripped before comparison; in `consonants` mode only vowels are kept. `Y/y` and common accented vowels (`àâäéèêëîïôöùûüÿ`) are always classified as vowels; selectable `Y`-as-consonant policies and known-gap position constraints are not provided.",
      "usage": "Enter the non-empty skeleton in **Skeleton** (`skeleton`) and optionally provide a custom list in **Custom word list** (`words`). `mode` defaults to `vowels` (alternative `consonants`); `lang` selects bundled `en`/`fr`. Legacy single-box calls accept a dictionary after `===`. More than `2000` matches raises an error:\n\n```text\nct\n===\ncat\ncot\ncut\ndog\n```",
      "tips": [
        "Non-letter characters in the skeleton are stripped and no accent folding is performed.",
        "Recovers isolated words only; whole-sentence contextual restoration, position-indexed gap patterns, and a forward deletion encoder are not included.",
        "Vowel-only skeletons (`consonants` mode) tend to match far more words than consonant skeletons—use a focused custom list when needed."
      ],
      "aka": [
        "missing vowels",
        "missing consonants",
        "consonant skeleton",
        "vowel skeleton",
        "disemvoweled word solver",
        "Voyelles manquantes",
        "Consonnes manquantes",
        "restore missing vowels",
        "vowel-stripped word finder",
        "abjad word matcher",
        "letter class skeleton"
      ]
    }
  },
  "d3-motus": {
    "zh": {
      "what": "**Motus / Sutom / Tusmo 首字母猜词过滤**：源自 `1987` 年美国电视猜词节目 *Lingo*、法国 France 2 自 `1990` 年起播出的国民节目 *Motus*，以及 `2022` 年受 Wordle 启发兴起的法语网页变体 *Sutom* 与 *Tusmo*。与普通 Wordle 的核心区别在于开局即公开目标词的**首字母**与词长；本工具按首字母、词长与逐轮完整颜色反馈筛选候选词。",
      "principle": "每条候选词必须满足长度等于 $L$ 且首字母等于给定字母 $c$，再对每轮猜测按两遍算法比对反馈：第一遍标记所有位置完全吻合的 `G`（绿/红格）并扣除对应字母，第二遍仅在剩余字母计数内分配 `Y`（黄格），其余为 `.`（不在/灰蓝格），从而精确处理含重复字母的猜测。",
      "usage": "界面内置交互式**逐格颜色反馈编辑器**（`tile-feedback`，词长 `2`–`15`、最多 `20` 轮），亦可直接输入文本：首行 `长度 首字母`，其后每行 `猜测:GY...`（猜测与反馈串均须等于长度 $L$）。参数 `lang` 选内置 `en`/`fr` 词典或 `===` 后附自定义词表，候选上限 `5000`：\n\n```text\n3 c\ncat:G.G\n===\ncat\ncot\ncut\ndog\n```",
      "tips": [
        "原版电视节目 *Motus* 用红格表示位置正确、黄圈表示位置错误、蓝格表示不在词中；本工具统一用 `G` / `Y` / `.` 编码三种反馈状态。",
        "各变体（Motus、Sutom、Tusmo、Lingo）的回合数、多人规则与官方词库各不相同，本工具仅执行通用的首字母与反馈约束过滤。",
        "无固定首字母的普通 Wordle 局面请改用 Wordle 专用候选过滤器。"
      ],
      "aka": [
        "首字母猜词",
        "Motus 反馈过滤",
        "红黄蓝猜词",
        "首字母候选筛选",
        "法语版 Wordle",
        "Motus",
        "Sutom",
        "Tusmo",
        "Lingo",
        "Motus solver",
        "first-letter Wordle"
      ]
    },
    "en": {
      "what": "**Motus / Sutom / Tusmo Candidate Filter**: descended from the TV word game *Lingo* (`1987`), its long-running French adaptation *Motus* (`1990`–`2019`, France 2), and the `2022` Wordle-era web variants *Sutom* and *Tusmo*. Unlike standard Wordle, the initial letter is revealed from the start; this tool filters dictionary candidates by length, fixed initial letter, and complete turn-by-turn feedback.",
      "principle": "Candidates must match length $L$ and initial letter $c$, and produce identical feedback under standard two-pass scoring: exact positions are marked `G` first, remaining letter counts in the target allocate `Y` marks, and unmatched positions receive `.`. Duplicate-letter multiplicities are therefore honored exactly.",
      "usage": "Use the interactive **tile-feedback editor** (`tile-feedback`, length `2`–`15`, up to `20` turns) or enter plain text: first line `length initial`, followed by `guess:GY...` rows matching length $L$. Select bundled `en`/`fr` via `lang` or append a custom dictionary after `===` (capped at `5000` hits):\n\n```text\n3 c\ncat:G.G\n===\ncat\ncot\ncut\ndog\n```",
      "tips": [
        "Classic *Motus* displays red/yellow/blue tiles; this solver encodes exact/misplaced/absent uniformly as `G`, `Y`, and `.`.",
        "Round limits, multiplayer scoring, and curated word lists differ across Motus, Sutom, Tusmo, and Lingo; only the shared candidate constraints are applied here.",
        "For standard Wordle puzzles without a pre-revealed initial letter, use the Wordle candidate filter."
      ],
      "aka": [
        "Motus",
        "Sutom",
        "Tusmo",
        "Lingo",
        "Motus solver",
        "Sutom solver",
        "Tusmo solver",
        "Lingo word solver",
        "first-letter Wordle",
        "initial-letter word deduction",
        "French Wordle solver"
      ]
    }
  },
  "d3-palindrome-gen": {
    "zh": {
      "what": "**回文镜像生成（Palindrome Mirror）**：「回文」（*palindrome*）源自古希腊语 *palindromos*（意为「反向再走一遍」），古典传统常溯源至公元前 3 世纪诗人 **Sotades** 与公元 1 世纪庞贝古城著名的 Sator 方阵。本工具将输入与其倒序副本确定性拼接为偶长回文：字符模式按 Unicode 码点镜像，词模式按空白分词反转词序。",
      "usage": "在**种子文本**（`text`）框填入非空内容，参数 `mode` 选择 `char`（字符镜像，默认：`abc` → `abccba`）或 `word`（词序镜像：`one two` → `one two two one`）：\n\n```text\nabc\n```",
      "tips": [
        "本工具执行确定性机械镜像（始终生成偶数字符/词数），不基于词典自动创作有语义的自然语言回文句子，也不生成共享中心字符的奇长回文（如 `abc` → `abcba`）。",
        "字符模式按 Unicode 码点 `[...s]` 反转而非字素簇（grapheme cluster）切分，含组合变音符或 ZWJ 表情序列的视觉回文需另行核对。",
        "词序模式会去除首尾空白并将词间空白规整为单个空格，结果仅保证词序对称，不保证逐字符对称。"
      ],
      "aka": [
        "回文生成",
        "回文构造",
        "字符镜像回文",
        "词序回文",
        "首尾对称串",
        "反向拼接",
        "偶长回文",
        "palindrome mirror",
        "character palindrome",
        "word palindrome",
        "Générateur de palindromes"
      ]
    },
    "en": {
      "what": "**Palindrome Mirror Generator**: from the Greek *palindromos* (\"running back again\"), traditionally linked to the Hellenistic poet **Sotades** (3rd c. BCE) and ancient Latin examples like the Sator Square (1st c. CE). Deterministically constructs an even-length palindrome by concatenating the input with its reverse—either by Unicode code points (`char`) or by whitespace-delimited tokens (`word`).",
      "usage": "Enter non-empty content in **Seed text** (`text`) and choose `mode=char` (default: `abc` → `abccba`) or `mode=word` (`one two` → `one two two one`):\n\n```text\nabc\n```",
      "tips": [
        "Performs deterministic even-length mirroring (`s + reverse(s)`) only; does not synthesize dictionary-validated natural-language palindrome sentences or odd-length pivoted palindromes (`abcba`).",
        "Character mode reverses Unicode code points rather than grapheme clusters, so combining diacritics or ZWJ emoji sequences may not remain visually symmetric.",
        "Word mode trims outer whitespace and normalizes internal separators to single spaces; token symmetry does not imply character-level symmetry."
      ],
      "aka": [
        "palindrome generator",
        "palindrome mirror",
        "character palindrome",
        "word palindrome",
        "symmetric concatenation",
        "mirror string builder",
        "even-length palindrome",
        "token palindrome",
        "Générateur de palindromes",
        "string reverse mirror",
        "palindromic text maker"
      ]
    }
  },
  "d3-passvariants": {
    "zh": {
      "what": "**密码变体生成（Variations de Mot de Passe）**：模拟口令审计与字典测试中的常见变形规则（大小写、倒序、整词 Leet 替换及末尾追加数字/年份/符号），并佐证信息安全常识（如 **NIST SP 800-63B** 所指）：可预测的机械变形不会真正提升口令抗破解熵值。",
      "tips": [
        "与 `d4-pass-variants` 相比，本工具侧重整词反转、全词 Leet 与 `2020..2026` 年份后缀，不做逐字符组合穷举（典型输入约产 40 条变体，受 `max <= 500` 上限约束）。",
        "在攻击者已知变形规则时，对弱词套用固定 Leet/年份后缀并不会增加真实安全熵值；本工具仅限授权口令审计与 CTF 字典构造。"
      ],
      "aka": [
        "密码变体生成",
        "口令变形字典",
        "弱口令变体",
        "Leet 密码变体",
        "字典规则扩展",
        "密码年份后缀",
        "口令审计词表",
        "Password variations",
        "Variations de Mot de Passe",
        "wordlist mutator",
        "password mangling rules"
      ]
    },
    "en": {
      "what": "**Password Variants Generator**: applies common dictionary-mangling heuristics (case shifts, reversal, whole-word Leet substitution, and appended digits, years `2020..2026`, or symbols) for authorized auditing and wordlist testing—illustrating why predictable mangling adds negligible real entropy (**NIST SP 800-63B**).",
      "tips": [
        "Produces a fixed heuristic set (~40 mutations, capped at `max <= 500`) rather than exhaustive per-character combinations; differs from `d4-pass-variants`, which mutates single positions and prepends digits.",
        "Because deterministic mangling rules are well known to offline crackers, mutating a weak base word does not meaningfully increase password entropy."
      ],
      "aka": [
        "password variations",
        "Variations de Mot de Passe",
        "password mutator",
        "wordlist mangling",
        "leet password wordlist",
        "dictionary rule generator",
        "password permutations",
        "credential audit wordlist",
        "weak password variants",
        "case and leet mutator",
        "password suffix generator"
      ]
    }
  },
  "d3-phrasefilter": {
    "zh": {
      "what": "**短语模式过滤（幸运之轮 / 多词猜谜）**：源自 **Merv Griffin** 于 `1975` 年创制的电视文字猜谜节目 *Wheel of Fortune*（法语版 *La Roue de la Fortune* 始于 `1987` 年）以及 *What’s the Phrase* 等多词吊死鬼游戏。本工具按已知字母位置与空位掩码过滤用户自带的候选短语列表，不内置影视或节目题库，也不从单词词典拼凑自然短语。",
      "principle": "模式中的 `_`、`.`、`?`（以及首段中的连字符 `-`，经输入归一化自动转为 `_`）均匹配任意单个字符，空白序列匹配任意连续空白，其余标点按字面匹配且不区分大小写。本工具仅做逐条模式匹配，不执行「已猜错字母排除」或「某字母已揭示则空位不可再为该字母」等电视节目附加约束。",
      "usage": "界面提供**短语模式**（`pattern`）与**候选短语**（`phrases`）两栏，候选短语列表必须由用户提供；需一次输入多条换行候选短语时，可直接使用传统单框并在 `===` 后每行写一条短语：\n\n```text\nHELLO W____\n===\nhello world\n```",
      "tips": [
        "因输入归一化会把模式首段中的 `-` 视为空位通配符，若短语含字面连字符且需精确匹配，请留意它会同时匹配任意单字符。",
        "不内置任何节目官方短语库，空词库会直接报错提示提供候选短语。",
        "若仅在单词词典中按通配或正则检索单个单词，请改用「词检索（通配 / 正则）」。"
      ],
      "aka": [
        "短语模式过滤",
        "多词猜谜",
        "短语库筛选",
        "已知字母短语",
        "幸运之轮猜词",
        "轮盘猜词辅助",
        "多词吊死鬼",
        "phrase pattern filter",
        "Wheel of Fortune helper",
        "What’s the Phrase helper",
        "Roue de la Fortune"
      ]
    },
    "en": {
      "what": "**Phrase Pattern Filter (Wheel of Fortune / Multi-Word Hangman)**: inspired by **Merv Griffin**’s TV game show *Wheel of Fortune* (`1975`; French *La Roue de la Fortune*, `1987`) and mobile puzzles like *What’s the Phrase*. Filters a user-supplied phrase list by known letters and blank masks; bundles no television answer database and does not synthesize phrases from a word dictionary.",
      "principle": "Each `_`, `.`, `?` (and `-` in the pattern portion via input normalization) matches a single character, whitespace matches whitespace runs, and other punctuation matches literally (case-insensitive). Wrong-letter exclusion and the game-show rule forbidding already-revealed letters inside remaining blanks are not enforced.",
      "usage": "Provide both **Phrase pattern** (`pattern`) and **Candidate phrases** (`phrases`); a candidate list is required. When supplying many multiline phrases at once, the single-box format with one phrase per line after `===` is also supported:\n\n```text\nHELLO W____\n===\nhello world\n```",
      "tips": [
        "Because `-` in the pattern is normalized to a single-character blank wildcard, literal hyphens in patterns will also match any single character.",
        "No built-in TV or puzzle phrase bank is shipped; an empty phrase list raises an error.",
        "For single-word dictionary searches with wildcards or regular expressions, use the Dictionary Glob/Regex tool."
      ],
      "aka": [
        "phrase pattern filter",
        "Wheel of Fortune solver",
        "Wheel of Fortune helper",
        "What’s the Phrase helper",
        "Roue de la Fortune",
        "multiword hangman",
        "blank phrase matcher",
        "phrase mask filter",
        "custom phrase finder",
        "wildcard phrase search",
        "known-letter phrase filter"
      ]
    }
  },
  "d3-portmanteau": {
    "zh": {
      "what": "**混成词生成（Générateur de Mot-Valise / Portmanteau）**：源自 **Lewis Carroll**《爱丽丝镜中奇遇记》（`1871`）提出的「混成词」（portmanteau / *mot-valise*）概念，将两个单词在公共字母或子串处交叉融合（如 `smoke + fog → smog`），生成结构化拼合候选。",
      "usage": "界面提供独立的 `单词 A`、`单词 B` 输入槽，也兼容在主文本框用 `+` 或 `,` 连接两个纯拉丁字母单词（如 `smoke+fog`）。\n\n```text\nsmoke+fog\n```",
      "tips": [
        "仅限两个纯拉丁字母词，且要求两词至少共享一个公共字母；无重叠的硬截断混成（如 `Britain + Exit → Brexit`）及三词融合不在本算法范围内。",
        "拼接按有序方向（`a` 前缀 + 公共段 + `b` 后缀）且 `b.indexOf(sub)` 仅取首次出现位置；欲看反向拼接请互换两词，结果未经词典过滤。"
      ],
      "aka": [
        "混成词生成",
        "拼合词生成",
        "词干融合",
        "重叠拼词",
        "混合新词",
        "法语行李箱词",
        "Portmanteau generator",
        "Mot-Valise",
        "word blend",
        "lexical blend",
        "smog brunch blend"
      ]
    },
    "en": {
      "what": "**Portmanteau Generator** (*Mot-Valise*): named after **Lewis Carroll**'s coinage in *Through the Looking-Glass* (`1871`), blending two words across shared letters or substrings (`smoke + fog → smog`) by joining the prefix of the first with the suffix of the second.",
      "usage": "Enter the two words in the `Word A` and `Word B` slots, or enter two alphabetic words separated by `+` or `,`.\n\n```text\nsmoke+fog\n```",
      "tips": [
        "Accepts exactly two alphabetic words and requires at least one shared character (non-overlapping syllable clips like `Britain + Exit → Brexit` and 3-word blends are not generated).",
        "Ordered (`a` prefix + first match in `b` suffix); swap inputs for reverse blends. Results are not dictionary-filtered."
      ],
      "aka": [
        "portmanteau generator",
        "Mot-Valise",
        "word blender",
        "blend words",
        "lexical blend maker",
        "portmanteau maker",
        "word mashup generator",
        "overlapping word blend",
        "combined word creator",
        "frankenword generator",
        "generateur mot valise"
      ]
    }
  },
  "d3-random": {
    "zh": {
      "what": "**随机生成套件**：基于主程序密码学安全随机源（CSPRNG）与无偏拒绝采样（`randInt`），整合八种常用随机生成模式：随机大写字母、随机数字串、区间随机整数、词典/自备随机词、无放回发扑克牌、整副 52 张牌序列、列表无放回抽签与随机法式假名。",
      "tips": [
        "扑克牌采用 52 张法式花色与人头牌字母 `V/D/R/A`（不含大小王）；`letter` 按 26 字母等概率有放回抽取（不按语言字母频率加权）；`word` 仅从词表实词抽取（不生成拟词 pseudoword）。",
        "除 `deck` 与单点区间（`min = max`）外均为真随机不可复现输出；如需带种子的可复现随机序列，请使用 `d2-random`。"
      ],
      "aka": [
        "随机生成套件",
        "随机字母生成",
        "随机数字串",
        "区间随机整数",
        "随机单词抽取",
        "随机扑克牌发牌",
        "列表无放回抽签",
        "随机假名昵称",
        "Random generator",
        "Nombres Aléatoires",
        "CSPRNG random tool"
      ],
      "examples": [
        {
          "in": "",
          "param": "mode=deck",
          "out": "52 张牌：\n2♠ 3♠ 4♠ 5♠ 6♠ 7♠ 8♠ 9♠ 10♠ V♠ D♠ R♠ A♠ 2♥ 3♥ 4♥ 5♥ 6♥ 7♥ 8♥ 9♥ 10♥ V♥ D♥ R♥ A♥ 2♦ 3♦ 4♦ 5♦ 6♦ 7♦ 8♦ 9♦ 10♦ V♦ D♦ R♦ A♦ 2♣ 3♣ 4♣ 5♣ 6♣ 7♣ 8♣ 9♣ 10♣ V♣ D♣ R♣ A♣",
          "desc": "`deck` 模式确定性输出完整 52 张法式花色扑克牌。",
          "run": {
            "dir": "run",
            "params": {
              "mode": "deck",
              "n": "1",
              "min": "1",
              "max": "100",
              "lang": "en"
            },
            "match": "exact"
          }
        },
        {
          "in": "",
          "param": "mode=numbers, n=3, min=7, max=7",
          "out": "7 7 7",
          "desc": "区间退化为单点 `[7, 7]` 时的确定性整数生成校验（常规区间由 CSPRNG 随机生成）。",
          "run": {
            "dir": "run",
            "params": {
              "mode": "numbers",
              "n": "3",
              "min": "7",
              "max": "7"
            },
            "match": "exact"
          }
        }
      ]
    },
    "en": {
      "what": "**Random Generator Suite**: powered by unbiased CSPRNG rejection sampling (`randInt`), providing eight generators: random uppercase letters, digit strings, bounded integers, dictionary/custom words, playing-card deals, a 52-card deck listing, list draws without replacement, and French-style pseudonyms.",
      "tips": [
        "Playing cards use 52 French-pattern cards (`V/D/R/A`, no jokers); `letter` samples A–Z uniformly without language-frequency weighting; `word` picks dictionary entries rather than synthetic pseudowords.",
        "All non-degenerate modes are non-deterministic CSPRNG draws with no seed parameter; use `d2-random` when a reproducible LCG seed is required."
      ],
      "aka": [
        "random generator suite",
        "Nombres Aleatoires",
        "random letter generator",
        "random digit string",
        "random word picker",
        "playing card deal",
        "random list draw",
        "pseudonym generator",
        "CSPRNG sampler",
        "carte a jouer aleatoire",
        "mot aleatoire"
      ],
      "examples": [
        {
          "in": "",
          "param": "mode=deck",
          "out": "52 张牌：\n2♠ 3♠ 4♠ 5♠ 6♠ 7♠ 8♠ 9♠ 10♠ V♠ D♠ R♠ A♠ 2♥ 3♥ 4♥ 5♥ 6♥ 7♥ 8♥ 9♥ 10♥ V♥ D♥ R♥ A♥ 2♦ 3♦ 4♦ 5♦ 6♦ 7♦ 8♦ 9♦ 10♦ V♦ D♦ R♦ A♦ 2♣ 3♣ 4♣ 5♣ 6♣ 7♣ 8♣ 9♣ 10♣ V♣ D♣ R♣ A♣",
          "desc": "Deterministic 52-card deck listing (heading remains Chinese).",
          "run": {
            "dir": "run",
            "params": {
              "mode": "deck",
              "n": "1",
              "min": "1",
              "max": "100",
              "lang": "en"
            },
            "match": "exact"
          }
        },
        {
          "in": "",
          "param": "mode=numbers, n=3, min=7, max=7",
          "out": "7 7 7",
          "desc": "Deterministic degenerate interval [7, 7] verifying `numbers` mode (wider ranges are CSPRNG-randomized).",
          "run": {
            "dir": "run",
            "params": {
              "mode": "numbers",
              "n": "3",
              "min": "7",
              "max": "7"
            },
            "match": "exact"
          }
        }
      ]
    }
  },
  "d3-readability": {
    "zh": {
      "what": "**可读性评分（Score de Lisibilité）**：一次性计算六种经典英/法语文本可读性指数——**Flesch**（`1948`；法语 **Kandel–Moles** `1958` 修订系数）、**Flesch–Kincaid**（`1975`）、**Gunning Fog**（`1952`）、**SMOG**（**McLaughlin** `1969`）、**ARI**（**Senter & Smith** `1967`）与 **Coleman–Liau**（`1975`）。",
      "tips": [
        "音节数采用纯正则启发式估算，专有名词、缩写词与法语连音存在一定偏差，更适合同一语种下的相对比较；极短文本算出负年级分值属回归公式常见边界现象。",
        "**公式细节披露**：本工具中 ARI 字符数仅统计 `[A-Za-zÀ-ÿ]` 字母（忽略阿拉伯数字，略异于原版 Senter–Smith 计字母数字）；暂不包含瑞典语/多语种 LIX 指数。"
      ],
      "aka": [
        "可读性评分",
        "文本可读性指数",
        "Flesch 易读度",
        "Flesch-Kincaid 年级",
        "Gunning Fog 迷雾指数",
        "SMOG 指数",
        "Coleman-Liau 指数",
        "ARI 自动可读性",
        "Readability score",
        "Score de Lisibilité",
        "Kandel-Moles French Flesch"
      ]
    },
    "en": {
      "what": "**Readability Score**: evaluates six classic English/French readability indices—**Flesch** (`1948`; French **Kandel–Moles**, `1958`), **Flesch–Kincaid** (`1975`), **Gunning Fog** (`1952`), **SMOG** (**McLaughlin**, `1969`), **ARI** (**Senter & Smith**, `1967`), and **Coleman–Liau** (`1975`).",
      "tips": [
        "Heuristic regex syllable counting drifts on proper nouns, acronyms, and French elisions; treat outputs as relative measures (very short simple texts can produce negative grade values).",
        "**Formula details**: ARI here counts `[A-Za-zÀ-ÿ]` letters only (excluding digits, unlike original Senter–Smith alphanumeric counts); LIX is not included."
      ],
      "aka": [
        "readability score",
        "Score de Lisibilite",
        "Flesch Reading Ease",
        "Flesch-Kincaid grade level",
        "Gunning Fog index",
        "SMOG readability",
        "Automated Readability Index ARI",
        "Coleman-Liau index",
        "Kandel-Moles readability",
        "text complexity metrics",
        "test lisibilite"
      ]
    }
  },
  "d3-spellingbee": {
    "zh": {
      "what": "**中心字母必用找词（Spelling Bee / 蜂巢找词）**：*Spelling Bee* 由 **Frank Longo** 于 `2014` 年在《纽约时报杂志》首创，并由 **Sam Ezersky** 于 `2018` 年推出七格蜂巢电子版（韦氏词典于 `2022` 年推出同类花瓣变体 *Blossom*）。规则要求仅用给定字母集合（可重复使用）且必须包含中心字母，找出长度 $\\ge 4$ 的词并标记覆盖全部字母的全字母词（pangram）。",
      "usage": "界面内置交互式**七格蜂巢编辑器**（`honeycomb-7`，直观填入中心字母与外围 6 字母），亦支持文本首行填入 `3`–`12` 个去重字母；参数 `center` 留空时默认取首字母（显式指定时须属于字母集），`lang` 选 `en`/`fr` 或在 `===` 后提供自定义词表：\n\n```text\nabcd\n===\nabad\ncab\nbcd\nabcde\n```",
      "tips": [
        "计分严格采用 Spelling Bee 规则：4 字母词得 `1` 分，长度 $L \\ge 5$ 得 $L$ 分，全字母词（pangram）额外 `+7` 分；不计算 *Blossom* 的 12 词回合上限或动态奖励花瓣加分。",
        "命中词超过 `2000` 条时报错提示缩小词表；本地词表与《纽约时报》或韦氏词典每日人工审定的官题词库可能存在差异（例如专有名词或生僻词取舍）。",
        "若字母不可重复使用（按字母袋频次限制），请改用「字母架找词」。"
      ],
      "aka": [
        "中心字母必用",
        "蜂巢找词",
        "全字母词",
        "重复字母找词",
        "字母集合筛选",
        "纽约时报拼字蜂",
        "花瓣拼字求解",
        "Spelling Bee",
        "Blossom word game",
        "pangram word finder",
        "honeycomb word search"
      ]
    },
    "en": {
      "what": "**Spelling Bee / Mandatory Center-Letter Word Finder**: *Spelling Bee* was created by **Frank Longo** (`2014`) for *The New York Times Magazine* and adapted digitally by **Sam Ezersky** (`2018`) into a 7-letter honeycomb (later inspiring Merriam-Webster’s *Blossom* in `2022`). Finds words of length $\\ge 4$ built solely from the allowed alphabet (with repetition) that include the mandatory center letter, tagging pangrams.",
      "usage": "Use the interactive **7-letter honeycomb editor** (`honeycomb-7`) or enter `3`–`12` letters on the first line (duplicates are stripped). Empty `center` defaults to the first letter (an explicit `center` must belong to the set); choose bundled `en`/`fr` via `lang` or append a custom dictionary after `===`:\n\n```text\nabcd\n===\nabad\ncab\nbcd\nabcde\n```",
      "tips": [
        "Scoring follows Spelling Bee (`4`-letter = `1` pt, length $L \\ge 5$ = $L$ pts, pangram `+7` pts) and does not model *Blossom*’s 12-word round limit or bonus-petal multipliers.",
        "Exceeding `2000` hits raises an error; bundled dictionaries differ from daily curated newspaper answer lists (e.g. proper nouns and obscure words).",
        "For finite-multiplicity letter racks where each tile can be used only once, use the Letter Rack Word Finder."
      ],
      "aka": [
        "Spelling Bee",
        "NYT Spelling Bee solver",
        "Blossom word solver",
        "mandatory center letter",
        "pangram word finder",
        "honeycomb word search",
        "Spelling Bee score",
        "seven-letter hive puzzle",
        "center-letter word filter",
        "allowed-alphabet word finder",
        "Merriam-Webster Blossom"
      ]
    }
  },
  "d3-strings": {
    "zh": {
      "what": "**可打印字符串提取器（Extracteur de Chaines）**：效仿 `1979` 年 2BSD 引入的经典 Unix `strings` 逆向取证工具，从原始文本或十六进制字节流中扫描连续可打印 ASCII（`0x20..0x7E`）字符串并标注十六进制起始偏移。",
      "tips": [
        "仅扫描单字节 ASCII `0x20..0x7E`（含空格，不含制表符 `0x09` 或换行符；经典 Unix/GNU `strings` 通常会把 `\\t` 纳入可打印段），且不自动识别 UTF-16LE/BE 宽字符。",
        "`hex` 模式会自动剥离空格、逗号与换行等非十六进制字符，可直接粘贴十六进制转储内容。"
      ],
      "aka": [
        "可打印字符串提取",
        "Unix strings 工具",
        "二进制字符串提取",
        "十六进制提取 ASCII",
        "字节流字符串扫描",
        "逆向字符串提取",
        "CTF strings",
        "Strings extractor",
        "Extracteur de Chaines",
        "hex strings dump",
        "printable ASCII scanner"
      ]
    },
    "en": {
      "what": "**Printable Strings Extractor**: modeled on the classic Unix `strings` utility (first introduced in **2BSD**, `1979`), scanning raw text or hex byte dumps for contiguous printable ASCII (`0x20..0x7E`) runs of length $\\ge N$ with hex offsets.",
      "tips": [
        "Scans single-byte ASCII `0x20..0x7E` only (excluding `0x09` tab—unlike typical GNU/BSD `strings`—and without UTF-16LE/BE wide-string decoding).",
        "Hex mode ignores spaces and punctuation, accepting pasted hex dumps directly."
      ],
      "aka": [
        "strings extractor",
        "Extracteur de Chaines",
        "Unix strings utility",
        "printable ASCII finder",
        "hex string dump",
        "binary strings scanner",
        "ASCII run extractor",
        "forensics strings tool",
        "hex to ASCII strings",
        "printable byte runs",
        "CTF strings search"
      ]
    }
  },
  "d3-sudoku-n": {
    "zh": {
      "what": "**广义尺寸数独 / Hexadoku / Wordoku 求解与校验器**：源于 **Leonhard Euler** 拉丁方（`1782`）、**Howard Garns** 设计的 *Number Place*（`1979`）与日本 Nikoli 定名的数独（`1984`），支持规则矩形宫变体 `4×4`（`2×2` 宫）、`6×6`（`2×3`）、`8×8`（`2×4`）、`9×9`（`3×3`）、`10×10`（`2×5`）、`12×12`（`3×4`）、`16×16` Hexadoku（`4×4`）及字母 Wordoku。",
      "tips": [
        "**符号集约定披露**：`16×16` Hexadoku 固定使用 `1..9, A..G`（**而非**十六进制 `0..9, A..F`）；`10×10` 数独中 `0` 代表数字 `10`，空白格必须用 `.`、`_` 或 `?`；字母 Wordoku 固定使用前 $n$ 个英文字母 `A..P`，暂不支持自定义 9 字母单词字母表。",
        "仅支持规则矩形宫数独，不处理不规则锯齿宫（Jigsaw / Chaos Sudoku）；若存在多解，MRV 回溯返回按字符集顺序找到的第一个合法解。",
        "界面已提供可交互数独网格编辑器，同时完全兼容逐行纯文本粘贴。"
      ],
      "aka": [
        "广义数独",
        "16×16 数独",
        "Hexadoku 求解",
        "Wordoku 字母数独",
        "8×8 数独",
        "10×10 数独",
        "12×12 数独",
        "矩形宫数独校验",
        "数独回溯求解",
        "Generalized Sudoku",
        "Sudoku 16x16"
      ]
    },
    "en": {
      "what": "**Generalized Sudoku / Hexadoku / Wordoku**: descended from **Leonhard Euler**'s Latin squares (`1782`), **Howard Garns**'s *Number Place* (`1979`), and **Nikoli**'s *Sudoku* (`1984`), solving and validating rectangular-box grids of orders `4` (`2×2`), `6` (`2×3`), `8` (`2×4`), `9` (`3×3`), `10` (`2×5`), `12` (`3×4`), and `16` (`4×4`), plus letter Wordoku.",
      "tips": [
        "**Charset disclosures**: `16×16` Hexadoku uses `1..9, A..G` (not hexadecimal `0..9, A..F`); on `10×10` grids `0` denotes `10`, so blanks must use `.`, `_`, or `?`; Wordoku uses the fixed alphabet `A..P` rather than an arbitrary custom 9-letter word.",
        "Only regular rectangular boxes are supported (no irregular jigsaw/chaos regions); MRV backtracking returns the first valid solution found.",
        "An interactive grid editor is available in the UI alongside plain row-by-row text input."
      ],
      "aka": [
        "Generalized Sudoku",
        "Hexadoku solver",
        "Wordoku solver",
        "Mojidoku solver",
        "Sudoku 16x16",
        "Sudoku 8x8",
        "Sudoku 10x10",
        "Sudoku 12x12",
        "rectangular box Sudoku",
        "letter Sudoku",
        "MRV Sudoku solver"
      ]
    }
  },
  "d3-wordextend": {
    "zh": {
      "what": "**字母增删改与前后缀延长**：融合编辑距离为 1 的单字母词邻域检索（与 **Lewis Carroll** `1877` 年 *Doublets* 词梯及 **Vladimir Levenshtein** `1965` 年编辑距离定义相关）以及拼字游戏（Scrabble）中以 **Benjamin Hannuna**（`1980` 年代）闻名的前后缀词延长技巧（法语称 *prolongement* / *benjamin*）。支持在词表中查找单字母插入、删除、替换，或以原词为前缀/后缀的更长单词。",
      "principle": "`add` 在原词每个位置尝试插入 ASCII 小写字母 `a`–`z`；`remove` 删除任意单个位置；`change` 将单个位置替换为其余 `a`–`z` 字母（汉明距离 $d_H = 1$）；`extend` 扫描词表中严格更长且以输入开头（加后缀）或结尾（加前缀）的词。所有模式均保持原词字母顺序，不包含混排重排、多字母连续增删改或首尾同时包裹。",
      "usage": "界面提供**基准单词**（`word`，至少 `2` 个字母）与可选**自定义词表**（`words`）两栏；参数 `mode` 切换 `add`（默认）、`remove`、`change`、`extend`，`lang` 选内置 `en`/`fr` 词典。传统单框亦兼容 `===` 后附词表：\n\n```text\ncat\n===\ncat\ncart\ncoat\ncut\nat\n```",
      "tips": [
        "`add` 与 `change` 仅遍历 26 个基础 ASCII 字母 `a`–`z`，不会尝试插入或替换为法语重音字母（如 `é`、`è`、`ç`）。",
        "`extend` 仅匹配原词位于新词最前端或最末端的纯前缀/纯后缀延长，不匹配首尾同时前后各加字母的包含词。",
        "若需每步加一字母且允许重排形成多级词链，请改用「单词金字塔」。"
      ],
      "aka": [
        "字母增删改",
        "单字母变换",
        "单词前后缀延长",
        "编辑距离1找词",
        "单字母词邻域",
        "拼字游戏延长词",
        "letter insertion",
        "letter deletion",
        "letter substitution",
        "word extension",
        "Prolonger un mot"
      ]
    },
    "en": {
      "what": "**One-Letter Word Edits & Prefix/Suffix Extension**: combines 1-edit lexical neighborhood search (related to **Lewis Carroll**’s `1877` *Doublets* word ladders and **Vladimir Levenshtein**’s `1965` edit distance) with Scrabble prefix/suffix word extension (known in Francophone Scrabble as a *benjamin*, popularized by **Benjamin Hannuna** in the `1980`s). Finds single-letter insertions, deletions, substitutions, or strictly longer prefix/suffix extensions.",
      "principle": "`add` inserts each ASCII letter `a`–`z` at every position; `remove` deletes one character; `change` substitutes one character over `a`–`z` (Hamming distance $d_H = 1$); `extend` selects strictly longer words starting or ending with the input. Letter order is preserved in all modes; anagramming, multi-letter edits, and simultaneous prefix+suffix wrapping are excluded.",
      "usage": "Enter a word of at least two letters in **Base word** (`word`) and optionally supply a dictionary in **Custom word list** (`words`). Select `mode` (`add` default, `remove`, `change`, `extend`) and `lang` (`en`/`fr`). Legacy single-box calls accept a dictionary after `===`:\n\n```text\ncat\n===\ncat\ncart\ncoat\ncut\nat\n```",
      "tips": [
        "`add` and `change` probe ASCII `a`–`z` only, so accented characters (`é`, `è`, `ç`) are not inserted or substituted.",
        "`extend` checks pure prefix or pure suffix matches (`startsWith` / `endsWith`) and does not return words wrapping both sides simultaneously.",
        "For multi-step add-a-letter chains with rearrangement, use the Word Pyramid tool."
      ],
      "aka": [
        "letter insertion",
        "letter deletion",
        "letter substitution",
        "word extension",
        "one-letter edit distance",
        "Scrabble word hooks",
        "Scrabble benjamin",
        "Prolonger un mot",
        "Ajouter une lettre",
        "Retirer une lettre",
        "Changer une lettre"
      ]
    }
  },
  "d3-wordfind": {
    "zh": {
      "what": "**字母架找词（Word Cookies / Wordscapes / Word Bites）**：有限字母架多重集子集拼词源自 **Alfred Mosher Butts** 于 `1938` 年发明的 *Scrabble* 及法国自 `1965` 年起播出的《数字与字母》（*Le Mot le plus long*），并衍生出 *Word Cookies*、*Wordscapes*、*Wordington*、*Word Bites* 等大量移动端拼词游戏。本工具从 `2`–`15` 个字母（含最多 `2` 个 `?` 通配符）中筛选词表内可拼出的全部完整或子集单词，并按长度分组。",
      "principle": "对词表中的每个词 $w$ 统计各字母需求次数 $n_w(c)$，与字母架频次 $n_R(c)$ 比较：只要短缺字母总量 $\\sum_c \\max(0, n_w(c)-n_R(c))$ 不超过通配符 `?` 个数 $q$（$q \\le 2$），且满足可选目标词长过滤，即收入命中列表并按长度升序分组展示。注意各款游戏的精选关卡答案往往只是通用词典的子集，且本工具不求解 *Wordscapes* 交叉填字约束或 *Word Bites* 的水平/垂直刚性双字母块方向约束。",
      "usage": "界面内置交互式**字母架编辑器**（`letter-rack`，支持 `2`–`15` 块字母与最多 `2` 个 `?` 通配、目标长度筛选及自定义词表），亦支持纯文本格式：首行字母架、可选第二行逗号/空格分隔的目标长度（如 `3,4`）、`===` 后附自定义词表（否则按 `lang` 用内置 `en`/`fr` 词典）：\n\n```text\ncat\n===\ncat\nat\nact\ndog\n```",
      "tips": [
        "命中上限为 `200,000` 词，超限时提示减少通配符或指定目标词长。",
        "字母架中每个字母最多按其出现次数使用一次；若题目允许字母无限次重复且强制包含中心字母，请改用「中心字母必用找词（Spelling Bee）」。",
        "对于 *Word Bites* 的水平/垂直刚性双字母拼块或 *4 Pics 1 Word* 的图片线索，本工具仅提供基础字母袋候选，需人工按拼块方向或图意筛选。"
      ],
      "aka": [
        "字母架找词",
        "字母袋匹配",
        "通配字母找词",
        "限定长度找词",
        "拼词游戏求解",
        "Word Cookies",
        "Wordscapes",
        "Word Bites",
        "Wordington",
        "letter rack search",
        "rack word finder",
        "wildcard rack"
      ]
    },
    "en": {
      "what": "**Letter Rack Word Finder (Word Cookies / Wordscapes / Word Bites)**: finite-rack multiset word formation descends from **Alfred Mosher Butts**’s *Scrabble* (`1938`) and the French TV classic *Le Mot le plus long* (`1965`), powering mobile word puzzles such as *Word Cookies*, *Wordscapes*, *Wordington*, and *GamePigeon Word Bites*. Lists all dictionary words constructible from `2`–`15` letters (with up to `2` `?` blanks), grouped by length.",
      "principle": "Each candidate word $w$ is accepted when its total per-letter shortfall $\\sum_c \\max(0, n_w(c)-n_R(c))$ does not exceed the blank count $q \\le 2$ (and matches optional length filters). Results are grouped by ascending length. Curated mobile levels often accept only a subset of dictionary words, and neither *Wordscapes* crossword intersections nor *Word Bites* horizontal/vertical 2-letter rigid tile constraints are modeled.",
      "usage": "Use the interactive **letter-rack editor** (`letter-rack`, `2`–`15` tiles, up to `2` `?` wildcards, optional target lengths and custom word list) or enter plain text: rack on line 1, optional lengths (`3,4`) on line 2, and an optional dictionary after `===` (otherwise bundled `en`/`fr` via `lang`):\n\n```text\ncat\n===\ncat\nat\nact\ndog\n```",
      "tips": [
        "Results are capped at `200,000` hits; specify target lengths or reduce wildcards if exceeded.",
        "Each rack tile is consumed according to its multiplicity; for unlimited-reuse puzzles with a mandatory center letter, use the Spelling Bee solver.",
        "For *Word Bites* rigid horizontal/vertical 2-letter pairs or picture-clue games (*4 Pics 1 Word*, *Pixwords*), treat the output as an unfiltered letter-bag candidate pool."
      ],
      "aka": [
        "letter rack search",
        "rack word finder",
        "Word Cookies helper",
        "Wordscapes helper",
        "Word Bites solver",
        "Wordington solver",
        "Word Connect helper",
        "letter multiset subset",
        "wildcard rack word finder",
        "sub-anagram finder",
        "Jardin des Mots solver",
        "Word Snack helper"
      ]
    }
  },
  "d3-wordorder": {
    "zh": {
      "what": "**词典前词 / 后词（字典序邻词）**：查找给定单词在排序词典中紧邻的前一个词与后一个词（若该词不在词典中，则返回其按序插入位置两侧的词）。该操作常用于词典查表定位，也是法国先锋文学团体 Oulipo 成员 **Jean Lescure** 于 `1961` 年发明的 **S+7（N+7）** 词典位移写作法的基础概念（注：本工具仅给出前后各 1 词，不按词性筛选名词做自动 S+7 替换）。",
      "usage": "界面提供**目标单词**（`word`）与可选**自定义词表**（`words`）两栏，参数 `lang` 选内置 `en`/`fr` 词典。传统单框亦支持 `===` 后附词表；输出序号从 `1` 起计，位于词表首尾边界时对应侧显示「（无）」：\n\n```text\ncow\n===\ncat\ndog\nbee\n```",
      "tips": [
        "每次仅返回紧邻的前 1 词与后 1 词（不一次性列出前后 10 个邻词）。",
        "排序直接采用 JavaScript 默认 UTF-16 码点序（`Array.prototype.sort()`），不做语言学重音折叠，因此带重音法语词（如 `école`）会排在所有 `a`–`z` 词之后，与纸质法语词典排位不同。",
        "若需实现 Oulipo S+7 写作，需另行结合词性标注（仅计数名词）与步长 7 的查表工具。"
      ],
      "aka": [
        "词典前词",
        "词典后词",
        "字典序邻居",
        "单词插入位置",
        "相邻词典词",
        "字母序前后词",
        "previous dictionary word",
        "next dictionary word",
        "dictionary neighbours",
        "Mot précédent",
        "Mot suivant"
      ]
    },
    "en": {
      "what": "**Previous / Next Dictionary Word**: finds the immediate predecessor and successor of a query word in a sorted dictionary—or the two neighbours flanking its insertion point if absent. Related conceptually to dictionary-shift wordplay such as the Oulipo **S+7 (N+7)** method invented by **Jean Lescure** (`1961`), though this entry returns one neighbour on each side rather than part-of-speech-filtered S+7 noun substitutions.",
      "usage": "Enter the query in **Word** (`word`) and optionally provide a list in **Custom word list** (`words`), or select bundled `en`/`fr` via `lang`. Legacy single-box calls accept a list after `===`. Positions are 1-based and boundary misses are explicitly marked:\n\n```text\ncow\n===\ncat\ndog\nbee\n```",
      "tips": [
        "Returns one immediate predecessor and one immediate successor (not a 10-word window).",
        "Uses JavaScript’s default UTF-16 code-unit sort without locale collation or accent folding, so accented words (e.g. `école`) sort after all ASCII `a`–`z` words unlike print French dictionaries.",
        "True Oulipo S+7 literary substitution requires part-of-speech tagging to step strictly across nouns."
      ],
      "aka": [
        "previous dictionary word",
        "next dictionary word",
        "dictionary neighbours",
        "alphabetical neighbours",
        "lexical insertion position",
        "Mot précédent",
        "Mot suivant",
        "lexicographical predecessor",
        "lexicographical successor",
        "binary search word neighbour",
        "dictionary order lookup"
      ]
    }
  },
  "d3-wordpyramid": {
    "zh": {
      "what": "**单词金字塔（逐级加字母变位链）**：源自报刊填字与休闲文字谜题中的「单词金字塔」（*word pyramid* / *stepwords* / 法语 *pyramide de mots*）：从种子词出发，每一级新增 1 个字母并可任意重排，逐层形成词典中的有效词（如 `at → cat → cart`），直至达到指定目标词长（目标为词长而非特定终词）。",
      "principle": "预先按 `(词长, 排序字母串)` 对词表建立多重集索引；搜索时从种子词出发，每级向当前排序签名插入一个 ASCII 小写字母 `a`–`z` 并查表获取所有长度加 1 的变位候选，经深度优先搜索（DFS）在词长等于 `target` 时返回找到的首条词链。",
      "usage": "界面提供**种子词**（`seed`，`1`–`8` 字母；长度 $\\ge 2$ 时须在词表内，单字母种子可直接起步）与可选**自定义词表**（`words`）两栏；参数 `target` 为目标词长（默认 `5`，上限 `10`，自动提升至至少 `种子长度 + 1`），`lang` 选内置 `en`/`fr`。传统单框兼容 `===` 后附词表：\n\n```text\nat\n===\nat\ncat\ncart\n```",
      "tips": [
        "深度优先搜索上限为 `200,000` 个节点，命中即返回首条到达目标长度的词链，不穷举全部可能金字塔。",
        "本工具仅支持自上而下**逐级加字母**构造（不含由长词逐级删字母的倒金字塔），且每级新增候选字母仅遍历 ASCII `a`–`z`（不自动新增重音字母）。",
        "若仅需单步不重排的插入/删除/替换，请改用「字母增删改 / 延长词」。"
      ],
      "aka": [
        "单词金字塔",
        "逐级加字母",
        "变位词阶梯",
        "字母多重集扩展",
        "词长递增链",
        "阶梯变位词",
        "word pyramid",
        "pyramide de mots",
        "stepwords",
        "anagram ladder",
        "add-a-letter chain"
      ]
    },
    "en": {
      "what": "**Word Pyramid (Add-a-Letter Anagram Chain)**: a classic newspaper and puzzle format (*word pyramid*, *stepwords*, French *pyramide de mots*) that grows a seed word by adding one letter per level with optional rearrangement (`at → cat → cart`) until reaching a chosen target word length (the stopping goal is a length, not a specific target word).",
      "principle": "Dictionary words are pre-indexed by `(length, sortedLetters)` multiset signatures. Starting from the seed word, DFS tries inserting each ASCII letter `a`–`z` into the sorted signature to look up valid length $+1$ anagrams and returns the first chain whose final word reaches the requested `target` length.",
      "usage": "Enter the starting word in **Seed word** (`seed`, `1`–`8` letters; multi-letter seeds must appear in the dictionary, whereas a single-letter seed may start freely) and optionally supply a dictionary in **Custom word list** (`words`). `target` defaults to `5` (capped at `10` and raised to at least `seed.length + 1`); `lang` picks bundled `en`/`fr`. Legacy single-box calls accept a list after `===`:\n\n```text\nat\n===\nat\ncat\ncart\n```",
      "tips": [
        "DFS is budgeted to `200,000` nodes and returns the first valid chain reaching `target` rather than enumerating all pyramids.",
        "Supports upward add-a-letter growth only (no downward deletion pyramids), and tries ASCII `a`–`z` additions only (no accented letters added).",
        "For single-step order-preserving insertion, deletion, or substitution, use the Letter Edits & Word Extension tool."
      ],
      "aka": [
        "word pyramid",
        "pyramide de mots",
        "stepwords",
        "anagram ladder",
        "add-a-letter chain",
        "word growth chain",
        "transaddition ladder",
        "incremental anagram chain",
        "word staircase",
        "growing word chain",
        "multiset word pyramid"
      ]
    }
  },
  "d3-wordregex": {
    "zh": {
      "what": "**词表通配 / 正则整词检索**：正则表达式由数理逻辑学家 **Stephen Cole Kleene** 于 `1951` 年形式化并经 **Ken Thompson** 引入文本检索（`grep`），`*`/`?` 通配符（glob）则源自早期 Unix Shell。本工具在内置 EN/FR 或自定义词表中执行**强制整词锚定**的通配符或 JavaScript 正则检索，适用于查找特定前缀、后缀、词长或字符组合的单词。",
      "principle": "`glob` 模式仅将 `*` 转为 `.*`、`?` 转为 `.`，其余标点全部按字面转义；`regex` 模式将输入包装为 `^(?:模式)$` 并启用忽略大小写标志 `i`（采用 JavaScript 正则引擎，而非 PCRE）。两者均最多返回 `500` 条命中；不做自动去重音折叠，亦不直接支持单表替换同构指纹（如用 `ABBA` 匹配 `ELLE` 需在 `regex` 模式手写反向引用 `^(.)(.)\\2\\1$`）。",
      "usage": "界面提供**匹配模式**（`pattern`，上限 `120` 字符）与可选**自定义词表**（`words`）两栏，参数 `mode` 选 `glob`（默认）或 `regex`，`lang` 选内置 `en`/`fr` 词典。传统单框亦兼容 `===` 后附词表：\n\n```text\nc?t\n===\ncat\ncot\ncoat\n```",
      "tips": [
        "内置嵌套量词检查仅拦截部分常见回溯陷阱，2 秒超时每扫描 `5000` 个词才检测一次，无法中途打断单个词上的灾难性回溯。",
        "因正则会自动包裹 `^(?:...)$` 强制整词匹配，查找「包含某子串」请写 `.*sub.*`（或在 `glob` 模式写 `*sub*`）。",
        "查找重复字母同构词（isomorph / cryptogram pattern）可在 `regex` 模式利用反向引用，例如 `^([a-z])([a-z])\\2\\1$`（注意需排除捕获组相同可在前瞻中加 `(?!\\1)`）。"
      ],
      "aka": [
        "词表正则检索",
        "单词通配匹配",
        "整词正则",
        "星号问号词检索",
        "正则找词",
        "前缀后缀找词",
        "词典模式检索",
        "dictionary regex search",
        "word regular expression",
        "glob word search",
        "wildcard dictionary"
      ]
    },
    "en": {
      "what": "**Dictionary Glob / Regex Word Search**: regular expressions were formalized by **Stephen Cole Kleene** (`1951`) and popularized in search tools by **Ken Thompson**, while `*`/`?` globbing originated in early Unix shells. Searches bundled EN/FR or custom dictionaries using **whole-word anchored** globs or JavaScript regular expressions.",
      "principle": "`glob` maps `*` to `.*` and `?` to `.` while escaping all other punctuation; `regex` compiles `^(?:pattern)$` with JavaScript’s case-insensitive `RegExp` (not PCRE). Both cap output at `500` hits and perform no accent folding. Monoalphabetic cryptogram pattern matching (e.g. `ABBA` → `ELLE`) is not a built-in shorthand, though backreferences such as `^(.)(.)\\2\\1$` work in `regex` mode.",
      "usage": "Enter a pattern of up to `120` characters in **Pattern** (`pattern`) and optionally provide a dictionary in **Custom word list** (`words`). `mode` defaults to `glob` (alternative `regex`), and `lang` selects bundled `en`/`fr`. Legacy single-box calls accept a list after `===`:\n\n```text\nc?t\n===\ncat\ncot\ncoat\n```",
      "tips": [
        "The nested-quantifier check is heuristic and the 2-second elapsed-time guard runs every `5000` words, so it cannot preempt a single catastrophic backtracking call.",
        "Because `regex` mode anchors whole words with `^(?:...)$`, search for a substring with `.*sub.*` (or `*sub*` in `glob` mode).",
        "For distinct-letter isomorph patterns in `regex` mode, combine backreferences with negative lookaheads, e.g. `^([a-z])(?!\\1)([a-z])\\2\\1$`."
      ],
      "aka": [
        "dictionary regex search",
        "word regular expression",
        "glob word search",
        "wildcard dictionary search",
        "whole-word regex finder",
        "word pattern matcher",
        "words starting ending containing",
        "Recherche de mot regexp",
        "Recherche de mot par motif",
        "lexical regex filter",
        "glob dictionary matcher"
      ]
    }
  },
  "d3-wordsearch": {
    "zh": {
      "what": "**找词网格（Word Search / Mots-Mêlés / Nombres Mêlés）**：现代报刊「找词网格」谜题由 **Norman E. Gibat** 于 `1968` 年 3 月在俄克拉荷马州《*Selenby Digest*》首创（同年代西班牙亦流行 Pedro Ocón de Oro 的 *Sopa de letras*，法语称 *mots mêlés*，数字版称 *nombres mêlés*）。本工具在字母或数字矩形网格中沿八个**直线方向**定位指定目标词，与允许拐弯的 Boggle 不同。",
      "principle": "按从上到下、从左到右逐起点遍历八个单位方向向量 $d \\in \\{-1,0,1\\}^2 \\setminus \\{(0,0)\\}$，逐字符比对并校验越界；每个目标词在找到首个匹配后即输出从 1 起计的 `(行,列)` 起止坐标与方向箭头。本工具仅定位用户显式列出的目标词/数字串，不自动扫描内置词典找隐藏词，也不提取未用残余字母拼凑谜底。",
      "usage": "界面内置交互式**找词网格与词表编辑器**（`grid-wordlist`，支持 `2`–`20` 行列、总格数 $\\le 400$，默认 `5×5`），亦可直接输入等宽网格并在 `===` 后每行写一个待找词或数字串（过滤非字母数字后长度须 $\\ge 2$）：\n\n```text\nCAT\nDOG\n===\ncat\ndog\ncd\n```",
      "tips": [
        "同一目标词若在网格中出现多次，仅报告按扫描顺序最先遇到的位置；网格限制按总面积 $R \\times C \\le 400$ 判定。",
        "同时支持字母网格（Mots-Mêlés）与纯数字网格（Nombres Mêlés），匹配忽略大小写且过滤目标词中的非字母数字字符。",
        "不含拍照 OCR 识图、自动词典全图扫词或未使用格子剩余信息提取；若需路径可拐弯的网格搜词，请改用 Boggle。"
      ],
      "aka": [
        "找词网格",
        "隐藏单词",
        "直线找词",
        "字母矩阵定位",
        "词语起止坐标",
        "数字找词网格",
        "寻字谜题",
        "word search grid",
        "Mots mêlés",
        "Nombres mêlés",
        "Sopa de letras"
      ]
    },
    "en": {
      "what": "**Word Search / Number Search Grid Solver**: the modern *Word Search* puzzle was published by **Norman E. Gibat** in the *Selenby Digest* (`1968`; alongside *Sopa de letras* and French *mots mêlés* / numeric *nombres mêlés*). Locates specified words or digit strings along eight **straight-line** directions in a rectangular grid; unlike Boggle, paths never bend.",
      "usage": "Use the interactive **grid + word-list editor** (`grid-wordlist`, `2`–`20` rows/cols, at most `400` cells, default `5×5`) or type equal-width rows followed by `===` and one target word/number per line (targets need at least `2` alphanumeric characters):\n\n```text\nCAT\nDOG\n===\ncat\ndog\ncd\n```",
      "tips": [
        "Only the first occurrence found in row-major scan order is reported for each target; board size is bounded by total area $R \\times C \\le 400$.",
        "Works on both letter grids (*Word Search* / *Mots-Mêlés*) and digit grids (*Nombres Mêlés*), ignoring case and stripping non-alphanumerics from targets.",
        "Does not perform automatic dictionary scanning, leftover-letter message extraction, or OCR; for bending adjacent paths, use Boggle."
      ],
      "aka": [
        "word search grid",
        "word search solver",
        "number search grid",
        "Mots mêlés",
        "Nombres mêlés",
        "Sopa de letras",
        "hidden word grid",
        "straight-line word finder",
        "eight-direction grid search",
        "word matrix locator",
        "Gibat word search"
      ]
    }
  },
  "d3-zodiac": {
    "zh": {
      "what": "**星座与生肖查询（Signe Astrologique）**：依据古巴比伦黄道划分与托勒密《四书》（*Tetrabiblos*，约公元 `150` 年）定型的西方回归黄道十二星座，以及中国传统干支纪年（十天干配十二地支，汉代定型），按公历 `YYYY-MM-DD` 或四位年份 `YYYY` 查询西方星座、中国十二生肖与五行属性。",
      "tips": [
        "西方星座采用通用固定公历日期边界（如白羊座 `3/21`、摩羯座 `12/22`），未按具体年份太阳过境精确时刻换算，也不包含恒星黄道（Sidereal）或第十三星座蛇夫座（Ophiuchus）。",
        "中国生肖与五行仅按 `(year - 4) mod 12` 及 `mod 10` 对公历整年取模，未按农历春节或立春切分跨年边界；输入年份须为 4 位公元数字（`YYYY`）。",
        "仅作历法与文化符号对照，不含任何占星或命理推算。"
      ],
      "aka": [
        "星座查询",
        "十二星座日期",
        "黄道十二宫",
        "回归黄道星座",
        "生肖查询",
        "十二生肖年份",
        "干支五行",
        "出生日期星座",
        "Western zodiac",
        "Chinese zodiac",
        "Signe astrologique"
      ]
    },
    "en": {
      "what": "**Zodiac Lookup** (*Signe Astrologique*): maps a 4-digit Gregorian date `YYYY-MM-DD` (or `YYYY`) to its Western tropical zodiac sign (codified from Babylonian astronomy in **Ptolemy**'s *Tetrabiblos*, c. `150` CE) and traditional Chinese 12-animal sexagenary zodiac with Wu Xing Five Elements.",
      "tips": [
        "Western signs use fixed calendar boundaries (e.g., Aries Mar 21, Capricorn Dec 22) rather than exact astronomical solar ingress, sidereal astrology, or Ophiuchus.",
        "Chinese zodiac and Wu Xing elements are computed from the Gregorian year via `(year - 4) mod 12` and `mod 10`, without splitting January–February Lunar New Year boundaries; years must be 4 digits (`YYYY`).",
        "Entering only `YYYY` skips the Western sign and outputs the Chinese animal and element."
      ],
      "aka": [
        "Western zodiac",
        "tropical zodiac sign",
        "Chinese zodiac",
        "astrological sign",
        "Signe astrologique",
        "star sign lookup",
        "sun sign dates",
        "Five Elements year",
        "Wu Xing zodiac",
        "birth sign lookup",
        "twelve zodiac signs"
      ]
    }
  },
  "d4-abbrev": {
    "zh": {
      "what": "**缩写列表生成（Liste d'Abréviations）**：按传统构词缩略法为单个多词短语确定性构造三种候选形式——首字母缩略（initialism）、每词前 3 字母截尾拼接（apocope）及每词辅音骨架拼接。",
      "tips": [
        "**功能边界披露**：本工具仅对给定短语做正向机械缩略候选生成，不扫描整篇文档自动提取现有缩写词汇表（glossary），也不按词典反查缩写释义或自动省略 `of/the` 等虚词。",
        "辅音骨架仅匹配基础 ASCII 辅音 `[BCDFGHJKLMNPQRSTVWXZ]`，故 `Y` 及带重音字母（如 `Ç`、`Ñ`）会被剔除；若需连字符分隔的每词前 4 字母组合，见 `d4-acronym`。"
      ],
      "aka": [
        "缩写列表生成",
        "短语缩写候选",
        "辅音骨架缩写",
        "三字母前缀缩写",
        "首字母缩略词",
        "词组简称生成",
        "英文缩写工具",
        "Abbreviation list",
        "Liste d'Abréviations",
        "consonant skeleton",
        "phrase shortener"
      ]
    },
    "en": {
      "what": "**Abbreviation List Generator**: applies three classic contraction patterns—initialism, 3-letter prefix truncation (apocope), and consonantal skeleton—to synthesize deterministic abbreviation candidates from a phrase.",
      "tips": [
        "**Scope disclosure**: this tool generates mechanical abbreviations from a single phrase rather than scanning a document to build an acronym glossary or looking up definitions, and does not skip function words (`of`, `the`).",
        "The consonant skeleton keeps only ASCII `[BCDFGHJKLMNPQRSTVWXZ]` (dropping `Y` and accented letters); use `d4-acronym` for hyphenated 4-letter prefixes."
      ],
      "aka": [
        "abbreviation list generator",
        "Liste d'Abreviations",
        "consonant skeleton",
        "prefix abbreviation",
        "phrase shortener",
        "word contraction tool",
        "initialism builder",
        "3-letter abbreviation",
        "short name generator",
        "apocope shortener",
        "phrase abbreviation maker"
      ]
    }
  },
  "d4-acronym": {
    "zh": {
      "what": "**首字母缩写生成（Acronymes）**：对应英文 *acronym*（`1943` 年由希腊语 *akros* + *onyma* 合成）与法语 *sigle / acronyme* 构词规则，从短语自动抽取全大写首字母缩写、每词前 4 字母连字符组合及词数统计。",
      "tips": [
        "带连字符或撇号的复合词（如 `well-known`）被 `wordsOf` 视为单个词而仅取首个字母；纯标点无词输入会报错。",
        "仅做确定性正向截取，不包含词典可读缩写（backronym）搜索、缩写释义反查或虚词自动过滤。"
      ],
      "aka": [
        "首字母缩写",
        "缩写生成器",
        "单词首字母提取",
        "首字母拼串",
        "四字母音节缩写",
        "英文简称生成",
        "缩略语构造",
        "Acronym generator",
        "Acronymes",
        "initialism generator",
        "sigle acronyme"
      ]
    },
    "en": {
      "what": "**Acronym Generator**: grounded in initialism and acronym formation (*acronym* coined `1943` from Greek *akros* + *onyma*), extracting uppercase initials, hyphenated 4-letter prefixes, and word counts from a phrase.",
      "tips": [
        "Hyphenated compounds and contractions count as single tokens (contributing one initial); pure punctuation throws an error.",
        "Performs deterministic extraction only—no dictionary backronym search, reverse acronym lookup, or stop-word omission."
      ],
      "aka": [
        "acronym generator",
        "Acronymes",
        "initialism maker",
        "first-letter acronym",
        "phrase abbreviation",
        "initials extractor",
        "sigle generator",
        "word initials tool",
        "4-letter prefix acronym",
        "mnemonic initials",
        "generateur acronyme"
      ]
    }
  },
  "d4-alphagram": {
    "zh": {
      "what": "**字母排序词（Alphagram / Alphagramme）**：文字游戏与竞技拼字（Scrabble）中常用的异位词规范签名，将每个单词内部的字母按字典序重新排列。同一组异位词（Anagram）必有完全相同的 Alphagram，便于 $O(1)$ 查表归类。",
      "usage": "无参数。输入单个词或包含多词的文本。\n\n```text\n输入: ALPHABET CIPHER -> AABEHLPT CEHIPR\n```",
      "tips": [
        "把候选词表与密文词都转为 Alphagram 后直接比对字符串，即可快速判定异位词关系。",
        "匹配块 `[\\p{L}\\p{N}]+` 会同时对字母与数字按 `localeCompare(\"en\")` 排序，并保留原有大小写及词间标点/空白。",
        "本工具仅生成词内字母排序签名（多对一不可逆），不包含按字母升序分段再逆序/打乱的「字母表乱序换位密码」（Dérangement Alphabétique）。"
      ],
      "aka": [
        "字母排序词",
        "词内字母排序",
        "异位词规范键",
        "异位词签名",
        "单词字母字典序",
        "Scrabble 字母键",
        "Alphagram",
        "Alphagrammes",
        "Sorted-letter signature",
        "canonical anagram key",
        "word letter sort"
      ],
      "examples": [
        {
          "in": "ALPHABET CIPHER",
          "out": "AABEHLPT CEHIPR",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ]
    },
    "en": {
      "what": "**Alphagram** (*Alphagramme*): a canonical lookup signature widely used in word games and competitive Scrabble, rearranging the letters of each word into alphabetical order so that every set of anagrams maps to one identical key.",
      "usage": "No parameters. Enter one or more words.\n\n```text\nInput: ALPHABET CIPHER -> AABEHLPT CEHIPR\n```",
      "tips": [
        "Compare alphagrams of scrambled words against a wordlist's alphagrams to spot anagrams in $O(1)$ lookup time.",
        "Alphanumeric tokens `[\\p{L}\\p{N}]+` are sorted with `localeCompare(..., \"en\")`, preserving original case and inter-word punctuation.",
        "This tool computes many-to-one word alphagrams only and does not implement the monotonic-run *Dérangement Alphabétique* transposition cipher."
      ],
      "aka": [
        "Alphagram",
        "Alphagrammes",
        "alphabetical word signature",
        "canonical anagram key",
        "sorted letters per word",
        "Scrabble alphagram",
        "anagram normal form",
        "word letter sorting",
        "alphagram generator",
        "lexicographical word key",
        "derangement alphabetique"
      ],
      "examples": [
        {
          "in": "ALPHABET CIPHER",
          "out": "AABEHLPT CEHIPR",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ]
    }
  },
  "d4-android-pattern": {
    "zh": {
      "what": "**Android 解锁图案（Schéma de Verrouillage）**：源自 **Android 1.0**（`2008`）图形锁屏机制（4–9 点共 `389,112` 种合法图案），校验 $3\\times 3$ 九宫格路径合法性（禁重复、禁跳过未访问共线中点），并支持导出 `0` 起字节数组与旧版 `/data/system/gesture.key` 的 SHA-1 摘要。",
      "principle": "提取 `1..9` 路径并映射为 `(列,行)` 坐标 `1=(1,1)` 至 `9=(3,3)`，逐点核验不重复及 16 条共线中点规则（`1-3` 经 `2`、`1-9` 经 `5` 等）。当 `output=byte_array` 时将每位减 1 转为 `0..8` 字节数组与十六进制串；当 `output=sha1_hash` 时对该字节数组直接计算无盐 **SHA-1**，与 Android 6.0 之前 `LockPatternUtils.patternToHash` 生成的 `gesture.key` 逐字节一致。",
      "usage": "参数 `output` 可选 `validate`（路径校验与坐标，默认）、`byte_array`（0-基字节数组与 Hex）或 `sha1_hash`（计算旧版 `gesture.key` SHA-1）。界面已配备可点击 $3\\times 3$ 九宫格编辑器，也可直接输入 `1..9` 数字串。\n\n```text\n12369 (output=validate)  -> 合法 + 坐标\n12369 (output=sha1_hash) -> gesture.key SHA-1: ffec1e70d113b0b96c7e6cb2b33460e24407a96e\n```",
      "tips": [
        "仅正交或主对角共线跨越中点（8 对 16 向）受阻，骑士跳步（如 `1→6`、`2→9`）合法；本工具几何校验不强制 Android 系统要求的至少 4 点下限。",
        "本工具负责正向校验与 `gesture.key` SHA-1 生成，不内置由 SHA-1 反推图案的 389,112 空间穷举器；Android 6.0 起系统已改用带盐/TEE 的 Gatekeeper 存储机制。"
      ],
      "aka": [
        "Android 解锁图案",
        "九宫格解锁校验",
        "手势密码验证",
        "gesture.key SHA-1",
        "安卓九宫格取证",
        "3x3 手势锁",
        "九宫格路径编码",
        "Android lock pattern",
        "Schéma de Verrouillage",
        "pattern lock validator",
        "gesture.key hash"
      ]
    },
    "en": {
      "what": "**Android Lock Pattern**: modeled on **Android 1.0** (`2008`, `389,112` valid 4–9-dot paths), validating $3\\times 3$ paths (`1..9`) for repeats and skipped collinear midpoints and optionally outputting 0-based byte arrays or legacy `/data/system/gesture.key` SHA-1 hashes.",
      "principle": "Extracts digits `1..9`, maps `1=(1,1)`..`9=(3,3)`, and checks uniqueness plus all 16 collinear midpoint rules. In `byte_array` mode, converts each dot $d$ to byte $d-1 \\in [0, 8]$; in `sha1_hash` mode, computes unsalted **SHA-1** over those bytes matching pre-Android 6.0 `gesture.key`.",
      "usage": "Parameter `output` selects `validate` (default), `byte_array` (0-based bytes/hex), or `sha1_hash` (`gesture.key` SHA-1). Use the interactive $3\\times 3$ lockpad editor or type digits `1..9`.\n\n```text\n12369 (output=sha1_hash) -> gesture.key SHA-1: ffec1e70d113b0b96c7e6cb2b33460e24407a96e\n```",
      "tips": [
        "Knight moves (`1→6`, `2→9`) are geometrically valid; this validator does not enforce Android's 4-dot minimum length policy.",
        "Computes forward `gesture.key` SHA-1 only (no 389,112-pattern brute-force decoder); Android 6.0+ replaced unsalted SHA-1 with Gatekeeper/TEE key derivation."
      ],
      "aka": [
        "Android lock pattern",
        "Schema de Verrouillage",
        "gesture.key SHA-1",
        "3x3 pattern validator",
        "Android pattern hash",
        "gesture lock checker",
        "grid unlock path",
        "Android forensics gesture",
        "pattern byte array",
        "nine-dot lock pattern",
        "LockPatternUtils hash"
      ]
    }
  },
  "d4-barcode-country": {
    "zh": {
      "what": "**条码国家/地区前缀查询（GS1 / EAN Country Prefix）**：依据源于 `1973` 年 UPC 与 `1977` 年欧洲商品编码 EAN、并于 `2005` 年统一归口 **GS1**（ISO/IEC 15420）的 GTIN/EAN-13 前缀分配体系，根据条码前 3 位数字识别编号注册机构所属国家或地区（不直接等同实际生产地）。",
      "tips": [
        "12 位 UPC-A 条码等价于前补 `0` 的 13 位 EAN-13；直接输入 12 位 UPC-A 时须先在开头补 `0`，否则前 3 位会错位。",
        "本工具仅查前 3 位前缀，**不校验** EAN-13 末位校验码；`020–029`/`040–049`/`200–299` 属店内受限码，`977` 属 ISSN、`978/979` 属 Bookland ISBN，内置表亦未囊括 GS1 全部历史及新增冷门前缀。",
        "GS1 前缀仅表明品牌商向哪国/地区 GS1 成员组织申请编码，而非绝对商品原产地。"
      ],
      "aka": [
        "条码国家查询",
        "条形码归属地",
        "GS1 前缀查询",
        "EAN-13 国家码",
        "GTIN 前缀表",
        "商品条码前三位",
        "国际条码区号",
        "Barcode country code",
        "GS1 prefix lookup",
        "EAN country prefix",
        "Pays des code-barres"
      ]
    },
    "en": {
      "what": "**Barcode Country Prefix Lookup**: based on the **GS1** GTIN/EAN-13 prefix registry (evolved from UPC `1973` and EAN `1977`, unified under GS1 in `2005`, ISO/IEC 15420), identifying the GS1 member organization (country or region of registration) from the leading 3 digits.",
      "tips": [
        "Prepend a leading `0` when checking a 12-digit UPC-A barcode as an EAN-13 prefix.",
        "Only the first 3 digits are matched against a static subset of GS1 prefixes without validating the EAN-13 check digit; restricted in-store prefixes (`020–029`, `200–299`), ISSN (`977`), and Bookland ISBN (`978`/`979`) report unlisted.",
        "A GS1 prefix indicates where the company registered its barcode block, not necessarily the country of manufacture."
      ],
      "aka": [
        "barcode country code",
        "GS1 prefix lookup",
        "EAN-13 country prefix",
        "GTIN country code",
        "Pays des code-barres",
        "barcode origin prefix",
        "GS1 member organization",
        "EAN prefix table",
        "UPC-A country prefix",
        "product barcode country",
        "ISO 15420 prefix"
      ]
    }
  },
  "d4-barcode1d": {
    "zh": {
      "what": "**一维条码模块串编码器（EAN-8 / POSTNET / PLANET）**：针对 **ISO/IEC 15420** EAN-8（`1977`）及美国邮政 **USPS POSTNET**（`1982`）与 **PLANET**（`1997` 启用、`2013` 由 Intelligent Mail 取代）计算校验位与纯文本 `1/0` 条空模块比特串（仅编码输出比特串，图像渲染见主程序 `barcodeGen`）。",
      "tips": [
        "**关键实现差异披露**：真实 USPS 规范中 POSTNET 每数字为 2 高 3 低（如 `0 = 11000`），而 PLANET 为其逐位取反的 3 高 2 低（`0 = 00111`）；本工具源码当前对 `postnet` 与 `planet` 均共用同一份 `POSTNET` 码表输出，需要严格 USPS PLANET 物理条高时须将中间数据位与校验位逐位按位取反（两端护框仍为 `1`）。",
        "EAN-8 输入 7 位自动补算第 8 位校验码，输入 8 位则严格校核末位；本工具为单向模块串编码，不提供条码解码。"
      ],
      "aka": [
        "一维条码模块串",
        "EAN-8 编码",
        "EAN-8 校验位",
        "POSTNET 邮政条码",
        "PLANET 邮政条码",
        "条码比特串",
        "USPS 邮政条码",
        "1D barcode modules",
        "EAN-8 module bits",
        "POSTNET barcode",
        "PLANET barcode"
      ]
    },
    "en": {
      "what": "**1D Barcode Module Encoder (EAN-8 / POSTNET / PLANET)**: computes check digits and binary `1/0` module bitstrings for **ISO/IEC 15420** EAN-8 (`1977`), **USPS POSTNET** (`1982`), and **USPS PLANET** (`1997`, retired `2013` for Intelligent Mail; text output only—use `barcodeGen` for PNGs).",
      "tips": [
        "**Critical implementation divergence**: in official USPS specs, POSTNET uses 2 tall / 3 short bars per digit (`0 = 11000`) while PLANET is its bitwise complement with 3 tall / 2 short bars (`0 = 00111`); this op currently emits the `POSTNET` table for both `postnet` and `planet` (invert the inner 5-bar digit groups while keeping outer `1` frame bars for physical PLANET).",
        "Providing 8 digits to `ean8` validates the check digit and throws on mismatch; reverse decoding is not implemented."
      ],
      "aka": [
        "1D barcode modules",
        "EAN-8 bitstring",
        "EAN-8 check digit",
        "POSTNET barcode encoder",
        "PLANET postal barcode",
        "USPS 2-of-5 barcode",
        "ISO 15420 EAN-8",
        "linear barcode bits",
        "postal bar height code",
        "code barres EAN-8",
        "code barres PLANET"
      ]
    }
  },
  "d4-benford": {
    "zh": {
      "what": "**本福特定律分析（Loi de Benford）**：依据 **Simon Newcomb**（`1881`）最早发现、**Frank Benford**（`1938`）以两万余组自然数据验证并由 **Theodore Hill**（`1995`）严格证明的首位数字对数定律，统计数据首位非零数字 `1..9` 的经验占比并与理论期望对比。",
      "tips": [
        "适用于跨越多个数量级、尺度不变的自然/财务数据集；固定范围编号或均匀随机数不服从本福特定律。",
        "**实现边界披露**：仅输出 `1..9` 的观测与期望百分比对照，**不计算** $\\chi^2$ 拟合优度检验统计量或 $p$ 值；数字提取正则 `-?\\d+(?:\\.\\d+)?` 不识别科学计数法（如 `1.5e6` 会被拆成 `1.5` 与 `6` 两个数），纯零自动剔除。"
      ],
      "aka": [
        "本福特定律",
        "纽康姆本福特定律",
        "首位数字定律",
        "首位数分布检验",
        "财务造假检测",
        "异常数据统计",
        "对数首数字分布",
        "Benford's law",
        "Loi de Benford",
        "first-digit law",
        "Newcomb-Benford law"
      ]
    },
    "en": {
      "what": "**Benford's Law Analyzer**: based on the Newcomb–Benford leading-digit law (**Simon Newcomb**, `1881`; **Frank Benford**, `1938`; scale-invariance theorem by **Theodore Hill**, `1995`), comparing observed leading non-zero digits `1..9` against $P(d) = \\log_{10}(1 + 1/d)$.",
      "tips": [
        "Applies to scale-invariant datasets spanning multiple orders of magnitude, not uniformly bounded IDs or synthetic uniform draws.",
        "**Implementation disclosures**: reports observed vs expected percentages only without computing $\\chi^2$ or $p$-value statistics; regex `-?\\d+(?:\\.\\d+)?` splits scientific notation such as `1.5e6` into two separate numbers (`1.5` and `6`)."
      ],
      "aka": [
        "Benford's law",
        "Newcomb-Benford law",
        "Loi de Benford",
        "first-digit law",
        "leading digit analysis",
        "significant digit distribution",
        "fraud detection math",
        "forensic accounting Benford",
        "logarithmic digit distribution",
        "anomalous number detector",
        "Benford test"
      ]
    }
  },
  "d4-bit-positions": {
    "zh": {
      "what": "**二进制 1 位位置（Position des Bits）**：基于二进制位权分解（**Leibniz** `1703`）与计算机体系结构中的 **LSB-0 / MSB-0** 位序编号约定，将非负大整数转为二进制并列出所有置位（`1`）比特的 LSB/MSB 位序号（从 0 与从 1 起）及精确 $2^p$ 位权。",
      "principle": "使用 `BigInt` 解析非负整数 $n \\ge 0$ 并转为 `bin = n.toString(2)`（长 $L$），扫描每位 `1`（串下标 $i \\in [0, L-1]$）：`lsb` 输出自最低位算起的 $p = L - 1 - i$ 与 $p + 1$；`msb` 输出自最高位算起的 $i$ 与 $i + 1$；`all` 同时展示 LSB 与 MSB 两组序号，均附带精确位权 $2^p$。",
      "usage": "参数 `numbering` 可选 `lsb`（从最低位计数，默认）、`msb`（从最高位计数）或 `all`（同时展示 LSB 与 MSB）。输入任意非负大整数。\n\n```text\n13 (numbering=lsb) -> 0起: 3, 2, 0 | 1起: 4, 3, 1 | 位权: 8, 4, 1\n13 (numbering=msb) -> MSB 0起: 0, 1, 3 | MSB 1起: 1, 2, 4\n```",
      "tips": [
        "所有模式下位号均按二进制串从左到右（高权位到低权位）顺序列出；适合拆解 Linux 权限掩码、协议标志位或 2 的幂分量。",
        "仅提供「非负整数 → 置位位置」单向拆解，不提供「位置列表 → 二进制/整数」反向编码；输入负整数报错。"
      ],
      "aka": [
        "二进制 1 位位置",
        "置位比特索引",
        "LSB MSB 位编号",
        "位掩码拆解",
        "2 的幂次分解",
        "二进制位权查询",
        "比特位置分析",
        "Bit positions",
        "Position des Bits",
        "set bits index",
        "LSB0 MSB0 bit numbering"
      ]
    },
    "en": {
      "what": "**Set-Bit Position Inspector**: grounded in binary positional notation (**Leibniz**, `1703`) and hardware **LSB-0 / MSB-0** bit-numbering conventions, converting a non-negative `BigInt` to binary and listing all `1`-bit indices (0-based and 1-based, LSB or MSB) with exact $2^p$ weights.",
      "principle": "Parses $n \\ge 0$ as a `BigInt`, forms `bin = n.toString(2)` of length $L$, and scans each `1` at string index $i$: `lsb` reports $p = L - 1 - i$ and $p + 1$; `msb` reports $i$ and $i + 1$; `all` prints both conventions alongside exact weights $2^p$.",
      "usage": "Parameter `numbering` selects `lsb` (default), `msb`, or `all`. Enter any non-negative integer.\n\n```text\n13 (numbering=lsb) -> 3, 2, 0 (0-based) | 4, 3, 1 (1-based)\n13 (numbering=msb) -> 0, 1, 3 (MSB 0-based) | 1, 2, 4 (MSB 1-based)\n```",
      "tips": [
        "Positions are listed left-to-right from most-significant to least-significant bit; handy for unpacking bitmasks and protocol flags.",
        "One-way integer-to-positions decomposition only (no reverse decode from bit-position lists); negative integers are rejected."
      ],
      "aka": [
        "bit positions",
        "Position des Bits",
        "set bit indices",
        "LSB0 MSB0 numbering",
        "bitmask decoder",
        "powers of two decomposition",
        "binary 1-bit positions",
        "bit weight breakdown",
        "flags bit inspector",
        "binary index finder",
        "MSB LSB bit index"
      ]
    }
  },
  "d4-bitcalc": {
    "zh": {
      "what": "**按位计算器（Calculatrice Bit-à-Bit）**：源于 **George Boole**（`1854`）布尔代数与 **Claude Shannon**（`1938`）数字逻辑电路理论，对无符号 32 位整数执行 `AND`/`OR`/`XOR`/`NOT` 与逻辑移位 `SHL`/`SHR`，并同步展示十进制、8 位十六进制与 32 位二进制结果。",
      "usage": "界面提供独立的 `整数 A`、`整数 B` 输入槽（亦兼容主框填 `a` + 参数 `b`）；参数 `op` 可选 `AND`（默认）、`OR`、`XOR`、`NOT`（忽略 `b`）、`SHL`、`SHR`。\n\n```text\nA = 12, B = 10, op = XOR -> 6 (0x00000006)\n```",
      "tips": [
        "移位量按 `b & 31n` 取低 5 位（移位 32 位等价移位 0 位），`SHR` 为无符号逻辑右移（高位补 0，非保留符号位的算术右移）。",
        "操作数 `a` 按 `BigInt` 解析（支持 `0x...`），`b` 经 JS `Number` 转换后截断为 32 位；不含 `NAND`/`NOR`/`XNOR` 或循环移位 `ROL`/`ROR`（循环移位请用主库 `bitRotate`）。"
      ],
      "aka": [
        "按位计算器",
        "位运算计算器",
        "32 位逻辑运算",
        "按位与或异或非",
        "逻辑左移右移",
        "十六进制位运算",
        "二进制位计算",
        "Bitwise calculator",
        "Calculatrice Bit-à-Bit",
        "AND OR XOR NOT",
        "32-bit shift calculator"
      ]
    },
    "en": {
      "what": "**Bitwise Calculator**: rooted in **George Boole**'s algebra (`1854`) and **Claude Shannon**'s switching circuits (`1938`), performing 32-bit unsigned `AND`, `OR`, `XOR`, `NOT`, `SHL`, and logical `SHR` with simultaneous decimal, 8-digit hex, and 32-bit binary output.",
      "usage": "Enter operands in the `Operand A` / `Operand B` slots (or main box `a` + param `b`) and choose `op` (`AND` default, `OR`, `XOR`, `NOT`, `SHL`, `SHR`).\n\n```text\nA = 12, B = 10, op = XOR -> 6 (0x00000006)\n```",
      "tips": [
        "Shift counts mask modulo 32 (`b & 31n`), and `SHR` is logical zero-fill right shift (not sign-extending arithmetic right shift).",
        "`a` parses as `BigInt` (`0x...` supported) while `b` parses via `Number`; derived gates (`NAND`/`NOR`/`XNOR`) and bit rotations (`ROL`/`ROR`—use `bitRotate`) are not included."
      ],
      "aka": [
        "bitwise calculator",
        "Calculatrice Bit-a-Bit",
        "32-bit logic calculator",
        "XOR AND OR NOT tool",
        "bit shift calculator",
        "SHL SHR bitwise",
        "unsigned 32-bit bitwise",
        "binary logic operations",
        "hex bitwise math",
        "Boolean bit operations",
        "bitmask calculator"
      ]
    }
  },
  "d4-block-split": {
    "zh": {
      "what": "**按字母块切分**：沿用传统电报与古典密码通信中的定长分组惯例（常见 5 字符一组以消除词长泄露），先剥离全部空白字符，再按固定宽度 $N$ 重新切分并以单空格连接。",
      "tips": [
        "与 `txt-blocks` 不同，本工具会**自动先删除所有空白符**再按固定宽度分块，输出固定以单空格分隔。",
        "仅支持单一固定块宽 `n`（不支持如 `8,7,6,5` 这样的变长分段序列），且标点与数字不会剔除，会一同计入块长。",
        "在古典密码分析中，将密文按 5 字符等宽分组可以隐藏原始英文词界，避免词长统计泄露。"
      ],
      "aka": [
        "按字母块切分",
        "去空白分块",
        "密码五位分组",
        "定长字符分组",
        "密文等宽切分",
        "固定长度分块",
        "五字一组排版",
        "Letter block split",
        "Découpage en blocs de lettres",
        "cipher 5-letter groups",
        "fixed-width chunking"
      ]
    },
    "en": {
      "what": "**Letter Block Splitter**: strips all whitespace and regroups remaining characters into space-separated fixed-size blocks of length $N$, following the classical telegraph and cryptographic convention (such as 5-letter cipher groups) that conceals word lengths.",
      "tips": [
        "Unlike `txt-blocks`, whitespace is stripped automatically before chunking, and the output separator is always a single space.",
        "Only a single fixed block size `n` is supported (variable cut sequences such as `8,7,6,5` are not implemented), and punctuation/digits are retained and counted toward block width.",
        "Grouping ciphertext into uniform 5-character blocks is standard practice in classical cryptography to mask original word boundaries."
      ],
      "aka": [
        "Letter block split",
        "Découpage en blocs de lettres",
        "cipher grouping",
        "five-letter cipher groups",
        "strip and chunk",
        "fixed-width text blocks",
        "N-char blocks",
        "chunk letters",
        "group by N",
        "cryptogram block formatter",
        "uniform text chunker"
      ]
    }
  },
  "d4-boustrophedon": {
    "zh": {
      "what": "**牛耕式书写（Boustrophedon）**：源自古希腊语 *boustrophēdon*（βουστροφηδόν，意为「如牛耕田般往复折返」），盛行于公元前 7–6 世纪古希腊铭文（如克里特岛格尔蒂斯法典）及早期南阿拉伯铭文，采用相邻行（或相邻词）左右交替反向的连续阅读路径。",
      "principle": "依据参数 `split` 与 `startDir` 对文本执行按 Unicode 码位（`[...seg].reverse()`）的奇偶交替反转：\n\n- `split=lines`（默认）：按换行拆行，根据首段方向决定反转下标奇偶性（`startDir=ltr` 时反转下标 $i equiv 1 pmod 2$ 的偶数行，`startDir=rtl` 时反转 $i equiv 0 pmod 2$ 的奇数行）。\n- `split=words`：保留原始空白分隔符，仅对第 $0, 1, 2, dots$ 个非空白词交替反转。\n\n同一组 `(split, startDir)` 下加密与解密完全等价（自逆对合），本工具仅颠倒字符顺序，不做镜像字形替换。",
      "usage": "参数：`split`（交替粒度：`lines` 逐行交替［默认］ / `words` 逐词交替）、`startDir`（首段方向：`ltr` 首段正写［默认］ / `rtl` 首段反写）。编解码互逆。\n\n```text\nsplit=lines, startDir=ltr:\nHELLO\nWORLD  <->  HELLO\n            DLROW\n```",
      "tips": [
        "默认 `split=lines, startDir=ltr` 时单行文本无第二行故不变；若对单行短句做牛耕变换，可切至 `split=words`（逐词交替）或 `startDir=rtl`。",
        "本工具保留原始换行与词边界，不按固定列宽重新折行；若需固定宽度折行请用 `txt-boustrophedon`。",
        "若密文还伴随左右镜像字符替换（如 `b <-> d`），可配合镜像书写（`d4-mirror-text`）处理。"
      ],
      "examples": [
        {
          "in": "HELLO\nWORLD",
          "param": "split=lines, startDir=ltr",
          "out": "HELLO\nDLROW",
          "desc": "默认逐行交替（首行正写，次行反写）。",
          "run": {
            "dir": "encode",
            "params": {
              "split": "lines",
              "startDir": "ltr"
            },
            "match": "exact"
          }
        },
        {
          "in": "HELLO\nWORLD",
          "param": "split=lines, startDir=rtl",
          "out": "OLLEH\nWORLD",
          "desc": "首行反写、次行保持正写。",
          "run": {
            "dir": "encode",
            "params": {
              "split": "lines",
              "startDir": "rtl"
            },
            "match": "exact"
          }
        },
        {
          "in": "ONE TWO THREE FOUR",
          "param": "split=words, startDir=ltr",
          "out": "ONE OWT THREE RUOF",
          "desc": "逐词交替模式：反转第 2、4 个单词并保留原空格。",
          "run": {
            "dir": "encode",
            "params": {
              "split": "words",
              "startDir": "ltr"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "牛耕式书写",
        "牛耕体",
        "折返行书",
        "交替正反行序",
        "蛇形折行反转",
        "双向交替书写",
        "古希腊牛耕文",
        "逐行交替反转",
        "Boustrophedon",
        "Ecriture boustrophédon",
        "Alternating line reversal"
      ]
    },
    "en": {
      "what": "**Boustrophedon Writing** (from Greek *boustrophēdon*, \"as the ox turns while plowing\"): an ancient bi-directional writing convention attested in 7th–6th century BCE archaic Greek inscriptions (such as the Gortyn Law Code) and South Arabian scripts, alternating left-to-right and right-to-left across successive lines or words.",
      "principle": "Reverses alternating segments by Unicode code point (`[...seg].reverse()`) according to `split` and `startDir`:\n\n- `split=lines` (default): splits on line breaks and reverses lines whose 0-based index $i$ satisfies $i \\equiv 1 \\pmod 2$ for `startDir=ltr` or $i \\equiv 0 \\pmod 2$ for `startDir=rtl`.\n- `split=words`: preserves original whitespace runs and alternates reversal across non-whitespace word tokens.\n\nEach `(split, startDir)` configuration is a self-inverse involution (`encode` equals `decode`) and reverses character order only without substituting mirrored glyphs.",
      "usage": "Parameters: `split` (`lines` default, or `words`) and `startDir` (`ltr` default, or `rtl`). Encoding and decoding are identical under the same parameters.\n\n```text\nsplit=lines, startDir=ltr: HELLO\\nWORLD <-> HELLO\\nDLROW\nsplit=words, startDir=ltr: ONE TWO THREE FOUR <-> ONE OWT THREE RUOF\n```",
      "tips": [
        "Under default `split=lines, startDir=ltr`, a single line passes through unchanged; switch to `split=words` or `startDir=rtl` for single-line text.",
        "Original line breaks and whitespace are preserved rather than re-wrapped to a fixed width (use `txt-boustrophedon` for fixed-width wrapping).",
        "If alternate lines also substitute mirrored letter shapes (`b <-> d`), combine with Mirror Text (`d4-mirror-text`)."
      ],
      "examples": [
        {
          "in": "HELLO\nWORLD",
          "param": "split=lines, startDir=ltr",
          "out": "HELLO\nDLROW",
          "desc": "Alternates lines starting left-to-right (reverses line 2).",
          "run": {
            "dir": "encode",
            "params": {
              "split": "lines",
              "startDir": "ltr"
            },
            "match": "exact"
          }
        },
        {
          "in": "HELLO\nWORLD",
          "param": "split=lines, startDir=rtl",
          "out": "OLLEH\nWORLD",
          "desc": "Starts right-to-left (reverses line 1, keeps line 2).",
          "run": {
            "dir": "encode",
            "params": {
              "split": "lines",
              "startDir": "rtl"
            },
            "match": "exact"
          }
        },
        {
          "in": "ONE TWO THREE FOUR",
          "param": "split=words, startDir=ltr",
          "out": "ONE OWT THREE RUOF",
          "desc": "Word-level boustrophedon reverses every second word.",
          "run": {
            "dir": "encode",
            "params": {
              "split": "words",
              "startDir": "ltr"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Boustrophedon",
        "Ecriture boustrophédon",
        "Ox-turning script",
        "Alternating-direction text",
        "Alternating line reversal",
        "Snake line reversal",
        "Bi-directional lines",
        "Alternating word reversal",
        "Reverse every second line",
        "Plough-turn writing",
        "Gortyn script style"
      ]
    }
  },
  "d4-caesar-box": {
    "zh": {
      "what": "**凯撒方阵（Caesar Box / Carré de César）**：经典的无密钥矩形换位密码（传统上常与古罗马或古希腊斯巴达密码棒 Scytale 并提），通过按行将明文写入固定宽度矩阵再按列读出，仅重排字符位置而不改变字符本身。",
      "tips": [
        "经典正方形定义取边长 $n = \\lceil \\sqrt{L} \\rceil$，本工具允许将列数 `size` 设为任意 $2..100$ 的长方形宽度。",
        "**填充差异**：部分实现会在末尾补 `_` 或 `X` 凑满完整矩形，而本工具将末行空位保留为 `null` 不插填充符；跨工具解密时请确认密文是否包含填充字符。",
        "空格与标点均原样参与矩阵换位，不会被自动剔除。"
      ],
      "aka": [
        "凯撒方阵",
        "凯撒方块密码",
        "罗马矩形换位",
        "无密钥列换位",
        "行列转置密码",
        "正方形换位密码",
        "矩阵转置加密",
        "Caesar box",
        "Square cipher",
        "Chiffre carré de César",
        "Keyless columnar transposition"
      ]
    },
    "en": {
      "what": "**Caesar Box (*Carré de César*)**: a classic keyless rectangular transposition cipher (structurally equivalent to the ancient Spartan scytale) that writes plaintext row-by-row into a fixed-width grid and reads ciphertext out column-by-column.",
      "tips": [
        "While strict textbook Caesar Boxes pick square width $\\lceil\\sqrt{L}\\rceil$, `size` (`2..100`) supports arbitrary rectangular widths.",
        "**No-padding divergence**: some implementations pad short trailing rows with `_` or `X`, whereas this tool leaves unused trailing cells empty (`null`) with no filler characters.",
        "Whitespace and punctuation are preserved and transposed verbatim."
      ],
      "aka": [
        "Caesar box",
        "Caesar square cipher",
        "Chiffre carré de César",
        "Rectangle transposition",
        "Scytale-style grid",
        "Keyless columnar transposition",
        "Matrix transposition cipher",
        "Row-write column-read cipher",
        "Grid transpose",
        "Square transposition",
        "Fixed-width block transpose"
      ]
    }
  },
  "d4-capacitor": {
    "zh": {
      "what": "**电容三位数字标称码（IEC 60062 / EIA-198）**：解析瓷片、独石与薄膜电容器表面常见的三位数字码 `XYZ[T]`（前两位 `XY` 为有效数字，第三位 `Z` 为 $10^Z$ 倍率，基准单位为皮法 $\\text{pF}$，可选尾字母为容差等级）。注：尽管入口名含「电容色环」，本实现仅解析三位数字码，不解析彩色色环名。",
      "tips": [
        "常见标号速查：`104` $= 10 \\times 10^4\\text{ pF} = 100\\text{ nF} = 0.1\\,\\mu\\text{F}$；`103` $= 10\\text{ nF}$；`472` $= 4.7\\text{ nF}$；`220` $= 22\\text{ pF}$。",
        "**实现差异声明**：本工具仅接受 3 位数字码加可选字母 `J/K/M/Z`，**不支持** 4/5 环电容色名（如热带鱼电容色带）、额定电压环、小数点替代记法（如 `4R7`）或其它 IEC 60062 容差字母（如 `F=±1%`, `G=±2%`）。",
        "**公差符号修正**：按 IEC 60062 规范，字母 `Z` 实际表示非对称容差 **$+80\\% / -20\\%$**（常用于 Y5V/Z5U 瓷片电容），本工具输出行简写为 `±80%`，工程选型时请以标准为准。"
      ],
      "aka": [
        "电容数码",
        "三位数电容值",
        "瓷片电容读数",
        "电容标称值解码",
        "IEC 60062 电容码",
        "EIA 电容标识",
        "104 电容换算",
        "皮法纳法微法换算",
        "capacitor code",
        "Code couleur condensateur",
        "pF nF uF decoder"
      ]
    },
    "en": {
      "what": "**Capacitor 3-Digit Marking Code (IEC 60062 / EIA-198)**: decodes 3-digit numerical markings such as `104K` on ceramic and film capacitors into $\\text{pF}$, $\\text{nF}$, and $\\mu\\text{F}$ with optional tolerance letter (`J/K/M/Z`). Note: this tool decodes 3-digit EIA numerical codes only and does not parse color-band sequences.",
      "tips": [
        "Common bypass markings: `104` $= 10 \\times 10^4\\text{ pF} = 100\\text{ nF} = 0.1\\,\\mu\\text{F}$; `103` $= 10\\text{ nF}$; `472` $= 4.7\\text{ nF}$.",
        "**Implementation scope**: accepts only 3-digit EIA codes with optional `J/K/M/Z`—color-ring names, working-voltage bands, `R`-decimal notation (`4R7`), and tighter IEC tolerance letters (`F`, `G`) are not parsed.",
        "**IEC 60062 tolerance note**: letter `Z` denotes an asymmetric **$+80\\% / -20\\%$** tolerance in IEC 60062, although this tool prints `±80%`."
      ],
      "aka": [
        "capacitor code",
        "EIA capacitor marking",
        "IEC 60062 capacitor",
        "104 capacitor",
        "ceramic capacitor decoder",
        "pF nF uF converter",
        "three-digit capacitor code",
        "capacitor tolerance code",
        "Code couleur condensateur",
        "capacitance marking lookup",
        "EIA-198 capacitor code"
      ]
    }
  },
  "d4-char-count": {
    "zh": {
      "what": "**字符分类统计**：依据 Unicode 通用类别属性（`\\p{L}` 字母、`\\p{N}` 数字、`\\s` 空白、`\\p{P}` 标点）统计文本构成，并同步给出总 Unicode 码点数与 UTF-8（RFC 3629）编码字节数。",
      "tips": [
        "货币符号、数学运算符和 Emoji（`\\p{S}`）及控制符（`\\p{C}`）不计入前四类，但会计入总码点数与 UTF-8 字节数，因此前四类之和可能小于总码点数。",
        "对比码点数与 UTF-8 字节数可快速识别多字节文字（如中文 3 字节/字）或不可见零宽/控制字符。",
        "本工具输出大类汇总而非单字母频次表；若需逐字符出现次数与大小写/重音归并统计，请使用主库频率分析（`freqAnalysis`）。"
      ],
      "aka": [
        "字符分类统计",
        "字母数字计数",
        "UTF-8 字节统计",
        "Unicode 码点计数",
        "文本字符统计",
        "字符数与字节数",
        "标点空白统计",
        "Character count",
        "Nombre de caractères",
        "Unicode category stats",
        "UTF-8 byte length"
      ]
    },
    "en": {
      "what": "**Character Classifier**: counts text characters across Unicode General Categories (letters `\\p{L}`, digits `\\p{N}`, whitespace `\\s`, punctuation `\\p{P}`) alongside total Unicode code points and UTF-8 (RFC 3629) byte length.",
      "tips": [
        "Symbols (`\\p{S}`, e.g., `+`, `=`, emoji) and control characters (`\\p{C}`) count toward code points and UTF-8 bytes even though they fall outside the first four buckets.",
        "Comparing code points vs. UTF-8 bytes immediately highlights multi-byte scripts or invisible Unicode characters.",
        "Reports category totals rather than per-letter frequencies (use `freqAnalysis` for individual character tallies and case/diacritic folding)."
      ],
      "aka": [
        "Character count",
        "Nombre de caractères",
        "UTF-8 byte count",
        "code point counter",
        "Unicode category count",
        "letter and digit counter",
        "character breakdown",
        "string length analyzer",
        "punctuation counter",
        "whitespace counter",
        "UTF-8 length check"
      ]
    }
  },
  "d4-chords": {
    "zh": {
      "what": "**和弦构成音解析（Chord Notation）**：依据现代西方十二平均律（12-TET）流行与爵士乐谱和弦记号，将和弦名称拆解为根音、和弦性质与全部构成音名（按升号拼写输出）。",
      "tips": [
        "**范围说明**：本工具解析和弦名称（如 `Cmaj7`、`F7`）输出理论构成音，**不解析**吉他六弦品位/指法串（如 `x32010`），也不生成吉他指板图。",
        "所有输出音名固定使用升号拼写（如 `F7` 的降七音 `Eb` 会按等音记作 `D#`，输出 `F A C D#`）。",
        "支持 13 种常见性质（`maj`, `m`, `7`, `maj7`, `m7`, `dim`, `aug`, `sus2`, `sus4`, `6`, `m6`, `add9`, `9`），不支持斜杠低音（如 `C/G`）或变化延伸音（如 `m7b5`、`7#9`）。"
      ],
      "aka": [
        "和弦构成音",
        "和弦音名解析",
        "十二平均律和弦",
        "三和弦七和弦",
        "流行爵士和弦查询",
        "和弦组成音计算",
        "根音与音程拆解",
        "Chord notation",
        "Chord tones",
        "Notation des accords",
        "12-TET chord spelling"
      ]
    },
    "en": {
      "what": "**Chord Notation**: parses modern Western 12-tone equal temperament (12-TET) popular/jazz lead-sheet chord symbols into their root note, chord quality, and constituent pitch classes.",
      "tips": [
        "**Scope note**: parses chord names (e.g., `Cmaj7`, `F7`) into pitch classes rather than decoding 6-string guitar fret/fingering codes (`x32010`) or rendering fretboard diagrams.",
        "All output pitch classes use sharp spellings (`C#`, `D#`, `F#`, `G#`, `A#`), so `F7` prints `F A C D#` instead of `Eb`.",
        "Covers 13 standard qualities (`maj`, `m`, `7`, `maj7`, `m7`, `dim`, `aug`, `sus2`, `sus4`, `6`, `m6`, `add9`, `9`); slash bass chords (`C/G`) and altered extensions (`m7b5`) are not matched."
      ],
      "aka": [
        "Chord notation",
        "Chord tones lookup",
        "Music chord parser",
        "Notation des accords",
        "Triad and seventh chords",
        "12-TET chords",
        "Chord spelling calculator",
        "Lead-sheet chord analyzer",
        "Chord interval notes",
        "Jazz chord tones",
        "Root and quality parser"
      ]
    }
  },
  "d4-cipher-identify": {
    "zh": {
      "principle": "按内置 **17 条**确定性正则与结构规则并行打分并降序输出：Morse（`. - /` 95%）、二进制（`0/1` 90%）、URL `%XX` / Unicode `\\uXXXX` / 盲文 `U+2800..28FF`（85%）、Hex / HTML 实体 / DNA-RNA（80%）、Base64 / ADFGX / ADFGVX（75%）、Base32 / Bacon（5 的倍数 `A/B`）/ ASCII 十进制（70%）、Polybius（偶数个 `1-5`，65%）、Base58 与 ROT13/凯撒（英文高频停用词增量命中，60%）。仅作离线启发式初筛，不执行暴力破解。",
      "tips": [
        "本工具基于离线字符集与长度模数规则快速初筛常见编码与典型古典密文，不依赖云端模型或大语料统计分类器；对通用单表替换、维吉尼亚或换位密码需结合重合指数（`icAnalysis`）与词频分析进一步研判。",
        "短样本或字符集重叠（如十六进制与 Base58/Base32/Base64）会同时命中多个候选，请结合长度对齐与解码结果复核。",
        "ROT13 规则仅对纯英文字母检测英文常见停用词（`the/and/is/of/to/in/a`）增量，无空格或非英语文本不会触发。"
      ],
      "aka": [
        "密码识别",
        "编码指纹检测",
        "密文类型识别",
        "密码类型初筛",
        "未知编码判定",
        "CTF 密文识别",
        "字符集特征识别",
        "Cipher identifier",
        "Encoding detector",
        "Reconnaître un chiffrement",
        "Ciphertext triage"
      ]
    },
    "en": {
      "principle": "Evaluates **17** built-in deterministic regex/structure rules and sorts hits by heuristic score: Morse (95%), Binary (90%), URL `%XX` / Unicode `\\uXXXX` / Braille (85%), Hex / HTML entities / DNA-RNA (80%), Base64 / ADFGX / ADFGVX (75%), Base32 / Bacon / ASCII decimal (70%), Polybius (65%), and Base58 / ROT13 stopword gain (60%). Performs offline triage only without brute-force cracking.",
      "tips": [
        "Uses deterministic offline alphabet and structural rules rather than statistical n-gram or ML models; for monoalphabetic, Vigenère, or transposition ciphers, follow up with Index of Coincidence (`icAnalysis`) and frequency analysis.",
        "Short samples or overlapping alphabets (e.g., Hex vs. Base58/Base32) may return several candidates simultaneously.",
        "The ROT13 heuristic checks only for gains in English stopwords (`the/and/is/of/to/in/a`) on alphabetic text with word boundaries."
      ],
      "aka": [
        "Cipher identifier",
        "Encoding detector",
        "Ciphertext analyzer",
        "Reconnaître un chiffrement",
        "Format classifier",
        "Crypto triage",
        "Unknown cipher detector",
        "CTF encoding guesser",
        "Alphabet fingerprint",
        "Ciphertype recognition",
        "Encoding identifier"
      ]
    }
  },
  "d4-combo-filter": {
    "zh": {
      "tips": [
        "`contains` 与 `exclude` 均为严格区分大小写的字面子串匹配；`regex` 使用 JavaScript Unicode 正则（`u` 标志，不支持内联 `(?i)` 修饰符），若需忽略大小写请改用字符类（如 `[Ff][Ll][Aa][Gg]`）。",
        "**功能范围说明**：本工具面向通用文本行与候选词表过滤（等价轻量 `grep`），并非按「至少 $k$ 个数字大于某阈值」筛选彩票/数字组合的专用数值量词过滤器。",
        "当 `regex` 传入非法正则语法时会直接抛出解析错误提示。"
      ],
      "aka": [
        "组合过滤",
        "行过滤",
        "正则筛选行",
        "文本行筛选",
        "关键字过滤行",
        "排除包含行",
        "字典候选过滤",
        "Line filter",
        "Filtres de combinaisons",
        "grep lines",
        "regex line filter"
      ]
    },
    "en": {
      "tips": [
        "`contains` and `exclude` are case-sensitive literal matches; `regex` runs JavaScript `RegExp(..., 'u')`, which does not support inline `(?i)` flags (use character classes such as `[Ff][Ll][Aa][Gg]` instead).",
        "**Scope note**: acts as a general-purpose multiline text/list filter (lightweight `grep`) rather than a numeric lottery-combination quantifier filter (e.g., 'at least 2 numbers > 9').",
        "Invalid regular expression syntax throws a descriptive error."
      ],
      "aka": [
        "Line filter",
        "Filtres de combinaisons",
        "Combination filter",
        "regex line filter",
        "grep lines",
        "exclude lines",
        "substring line filter",
        "wordlist filter",
        "candidate list filter",
        "filter matching lines",
        "multiline text grep"
      ]
    }
  },
  "d4-comma-sep": {
    "zh": {
      "what": "**逗号分隔转换**：在「逐行词元列表」与「逗号/自定义分隔符单行串」（常见轻量 CSV/分隔文本格式，标准见 RFC 4180）之间进行双向格式转换。",
      "tips": [
        "`mode=to` 内部使用 `tokensOf`（按空白、逗号、分号切分），条目若内含空格会被拆开；保留含空格的整行请用 `txt-joindelim`。",
        "`mode=from` 构造字符类正则 `[sep;]` 切分，会同时把分号 `;` 当作分隔符，且多字符 `sep` 会按单个字符集合而非整串字面匹配。",
        "本工具为轻量词元转换器，不解析 RFC 4180 双引号包裹字段或转义逗号，也不导出表格文件。"
      ],
      "aka": [
        "逗号分隔",
        "列表转逗号串",
        "逗号串转多行",
        "分隔符转换",
        "词元拼接拆分",
        "自定义分隔符",
        "轻量 CSV 切分",
        "Comma separator",
        "Séparation par des virgules",
        "CSV splitter",
        "join with comma"
      ]
    },
    "en": {
      "what": "**Comma Separator**: converts bidirectionally between multiline token lists and comma-separated (or custom single-character delimited) flat strings (lightweight CSV-style formatting, cf. RFC 4180).",
      "tips": [
        "`mode=to` splits on whitespace, commas, and semicolons; use `txt-joindelim` if list items contain internal spaces.",
        "`mode=from` builds a character-class regex `[sep;]`, so `;` always acts as a delimiter and multi-character `sep` values split on any of their individual characters.",
        "Does not parse RFC 4180 quoted fields containing embedded delimiters."
      ],
      "aka": [
        "Comma separator",
        "Séparation par des virgules",
        "list to CSV",
        "CSV to lines",
        "delimiter converter",
        "token joiner",
        "split by delimiter",
        "comma-separated values",
        "list flattener",
        "separator toggle",
        "value splitter"
      ]
    }
  },
  "d4-common-substr": {
    "zh": {
      "what": "**最长公共子串（Longest Common Substring）**：在两段文本 $A$ 与 $B$ 之间寻找最长的**连续**相同子串及其精确字符长度，区别于允许跳字的最长公共子序列（LCSq）。",
      "tips": [
        "**范围说明**：本工具在两段文本之间做纯字面连续子串匹配（非百科词条语义网络共同点检索），区分大小写且不联网。",
        "与 `txt-common` 相比，本工具采用双槽（默认分隔符 `---`）且不对两端做 `.trim()`，因此空格与换行也参与匹配；若存在多条等长最长子串，返回首个命中的片段。",
        "动态规划时间复杂度 $O(|A|\\cdot|B|)$，当 $|A|\\cdot|B| > 4\\times 10^6$ 时为防卡顿显式报错。"
      ],
      "aka": [
        "最长公共子串",
        "公共连续片段",
        "双槽公共子串",
        "两段文本相同片段",
        "共同子串查找",
        "连续公共匹配",
        "字符串重叠子串",
        "Common substring",
        "Point commun",
        "Longest common substring",
        "LCS contiguous"
      ]
    },
    "en": {
      "what": "**Longest Common Substring**: finds the longest **contiguous** substring shared verbatim between texts $A$ and $B$ along with its exact length (distinct from Longest Common Subsequence, which allows gaps).",
      "tips": [
        "**Scope note**: performs offline case-sensitive literal substring matching (not semantic/Wikipedia concept linking between topics).",
        "Unlike `txt-common`, inputs are not trimmed before comparison, so spaces and newlines participate in matches; ties return the first longest substring found.",
        "Uses $O(|A|\\cdot|B|)$ rolling-array DP and throws an explicit budget error when $|A|\\cdot|B| > 4\\times 10^6$."
      ],
      "aka": [
        "Common substring",
        "Point commun",
        "longest common substring",
        "shared substring",
        "substring overlap",
        "contiguous LCS",
        "shared text span",
        "longest matching segment",
        "string overlap finder",
        "two-text common span",
        "verbatim substring match"
      ]
    }
  },
  "d4-confusion": {
    "zh": {
      "what": "**混淆矩阵（Confusion Matrix / Error Matrix）**：源自数理统计列联表（Karl Pearson, 1904）与机器学习分类评估体系，根据逐样本「真实标签,预测标签」记录构建 $K \\times K$ 误差矩阵，计算总体准确率（Accuracy）与各类别精确率（Precision）和召回率（Recall）。",
      "tips": [
        "本工具从原始样本对列表统计任意 $K \\times K$ 多分类矩阵；若已有汇总后的二分类四个整数 `TP, FP, FN, TN`，请改用 `d4-precision-recall`。",
        "标签按字典序排列、区分大小写，每行超过两列时忽略多余列；若某类的预测或真实样本数为 `0`，对应 precision/recall 按 `0.0%` 显示（不抛错）。",
        "矩阵约定**行 = 真实标签（actual）、列 = 预测标签（predicted）**，对角线元素之和除以总样本数即总体准确率。"
      ],
      "aka": [
        "混淆矩阵",
        "误差矩阵",
        "分类评估矩阵",
        "多分类精确率召回率",
        "列联表评估",
        "真实预测对照矩阵",
        "模型准确率评估",
        "Confusion matrix",
        "Matrice de confusion",
        "Error matrix",
        "Classification metrics"
      ]
    },
    "en": {
      "what": "**Confusion Matrix (Error Matrix)**: rooted in statistical contingency tables (Karl Pearson, 1904) and machine-learning evaluation, building a multiclass $K \\times K$ matrix from `actual,predicted` observation pairs and reporting overall accuracy plus per-class precision and recall.",
      "tips": [
        "Computes arbitrary $K \\times K$ matrices from raw observation pairs; if you already have aggregated binary counts `TP, FP, FN, TN`, use `d4-precision-recall`.",
        "Rows represent `actual` labels and columns represent `predicted` labels (sorted lexicographically, case-sensitive); zero-denominator precision/recall prints `0.0%`.",
        "Extra columns beyond the first two on each line are ignored."
      ],
      "aka": [
        "Confusion matrix",
        "Matrice de confusion",
        "error matrix",
        "classification metrics",
        "per-class precision recall",
        "multiclass confusion table",
        "contingency table",
        "classifier evaluation",
        "actual vs predicted matrix",
        "TP FP FN TN matrix",
        "accuracy precision recall"
      ]
    }
  },
  "d4-count-substr": {
    "zh": {
      "tips": [
        "**范围说明**：本工具统计用户指定的单个字面子串 `needle` 出现次数，**不**自动扫描全文重复词组/短语（n-gram），也不解释正则表达式通配符（正则检索请用主库正则工具）。",
        "匹配严格区分大小写且不做去重音归一；`needle` 留空会显式报错。",
        "允许重叠模式（`overlap=oui`）在 CTF 重叠标记扫描或 DNA k-mer 计数中非常实用（如 `ana` 在 `banana` 中重叠出现 2 次）。"
      ],
      "aka": [
        "子串出现次数",
        "表达式出现次数",
        "子串计数",
        "重叠匹配次数",
        "字面子串统计",
        "字符串命中计数",
        "关键词频次统计",
        "Substring counter",
        "Compteur d'expressions",
        "Occurrences count",
        "Overlapping substring count"
      ]
    },
    "en": {
      "tips": [
        "**Scope note**: counts occurrences of a single user-specified literal `needle` rather than automatically discovering all repeated $N$-word phrases (n-grams) or evaluating regular expressions.",
        "Matching is case-sensitive and accent-sensitive; an empty `needle` throws an error.",
        "Overlapping mode (`overlap=oui`) advances by 1 UTF-16 code unit per hit, useful for overlapping motif or k-mer counts (`ana` occurs twice in `banana`)."
      ],
      "aka": [
        "Substring counter",
        "Compteur d'expressions",
        "overlapping substring count",
        "literal match count",
        "occurrence counter",
        "substring frequency",
        "pattern occurrence counter",
        "string hit count",
        "non-overlapping match count",
        "motif counter",
        "needle count"
      ]
    }
  },
  "d4-excess3": {
    "zh": {
      "what": "**余 3 码（Excess-3 / XS-3 / Stibitz Code）**：美国数学家 **George R. Stibitz** 于 `1937` 年在贝尔实验室提出、后广泛用于 UNIVAC I 等早期十进制计算机的自补型偏置 BCD 码——每位十进制数字加偏置 `3` 后以 4 位二进制表示。",
      "tips": [
        "**自互补性**：数字 $d$ 与其九补数 $9 - d$ 的余 3 码恰好逐位按位取反（因为 $(d+3)+(9-d+3)=15=1111_2$），早期继电器/电子管电路借此把十进制减法简化为按位取反加一。",
        "由于全零 `0000` 与全一 `1111` 均不属于合法数字码字（有效区间为 `0011..1100`），早期通信中还可借此即时检测线路断线或卡死故障。",
        "本工具仅编解码无符号十进制数字串（编码忽略空白，不接受负号或小数点）。"
      ],
      "aka": [
        "余 3 码",
        "余三码",
        "斯蒂比茨码",
        "自补 BCD 码",
        "偏置 BCD 编码",
        "加 3 二进制十进制",
        "Excess-3",
        "XS-3",
        "Stibitz code",
        "Code Excess-3",
        "Self-complementing BCD"
      ]
    },
    "en": {
      "what": "**Excess-3 (XS-3 / Stibitz Code)**: a self-complementing biased binary-coded decimal (BCD) code devised by **George R. Stibitz** at Bell Telephone Laboratories in `1937` (and later used in machines such as UNIVAC I), encoding each decimal digit $d$ as the 4-bit binary representation of $d + 3$.",
      "tips": [
        "**Self-complementing property**: bitwise inversion of $\\mathrm{XS3}(d)$ yields $\\mathrm{XS3}(9 - d)$ because $(d+3)+(9-d+3)=15=1111_2$, simplifying nine's-complement decimal subtraction in early hardware.",
        "Valid codewords span `0011` (`0`) through `1100` (`9`); excluding `0000` and `1111` also helps distinguish genuine digits from stuck-low/stuck-high line faults.",
        "Encodes unsigned decimal digit strings only (signs and decimal points are rejected)."
      ],
      "aka": [
        "Excess-3",
        "Excess-3 code",
        "Stibitz code",
        "XS-3",
        "XS-3 BCD",
        "Code Excess-3",
        "self-complementing BCD",
        "biased BCD",
        "plus-3 binary coded decimal",
        "offset-3 BCD",
        "decimal excess-3"
      ]
    }
  },
  "d4-expr-frac": {
    "zh": {
      "tips": [
        "**术语与范围说明**：法语 *expression rationnelle* 在计算机领域常指「正则表达式（Regex）」，而本工具实现的是**精确有理数四则算式求值**（支持整数、小数、分数、括号与正负号，不支持正则表达式语法图、幂运算 `^` 或字母变量）。",
        "由于全程使用 `BigInt` 分子分母约分，`0.1 + 0.2` 会给出精确既约分数 `3/10`（小数 `0.3`），彻底消除 IEEE-754 二进制浮点误差。",
        "近似小数行以双精度显示最多 12 位有效数字；若分子或分母超出 `Number` 有限范围，既约分数依然完全精确，小数行显示 `?`。"
      ],
      "aka": [
        "有理数表达式求值",
        "精确分数计算器",
        "分数四则运算",
        "既约分数求值",
        "大整数分数算术",
        "无误差小数计算",
        "有理算式解析",
        "Rational expression evaluator",
        "Exact fraction calculator",
        "BigInt rational arithmetic",
        "Fraction expression parser"
      ]
    },
    "en": {
      "tips": [
        "**Terminology & scope note**: in French computer science, *expression rationnelle* refers to a **regular expression (regex)**; this tool instead evaluates **exact constant rational arithmetic expressions** (`+ - * /`, unary `+/-`, parentheses, and decimals—no regex diagrams, exponentiation `^`, or symbolic variables).",
        "Binary floating-point artifacts such as `0.1 + 0.2` vanish, producing exact `3/10` and `0.3`.",
        "If the reduced numerator or denominator overflows IEEE-754 `Number`, the exact fraction stays intact while the decimal approximation prints `?`."
      ],
      "aka": [
        "Rational expression evaluator",
        "Exact fraction calculator",
        "Exact fraction arithmetic",
        "BigInt fraction parser",
        "Arbitrary-precision rational calc",
        "Fraction arithmetic evaluator",
        "Reduced fraction evaluator",
        "Exact decimal arithmetic",
        "Zero-rounding calculator",
        "Fraction expression solver",
        "Rational number calculator"
      ]
    }
  },
  "d4-insee": {
    "zh": {
      "what": "**INSEE 市镇代码（Code Officiel Géographique, COG）**：由法国国家统计与经济研究所（INSEE，1946 年成立；COG 体系始于 1943 年）统一编制的 5 字符市镇官方唯一识别码，用于法国行政区划统计与人口登记。",
      "tips": [
        "INSEE 市镇代码不同于法国邮政编码：每个市镇只有唯一 INSEE 代码（如巴黎为 `75056`），但可对应多个邮编（`75001..75020`）；也不同于 13/15 位个人社保号（NIR，其中第 6–10 位嵌有出生地市镇码）。",
        "**实现边界**：本工具仅做 5 位格式校验并固定截取前 2 字符作省码，不内置数万条法国市镇名称库；海外省/领地（`971..976`, `984..988`）行政上为 3 位省码，此处会截作 `97`/`98`。",
        "支持南/北科西嘉自 1976 年启用的字母数字省码 `2A` 与 `2B`（如阿雅克肖 `2A004`）。"
      ],
      "aka": [
        "INSEE 市镇代码",
        "法国市镇编码",
        "COG 官方地理代码",
        "法国行政区划代码",
        "科西嘉 2A 2B 代码",
        "法国城市 INSEE 码",
        "市镇代码格式校验",
        "Code commune INSEE",
        "INSEE code",
        "Code officiel géographique",
        "French municipality code"
      ]
    },
    "en": {
      "what": "**INSEE Commune Code (*Code Officiel Géographique*, COG)**: the 5-character official geographic identifier maintained by France's national statistics institute (**INSEE**, founded `1946`; COG system dating to `1943`) to uniquely designate every French municipality.",
      "tips": [
        "Distinct from both French postal codes (Paris has one INSEE code `75056` vs. postal codes `75001..75020`) and the 13/15-digit personal INSEE/NIR social-security number (which embeds a 5-char birthplace code).",
        "**Scope note**: performs syntax validation only with no bundled commune-name directory; overseas territories (`971..976`, `984..988`) use 3-digit administrative prefixes, whereas this tool slices the first 2 characters (`97`/`98`).",
        "Accepts Corsica's post-1976 alphanumeric department codes `2A` and `2B` (e.g., Ajaccio `2A004`)."
      ],
      "aka": [
        "INSEE commune code",
        "Code commune INSEE",
        "Code officiel géographique",
        "French municipality code",
        "INSEE validator",
        "COG France",
        "French commune identifier",
        "Corsica 2A 2B code",
        "France city code",
        "INSEE geographic code",
        "French department prefix"
      ]
    }
  },
  "d4-int32": {
    "zh": {
      "what": "**32 位整数补码转换（`int32` / `uint32`）**：按现代计算机通行的 32 位二进制补码（Two's Complement，John von Neumann 1945 年 EDVAC 报告奠基、C99 `int32_t`/`uint32_t` 标准）将十进制整数截断至低 32 位，同时输出有符号值、无符号值、8 位十六进制与 32 位二进制位串。",
      "tips": [
        "**范围说明**：本工具将输入的**十进制整数**换算为 32 位有符号/无符号/十六进制/二进制表示，不直接把 ASCII 字符串按每 4 字节打包为 32 位整数，也不解析 `0x...` 十六进制输入。",
        "输入经 `parseNums` 解析为 IEEE-754 `Number` 后校验 `Number.isInteger(x)`，因此须控制在 JS 安全整数 $\\pm(2^{53}-1)$ 以内以免低位精度丢失。",
        "常用于逆向、Pwn 与密码学调试中核对 32 位整数回绕与补码边界（如 `-1 ↔ 0xFFFFFFFF ↔ 4294967295`，$-2^{31} = -2147483648 \\leftrightarrow \\texttt{0x80000000}$）。"
      ],
      "aka": [
        "32 位整数",
        "32位整数转换",
        "有符号无符号转换",
        "int32 uint32 互转",
        "32 位二进制补码",
        "补码十六进制转换",
        "整数溢出回绕查看",
        "32-bit integers",
        "Entiers 32 bits",
        "Two's complement 32-bit",
        "int32_t uint32_t"
      ]
    },
    "en": {
      "what": "**32-Bit Integer Converter (`int32` / `uint32`)**: truncates decimal integers to 32-bit two's-complement machine words (von Neumann, 1945 EDVAC architecture; ISO C99 `int32_t`/`uint32_t`), displaying signed (`-2147483648..2147483647`), unsigned (`0..4294967295`), 8-digit hex, and 32-bit binary.",
      "tips": [
        "**Scope note**: converts decimal integers into 32-bit two's-complement views rather than packing 4-byte ASCII text chunks into 32-bit words; hexadecimal `0x...` inputs are not parsed.",
        "Inputs pass through JavaScript `Number` before `BigInt`, so keep integers within $\\pm(2^{53}-1)$ to avoid precision loss.",
        "Handy for verifying 32-bit wrap-around and sign-bit flips (`-1 ↔ 0xFFFFFFFF ↔ 4294967295`, `-2147483648 ↔ 0x80000000`)."
      ],
      "aka": [
        "32-bit integer",
        "Entiers 32 bits",
        "int32 uint32",
        "two's complement 32-bit",
        "32-bit hex binary",
        "signed unsigned 32-bit",
        "DWORD converter",
        "uint32_t converter",
        "int32 overflow checker",
        "32-bit word representation",
        "complement a deux 32 bits"
      ]
    }
  },
  "d4-javanais": {
    "zh": {
      "what": "**Javanais 黑话（Argot Javanais）**：约 `1857` 年兴起于法国巴黎的音节插入型隐语游戏（1963 年 Serge Gainsbourg 名曲《*La Javanaise*》即以此命名），通过在辅音群与后续元音之间插入固定音节 `av` 掩饰原词。",
      "tips": [
        "**变体差异**：传统法语口语 Javanais 常忽略词尾哑音 `e`（如 `table`），部分地区还会在词首元音前加 `av`（`ami -> avamavi`）；本工具严格按正则在所有「辅音群 + 元音」边界插入 `av`（`ami -> amavi`，词尾 `-e` 前同样插入 `av`），且中缀固定为 `av`。",
        "解码存在固有语言歧义：天然包含「辅音+`av`+元音」的原词若直接解码会丢失原 `av`（例如 `lavabo` 解码为 `labo`），需结合语义人工甄别。"
      ],
      "aka": [
        "Javanais 黑话",
        "法语 av 隐语",
        "爪哇暗语",
        "巴黎音节插入黑话",
        "法语游戏语言",
        "辅音元音插 av",
        "Javanais slang",
        "Argot javanais",
        "French av-infix",
        "La Javanaise cipher",
        "Av-insertion argot"
      ]
    },
    "en": {
      "what": "**Javanais (*Argot Javanais*)**: a Parisian French coded slang attested since around `1857` (celebrated in Serge Gainsbourg's `1963` song *La Javanaise*) that disguises words by inserting the syllable `av` between consonant clusters and following vowels.",
      "tips": [
        "**Variant differences**: traditional spoken French Javanais often skips silent final `-e` and some variants prepend `av` to initial vowels; this regex inserts fixed `av` at every consonant-to-vowel boundary (so `ami -> amavi` and silent final `-e` is not skipped).",
        "Decoding is inherently ambiguous on native words already containing consonant+`av`+vowel (for example, decoding `lavabo` strips `av` to `labo`)."
      ],
      "aka": [
        "Javanais slang",
        "Argot javanais",
        "French av slang",
        "Javanese French argot",
        "Syllable-insertion slang",
        "Largonji cousin",
        "av-infix language game",
        "La Javanaise slang",
        "French coded argot",
        "Consonant-vowel av cipher",
        "Parisian av argot"
      ]
    }
  },
  "d4-kaprekar": {
    "zh": {
      "what": "**4 位 Kaprekar 变换（Kaprekar's Routine）**：由印度数学家 **D. R. Kaprekar** 于 `1949` 年发现（`1955` 年发表于 *Scripta Mathematica*）的数字黑洞迭代过程——将 1–4 位十进制数左补零至 4 位后反复计算「各位降序数 − 各位升序数」，非全同 4 位数最多 7 步必收敛至 Kaprekar 常数 **`6174`**。",
      "tips": [
        "只要 4 个数字不全相同（补零后如 `0001` 也非全同），至多 7 步必然到达不动点 `6174`（$7641 - 1467 = 6174$）；若 4 位全同（如 `1111`），第一步即归 `0000` 并停机。",
        "本工具固定为**十进制 4 位**展开并打印完整减法过程；若需 3 位（收敛至 `495`）或其它位数，可配合 `math-kaprekar` 使用（本工具不支持非十进制底数）。"
      ],
      "aka": [
        "Kaprekar 变换",
        "卡普雷卡尔常数",
        "6174 数字黑洞",
        "6174 迭代算式",
        "四位数字黑洞",
        "重排求差迭代",
        "印度数学家黑洞数",
        "Kaprekar algorithm",
        "Algorithme de Kaprekar",
        "Kaprekar's constant 6174",
        "OEIS A099009"
      ]
    },
    "en": {
      "what": "**4-Digit Kaprekar Transformation (Kaprekar's Routine)**: discovered by Indian mathematician **D. R. Kaprekar** in `1949` (published `1955` in *Scripta Mathematica*), left-padding any 1–4 digit decimal integer to 4 digits and iterating `descending - ascending` until hitting Kaprekar's constant **`6174`** (at most 7 steps for non-repdigits) or cycling (`0000` for repdigits).",
      "tips": [
        "Every non-repdigit 4-digit padded number reaches fixed point `6174` ($7641 - 1467 = 6174$) in at most 7 iterations; repdigits such as `1111` reach `0000` on step 1 and stop on cycle detection.",
        "Fixed to 4-digit base-10 with full subtraction traces; unlike general-digit tools or `math-kaprekar`, 3-digit (`495`) and non-decimal bases are not evaluated here."
      ],
      "aka": [
        "Kaprekar algorithm",
        "Kaprekar's routine",
        "Kaprekar's constant 6174",
        "6174 subtraction steps",
        "four-digit Kaprekar",
        "Kaprekar constant trace",
        "Algorithme de Kaprekar",
        "OEIS A099009",
        "6174 black hole number",
        "descending minus ascending",
        "D. R. Kaprekar 6174"
      ]
    }
  },
  "d4-keypad-art": {
    "zh": {
      "what": "**数字键盘绘图（Numeric Keypad Art）**：将 `1–9` 按键路径映射到计算机标准数字小键盘（ISO/IEC 9995-4 排布：顶行 `7 8 9`、中行 `4 5 6`、底行 `1 2 3`）的 $3\\times 3$ 网格上，标记访问步序与直角坐标，用于还原小键盘笔画/字母图形隐写。",
      "principle": "过滤输入中的 `1..9` 数字，建立 `数字 → 最后出现步序（1 起）` 的映射表，在 `[[7,8,9],[4,5,6],[1,2,3]]` 矩阵中填充步号（未访问格记 `.`），同时以左上角 `7` 为原点 `(0, 0)`、右下角 `3` 为 `(2, 2)` 计算并输出各键坐标 `(x, y)`，其中 $x = (d - 1) \\bmod 3$，$y = 2 - \\lfloor (d - 1)/3 \\rfloor$。",
      "tips": [
        "**布局差异**：本工具固定采用计算机小键盘布局（**`7 8 9` 在顶行**），与电话/手机拨号盘（ITU-T E.161，`1 2 3` 在顶行）及 Android 九宫格解锁图案上下相反，且忽略 `0`、`*`、`#`。",
        "同一按键被多次经过时，网格上仅显示其最后一次出现的步数；坐标行则完整列出路径每一步。",
        "若密文包含逗号分隔的多组字母笔画（如 `1478965,147862`），请逐组分别输入观察每个字符轮廓。"
      ],
      "aka": [
        "数字键盘绘图",
        "小键盘笔画",
        "小键盘字母图形",
        "九宫格小键盘轨迹",
        "数字小键盘密码",
        "计算机小键盘轮廓",
        "789小键盘绘图",
        "Numpad art",
        "Dessin sur clavier numérique",
        "Numpad glyph",
        "Numeric keypad path"
      ]
    },
    "en": {
      "what": "**Numeric Keypad Art**: plots a digit sequence `1–9` onto a standard PC calculator-style numpad (ISO/IEC 9995-4 layout: `7 8 9` on top, `1 2 3` on bottom), printing visit step numbers and coordinates to reveal drawn letters or shapes.",
      "tips": [
        "**Layout note**: uses a PC numpad (`7 8 9` on top), NOT an ITU-T E.161 telephone keypad (`1 2 3` on top), and ignores `0`, `*`, and `#`.",
        "If a key is visited more than once, the grid displays its latest step index while the coordinate list preserves every step.",
        "For multi-letter strokes separated by commas, inspect one character group at a time."
      ],
      "aka": [
        "Numeric keypad drawing",
        "Dessin sur clavier numérique",
        "numpad cipher",
        "numpad art",
        "keypad path plot",
        "PC numpad glyph",
        "calculator keypad drawing",
        "3x3 numpad pattern",
        "keypad stroke decoder",
        "numpad letter puzzle",
        "ISO 9995 numpad art"
      ]
    }
  },
  "d4-knuth": {
    "zh": {
      "what": "**Knuth 上箭头记号（Knuth's Up-Arrow Notation）**：由计算机科学家 **Donald E. Knuth** 于 `1976` 年在 *Science* 论文《*Mathematics and Computer Science: Coping with Finiteness*》中提出，用于紧凑表示迭代幂次等超运算（`↑` 乘方、`↑↑` 幂塔/迭代幂次、`↑↑↑` 五级运算、`↑↑↑↑` 六级运算）。",
      "tips": [
        "Knuth 箭头严格**右结合**：$2 \\uparrow\\uparrow 3 = 2^{(2^2)} = 16$，$2 \\uparrow\\uparrow 4 = 2^{16} = 65536$，而 $2 \\uparrow\\uparrow 5 = 2^{65536}$ 远超 $10^{3000}$ 安全上限会报错拒绝。",
        "当 $b = 0$ 时一律返回 `1`（包含 $0 \\uparrow 0 = 1$ 组合约定）；箭头数上限为 `4`，参数 `a` 非空时会覆盖主输入框文本。",
        "本入口通过独立参数 `a`、`b`、`arrows` 传入（不使用文本公式解析）。"
      ],
      "aka": [
        "Knuth 上箭头",
        "高德纳箭号表示法",
        "高德纳上箭头",
        "迭代幂次",
        "幂塔运算",
        "超运算记号",
        "葛立恒数箭号",
        "Knuth up-arrow",
        "Tetration",
        "Hyperoperation",
        "Flèches de Knuth"
      ]
    },
    "en": {
      "what": "**Knuth's Up-Arrow Notation**: introduced by **Donald E. Knuth** in *\"Mathematics and Computer Science: Coping with Finiteness\"* (*Science*, Dec `1976`) to express hyperoperations—single arrow `↑` for exponentiation, `↑↑` for tetration (power towers), `↑↑↑` for pentation, and `↑↑↑↑` for hexation.",
      "tips": [
        "Up-arrows are strictly right-associative: $2 \\uparrow\\uparrow 3 = 2^{(2^2)} = 16$, $2 \\uparrow\\uparrow 4 = 65536$, while $2 \\uparrow\\uparrow 5 = 2^{65536}$ exceeds the $10^{3000}$ cap and aborts safely.",
        "Evaluates $a \\uparrow^k 0 = 1$ (including $0 \\uparrow 0 = 1$); supports `1..4` arrows, and a non-empty parameter `a` takes precedence over the main input box.",
        "Pass `a`, `b`, and `arrows` directly as parameters rather than an infix arrow expression."
      ],
      "aka": [
        "Knuth up-arrow",
        "Knuth arrow notation",
        "Tetration",
        "Pentation",
        "Iterated exponentiation",
        "Hyperoperation",
        "Flèches de Knuth",
        "Power tower",
        "Ackermann-scale notation",
        "Graham's number arrows",
        "Up-arrow calculator"
      ]
    }
  },
  "d4-lang-detect": {
    "zh": {
      "principle": "分词后剥离重音并统一转小写（要求至少 3 个词），分别统计词元命中内置五套常见停用词表（英语 `100` 词、德语 `55` 词、法语 `52` 词、西语 `44` 词、意语 `39` 词）的词数占总词数比例，降序输出前 3 名候选语种。",
      "tips": [
        "仅支持 EN / FR / ES / DE / IT 五门西欧语言且完全依赖功能词/虚词比例（未采用字符 n-gram 统计模型）；极短句、专有名词表或中文/俄文/日文等语种会得 `0.0%`。",
        "**实现细节**：比对前会先对输入剥离重音，导致词表中残留的 7 个带重音/变音词（如 `être`、`très`、`für`、`über`、`más`、`también`、`più`）实际无法命中；同时法/西/意共有短虚词（`de`, `la`, `in`）在短文本中容易重叠得分。"
      ],
      "aka": [
        "语言识别",
        "语种检测",
        "文本语言判断",
        "停用词语言分类",
        "西欧语言识别",
        "英法西德意语检测",
        "明文语种初筛",
        "Language detection",
        "Reconnaissance de langue",
        "Language identifier",
        "Stopword language ID"
      ]
    },
    "en": {
      "principle": "Tokenizes words, strips diacritics, and lowercases (requiring at least 3 words), then computes the fraction of tokens matching each built-in stopword set (EN `100`, DE `55`, FR `52`, ES `44`, IT `39` words) and prints the top 3 candidates.",
      "tips": [
        "Covers only EN, FR, ES, DE, and IT using stopword ratios (no character n-gram models); unsupported scripts or short content-word snippets score `0.0%`.",
        "**Implementation quirk**: because input tokens are accent-stripped before lookup, 7 accented entries inside the FR/ES/DE/IT sets (`être`, `très`, `más`, `también`, `für`, `über`, `più`) never match; shared particles (`de`, `la`, `in`) can also overlap across Romance languages."
      ],
      "aka": [
        "Language detector",
        "Language identification",
        "Reconnaissance de langue",
        "stopword language ID",
        "detect EN FR ES DE IT",
        "text language guesser",
        "European language classifier",
        "language recognition",
        "plaintext language check",
        "lingual detector",
        "language scorer"
      ]
    }
  },
  "d4-letter-extract": {
    "zh": {
      "what": "**抽取字母 / 单词藏头（Letter Extraction / Acrostic）**：源于古典藏头诗（Acrostic）与位置隐写技法，按单词抽取每词首字母或第 $N$ 字母，或从全文过滤提取全部元音、辅音及纯字母。",
      "tips": [
        "本工具的 `acrostic`/`nth` 按**每个单词**提取（适合一句话横向藏头）；若需按**每一行**首尾提取（多行诗纵向藏头/藏尾），请使用 `txt-acrostic`。",
        "**范围差异**：不支持整串每隔 $N$ 字母跳字抽取（请用主库 `skipCipher`）、重复步长模式（如 `2,3`）或二进制掩码（如 `101`）抽取。",
        "`vowels`/`consonants` 分类中将 `y` 与法语常见重音元音及连字 `œ`/`æ` 归为元音，且保留原始大小写。"
      ],
      "aka": [
        "抽取字母",
        "单词藏头提取",
        "每词首字母抽取",
        "提取每词第N字母",
        "提取元音辅音",
        "藏头隐写提取",
        "纯字母过滤器",
        "Letter extraction",
        "Extraction de lettres",
        "Extraction acrostiche",
        "Word acrostic"
      ]
    },
    "en": {
      "what": "**Word-Level Letter Extractor / Acrostic**: rooted in classical acrostic poetry and positional steganography, extracting each word's first or $N$-th letter or filtering all vowels, consonants, or letters from text.",
      "tips": [
        "`acrostic` and `nth` operate **word-by-word** (horizontal acrostic); use `txt-acrostic` for line-by-line vertical acrostics or telestics.",
        "**Scope note**: whole-text every-$N$-th-letter skip extraction (use `skipCipher`), repeating step patterns (`2,3`), and binary keep/drop masks (`101`) are not included here.",
        "`y` and French accented vowels/ligatures (`œ`, `æ`) are treated as vowels, preserving original case."
      ],
      "aka": [
        "Letter extraction",
        "Extraction de lettres",
        "Acrostic extractor",
        "word acrostic",
        "nth letter per word",
        "vowel consonant filter",
        "extract initials",
        "positional letter filter",
        "acrostic decoder",
        "letters only filter",
        "hidden acrostic finder"
      ]
    }
  },
  "d4-lfsr": {
    "zh": {
      "what": "**线性反馈移位寄存器（LFSR）**：由 **Solomon W. Golomb**（《*Shift Register Sequences*》，`1967`）等学者系统奠基的二进制伪随机序列发生器，广泛用于流密码（如 GSM **A5/1**、蓝牙 **E0**、**Trivium**）、GPS 扩频码与 CRC 校验电路。",
      "principle": "维护长度 $L$ 的二进制状态向量 $(s_0, s_1, \\dots, s_{L-1})$（初态为 `seed`，拒绝全零）。第 $i$ 步先输出最左端比特 $s_0$，再按 1 起抽头集合 $T$ 计算异或反馈 $f = \\bigoplus_{t \\in T} s_{t-1}$，随后**整体右移**并把 $f$ 填入最左端：$(s_0, \\dots, s_{L-1}) \\leftarrow (f, s_0, \\dots, s_{L-2})$。生成 `count` 位（`1..100000`）后，从终态再推进最多 $\\min(4096, 2^L)$ 步统计不同状态数作为 `周期检查`。",
      "tips": [
        "**实现相位差异**：经典右移 Fibonacci LFSR 通常输出从右端移出的最低位 `state[L-1]`，而本实现在右移前输出最左端 `state[0]`（等价于将标准输出序列相位前移 $L-1$ 拍，对拍跨工具比特流时需注意对齐）。",
        "抽头编号从左起 `1` 开始（`1..L`）；`seed=1001, taps=4,1` 对应 $\\mathbb{F}_2$ 本原多项式 $x^4 + x + 1$，产生满周期 $2^4 - 1 = 15$ 的 m-序列。",
        "`周期检查` 在生成 `count` 位之后最多探测 `4096` 步，因此当寄存器位宽 $L > 12$ 时周期统计会被截断在 `4096`；主输入框文本不参与运算。"
      ],
      "aka": [
        "线性反馈移位寄存器",
        "Fibonacci LFSR",
        "斐波那契移位寄存器",
        "m 序列生成器",
        "最长线性移位寄存器序列",
        "伪随机比特流发生器",
        "本原多项式移位寄存器",
        "LFSR",
        "Linear Feedback Shift Register",
        "m-sequence",
        "Registre à décalage à rétroaction linéaire"
      ]
    },
    "en": {
      "what": "**Linear Feedback Shift Register (LFSR)**: a binary pseudorandom sequence generator formalized by **Solomon W. Golomb** (*Shift Register Sequences*, `1967`), widely used in stream ciphers (GSM **A5/1**, Bluetooth **E0**, **Trivium**), GPS spreading codes, and CRC hardware.",
      "principle": "Maintains an $L$-bit state $(s_0, \\dots, s_{L-1})$ initialized from non-zero `seed`. Each step emits leftmost bit $s_0$, computes $f = \\bigoplus_{t \\in T} s_{t-1}$ (1-based `taps`), and **shifts right** to $(f, s_0, \\dots, s_{L-2})$. After emitting `count` bits (`1..100000`), it advances up to $\\min(4096, 2^L)$ additional steps to count distinct visited states.",
      "tips": [
        "**Output-tap phase difference**: standard right-shifting Fibonacci LFSRs emit the shifted-out rightmost bit `state[L-1]`, whereas this implementation emits `state[0]` before shifting right (shifting output phase by $L - 1$ steps relative to LSB-out implementations).",
        "Tap indices are 1-based from the left (`1..L`); `seed=1001, taps=4,1` corresponds to primitive polynomial $x^4 + x + 1$ over $\\mathbb{F}_2$ with maximal period $2^4 - 1 = 15$.",
        "The distinct-state period check caps at `4096` steps (so registers wider than 12 bits saturate at `4096`); all-zero seeds are rejected and the primary input box is ignored."
      ],
      "aka": [
        "LFSR",
        "Linear Feedback Shift Register",
        "Fibonacci LFSR",
        "maximal length sequence",
        "m-sequence generator",
        "PRNG shift register",
        "stream cipher keystream",
        "Registre à décalage à rétroaction linéaire",
        "primitive polynomial shift register",
        "Golomb shift register",
        "XOR feedback register"
      ]
    }
  },
  "d4-list-dupes": {
    "zh": {
      "what": "**列表重复项检测与去重（Doublons）**：解析换行、空格、逗号或分号分隔的词元列表，支持三种模式——统计出现次数 $\\ge 2$ 的重复项（`find_count`）、去重并保留首次出现项（`remove`）、或仅保留恰好出现 1 次的唯一项（`exclude`）。",
      "principle": "先将换行替换为逗号，再按 `/[\\s,;]+/` 拆分为非空词元并用 `Map` 累计各词元精确频次（严格区分大小写与重音）：\n\n- `find_count`（默认）：筛选计数 $\\ge 2$ 的词元并按首次出现顺序输出 `项 ×次数`（无重复返回 `无重复项`）。\n- `remove`：按首次出现顺序输出全部去重后的键。\n- `exclude`：仅输出出现次数恰好为 `1` 的条目（无唯一项返回 `无唯一项`）。",
      "usage": "参数：`mode` 可选 `find_count`（统计重复，默认）、`remove`（去重保留）、`exclude`（仅保留唯一项）。输入支持换行、逗号、分号或空格分隔。\n\n```text\nred\nblue\nred\ngreen\nblue\nblue\n```",
      "tips": [
        "因按空白、逗号和分号切分，含内部空格的条目（如 `ice cream`）会被拆成两词；若需按整行保留空格去重，请使用 `txt-duplicates`。",
        "比对严格区分大小写与重音（如 `Red` 与 `red`、`été` 与 `ete` 视为不同项），不做自动归一。"
      ],
      "examples": [
        {
          "in": "red\nblue\nred\ngreen\nblue\nblue",
          "param": "mode=find_count",
          "out": "red ×2\nblue ×3",
          "desc": "统计重复词元及各自出现次数。",
          "run": {
            "dir": "run",
            "params": {
              "mode": "find_count"
            },
            "match": "exact"
          }
        },
        {
          "in": "red\nblue\nred\ngreen\nblue\nblue",
          "param": "mode=remove",
          "out": "red\nblue\ngreen",
          "desc": "去重并保留每个词元的首次出现顺序。",
          "run": {
            "dir": "run",
            "params": {
              "mode": "remove"
            },
            "match": "exact"
          }
        },
        {
          "in": "red\nblue\nred\ngreen\nblue\nblue",
          "param": "mode=exclude",
          "out": "green",
          "desc": "仅保留恰好出现 1 次的唯一词元。",
          "run": {
            "dir": "run",
            "params": {
              "mode": "exclude"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "列表重复项检测",
        "列表去重",
        "重复词元统计",
        "查找重复元素",
        "仅保留唯一项",
        "词元频次去重",
        "去重保留顺序",
        "List duplicates",
        "Doublons dans une liste",
        "Find duplicates",
        "Deduplicate list"
      ]
    },
    "en": {
      "what": "**List Duplicate Detector & Deduplicator**: parses token lists separated by newlines, spaces, commas, or semicolons and either counts duplicates (`find_count`), removes duplicates keeping first occurrences (`remove`), or keeps only strictly unique items occurring once (`exclude`).",
      "principle": "Normalizes newlines to commas, splits on `/[\\s,;]+/`, and tallies exact occurrences in a `Map` (case- and accent-sensitive):\n\n- `find_count` (default): outputs items with count $\\ge 2$ in first-seen order (`无重复项` if none).\n- `remove`: outputs each distinct key once in first-seen order.\n- `exclude`: outputs only items with count $= 1$ (`无唯一项` if none).",
      "usage": "Parameter `mode`: `find_count` (default), `remove` (deduplicate), or `exclude` (unique items only). Enter items separated by newlines, spaces, commas, or semicolons.\n\n```text\nred\nblue\nred\ngreen\nblue\nblue\n```",
      "tips": [
        "Spaces split tokens; use line-oriented `txt-duplicates` if list items contain internal spaces.",
        "Comparisons are strictly case- and diacritic-sensitive (`Red` vs. `red` and `été` vs. `ete` are treated as distinct tokens)."
      ],
      "examples": [
        {
          "in": "red\nblue\nred\ngreen\nblue\nblue",
          "param": "mode=find_count",
          "out": "red ×2\nblue ×3",
          "desc": "Counts repeated tokens and their frequencies.",
          "run": {
            "dir": "run",
            "params": {
              "mode": "find_count"
            },
            "match": "exact"
          }
        },
        {
          "in": "red\nblue\nred\ngreen\nblue\nblue",
          "param": "mode=remove",
          "out": "red\nblue\ngreen",
          "desc": "Removes duplicates while preserving first-seen order.",
          "run": {
            "dir": "run",
            "params": {
              "mode": "remove"
            },
            "match": "exact"
          }
        },
        {
          "in": "red\nblue\nred\ngreen\nblue\nblue",
          "param": "mode=exclude",
          "out": "green",
          "desc": "Keeps only tokens appearing exactly once.",
          "run": {
            "dir": "run",
            "params": {
              "mode": "exclude"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "List duplicates",
        "Doublons dans une liste",
        "repeated tokens",
        "duplicate counter",
        "CSV duplicates",
        "deduplicate list",
        "remove duplicates",
        "unique items only",
        "find duplicate entries",
        "token deduplicator",
        "list frequency check"
      ]
    }
  },
  "d4-list-stats": {
    "zh": {
      "principle": "非加权模式经 `parseNums` 提取数字并排序：`geomean` 要求全部为正数并按 $\\exp(\\frac{1}{n}\\sum \\ln x_i)$ 计算防连乘溢出；`quantile` 采用 Hyndman–Fan Type-7 线性插值位置 $p(n-1)$（$0 \\le p \\le 1$）；`quartiles` 采用不含奇数中位数的半区中位数切分法（Moore–McCabe 口径：奇数长度剔除中位数后分别对下半区和上半区取中位数）给出 $Q_1, Q_2, Q_3$ 与 $\\mathrm{IQR} = Q_3 - Q_1$；`weighted` 按行解析 `value,weight` 计算 $\\sum v_i w_i / \\sum w_i$。",
      "tips": [
        "统计学中四分位数存在多种定义：对 5 项 `1 2 3 4 10`，本工具 `quartiles`（不含中位数的半区切分）给出 `Q1=1.5, Q3=7`，而 `quantile`（Type-7 线性插值 `p=0.25/0.75`）给出 `2` 与 `4`，跨工具对拍须核对口径。",
        "`geomean` 遇到 `0` 或负数会显式报错；`weighted` 遇到权重和为 `0` 时报错。"
      ],
      "aka": [
        "列表统计",
        "最大值最小值",
        "算术平均数",
        "几何平均数",
        "加权平均数",
        "中位数计算",
        "分位数计算",
        "四分位数与四分位距",
        "List statistics",
        "Moyenne médiane quartiles",
        "Descriptive summary stats"
      ]
    },
    "en": {
      "principle": "`geomean` requires strictly positive values and computes $\\exp(\\frac{1}{n}\\sum \\ln x_i)$ to avoid overflow. `quantile` applies Hyndman–Fan Type-7 linear interpolation at $p(n-1)$ ($0 \\le p \\le 1$). `quartiles` splits into lower/upper halves excluding the median when $n$ is odd (Moore–McCabe / TI-83 method) to compute $Q_1, Q_2, Q_3$, and $\\mathrm{IQR} = Q_3 - Q_1$. `weighted` reads `value,weight` pairs per line.",
      "tips": [
        "Quartile definitions vary across tools: for `1 2 3 4 10`, `quartiles` (median-excluded halves) yields `Q1=1.5, Q3=7`, whereas `quantile` (`p=0.25/0.75`, Type-7 linear interpolation) yields `2` and `4`.",
        "`geomean` rejects zero or negative numbers; `weighted` rejects zero total weight."
      ],
      "aka": [
        "List statistics",
        "Moyenne médiane quartiles",
        "geometric mean",
        "weighted average",
        "quartiles IQR",
        "arithmetic mean",
        "min max median",
        "quantile calculator",
        "percentile interpolation",
        "summary statistics",
        "interquartile range"
      ]
    }
  },
  "d4-louchebem": {
    "zh": {
      "what": "**Louchebem 黑话（Louchébem / Largonji des louchébems）**：19 世纪中叶流行于法国巴黎（尤以拉维莱特肉铺屠夫行会闻名）的行业隐语，其名称即由法语 `boucher`（屠夫）移位首辅音并加前缀 `l-` 与后缀 `-em` 演变而来。",
      "tips": [
        "历史上的 Louchebem 可自由选用 `-em`、`-ès`、`-oc`、`-ji`、`-uche`、`-euil` 等多种词尾，本工具编解码均固定采用标准后缀 `-em`（且将 `y` 视为元音）。",
        "**解码启发式局限**：解码剥去首 `l` 与尾 `em` 后仅把最后 **1 个**辅音移回词首，因此双辅音开头的词（如 `froid -> loidfrem`）解码会得到 `roidf` 而非 `froid`，需人工将整段辅音群移回词首。",
        "编码采用 `wordsOf` 分词并单空格拼接，原句标点不会被保留。"
      ],
      "aka": [
        "Louchebem 黑话",
        "Louchébem",
        "巴黎屠夫暗语",
        "法国肉铺黑话",
        "Largonji 隐语",
        "法语 l-em 暗语",
        "拉维莱特行话",
        "Louchebem",
        "Langage louchebem",
        "French butcher slang",
        "Largonji des louchébems"
      ]
    },
    "en": {
      "what": "**Louchebem (*Louchébem / Largonji des louchébems*)**: a mid-19th-century Parisian butchers' argot (associated with the La Villette abattoirs) whose name comes from transforming *boucher* ('butcher') into *louchébem*.",
      "tips": [
        "Historical Louchebem uses several slang suffixes (`-em`, `-ès`, `-oc`, `-ji`, `-uche`, `-euil`), whereas this implementation fixes `-em` (and treats `y` as a vowel).",
        "**Heuristic decode limitation**: decoding strips leading `l` and trailing `em` and shifts only the single final consonant back (`froid -> loidfrem` decodes to `roidf`), so multi-consonant onsets require manual adjustment.",
        "Word tokenization strips punctuation when encoding."
      ],
      "aka": [
        "Louchebem",
        "Louchébem",
        "French butcher slang",
        "Largonji",
        "Largonji des louchébems",
        "Langage louchebem",
        "Parisian argot",
        "French l-em slang",
        "Butcher cipher",
        "French language game",
        "Boucher argot"
      ]
    }
  },
  "d4-markov": {
    "zh": {
      "what": "**马尔可夫文本生成（Markov Chain Text）**：基于俄国数学家 **Andrey Markov**（`1906` 年提出、`1913` 年首用于普希金《叶甫盖尼·奥涅金》文本转移分析）及 **C. E. Shannon**（`1948`）的信息论文本模型，仅以用户输入文本建立一阶词转移链并确定性续写新文本。",
      "tips": [
        "本工具**完全确定且可复现**：使用输入文本的 32 位 FNV-1a 哈希播撒线性同余生成器（非 CSPRNG），相同输入与 `count` 恒产出相同序列，且绝不引入外部语料库。",
        "固定为一阶词转移（仅依赖前 1 个词且全部转小写、不保留标点）；短文本容易快速陷入循环，输入段落越长转移越丰富。"
      ],
      "aka": [
        "马尔可夫文本生成",
        "马尔可夫链续写",
        "一阶词转移链",
        "词级马尔可夫模型",
        "确定性文本合成",
        "二元词链生成器",
        "香农文本模拟",
        "Markov chain text",
        "Chaîne de Markov",
        "Markov babbler",
        "First-order Markov generator"
      ]
    },
    "en": {
      "what": "**Markov Chain Text Generator**: grounded in **Andrey Markov's** stochastic chain theory (`1906`; applied to Pushkin's *Eugene Onegin* in `1913`) and **C. E. Shannon's** `1948` n-gram text model, building a first-order word transition table strictly from your input and synthesizing a deterministic $N$-word continuation.",
      "tips": [
        "Output is 100% deterministic for identical input and `count` (seeded by 32-bit FNV-1a + LCG, not CSPRNG) and uses zero external corpora.",
        "Fixed to first-order lowercase word transitions (punctuation stripped); short inputs loop quickly while longer passages yield richer transitions."
      ],
      "aka": [
        "Markov chain text",
        "Chaîne de Markov",
        "1st-order Markov generator",
        "deterministic text synthesis",
        "bigram word chain",
        "Markov text generator",
        "Markov babbler",
        "word transition chain",
        "Shannon word model",
        "stochastic text generator",
        "Markov sentence builder"
      ]
    }
  },
  "d4-metaphone": {
    "zh": {
      "what": "**Metaphone 语音编码**：由 **Lawrence Philips** 于 `1990` 年发表于 *Computer Language*（第 7 卷第 12 期）的英语发音索引算法（后续衍生出 2000 年 Double Metaphone），通过多字母发音规则把读音相近的英文词映射为简短辅音骨架。",
      "principle": "先剥离重音转大写仅留 `A-Z`：去除词首静音前缀（`AE/GN/KN/PN/WR` 去首字、`WH -> W`、词首 `X -> S`）；随后扫描字符，跳过非 `C` 连续重复字母、仅保留词首元音，并按本工具内置规则转换（`TH -> 0`、`PH/V -> F`、`SH/CH/CIA/SIO/SIA/TIO/TIA -> X`、`DG(I/E/Y) -> J`、其余 `D -> D`、`C(I/E/Y) -> S`、其余 `C/Q -> K`、`X -> KS`、`Z -> S`），不截断输出长度。",
      "tips": [
        "输出中的 `0`（数字零）不是字母 `O`，而是 Metaphone 用来表示英语 `th` 齿擦音（`/θ/`、`/ð/`）的专用记号（如 `Smith → SM0`）。",
        "**实现差异声明**：本工具为简化版 Metaphone，与 Philips (1990) 原版及常见库存在三处已知差异：① 常规 `D` 输出 **`D`** 而非标准 **`T`**（如 `dog → DK` 而非 `TK`）；② 未对 `SCH` 特判为 `SK`（`SCHOOL → SXL`）；③ `TCH` 会跳过 `T/C/H`（`WATCH → W` 而非 `WX`）。跨工具对拍时请留意。",
        "针对英语拼写规则设计且多对一不可逆，非英语词汇仅作粗略近似。"
      ],
      "aka": [
        "Metaphone 语音编码",
        "英语同音编码",
        "发音索引码",
        "美式语音编码",
        "近似读音键",
        "辅音发音骨架",
        "Soundex 改进算法",
        "Metaphone",
        "Clé Metaphone",
        "Lawrence Philips Metaphone",
        "Phonetic key"
      ]
    },
    "en": {
      "what": "**Metaphone**: an English phonetic indexing algorithm published by **Lawrence Philips** in *Computer Language* (Vol. 7, No. 12, Dec `1990`; later followed by Double Metaphone in `2000`), collapsing English consonant clusters and silent letters into a pronunciation key.",
      "principle": "Strips accents to uppercase `A-Z`, drops silent initial prefixes (`AE/GN/KN/PN/WR`), collapses initial `WH -> W` and `X -> S`, skips consecutive duplicate letters (except `C`), retains only initial vowels, and applies this tool's rule set (`TH -> 0`, `PH/V -> F`, `SH/CH/CIA/SIO/SIA/TIO/TIA -> X`, `DG(E/I/Y) -> J`, other `D -> D`, `C(E/I/Y) -> S`, other `C/Q -> K`, `X -> KS`, `Z -> S`) without truncating length.",
      "tips": [
        "The digit `0` in Metaphone output encodes the English `th` sound (`Smith → SM0`), not the letter `O`.",
        "**Implementation divergences vs. Philips (1990)**: this simplified implementation differs from standard Metaphone in three ways: (1) regular `D` emits **`D`** instead of **`T`** (`dog → DK` instead of `TK`); (2) `SCH` is not special-cased to `SK` (`SCHOOL → SXL`); (3) `TCH` drops all three letters (`WATCH → W` instead of `WX`).",
        "Tailored to English orthography and non-invertible; non-English words are only roughly approximated."
      ],
      "aka": [
        "Metaphone",
        "Metaphone key",
        "Clé Metaphone",
        "phonetic encoding",
        "English sound code",
        "Lawrence Philips Metaphone",
        "phonetic hashing",
        "sounds-like key",
        "pronunciation index",
        "Soundex successor",
        "fuzzy phonetic key"
      ]
    }
  },
  "d4-money": {
    "zh": {
      "what": "**欧元货币拆分器（Coins & Banknotes）**：基于欧元区现行流通货币体系（`2002` 年正式流通，含 7 种纸币与 8 种硬币）求解经典规范找零问题（Change-making Problem），将任意非负欧元金额拆分为总张/枚数最少的面额组合。",
      "tips": [
        "仅支持欧元（EUR）15 种标准面额（含 2019 年起停止新发但仍具法偿效力的 `500 EUR` 纸币及部分成员国趋于停铸的 `1/2 cent` 硬币），不支持美元/人民币等其他币种或纸币防伪序列号检验。",
        "金额按 `Math.round(v * 100)` 四舍五入到最接近的 1 欧分；支持小数点 `.` 与欧式逗号 `,`。",
        "附图为欧元第一版与欧罗巴版（Europa Series，2013–2019）纸币正反面参考对照。"
      ],
      "aka": [
        "货币找零拆分",
        "欧元纸币硬币分解",
        "最小张数找零",
        "贪心找零计算",
        "欧元面额拆分",
        "硬币纸币组合",
        "规范找零问题",
        "Euro change maker",
        "Pièces et billets",
        "Coin and banknote breakdown",
        "EUR denominations"
      ]
    },
    "en": {
      "what": "**Euro Currency Breakdown (*Pièces et Billets*)**: solves the canonical change-making problem for the Euro physical currency system (launched `1 January 2002`, 7 banknote + 8 coin denominations), decomposing any non-negative EUR sum into the minimum total number of notes and coins.",
      "tips": [
        "Fixed to the 15 standard EUR denominations (including the `500 EUR` note—no longer newly issued since 2019 yet still legal tender—and `1/2 cent` coins); other currencies and banknote serial/barcode checks are not included.",
        "Accepts `.` or `,` decimal separators and rounds sub-cent values to the nearest cent via `Math.round(v * 100)`.",
        "The reference chart displays Series 1 and Europa Series (2013–2019) Euro banknotes."
      ],
      "aka": [
        "Euro change maker",
        "Pièces et billets",
        "Coin breakdown",
        "Banknote decomposition",
        "Greedy change calculator",
        "EUR denominations",
        "Change-making problem",
        "Minimum coins and notes",
        "Euro cash splitter",
        "Currency denomination counter",
        "European banknotes and coins"
      ]
    }
  },
  "d4-negafib-coding": {
    "zh": {
      "what": "**负斐波那契编码（NegaFibonacci Coding）**：将 Zeckendorf 定理推广至负指标斐波那契数 $F_{-k} = (-1)^{k+1} F_k$（$1, -1, 2, -3, 5, -8, \\dots$；详见 Donald E. Knuth, `2008`），无需符号位即可用无相邻 `1` 的唯一二进制位串表示任意正整数、负整数与零。",
      "tips": [
        "位序约定为**高位在左、最低位（最右）对应 $F_{-1}=1$**，且不含斐波那契前缀码的终止位 `1`：例如 $10 = F_{-7} + F_{-4} = 13 + (-3) \\mapsto \\texttt{1001000}$，$-12 = F_{-6} + F_{-4} + F_{-2} = -8 - 3 - 1 \\mapsto \\texttt{101010}$。",
        "编码器预建 60 项负斐波那契基底（覆盖约 $\\pm 10^{12}$ 数量级），超出范围或搜索界限时显式报错；解码端支持任意位长且自动拒绝含相邻 `11` 的非法位串。"
      ],
      "examples": [
        {
          "in": "10",
          "out": "1001000",
          "desc": "正整数 $10 = 13 + (-3)$，最右位对应 $F_{-1}=1$。",
          "run": {
            "dir": "encode",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "-12",
          "out": "101010",
          "desc": "负整数 $-12 = -8 + (-3) + (-1)$，无需负号位。",
          "run": {
            "dir": "encode",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "101010",
          "out": "-12",
          "desc": "按负斐波那契位权自右向左求和还原 `-12`。",
          "run": {
            "dir": "decode",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "负斐波那契编码",
        "负指标斐波那契表示",
        "负基斐波那契",
        "有符号泽肯多夫表示",
        "无相邻1负基编码",
        "交错符号斐波那契码",
        "NegaFibonacci coding",
        "Codage de NegaFibonacci",
        "Signed Zeckendorf",
        "Negative Fibonacci base",
        "OEIS A215022"
      ]
    },
    "en": {
      "what": "**NegaFibonacci Coding**: a signed generalization of Zeckendorf's theorem (analyzed by Donald E. Knuth, `2008`) using negatively indexed Fibonacci weights $F_{-k} = (-1)^{k+1} F_k$ ($1, -1, 2, -3, 5, -8, \\dots$) to uniquely represent every positive, negative, and zero integer without a sign bit or adjacent `1`s.",
      "tips": [
        "Unlike `d4-fib-coding`, NegaFibonacci output is **MSB-first** (rightmost bit has weight $F_{-1} = +1$) and carries no trailing terminator bit: $10 = 13 - 3 \\mapsto \\texttt{1001000}$, $-12 = -8 - 3 - 1 \\mapsto \\texttt{101010}$.",
        "Encoding precomputes 60 sequence terms (covering roughly $\\pm 10^{12}$) and fails explicitly on larger inputs; decoding handles arbitrary bit lengths and rejects any `11` substring."
      ],
      "examples": [
        {
          "in": "10",
          "out": "1001000",
          "desc": "Encodes 10 = 13 + (-3) MSB-first.",
          "run": {
            "dir": "encode",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "-12",
          "out": "101010",
          "desc": "Encodes -12 = -8 + (-3) + (-1) without a sign bit.",
          "run": {
            "dir": "encode",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "101010",
          "out": "-12",
          "desc": "Decodes 101010 back to -12.",
          "run": {
            "dir": "decode",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "NegaFibonacci coding",
        "Codage de NegaFibonacci",
        "signed Fibonacci code",
        "negative Fibonacci base",
        "signed Zeckendorf representation",
        "alternating Fibonacci weights",
        "no adjacent ones code",
        "Knuth negafibonacci",
        "OEIS A215022",
        "negafibonacci binary",
        "signed non-adjacent Fibonacci"
      ]
    }
  },
  "d4-parsons": {
    "zh": {
      "tips": [
        "跨八度旋律务必写出八度数字（如 `G4 C5` 为上行 `U`；若省略八度写成 `G C` 会因同八度 `G=7 > C=0` 被判为下行 `D`）。",
        "**格式边界**：仅识别英文音名（`A..G` 加可选 `#/b/♯/♭` 与八度整数），**不解析**法语/拉丁唱名（`Do Ré Mi`），且不含曲目数据库反查。",
        "Parsons 码只保留相对升降方向、丢弃精确音程与时值，属于单向有损轮廓编码。"
      ],
      "aka": [
        "Parsons 旋律码",
        "帕森斯编码",
        "旋律轮廓码",
        "音乐轮廓编码",
        "音高升降码",
        "UDR 旋律码",
        "跨调曲调索引",
        "Parsons code",
        "Code Parsons",
        "Melodic contour code",
        "Up-down-repeat notation"
      ]
    },
    "en": {
      "tips": [
        "Always include octave digits when crossing B–C boundaries (`G4 C5` gives `*U`, whereas `G C` puts both in octave 0 and gives `*D`).",
        "**Scope note**: accepts English letter pitch names (`A–G` with optional `#/b/♯/♭` and octave integer) only—French solfège (`Do Ré Mi`) and tune-database reverse lookup are not built in.",
        "Because exact intervals and rhythm are discarded, Parsons code is strictly one-way."
      ],
      "aka": [
        "Parsons code",
        "Melodic contour code",
        "Code Parsons",
        "Up-down-repeat notation",
        "UDR melody code",
        "Music contour index",
        "Denys Parsons notation",
        "Parsons melodic contour",
        "Query-by-contour code",
        "Pitch direction encoding",
        "Directory of Tunes code"
      ]
    }
  },
  "d4-pig-latin": {
    "zh": {
      "what": "**Pig Latin（猪拉丁语）**：19 世纪英语世界兴起的儿童与加密游戏黑话（1869 年文献见 *Hog Latin*，1919 年通行 *Pig Latin* 之名），通过把词首辅音群移至词尾加 `-ay` 或给元音开头词加 `-way` 掩饰英语词汇。",
      "tips": [
        "**变体差异**：本工具对元音开头词固定加 `-way`（非 `-yay`/`-hay`）、将字母 **`y` 视作元音**（`yes → yesway`、`rhythm → ythmrhay`），且对 1–2 字母短词同样执行变换（不跳过短词）。",
        "**节首簇与大小写还原**：解码在 `-way` 分支会校验剥离后词干不以辅音开头且未跨大小写边界，并在 `-ay` 分支结合大小写边界与英语合法 2/3 字母音位节首簇（如 `str`/`spr`/`thr`/`sw`/`ch`/`th` 等）准确分离移位辅音群，可精准还原 `strong`、`pig`、`latin`、`World`、`Swim`（`imSway → Swim`）；仅对 Pig Latin 编码本身非单射的极少数全小写同形词（如 `swim`/`ims → imsway`、`way`/`ay → ayway`）默认按元音规则还原。",
        "编码使用 `wordsOf` 分词并用单空格连接，原句标点符号不会被保留。"
      ],
      "aka": [
        "Pig Latin",
        "猪拉丁语",
        "小猪拉丁语",
        "英语儿童黑话",
        "辅音后移加 ay",
        "英语词尾变体暗语",
        "Hog Latin",
        "Igpay Atinlay",
        "Langage pig latin",
        "English coded slang",
        "Consonant-shift argot"
      ]
    },
    "en": {
      "what": "**Pig Latin**: a classic English language game attested as *Hog Latin* in `1869` and *Pig Latin* by `1919`, disguising words by moving leading consonant clusters to the end with `-ay` or appending `-way` to vowel-initial words.",
      "tips": [
        "**Variant rules**: appends `-way` (not `-yay`/`-hay`) to vowel-initial words, treats **`y` as a vowel** (`yes → yesway`, `rhythm → ythmrhay`), and transforms 1–2 letter words rather than leaving them untouched.",
        "**Phonotactic & case-boundary decoding**: validates vowel-initial stems and case boundaries before stripping `-way`, and uses case-shift boundaries plus curated 2- and 3-letter English phonotactic onset sets (`str`, `spr`, `thr`, `sw`, `ch`, `th`, etc.) on `-ay` words so multi-consonant and capitalized words (`strong`, `pig`, `latin`, `World`, `Swim` via `imSway → Swim`) round-trip accurately; only genuinely non-injective lowercase collisions inherent to Pig Latin (`swim`/`ims → imsway`, `way`/`ay → ayway`) default to the vowel-initial form.",
        "Punctuation is stripped by word tokenization in both directions."
      ],
      "aka": [
        "Pig Latin",
        "Igpay Atinlay",
        "Hog Latin",
        "Langage pig latin",
        "English argot",
        "Consonant-shift slang",
        "Word-game cipher",
        "ay way slang",
        "English language game",
        "Pig Latin translator",
        "Syllable transposition slang"
      ]
    }
  },
  "d4-plagiarism": {
    "zh": {
      "what": "**文本相似度 / 抄袭检测**：结合 **Paul Jaccard**（`1901`）集合相似度系数、**Szymkiewicz–Simpson** 重叠覆盖率（`1934`/`1943`）与最长公共连续子串，从词汇集合与原文照搬两个维度离线量化两段文本的相似程度。",
      "tips": [
        "词集合 Jaccard 与共词覆盖率均忽略大小写、词序、词频与标点；而最长公共子串按原始文本**区分大小写**直接匹配，更能反映原样复制长度。",
        "纯本地离线算法比对两段给定文本，不连接外部论文库或互联网搜索引擎。"
      ],
      "aka": [
        "文本相似度检测",
        "抄袭检测",
        "文档重复度比对",
        "Jaccard 相似度",
        "杰卡德系数",
        "共词覆盖率",
        "两段文本查重",
        "Plagiarism detector",
        "Détecteur de plagiat",
        "Overlap coefficient",
        "Document similarity"
      ]
    },
    "en": {
      "what": "**Text Similarity & Plagiarism Detector**: quantifies overlap between two passages offline using **Paul Jaccard's** (`1901`) set similarity index, the **Szymkiewicz–Simpson** overlap coefficient (`1934`/`1943`), and Longest Common Substring.",
      "tips": [
        "Word-set Jaccard and overlap metrics ignore case, word order, frequency, and punctuation, whereas the Longest Common Substring runs case-sensitively on the raw text to highlight verbatim copying.",
        "Runs 100% offline comparing only the two supplied passages without any external corpus or web search."
      ],
      "aka": [
        "Plagiarism detector",
        "Détecteur de plagiat",
        "Jaccard text similarity",
        "Szymkiewicz-Simpson overlap",
        "overlap coefficient",
        "document compare",
        "text similarity checker",
        "copy-paste detector",
        "word set similarity",
        "two-document diff score",
        "duplicate text analyzer"
      ]
    }
  },
  "d4-polya": {
    "zh": {
      "what": "**Pólya 猜想检验（Liouville 前缀和）**：计算 Liouville 函数 $\\lambda(n) = (-1)^{\\Omega(n)}$（$\\Omega(n)$ 为 $n$ 计重素因子总个数）的前缀和 $L(x) = \\sum_{n=1}^{x} \\lambda(n)$。George Pólya 于 `1919` 年猜想 $L(x) \\le 0$ 对一切 $x \\ge 2$ 成立；C. Brian Haselgrove（`1958`）证明该猜想不成立，R. Sherman Lehman（`1960`）给出首个显式反例 $906{,}180{,}359$，Minoru Tanaka（`1980`）最终确定最小反例为 $x = 906{,}150{,}257$。",
      "usage": "输入整数上限 `max`（范围 `1..2000000`，默认 `10000`；参数 `max` 非空时优先于主输入框）。\n\n```text\n输入: 100\n输出:\nλ(1)=1\n...\n前缀和 L(100) = -2\n≤100 未发现正前缀和\n```",
      "examples": [
        {
          "in": "100",
          "param": "",
          "out": "λ(1)=1\nλ(2)=-1\nλ(3)=-1\nλ(4)=1\nλ(5)=-1\nλ(6)=1\nλ(7)=-1\nλ(8)=-1\nλ(9)=1\nλ(10)=1\n前缀和 L(100) = -2\n≤100 未发现正前缀和",
          "desc": "前 100 项 Liouville 前缀和精确值 $L(100) = -2$（OEIS A002819）。",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Pólya 猜想",
        "波利亚猜想",
        "波利亚猜想反例",
        "Liouville 函数和",
        "刘维尔函数前缀和",
        "素因子奇偶前缀和",
        "906150257 反例",
        "Pólya conjecture",
        "Conjecture de Pólya",
        "Liouville lambda summatory",
        "OEIS A002819"
      ]
    },
    "en": {
      "what": "**Pólya Conjecture Check**: evaluates the summatory Liouville function $L(x) = \\sum_{n=1}^{x} \\lambda(n)$, where $\\lambda(n) = (-1)^{\\Omega(n)}$ counts prime factors with multiplicity. George Pólya (`1919`) conjectured $L(x) \\le 0$ for all $x \\ge 2$; disproved by C. Brian Haselgrove (`1958`), with R. Sherman Lehman (`1960`) finding the first explicit counterexample $906{,}180{,}359$ and Minoru Tanaka (`1980`) proving the smallest counterexample is $x = 906{,}150{,}257$.",
      "usage": "Enter upper bound `max` (`1..2000000`, default `10000`; non-empty `max` parameter overrides the main input).\n\n```text\nInput: 100\nOutput: λ(1)..λ(10), L(100) = -2, no positive partial sum <= 100\n```",
      "examples": [
        {
          "in": "100",
          "param": "",
          "out": "λ(1)=1\nλ(2)=-1\nλ(3)=-1\nλ(4)=1\nλ(5)=-1\nλ(6)=1\nλ(7)=-1\nλ(8)=-1\nλ(9)=1\nλ(10)=1\n前缀和 L(100) = -2\n≤100 未发现正前缀和",
          "desc": "Summatory Liouville function exact value $L(100) = -2$ (OEIS A002819).",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Polya conjecture",
        "Pólya conjecture",
        "Conjecture de Pólya",
        "Liouville summatory function",
        "Liouville lambda",
        "sum of (-1)^Omega(n)",
        "OEIS A002819",
        "Haselgrove counterexample",
        "Tanaka 906150257",
        "prime factor parity sum",
        "Liouville function prefix sum"
      ]
    }
  },
  "d4-postal-fr": {
    "zh": {
      "tips": [
        "科西嘉行政 INSEE 省码已于 1976 年分为 `2A`/`2B`，但邮政编码仍沿用 `20xxx` 前缀 `20`。",
        "本工具为离线格式与省前缀校验（不内置法国市镇名称反查库）；摩纳哥（`98000`）、法军邮编（`00xxx`）及任意 5 位数字串均会通过格式校验并按前缀归类。"
      ],
      "aka": [
        "法国邮编",
        "法国邮政编码",
        "法国省邮编校验",
        "法国海外省邮编",
        "科西嘉邮编",
        "五位法国邮编",
        "法国区划邮编解析",
        "French postal code",
        "Code postal France",
        "La Poste ZIP",
        "DOM-TOM postcode"
      ]
    },
    "en": {
      "tips": [
        "Corsica retains `20xxx` postal codes even though its administrative INSEE department codes split into `2A` and `2B` in 1976.",
        "Performs offline 5-digit syntax and prefix classification only (no bundled commune directory); Monaco (`98000`) and French military postcodes (`00xxx`) pass validation under the 3-digit/2-digit prefix rules."
      ],
      "aka": [
        "French postal code",
        "Code postal",
        "Code postal France",
        "France ZIP lookup",
        "La Poste postcode",
        "DOM-TOM postcode",
        "French department postcode",
        "5-digit France postcode",
        "Corsica postal code",
        "France mail code validator",
        "French ZIP validator"
      ]
    }
  },
  "d4-precision-recall": {
    "zh": {
      "what": "**精确率 / 召回率 / 敏感度 / 特异度计算器**：源自医学诊断统计（Jacob Yerushalmy, `1947`）与信息检索评测体系（Allen Kent 等, `1955`；C. J. van Rijsbergen, `1979`），根据二分类四格表计数 `TP, FP, FN, TN` 一次输出精确率、召回率（敏感度）、特异度、$F_1$ 分数与准确率。",
      "principle": "严格要求输入恰为 4 个非负整数（顺序固定为 `TP, FP, FN, TN`），按下列公式计算百分比（保留两位小数）：\n\n$$\\text{Precision} = \\frac{\\mathrm{TP}}{\\mathrm{TP}+\\mathrm{FP}},\\quad \\text{Recall} = \\text{Sensitivity} = \\frac{\\mathrm{TP}}{\\mathrm{TP}+\\mathrm{FN}},\\quad \\text{Specificity} = \\frac{\\mathrm{TN}}{\\mathrm{TN}+\\mathrm{FP}}$$\n\n$$F_1 = \\frac{2\\,\\mathrm{TP}}{2\\,\\mathrm{TP}+\\mathrm{FP}+\\mathrm{FN}},\\quad \\text{Accuracy} = \\frac{\\mathrm{TP}+\\mathrm{TN}}{\\mathrm{TP}+\\mathrm{FP}+\\mathrm{FN}+\\mathrm{TN}}$$\n\n任一指标分母为 `0` 时显式提示「无定义（分母 0）」，不静默输出 `NaN`。",
      "tips": [
        "务必核对输入顺序为 **`TP, FP, FN, TN`**（真阳、假阳、假阴、真阴）；若仅有逐样本 `actual,predicted` 原始标签对，请改用 `d4-confusion`。",
        "信息检索中的召回率（Recall）与医学检验中的敏感度（Sensitivity / 真阳率 TPR）数学定义完全相同；$F_1$ 为 Precision 与 Recall 的调和平均。"
      ],
      "aka": [
        "精确率召回率",
        "敏感度特异度",
        "二分类评估指标",
        "F1 分数计算器",
        "查准率查全率",
        "真阳率假阳率",
        "四格表诊断指标",
        "Precision and recall",
        "Sensitivity and specificity",
        "Précision et rappel",
        "Sensibilité et spécificité"
      ]
    },
    "en": {
      "what": "**Precision, Recall, Sensitivity & Specificity Calculator**: combines diagnostic-test statistics (Jacob Yerushalmy, `1947`) and information-retrieval evaluation (Allen Kent et al., `1955`; C. J. van Rijsbergen, `1979`) to compute Precision, Recall (Sensitivity), Specificity, $F_1$-score, and Accuracy from `TP, FP, FN, TN`.",
      "principle": "Requires exactly 4 non-negative integers in fixed order `(TP, FP, FN, TN)` and computes:\n\n$$\\text{Precision} = \\frac{\\mathrm{TP}}{\\mathrm{TP}+\\mathrm{FP}},\\quad \\text{Recall} = \\text{Sensitivity} = \\frac{\\mathrm{TP}}{\\mathrm{TP}+\\mathrm{FN}},\\quad \\text{Specificity} = \\frac{\\mathrm{TN}}{\\mathrm{TN}+\\mathrm{FP}}$$\n\n$$F_1 = \\frac{2\\,\\mathrm{TP}}{2\\,\\mathrm{TP}+\\mathrm{FP}+\\mathrm{FN}},\\quad \\text{Accuracy} = \\frac{\\mathrm{TP}+\\mathrm{TN}}{\\mathrm{TP}+\\mathrm{FP}+\\mathrm{FN}+\\mathrm{TN}}$$\n\nZero-denominator metrics are explicitly reported as undefined rather than `NaN`.",
      "tips": [
        "Input order is strictly **`TP, FP, FN, TN`**; use `d4-confusion` if you have raw per-sample `actual,predicted` pairs.",
        "Recall and Sensitivity (true positive rate, TPR) are mathematically identical, and $F_1$ is the harmonic mean of Precision and Recall."
      ],
      "aka": [
        "Precision and recall",
        "Précision et rappel",
        "Sensibilité et spécificité",
        "sensitivity specificity",
        "F1 score calculator",
        "binary classifier metrics",
        "TPR TNR calculator",
        "diagnostic test accuracy",
        "TP FP FN TN calculator",
        "harmonic mean F1",
        "classification evaluation"
      ]
    }
  },
  "d4-random-sample": {
    "zh": {
      "what": "**无放回随机抽样（Random Sampling without Replacement）**：基于 Fisher–Yates / Durstenfeld（`1938`/`1964`）均匀洗牌算法与密码学安全随机数源（CSPRNG），从输入候选项列表中无放回、等概率地抽取 $k$ 项。",
      "tips": [
        "底层通过统一 CSPRNG（拒绝采样 `randInt` 消除模偏差）执行完整洗牌，每个大小为 $k$ 的有序样本出现概率均严格相等。",
        "参数 `k` 必须为 $1..n$ 的整数（不支持按百分比抽样、加权抽样或有放回抽样）；列表按空白/逗号/分号切词，含空格的短语会被拆分。若需固定种子可复现抽样，请改用 `d2-random`。"
      ],
      "aka": [
        "随机抽样",
        "无放回抽样",
        "简单随机样本",
        "Fisher-Yates 抽样",
        "均匀随机抽取",
        "密码学安全抽签",
        "列表随机选 k 项",
        "Random sample",
        "Échantillon aléatoire",
        "Sampling without replacement",
        "CSPRNG sample"
      ]
    },
    "en": {
      "what": "**Random Sample Without Replacement**: draws $k$ distinct items uniformly at random from an input list using the Fisher–Yates / Durstenfeld (`1938`/`1964`) shuffle backed by the unified CSPRNG (`randomBytes`).",
      "tips": [
        "Uses rejection-sampled `randomBytes` to avoid modulo bias, making every $k$-element ordered sample equiprobable.",
        "Accepts an integer count $1 \\le k \\le n$ only (percentage sampling, weighted sampling, and sampling with replacement are not supported); tokens split on whitespace/commas/semicolons. For seeded reproducible sampling, use `d2-random`."
      ],
      "aka": [
        "random sample",
        "sampling without replacement",
        "Échantillon aléatoire",
        "Fisher-Yates sample",
        "Durstenfeld shuffle",
        "CSPRNG shuffle",
        "uniform subset draw",
        "Knuth shuffle sample",
        "random k items",
        "unbiased random draw",
        "list sampler"
      ]
    }
  },
  "d4-resistor": {
    "zh": {
      "what": "**电阻色环解码与反推（IEC 60062 / IEC 60757）**：依据国际电工委员会 **IEC 60062**（电阻电容标识码，源于 1920 年代 RMA 标准）与 **IEC 60757**（`1983` 颜色代号），将 4 环或 5 环轴向色环序列换算为标称阻值（$\\Omega/\\text{k}\\Omega/\\text{M}\\Omega$）与误差百分比，或将纯数字阻值反推为 4 环色带。",
      "principle": "4 环按 $(10d_1 + d_2) \\times 10^m$ 计算，5 环按 $(100d_1 + 10d_2 + d_3) \\times 10^m$ 计算；误差支持 `brown (±1%), red (±2%), green (±0.5%), blue (±0.25%), violet (±0.1%), gray (±0.05%), gold (±5%), silver (±10%), none (±20%)`。纯数字输入将尾数规约到 $[10, 100)$ 后固定按 4 环金色（$\\pm 5\\%$）反推。注：有效数字环兼容法语色名（`noir/brun/marron/rouge/jaune/vert/bleu/gris/blanc`），倍率环仅额外兼容 `or`/`argent`，误差环仅识别英文色名。",
      "tips": [
        "**色名语言边界**：有效数字环支持法语色名（如 `marron noir red gold` 可正确得 `1 kΩ`），但**倍率环不识别法语常规色名**（仅认英文与 `or`/`argent`），**误差环仅识别英文色名**（输入 `marron noir rouge or` 会报倍率色环无效）；建议统一使用英文标准色名。",
        "**制式范围**：仅支持 4 环与 5 环色码，不支持 3 环（缺省 $\\pm 20\\%$ 需补 `none`）、6 环温度系数（ppm/K）或 SMD 贴片阻值码。",
        "反推模式固定输出 4 环金色（$\\pm 5\\%$），且对两位有效数字之后的尾数做四舍五入；当规约尾数接近 `100`（如 `99.6`）时第二位舍入为 `10` 会回退为 `black`，此时请改用标准整数标称值 `100`。"
      ],
      "aka": [
        "电阻色环",
        "四环电阻计算",
        "五环精密电阻",
        "色环电阻阻值解码",
        "电阻色码表",
        "欧姆色环换算",
        "IEC 60062 电阻",
        "IEC 60757 色标",
        "Resistor color code",
        "Code couleur résistance",
        "Ohm band decoder"
      ]
    },
    "en": {
      "what": "**Resistor Color Code (IEC 60062 / IEC 60757)**: following **IEC 60062** (originating from the 1920s RMA code) and **IEC 60757** (`1983`), decodes 4-band or 5-band axial resistor color sequences into resistance ($\\Omega$) and tolerance ($\\pm\\%$), and encodes numeric resistance ($\\Omega$) back into a 4-band sequence.",
      "principle": "Computes $(10d_1 + d_2)\\cdot 10^m$ for 4 bands and $(100d_1 + 10d_2 + d_3)\\cdot 10^m$ for 5 bands, with tolerances `brown (1%), red (2%), green (0.5%), blue (0.25%), violet (0.1%), gray (0.05%), gold (5%), silver (10%), none (20%)`. Numeric input normalizes the mantissa into $[10, 100)$ and outputs 4 bands with `gold` ($\\pm 5\\%$). French color names are supported on significant-digit bands (and `or`/`argent` on multiplier), while tolerance bands require English names.",
      "tips": [
        "**Color-name table boundary**: significant-digit bands accept French names (e.g., `marron noir red gold` yields `1 kΩ`), whereas the multiplier band only accepts English names plus `or`/`argent`, and the tolerance band accepts English names only (so `marron noir rouge or` throws an error). Prefer standard English band names.",
        "**Scope note**: supports 4-band and 5-band axial resistors only—3-band (append `none` for $\\pm 20\\%$), 6-band temperature coefficient (ppm/K), and SMD markings are not supported.",
        "Reverse encoding always outputs 4 bands with `gold` ($\\pm 5\\%$); values whose normalized mantissa rounds the second digit to `10` (such as `99.6`) fall back to `black`—use exact nominal values like `100`."
      ],
      "aka": [
        "resistor color code",
        "4-band resistor",
        "5-band resistor",
        "IEC 60062 resistor",
        "IEC 60757 color code",
        "Code couleur résistance",
        "ohm color bands",
        "axial resistor decoder",
        "resistance band calculator",
        "electronic color code",
        "ohm tolerance calculator"
      ]
    }
  },
  "d4-reverse-text": {
    "zh": {
      "usage": "参数：`mode`（`all` 整体反转［默认］，或 `lines` 逐行反转）。\n\n```text\nmode=lines: HELLO\\nWORLD <-> OLLEH\\nDLROW\n```",
      "tips": [
        "遇到形如 `}galf{...` 的倒写 Flag 时，直接用默认 `mode=all` 即可还原。",
        "本工具提供 `all`（整体字符倒序）与 `lines`（逐行各自倒序）两种模式；不含「保持词序但反转每词字母」「反转词序」或「仅倒排行序」模式。",
        "对于 NFD 分解态组合变音符文本，按码位反转会使组合符附着到相邻字符；建议先做 NFC 归一。"
      ],
      "examples": [
        {
          "in": "HELLO\nWORLD",
          "param": "mode=lines",
          "out": "OLLEH\nDLROW",
          "desc": "逐行反转：每行字符倒序、行序保持不变。",
          "run": {
            "dir": "encode",
            "params": {
              "mode": "lines"
            },
            "match": "exact"
          }
        },
        {
          "in": "HELLO\nWORLD",
          "param": "mode=all",
          "out": "DLROW\nOLLEH",
          "desc": "整体反转：所有字符与行序一并完全逆序。",
          "run": {
            "dir": "encode",
            "params": {
              "mode": "all"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "倒序文本",
        "字符串反转",
        "文本倒写",
        "逆序排列",
        "逐行反转",
        "整串逆序",
        "左右翻转文本",
        "Reverse text",
        "String reversal",
        "Écriture en sens inverse",
        "Backwards text"
      ]
    },
    "en": {
      "usage": "Parameter: `mode` (`all` default, or `lines`).\n\n```text\nmode=lines: HELLO\\nWORLD <-> OLLEH\\nDLROW\n```",
      "tips": [
        "Spot reversed strings (`}...{galf`) and recover them immediately with `mode=all`.",
        "Supports `all` (full reversal) and `lines` (per-line reversal); per-word reversal, word-order reversal, and line-order-only reversal are not built in.",
        "Combining marks in decomposed (NFD) Unicode strings may attach to the opposite neighbor after code-point reversal; normalize to NFC first."
      ],
      "examples": [
        {
          "in": "HELLO\nWORLD",
          "param": "mode=lines",
          "out": "OLLEH\nDLROW",
          "desc": "Reverses each line independently while preserving line order.",
          "run": {
            "dir": "encode",
            "params": {
              "mode": "lines"
            },
            "match": "exact"
          }
        },
        {
          "in": "HELLO\nWORLD",
          "param": "mode=all",
          "out": "DLROW\nOLLEH",
          "desc": "Reverses the entire string including line order.",
          "run": {
            "dir": "encode",
            "params": {
              "mode": "all"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Reverse text",
        "String reversal",
        "Backwards text",
        "Écriture en sens inverse",
        "Line-by-line reverse",
        "Text inversion",
        "Retrograde text",
        "Flip string order",
        "Reverse characters",
        "Backward string",
        "Involution text reverse"
      ]
    }
  },
  "d4-rib": {
    "zh": {
      "what": "**法国 RIB 银行账号校验（Relevé d'Identité Bancaire）**：由法国银行业标准委员会（CFONB）制定、作为法国 IBAN（ISO 13616）内嵌 23 位本土账号（BBAN）的模 97 校验体系，用于计算或核验 2 位控制键 `clé RIB`（`01..97`）。",
      "usage": "无参数。输入空格分隔的 3 段 `banque guichet compte`（计算 2 位校验键）或 4 段 `banque guichet compte clé`（校验已有 RIB）。\n\n```text\n生成校验键: 30003 01234 00012345678       -> 校验键 54\n校验完整码: 30003 01234 00012345678 54    -> 有效\n```",
      "tips": [
        "加权系数 `89, 15, 3` 源自 $10^{18} \\bmod 97 = 89$、$10^{13} \\bmod 97 = 15$ 与 $10^2 \\bmod 97 = 3$，使拼接后的 23 位数字满足整体模 `97` 余 `0`。",
        "字母映射遵循 CFONB 表：`A..I -> 1..9`、`J..R -> 1..9`、`S..Z -> 2..9`（注意 `S` 对应 `2` 而非 `1`）。",
        "输入必须用空格分为 3 段或 4 段（不自动拆分连写 23 位串）；校验通过仅表示控制键数学合法，无法验证银行账户是否真实存在。"
      ],
      "examples": [
        {
          "in": "30003 01234 00012345678",
          "param": "",
          "out": "banque: 30003\nguichet: 01234\ncompte: 00012345678\n校验键: 54\n完整 RIB: 30003012340001234567854",
          "desc": "由银行码/网点码/账号计算 2 位 RIB 校验键 `54`。",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "30003 01234 00012345678 54",
          "param": "",
          "out": "校验键: 54\n计算键: 54\n结果: 有效",
          "desc": "校验正确 4 段 RIB（校验键 `54` 匹配，判定有效）。",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "30003 01234 00012345678 19",
          "param": "",
          "out": "校验键: 19\n计算键: 54\n结果: 无效",
          "desc": "校验错误校验键 `19`（计算值应为 `54`，判定无效）。",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "法国 RIB 校验",
        "RIB 校验键计算",
        "法国银行账号校验码",
        "模 97 银行校验",
        "法国 BBAN 校验",
        "CFONB 校验键",
        "法国 IBAN 账号段",
        "Clé RIB",
        "Relevé d'Identité Bancaire",
        "French bank key",
        "Modulo 97 RIB checksum"
      ]
    },
    "en": {
      "what": "**French RIB Checksum (`Clé RIB`)**: the 2-digit modulo-97 check key (`01..97`) specified by France's **CFONB** for the 23-character *Relevé d'Identité Bancaire* (the French BBAN embedded in ISO 13616 IBANs): 5-digit bank code, 5-digit branch code, and 11-char account number.",
      "usage": "No parameters. Enter 3 or 4 space-separated parts: `banque guichet compte [clé]`.\n\n```text\nCompute key: 30003 01234 00012345678    -> 54\nVerify RIB:  30003 01234 00012345678 54 -> valid\n```",
      "tips": [
        "Weights `89, 15, 3` equal $10^{18}\\bmod 97$, $10^{13}\\bmod 97$, and $10^2\\bmod 97$, guaranteeing that the concatenated 23-digit number is divisible by `97`.",
        "Letters follow CFONB mapping (`A..I -> 1..9`, `J..R -> 1..9`, `S..Z -> 2..9`, so `S` maps to `2`).",
        "Fields must be separated by whitespace (unspaced 23-char strings are rejected); a valid key confirms checksum math only, not whether an account actually exists."
      ],
      "examples": [
        {
          "in": "30003 01234 00012345678",
          "param": "",
          "out": "banque: 30003\nguichet: 01234\ncompte: 00012345678\n校验键: 54\n完整 RIB: 30003012340001234567854",
          "desc": "Computes the 2-digit RIB check key (`54`).",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "30003 01234 00012345678 54",
          "param": "",
          "out": "校验键: 54\n计算键: 54\n结果: 有效",
          "desc": "Verifies a valid 4-part RIB (`54` matches).",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "30003 01234 00012345678 19",
          "param": "",
          "out": "校验键: 19\n计算键: 54\n结果: 无效",
          "desc": "Rejects mismatched RIB check key `19` (expected `54`).",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "French RIB check",
        "Clé RIB",
        "Relevé d'Identité Bancaire",
        "French bank account checksum",
        "modulo 97 bank key",
        "CFONB RIB key",
        "French BBAN validator",
        "France IBAN core key",
        "banque guichet compte key",
        "23-char RIB check",
        "RIB check digits"
      ]
    }
  },
  "d4-route-path": {
    "zh": {
      "what": "**路径读写密码（Route Cipher / Écriture Chemin）**：经典的几何矩阵换位密码家族（词级变体曾广泛用于 1861–1865 年美国南北战争联邦军电报通信），先按指定行宽排布网格，再沿行序、列序、蛇形折返或螺旋轨迹重读密文。",
      "tips": [
        "**路径集合说明**：附图展示了古典路径密码 4 个角 × 横纵 × 直线/蛇形共 16 种典型轨迹；本工具内置其中 4 种核心路径（`rows` 正序、`cols` 左上列读、`snake` 左上横向蛇形、`spiral` 正方形顺时针内旋），末行不足 `width` 时不补填充符、解密自动按有效格位还原。",
        "当 `path=spiral` 时会改按 $\\lceil\\sqrt{L}\\rceil$ 正方形螺旋处理并忽略 `width`；若需逆时针或由内向外螺旋，请直接使用 `d4-spiral`。"
      ],
      "aka": [
        "路径读写密码",
        "路径换位密码",
        "蛇形网格换位",
        "矩阵路径换位",
        "之字形网格加密",
        "矩形蛇形读写",
        "联邦军路径密码",
        "Route cipher",
        "Path transposition",
        "Écriture chemin",
        "Snake grid transposition"
      ]
    },
    "en": {
      "what": "**Route Cipher (*Écriture Chemin*)**: a classical geometric grid transposition family (notably used in word-level form by the Union Army during the `1861–1865` American Civil War), laying plaintext into a fixed-width grid and reading it out along a prescribed path.",
      "tips": [
        "**Path coverage**: the reference chart illustrates all 16 corner/axis straight-and-snake routes; this tool implements 4 core routes (`rows`, top-left `cols`, top-left horizontal `snake`, and square clockwise `spiral`) without adding filler characters to ragged trailing rows.",
        "`path=spiral` switches to a $\\lceil\\sqrt{L}\\rceil$ square grid and ignores `width` (for CCW or outward spirals, use `d4-spiral`)."
      ],
      "aka": [
        "Route cipher",
        "Écriture chemin",
        "Snake transposition",
        "Path cipher",
        "Path transposition",
        "Grid route encoding",
        "Alternating-row matrix",
        "Boustrophedon grid cipher",
        "Union route cipher",
        "Matrix path reader",
        "Geometric grid cipher"
      ]
    }
  },
  "d4-rpn": {
    "zh": {
      "what": "**逆波兰表示法（RPN / 后缀表达式）**：由波兰逻辑学家 **Jan Łukasiewicz**（`1924`）的前缀记法发展而来，由 **Charles L. Hamblin**（`1954`）系统提出并因 Forth 语言及惠普科学计算器（HP-9100A / HP-35）闻名；运算符置于操作数之后，无需括号即可无歧义栈式求值。",
      "tips": [
        "操作数与运算符之间必须有空白分隔（如 `3 4 +`，连写 `3 4+` 会报未知 token）；支持 `+ - * / ^` 五种二元运算与浮点小数。",
        "本入口仅做后缀表达式求值，不提供中缀转 RPN（Dijkstra 调度场算法）转换，也不支持一元函数（如 `sqrt`/`sin`）、取模 `%` 或任意精度大整数。"
      ],
      "aka": [
        "逆波兰表达式",
        "后缀表达式计算",
        "RPN 计算器",
        "栈式算术求值",
        "无括号算式求值",
        "惠普逆波兰",
        "波兰后缀记法",
        "Reverse Polish Notation",
        "Notation polonaise inverse",
        "Postfix evaluator",
        "NPI calculator"
      ]
    },
    "en": {
      "what": "**Reverse Polish Notation (RPN / Postfix Notation)**: evolved from **Jan Łukasiewicz's** `1924` prefix notation, proposed in postfix form by **Charles L. Hamblin** (`1954`), and popularized by Forth and HP scientific calculators—placing operators after operands so expressions evaluate unambiguously on a stack without parentheses.",
      "tips": [
        "Every token must be separated by whitespace (`3 4 +`, not `3 4+`); supports binary `+`, `-`, `*`, `/`, and `^` (`**`) in IEEE-754 `Number` arithmetic.",
        "Evaluates postfix expressions only (no infix-to-RPN Shunting-yard conversion, unary math functions, `%` modulo, or `BigInt` arbitrary precision)."
      ],
      "aka": [
        "Reverse Polish Notation",
        "RPN calculator",
        "Postfix notation",
        "Postfix expression evaluator",
        "Notation polonaise inverse",
        "NPI calculator",
        "Stack arithmetic",
        "HP RPN evaluator",
        "Parenthesis-free arithmetic",
        "Hamblin postfix notation",
        "Polish postfix calc"
      ]
    }
  },
  "d4-san": {
    "zh": {
      "what": "**国际象棋标准代数记谱法（SAN）**：源于叙利亚棋手 **Philipp Stamma**（`1737` 年《*Essai sur le jeu des échecs*》），于 `1981` 年成为国际棋联（FIDE）官方记谱标准并载入 PGN（`1994`）规范，以英文棋子缩写（`K/Q/R/B/N`，兵省略）、消歧坐标、吃子 `x`、目标格及升变/将军后缀描述单步着法。",
      "tips": [
        "王车易位必须用大写字母 `O-O` / `O-O-O`（数字 `0-0` 会判无效），且易位说明固定按白方显示 `(e1-g1)` / `(e1-c1)`。",
        "仅接受英文棋子字母 `K/Q/R/B/N`（不支持法语 `R/D/T/F/C`）、单步走法，不接受整盘 PGN 回合号、`e.p.` 吃过路兵后缀或点评符号（`!`/`?`）。",
        "当存在行列双重消歧（如 `Qh4e1`）时，`起点约束` 行仅显示列字母 `h`，但末行 `坐标形式` 仍完整保留 `Qh4e1`。"
      ],
      "aka": [
        "国际象棋 SAN",
        "标准代数记谱",
        "国际象棋代数记谱法",
        "象棋走法解析",
        "FIDE 象棋记谱",
        "PGN 着法解析",
        "单步棋谱解析",
        "Chess SAN",
        "Standard Algebraic Notation",
        "Notation algébrique échecs",
        "FIDE algebraic notation"
      ]
    },
    "en": {
      "what": "**Standard Algebraic Notation (SAN)**: originating with **Philipp Stamma** (`1737`), standardized by **FIDE** (`1981`), and codified in **PGN** (`1994`), encoding chess moves via English piece letters (`K/Q/R/B/N`, omitted for pawns), disambiguation, capture `x`, destination square, promotion, and check/mate symbols.",
      "tips": [
        "Castling must use capital letter `O` (`O-O` or `O-O-O`, not digit `0`); the castling note always displays White coordinates `(e1-g1)` / `(e1-c1)`.",
        "Supports single English SAN moves only—French piece initials (`R/D/T/F/C`), multi-move PGN text, `e.p.` suffixes, and annotations (`!`, `?`) are not accepted.",
        "On full file+rank disambiguation (e.g., `Qh4e1`), the origin-constraint line shows only the file (`h`), though the final coordinate summary retains `Qh4e1`."
      ],
      "aka": [
        "Chess SAN",
        "Standard Algebraic Notation",
        "Chess move parser",
        "Notation algébrique échecs",
        "Notation échecs",
        "FIDE move notation",
        "Algebraic chess notation",
        "PGN move syntax",
        "Short algebraic notation",
        "Stamma chess notation",
        "Chess SAN validator"
      ]
    }
  },
  "d4-scramble-alphabet": {
    "zh": {
      "what": "**乱序字母表生成器（Scrambled Alphabet Generator）**：使用密码学安全随机源（CSPRNG）生成 `A..Z` 的随机替换字母表，支持全字母均匀洗牌、无不动点错排、仅打乱元音与仅打乱辅音四种模式，常用于单表替换密码密钥生成。",
      "principle": "基于 CSPRNG 拒绝采样按参数 `specialMode` 生成 26 字母排列并同步输出大写与小写两行：\n\n- `all`（默认）：对 26 字母执行 Fisher–Yates 均匀洗牌（$26! \\approx 4.03 \\times 10^{26}$ 种等概率排列）。\n- `no_fixed_point`：使用 **Sattolo 算法**（`1986`）生成均匀单循环错排（保证不存在任何字母留在原位 $\\pi(i) \\ne i$）。\n- `shuffle_vowels` / `shuffle_consonants`：以 `{A, E, I, O, U, Y}` 为 6 元音集，仅在各自原有下标位置内就地洗牌元音或 20 个辅音，其余字母不动。",
      "usage": "参数：`specialMode` 可选 `all`（全字母洗牌，默认）、`no_fixed_point`（无不动点错排）、`shuffle_vowels`（仅洗元音）、`shuffle_consonants`（仅洗辅音）。主输入可留空。\n\n```text\nspecialMode=all / no_fixed_point -> 输出随机 26 字母大写与小写行\n```",
      "tips": [
        "**数学细节**：`no_fixed_point` 采用 Sattolo 算法生成均匀**单循环**错排（共 $25!$ 种，严格保证无不动点，是全部 $!26 \\approx 26!/e$ 种一般错排的子集）；`shuffle_vowels` / `shuffle_consonants` 将 `Y` 归入元音集。",
        "本生成器为无状态真随机抽样，不支持固定种子（seed）也不提供自反对合字母表（involution）模式；如需复现密钥请保存当次输出。"
      ],
      "examples": [
        {
          "in": "",
          "param": "specialMode=all",
          "out": "小写: ",
          "desc": "生成随机 26 字母全排列及对应小写行（非确定性输出含 `小写: ` 前缀）。",
          "run": {
            "dir": "run",
            "params": {
              "specialMode": "all"
            },
            "match": "contains"
          }
        },
        {
          "in": "",
          "param": "specialMode=no_fixed_point",
          "out": "小写: ",
          "desc": "使用 Sattolo 算法生成无任何字母留在原位的单循环错排字母表。",
          "run": {
            "dir": "run",
            "params": {
              "specialMode": "no_fixed_point"
            },
            "match": "contains"
          }
        }
      ],
      "aka": [
        "乱序字母表生成",
        "随机替换密钥",
        "26 字母洗牌",
        "错排字母表",
        "无不动点字母表",
        "单表替换密钥生成",
        "元音辅音分别洗牌",
        "Scrambled alphabet generator",
        "Générateur d'alphabet désordonné",
        "Random substitution key",
        "Deranged alphabet"
      ]
    },
    "en": {
      "what": "**Scrambled Alphabet Generator (*Générateur d'Alphabet Désordonné*)**: generates CSPRNG random permutations of `A..Z` for monoalphabetic substitution keys, supporting full shuffle, fixed-point-free derangement, vowel-only shuffle, and consonant-only shuffle.",
      "principle": "Uses rejection-sampled CSPRNG according to `specialMode` and prints uppercase and lowercase rows:\n\n- `all` (default): uniform Fisher–Yates permutation across all $26! \\approx 4.03 \\times 10^{26}$ orderings.\n- `no_fixed_point`: **Sattolo's algorithm** (`1986`), generating a uniform single-cycle derangement ($\\pi(i) \\ne i$ for every letter).\n- `shuffle_vowels` / `shuffle_consonants`: shuffles only `{A, E, I, O, U, Y}` or the remaining 20 consonants within their own positions.",
      "usage": "Parameter `specialMode`: `all` (default), `no_fixed_point`, `shuffle_vowels`, or `shuffle_consonants`. Leave the input box empty and run.\n\n```text\nspecialMode=all -> 26-letter uppercase + lowercase random permutation\n```",
      "tips": [
        "**Mathematical note**: `no_fixed_point` uses Sattolo's algorithm, sampling uniformly from the $25!$ single-cycle derangements (a fixed-point-free subset of all $!26 \\approx 26!/e$ derangements); `Y` is grouped with vowels in vowel/consonant modes.",
        "Stateless CSPRNG output has no deterministic seed and does not generate reciprocal involution alphabets—save the generated key if you need reproducibility."
      ],
      "examples": [
        {
          "in": "",
          "param": "specialMode=all",
          "out": "小写: ",
          "desc": "Generates a CSPRNG 26-letter permutation with uppercase and lowercase lines.",
          "run": {
            "dir": "run",
            "params": {
              "specialMode": "all"
            },
            "match": "contains"
          }
        },
        {
          "in": "",
          "param": "specialMode=no_fixed_point",
          "out": "小写: ",
          "desc": "Generates a fixed-point-free single-cycle deranged alphabet via Sattolo's algorithm.",
          "run": {
            "dir": "run",
            "params": {
              "specialMode": "no_fixed_point"
            },
            "match": "contains"
          }
        }
      ],
      "aka": [
        "Scrambled alphabet generator",
        "Générateur d'alphabet désordonné",
        "Random substitution key",
        "Fisher-Yates A-Z shuffle",
        "Deranged alphabet",
        "Sattolo alphabet permutation",
        "No fixed point alphabet",
        "Random 26-letter key",
        "Monoalphabetic key generator",
        "Vowel consonant shuffle",
        "Shuffled A to Z"
      ]
    }
  },
  "d4-set-common": {
    "zh": {
      "what": "**列表交集（Set Intersection）**：计算集合 $A$ 与集合 $B$ 的数学交集 $A \\cap B$（等价于布尔逻辑「与」），找出同时出现在两份列表中的共同词元。",
      "tips": [
        "输出结果自动去重，并按在列表 **B** 中首次出现的先后顺序排列；比对严格区分大小写。",
        "内部按空白、逗号、分号切词；若单个列表项包含内部空格，请改用按整行切分的 `txt-setops`。"
      ],
      "aka": [
        "列表交集",
        "集合交集",
        "共同元素查找",
        "两表相同项",
        "交集计算",
        "共享词元筛选",
        "A交B",
        "Set intersection",
        "Éléments en commun",
        "Common items",
        "List overlap"
      ]
    },
    "en": {
      "what": "**List Set Intersection**: computes the set intersection $A \\cap B$ (logical AND) of two token lists, returning deduplicated items present in both A and B.",
      "tips": [
        "Results are deduplicated, case-sensitive, and ordered by first appearance in list **B**.",
        "Splits tokens on whitespace, commas, and semicolons; use line-based `txt-setops` for items containing spaces."
      ],
      "aka": [
        "Set intersection",
        "Éléments en commun",
        "common items",
        "shared tokens",
        "list overlap",
        "A intersect B",
        "common list elements",
        "two-list intersection",
        "matching items",
        "set AND operation",
        "shared elements finder"
      ]
    }
  },
  "d4-set-diff": {
    "zh": {
      "tips": [
        "**单侧差集 vs 对称差**：传统「非共同元素」有时指对称差（集合异或 $A \\triangle B = (A \\setminus B) \\cup (B \\setminus A)$），而本工具严格计算**单侧差集 $A \\setminus B$**（仅输出只在 A 中出现的项）；如需 $B \\setminus A$ 请对调槽位，需对称差请改用 `txt-setops`。",
        "内部按空白、逗号、分号分词且区分大小写；若条目内含空格，请使用按整行切分的 `txt-setops`。"
      ],
      "aka": [
        "列表差集",
        "集合差集",
        "相对补集",
        "A 减 B",
        "单侧差集",
        "非共同元素",
        "两表差异项",
        "Set difference",
        "Éléments non communs",
        "A minus B",
        "List complement"
      ]
    },
    "en": {
      "tips": [
        "**One-sided vs. symmetric difference**: while 'non-common elements' often refers to symmetric difference / set XOR $A \\triangle B$, this tool computes strictly the **one-sided set difference $A \\setminus B$** (items in A absent from B). Swap A and B for $B \\setminus A$, or use `txt-setops` for symmetric difference.",
        "Case-sensitive and splits tokens on spaces, commas, and semicolons; use line-based `txt-setops` when items contain spaces."
      ],
      "aka": [
        "Set difference",
        "Éléments non communs",
        "list complement",
        "relative complement",
        "A minus B",
        "unique to A",
        "subtract list B from A",
        "non-common elements",
        "set subtraction",
        "list diff",
        "left anti-join"
      ]
    }
  },
  "d4-simplify-frac": {
    "zh": {
      "tips": [
        "**术语与范围说明**：法语 *expression rationnelle* 在计算机界常指「正则表达式（Regex）」（如把 `x{0,}` 化简为 `x*`），而本工具实现的是**纯数值有理算式精确求值并化为最简既约分数**，不支持正则表达式化简或含未知数 `x` 的符号多项式约分。",
        "与 `d4-expr-frac` 相比，本工具只输出纯分数串（整数输出为 `n/1`，如 `2/1`），不含浮点近似行，便于串联后续精确计算。"
      ],
      "aka": [
        "有理式化简",
        "分数约分",
        "最简既约分数",
        "分数通分化简",
        "精确分数约简",
        "大整数约分",
        "欧几里得约分",
        "Simplify fraction",
        "Reduce fraction",
        "Lowest terms fraction",
        "Exact rational simplify"
      ]
    },
    "en": {
      "tips": [
        "**Terminology & scope note**: in French CS, *simplification d'expression rationnelle* refers to **regular-expression (regex) simplification** (`x{0,} -> x*`), whereas this tool reduces **constant rational arithmetic expressions** to lowest terms using exact `BigInt` GCD (no regex optimization or symbolic variable `x` cancellation).",
        "Whole integers format with denominator 1 (e.g., `2/1`), omitting the decimal line shown by `d4-expr-frac`."
      ],
      "aka": [
        "Simplify fraction",
        "Reduce fraction",
        "Lowest terms fraction",
        "Exact rational simplify",
        "GCD fraction reducer",
        "Fraction arithmetic simplifier",
        "Irreducible fraction",
        "BigInt fraction reduce",
        "Constant rational reducer",
        "Cancel common factors",
        "Exact fraction output"
      ]
    }
  },
  "d4-sort-letters": {
    "zh": {
      "tips": [
        "与 `txt-sortchars` 的主要差异：本工具会自动剔除全部空白字符并采用 `localeCompare('en')` 排序（同字母小写排在大写之前，如 `d < D < e`，而非 ASCII 码位顺序）。",
        "本工具将全部非空白字符合并为**一整块**排序；若需保持词界并分别对每个单词内部字母排序，请使用 `d4-alphagram`（本入口亦不含随机乱序模式）。",
        "组合 `uniq=oui` 与 `case=lower` 可一键提取有序唯一字符表（alphabet extraction）。"
      ],
      "aka": [
        "字母排序",
        "字符字典序排列",
        "去重字母集",
        "提取有序字符表",
        "文本字母升序降序",
        "去空白字符排序",
        "字母重排",
        "Sort letters",
        "Tri de lettres",
        "Alphagram",
        "Unique sorted alphabet"
      ]
    },
    "en": {
      "tips": [
        "Unlike `txt-sortchars`, whitespace is stripped automatically and sorting uses `en` locale collation (`d < D < e`) rather than raw code-point order.",
        "Sorts all non-whitespace characters as a single block (use `d4-alphagram` to sort letters inside each word separately; random shuffle is not a mode here).",
        "Combining `uniq=oui` and `case=lower` extracts a clean sorted character set."
      ],
      "aka": [
        "Sort letters",
        "Tri de lettres",
        "unique sorted alphabet",
        "alphagram",
        "character sorter",
        "alphabetical letter sort",
        "deduplicate letters",
        "sort string characters",
        "descending letter sort",
        "extract character set",
        "letter organizer"
      ]
    }
  },
  "d4-sort-list": {
    "zh": {
      "tips": [
        "支持换行、逗号、分号、空格混排输入（`tokensOf`）；若条目内含空格或需要数值降序、去重排序，请使用按行处理的 `txt-sortlist`。",
        "`numeric` 与 `length` 均为升序排列（`desc` 仅指字典序倒序），且 `numeric` 模式遇到非数字项会产生 `NaN` 比较退化，仅用于纯数字列表。"
      ],
      "aka": [
        "列表排序",
        "词元列表排序",
        "字典序排序",
        "数值大小排序",
        "按字符串长度排序",
        "列表倒序排列",
        "多分隔符列表排序",
        "List sorter",
        "Tri de liste",
        "Numeric list sort",
        "Sort by length"
      ]
    },
    "en": {
      "tips": [
        "Accepts mixed newline, comma, semicolon, and space separators; for multi-word lines, deduplication, or descending numeric sort, use `txt-sortlist`.",
        "`numeric` and `length` sort ascending only (`desc` reverses alphabetical order), and `numeric` requires valid numeric tokens."
      ],
      "aka": [
        "List sorter",
        "Tri de liste",
        "sort by length",
        "numeric list sort",
        "alphabetical sort",
        "reverse alphabetical sort",
        "token list sorter",
        "ascending descending sort",
        "sort lines or CSV",
        "word list organizer",
        "lexicographical sort"
      ]
    }
  },
  "d4-soundex": {
    "zh": {
      "what": "**Soundex 语音编码（美式 NARA 标准）**：由 **Robert C. Russell** 与 **Margaret King Odell** 发明并获美国专利（US 1,261,167，`1918`；US 1,435,663，`1922`），经美国国家档案馆（NARA）用于人口普查姓氏索引，将英文词压缩为「1 位首字母 + 3 位数字」的音近编码。",
      "tips": [
        "严格遵循美国 NARA 的 H/W 穿透合并规则（已通过经典 NARA 测试向量：`Robert/Rupert → R163`、`Rubin → R150`、`Ashcraft/Ashcroft → A261`、`Pfister → P236`、`Honeyman → H555`）；不遵循 H/W 规则的简化实现会把 `Ashcraft` 误编为 `A226`。",
        "本工具采用**美式 6 组辅音表**（非使用 9 组辅音表的法式 Soundex），首字母带重音时会先按 NFD 剥离重音；编码多对一不可逆，不提供离线词典反查。"
      ],
      "aka": [
        "Soundex 语音编码",
        "美式 Soundex",
        "NARA Soundex",
        "英文姓氏音近码",
        "同音姓氏索引",
        "罗素奥德尔编码",
        "四位语音码",
        "Soundex",
        "Clé Soundex",
        "American Soundex",
        "Russell-Odell Soundex"
      ]
    },
    "en": {
      "what": "**Soundex (American NARA Standard)**: patented by **Robert C. Russell** and **Margaret King Odell** (US Patents `1,261,167` [`1918`] and `1,435,663` [`1922`]) and standardized by the US National Archives (NARA) for census surname indexing, mapping English words to a 4-character phonetic key (initial letter + 3 digits).",
      "tips": [
        "Matches canonical US NARA H/W coalescence vectors (`Robert/Rupert → R163`, `Rubin → R150`, `Ashcraft/Ashcroft → A261`, `Pfister → P236`, `Honeyman → H555`), whereas simplified SQL variants yield `A226` on `Ashcraft`.",
        "Implements the 6-group American consonant table (not 9-group French Soundex), strips accents before mapping, and is non-invertible with no reverse dictionary search."
      ],
      "aka": [
        "Soundex",
        "Clé Soundex",
        "American Soundex",
        "NARA Soundex",
        "Russell-Odell Soundex",
        "phonetic surname code",
        "phonetic indexing",
        "census Soundex",
        "4-char phonetic key",
        "English surname hash",
        "sounds-like code"
      ]
    }
  },
  "d4-spiral": {
    "zh": {
      "what": "**螺旋方阵密码（Spiral Cipher / Chiffre par Écriture Spirale）**：经典的几何路径换位密码，在 $\\lceil\\sqrt{L}\\rceil \\times \\lceil\\sqrt{L}\\rceil$ 正方形网格中按可配置的旋向（顺时针/逆时针）与读写走向（由外向内/由内向外）螺旋写入，再按常规行序读出。",
      "principle": "构造最小正方形网格 $s = \\lceil\\sqrt{L}\\rceil$，生成左上角锚定的顺时针（`cw`：右→下→左→上）或逆时针（`ccw`：下→右→上→左）向内螺旋坐标序列；当 `flow=outward` 时将该坐标序列整体反转（等价由中心向外旋出至左上角）。加密按前 $L$ 个螺旋坐标依次填入字符（未用格留 `null`）再逐行读出；解密标记相同的前 $L$ 个有效格，按行回填密文后沿螺旋路径还原明文。",
      "usage": "参数：`direction`（旋向：`cw` 顺时针［默认］ / `ccw` 逆时针）、`flow`（读写走向：`inward` 由外向内［默认］ / `outward` 由内向外）。\n\n```text\ndirection=cw,  flow=inward : HELLOWORLD <-> HELLOWDLRO\ndirection=ccw, flow=inward : HELLOWORLD <-> HDELLRLOWO\ndirection=cw,  flow=outward: HELLOWORLD <-> OLLWHEORLD\n```",
      "tips": [
        "**参数与附图对应**：附图展示了 4 个起止角 × 内外 × 顺逆共 16 种螺旋路径；本工具现已内置 `direction`（顺/逆时针）× `flow`（由外向内/由内向外）共 **4 种**左上角锚定正方形螺旋（其余起止角或长方形网格暂未单列）。",
        "当文本长度 $L < s^2$ 时（如 `HELLOWORLD` 占 $4\\times 4$ 网格中的 10 格），未填格保持 `null` 不插填充符，解密根据同一长度自动还原掩码。"
      ],
      "examples": [
        {
          "in": "HELLOWORLD",
          "param": "direction=cw, flow=inward",
          "out": "HELLOWDLRO",
          "desc": "默认顺时针由外向内螺旋写入 4×4 网格并按行读出。",
          "run": {
            "dir": "encode",
            "params": {
              "direction": "cw",
              "flow": "inward"
            },
            "match": "exact"
          }
        },
        {
          "in": "HELLOWORLD",
          "param": "direction=ccw, flow=inward",
          "out": "HDELLRLOWO",
          "desc": "逆时针由外向内（左上角向下起笔）螺旋写入。",
          "run": {
            "dir": "encode",
            "params": {
              "direction": "ccw",
              "flow": "inward"
            },
            "match": "exact"
          }
        },
        {
          "in": "HELLOWORLD",
          "param": "direction=cw, flow=outward",
          "out": "OLLWHEORLD",
          "desc": "顺时针由内向外反转路径写入。",
          "run": {
            "dir": "encode",
            "params": {
              "direction": "cw",
              "flow": "outward"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "螺旋方阵",
        "螺旋密码",
        "螺旋路径换位",
        "蜗牛壳书写密码",
        "顺时针逆时针螺旋",
        "由内向外螺旋换位",
        "正方形螺旋加密",
        "Spiral cipher",
        "Spiral transposition",
        "Chiffre spirale",
        "Snail route cipher"
      ]
    },
    "en": {
      "what": "**Spiral Cipher (*Chiffre par Écriture Spirale*)**: a geometric route transposition cipher writing text into a $\\lceil\\sqrt{L}\\rceil \\times \\lceil\\sqrt{L}\\rceil$ square grid along a configurable clockwise/counterclockwise, inward/outward spiral and reading it out row-by-row.",
      "principle": "Builds a square grid of side $s = \\lceil\\sqrt{L}\\rceil$ and generates a top-left-anchored spiral coordinate order—`cw` (right→down→left→up) or `ccw` (down→right→up→left)—reversing the order when `flow=outward`. Encoding fills the first $L$ spiral cells (leaving remaining cells `null`) and reads row-major; decoding marks the same $L$ active cells, fills them row-major, and reads along the spiral.",
      "usage": "Parameters: `direction` (`cw` default, or `ccw`) and `flow` (`inward` default, or `outward`).\n\n```text\ncw  + inward : HELLOWORLD <-> HELLOWDLRO\nccw + inward : HELLOWORLD <-> HDELLRLOWO\ncw  + outward: HELLOWORLD <-> OLLWHEORLD\n```",
      "tips": [
        "**Variant coverage**: the reference chart shows all 16 corner/direction spiral orientations; this tool implements **4** top-left-anchored square combinations (`cw`/`ccw` × `inward`/`outward`) without filler padding.",
        "When $L < s^2$, only the first $L$ spiral cells are active; decoding reconstructs the exact mask from ciphertext length."
      ],
      "examples": [
        {
          "in": "HELLOWORLD",
          "param": "direction=cw, flow=inward",
          "out": "HELLOWDLRO",
          "desc": "Clockwise outside-in spiral on a 4×4 square.",
          "run": {
            "dir": "encode",
            "params": {
              "direction": "cw",
              "flow": "inward"
            },
            "match": "exact"
          }
        },
        {
          "in": "HELLOWORLD",
          "param": "direction=ccw, flow=inward",
          "out": "HDELLRLOWO",
          "desc": "Counterclockwise outside-in spiral starting downward from top-left.",
          "run": {
            "dir": "encode",
            "params": {
              "direction": "ccw",
              "flow": "inward"
            },
            "match": "exact"
          }
        },
        {
          "in": "HELLOWORLD",
          "param": "direction=cw, flow=outward",
          "out": "OLLWHEORLD",
          "desc": "Clockwise inside-out reversed spiral path.",
          "run": {
            "dir": "encode",
            "params": {
              "direction": "cw",
              "flow": "outward"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Spiral cipher",
        "Spiral transposition",
        "Chiffre spirale",
        "Écriture spirale escargot",
        "Route spiral",
        "Clockwise counterclockwise spiral",
        "Inward outward spiral cipher",
        "Geometric transposition",
        "Square spiral matrix",
        "Snail cipher",
        "Spiral grid reader"
      ]
    }
  },
  "d4-strip-spaces": {
    "zh": {
      "tips": [
        "与 `txt-despace` 相比，本工具 `squash` 会把换行也压进单空格变成单行输出，而 `txt-despace` 的 `squeeze` 模式保留换行。",
        "`inline` 不会删除换行符，适合清理多行十六进制或矩阵每行内部的空格对齐。",
        "JS 正则 `\\s` 会清除普通空格、制表符、不间断空格（`U+00A0`）及中文全角空格（`U+3000`），但**不会**清除零宽隐写字符（`U+200B`/`U+200C`，属格式控制符而非空白符）。"
      ],
      "aka": [
        "删除空格",
        "去除空白字符",
        "压缩空白为单空格",
        "行内去空白",
        "清除多余空格",
        "去全角半角空格",
        "空白规范化",
        "Strip spaces",
        "Suppression des espaces",
        "Whitespace remover",
        "Remove all spaces"
      ]
    },
    "en": {
      "tips": [
        "`squash` collapses newlines into spaces producing a single line (use `txt-despace` `squeeze` to preserve line breaks).",
        "`inline` strips horizontal spacing within multiline hex/cipher blocks without merging lines.",
        "ECMAScript `\\s` removes standard spaces, tabs, NBSP (`U+00A0`), and ideographic spaces (`U+3000`), but does **not** remove zero-width characters (`U+200B`/`U+200C`, Unicode category `Cf`)."
      ],
      "aka": [
        "Strip spaces",
        "Suppression des espaces",
        "remove whitespace",
        "squash spaces",
        "inline whitespace strip",
        "delete spaces",
        "collapse whitespace",
        "trim all spaces",
        "whitespace cleaner",
        "despace text",
        "strip blanks"
      ]
    }
  },
  "d4-strip-zeros": {
    "zh": {
      "principle": "逐行裁剪首尾空白后匹配单数正则 `/^[-+]?\\d*\\.?\\d+$/`（非数值行原样透传）：保留可选正负号 `+`/`-`；若含小数点则仅对整数部分执行 `.replace(/^0+/, '') || '0'`（使 `.5` 规范化为 `0.5`）并原样保留小数部分与尾零；纯整数剥离前导零后若全为零则输出 `0`。",
      "tips": [
        "本工具**仅去除**前导零，不提供固定宽度补零（`zfill`）；若需批量补前导零请改用 `txt-zeropad`。",
        "与 `txt-zeropad` 的 strip 模式相比，本工具按行识别完整数值，能安全处理小数（如 `-007.50 → -7.50`、`.5 → 0.5`）且不截断小数尾零。",
        "同一行包含多个空格隔开的数字时不匹配单数正则，会原样保留；请每行放置一个数值。"
      ],
      "aka": [
        "去除前导零",
        "去掉开头零",
        "小数去前导零",
        "数字前导零清理",
        "规范化数字前缀",
        "剔除高位零",
        "数值去零",
        "Strip leading zeros",
        "Zéros initiaux",
        "Trim leading zeros",
        "Normalize decimal numbers"
      ]
    },
    "en": {
      "tips": [
        "Strips leading zeros only (does not add fixed-width `zfill` padding; use `txt-zeropad` for padding).",
        "Safely handles signed decimals (`-007.50 → -7.50`, `.5 → 0.5`) without touching fractional trailing zeros.",
        "Lines containing multiple space-separated numbers fail the single-number regex and pass through unchanged; enter one number per line."
      ],
      "aka": [
        "Strip leading zeros",
        "Zéros initiaux",
        "remove leading zeros",
        "trim zero prefix",
        "decimal zero strip",
        "unpad zeros",
        "normalize numbers",
        "delete initial zeros",
        "clean numeric zeros",
        "leading zero remover",
        "strip 0 prefix"
      ]
    }
  },
  "d4-syllables": {
    "zh": {
      "tips": [
        "**启发式局限**：本工具仅用单条 ASCII 正则切分，未内置语言学词典或 TeX（Franklin M. Liang, `1983`）断字模式库，遇到二合字母（`th`/`ch`/`sh`）、三辅音连缀（`str`）或法语哑音尾 `e` 时会与词典音节边界不同。",
        "正则仅匹配无重音 ASCII 字母 `[aeiouy]` 与 `[bcdfghjklmnpqrstvwxz]`，带重音元音（如 `é/è/à`）不会触发切分，且长度 $> 3$ 的单词统一转小写输出。"
      ],
      "aka": [
        "音节切分",
        "单词分音节",
        "英文音节划分",
        "连字符断字",
        "启发式分音节",
        "元音辅音断字",
        "音节分隔器",
        "Syllable separator",
        "Séparateur de syllabes",
        "Word hyphenator",
        "Syllabification heuristic"
      ]
    },
    "en": {
      "tips": [
        "**Heuristic limitation**: applies a single ASCII regex rather than a pronunciation dictionary or Franklin M. Liang's (`1983`) TeX hyphenation tables, so consonant digraphs (`th`/`ch`), clusters (`str`), and silent final `-e` split differently from dictionary syllabification.",
        "Accented vowels (`é`, `è`, `à`) are outside `[aeiouy]` and do not trigger splits; words longer than 3 letters are output in lowercase."
      ],
      "aka": [
        "Syllable separator",
        "Séparateur de syllabes",
        "word hyphenator",
        "heuristic syllabification",
        "syllable split",
        "syllable divider",
        "hyphenation tool",
        "vowel consonant splitter",
        "word syllable breaks",
        "approximate hyphenator",
        "syllable segmentation"
      ]
    }
  },
  "d4-syllogism": {
    "zh": {
      "what": "**亚里士多德三段论有效性判定（Categorical Syllogism）**：基于亚里士多德《*前分析篇*》（*Prior Analytics*，约公元前 `350` 年）与中世纪逻辑助记式（如 `Barbara`、`Celarent`，William of Sherwood，约 `1250` 年），识别三行直言命题的 `A/E/I/O` 类型、中项 `M` 与第 `1..4` 格，核对全部 24 个传统有效式。",
      "usage": "无参数。输入恰好三行单单词词项的直言命题（大前提、小前提、结论；支持英语 `All/Every/No/Some ... are [not] ...`、法语 `Tous/Toutes/Aucun/Aucune/Certains/Certaines ... sont/est ...` 与地道否定 `ne sont/est pas`，以及 `Therefore`/`So,`/`Donc`/`结论：` 结论引导词）。\n\n```text\nAll metals are conductors\nSome rocks are metals\nSo, some rocks are conductors\n-> 格: 1 / 式: AII-1 / 中项: metals / 有效性: 有效\n```",
      "tips": [
        "24 个有效式包含 15 个现代布尔逻辑无条件有效式，以及 9 个依赖词项非空（存在预设）的传统亚里士多德弱化有效式（如 `AAI-1`、`EAO-1`）。",
        "行首引导词按词边界剥离（支持 `Therefore`/`Donc`/`So`/`Thus` 及中文 `结论：`），完整支持英语特称命题 `Some S are [not] P` 与法语 `Certains/Certaines S ne sont/est pas P`。",
        "词项仅支持单单词 `\\w+`（忽略大小写与重音，法语无需加定冠词 `les`），请确保中项、小项、大项拼写完全一致。"
      ],
      "aka": [
        "三段论校验",
        "直言三段论",
        "亚里士多德三段论",
        "逻辑格与式",
        "24 个有效三段论",
        "AEIO 命题推理",
        "形式逻辑有效性检验",
        "Syllogism validator",
        "Syllogisme",
        "Aristotelian logic",
        "Barbara AAA-1"
      ]
    },
    "en": {
      "what": "**Categorical Syllogism Validator**: grounded in **Aristotle's** *Prior Analytics* (c. `350 BCE`) and medieval mnemonic moods (*Barbara, Celarent...*, William of Sherwood, c. `1250`), parsing three categorical lines into `A/E/I/O` types, middle term $M$, and Figure `1..4` to check validity against all 24 Aristotelian forms.",
      "usage": "No parameters. Enter three single-word-term categorical statements in English (`All/Every/No/Some ... are [not] ...`) or French (`Tous/Toutes/Aucun/Aucune/Certains/Certaines ... sont/est ...` and `ne sont/est pas`), with optional connectors such as `Therefore`, `So,`, or `Donc`.\n\n```text\nAll metals are conductors\nSome rocks are metals\nSo, some rocks are conductors\n-> Figure 1, AII-1, valid\n```",
      "tips": [
        "Checks all 24 classically valid Aristotelian forms (15 unconditionally valid under modern Boolean logic plus 9 subaltern/existential-import forms such as `AAI-1`).",
        "Leading conclusion connectors (`Therefore`, `Donc`, `So`, `Thus`, and Chinese `结论:`) are stripped on word boundaries, so English `Some S are [not] P` and idiomatic French `Certains/Certaines S ne sont/est pas P` parse directly.",
        "Terms must be single `\\w+` words (case- and accent-insensitive; omit French articles like `les`) with identical spelling across premises and conclusion."
      ],
      "aka": [
        "syllogism validator",
        "categorical syllogism",
        "Syllogisme",
        "Barbara AAA-1",
        "mood and figure",
        "Aristotelian logic",
        "syllogistic validity",
        "24 valid syllogisms",
        "AEIO categorical logic",
        "Prior Analytics logic",
        "deductive syllogism checker"
      ]
    }
  },
  "d4-tarot": {
    "zh": {
      "what": "**塔罗牌序号对照（Tarot Cards）**：塔罗牌起源于 15 世纪意大利北部（*tarocchi*），后定型为 78 张牌结构（22 张大阿卡纳 + 56 张小阿卡纳）；本工具按 `1909` 年英国 **Rider–Waite–Smith（韦特）**体系将 `0..77` 序号与牌名互查。",
      "tips": [
        "**韦特体系 vs 附图马赛体系差异**：本计算器遵循 `1909` 年韦特（Rider–Waite–Smith）编号（**`0 = The Fool`**、**`8 = Strength`**、**`11 = Justice`**、`21 = The World`）；而下方附图为传统**马赛塔罗（Tarot de Marseille）**法文原表（**`8 = VIII La Justice`**、**`11 = XI La Force`**，愚者 `Excuse / Le Mat` 排在末位 `22`）。跨体系解密题请务必核对 0/22 与 8/11 互换！",
        "小阿卡纳（`22..77`）仅支持按数字正向查询，暂不支持输入英文牌名或法文牌名反查数字。"
      ],
      "examples": [
        {
          "in": "21",
          "out": "21 = The World",
          "desc": "大阿卡纳末张序号 `21` 对应世界牌。",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "The Fool",
          "out": "The Fool = 0",
          "desc": "英文大阿卡纳牌名反查韦特序号 `0`。",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "22",
          "out": "22 = Ace of Wands",
          "desc": "序号 `22` 起进入小阿卡纳（权杖首牌 Ace of Wands）。",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "塔罗牌编号",
        "78 张塔罗对照",
        "大阿卡纳查询",
        "小阿卡纳序号",
        "韦特塔罗编号",
        "马赛塔罗对照",
        "塔罗牌序号互查",
        "Tarot card index",
        "Cartes de tarot",
        "Major and Minor Arcana",
        "Rider-Waite tarot"
      ]
    },
    "en": {
      "what": "**Tarot Card Lookup (*Cartes de Tarot*)**: originating in 15th-century northern Italy (*tarocchi*) and standardized into 78 cards (22 Major + 56 Minor Arcana), this tool indexes `0..77` under the `1909` **Rider–Waite–Smith** ordering.",
      "tips": [
        "**Rider–Waite vs. Tarot de Marseille chart**: this calculator uses `1909` Rider–Waite–Smith numbering (**`0 = The Fool`**, **`8 = Strength`**, **`11 = Justice`**, `21 = The World`), whereas the attached French reference chart follows traditional **Tarot de Marseille** numbering (**`8 = VIII La Justice`**, **`11 = XI La Force`**, and `Excuse / Le Mat` placed at **`22`**). Always verify 0/22 and 8/11 swaps in tarot puzzles.",
        "Reverse name-to-index lookup works for English Major Arcana names (`0..21`) only; Minor Arcana (`22..77`) are numeric-lookup only."
      ],
      "examples": [
        {
          "in": "21",
          "out": "21 = The World",
          "desc": "Maps index 21 to The World.",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "The Fool",
          "out": "The Fool = 0",
          "desc": "Reverse-looks up Major Arcana English name to Rider–Waite index 0.",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "22",
          "out": "22 = Ace of Wands",
          "desc": "Index 22 starts the Minor Arcana with Ace of Wands.",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Tarot card lookup",
        "Major Arcana numbers",
        "Minor Arcana index",
        "Cartes de tarot",
        "78-card tarot index",
        "Rider-Waite numbering",
        "Tarot de Marseille reference",
        "Arcana converter",
        "Tarot 0 to 77",
        "Trumps and suits tarot",
        "Tarot cipher index"
      ]
    }
  },
  "d4-text-diff": {
    "zh": {
      "what": "**文本行级对比（Text Diff）**：按行比对两段文本的差异，以类似 Unix `diff` 的增删行标记输出变动。经典行级差分算法源自 **Douglas McIlroy** 与 **James W. Hunt** 于 `1974–1976` 年为 Unix 设计的最长公共子序列（LCS）`diff` 工具，后续亦由 **Eugene W. Myers**（`1986`）发展出 $O(ND)$ 最短编辑脚本算法。",
      "tips": [
        "分隔行必须是独占一行的 `---`（首尾允许少量空格）；仅第一处独立 `---` 用作左右两段文本的分界，若正文含多行 `---`，后续行会归入第二段。",
        "本工具固定执行区分大小写的逐行 LCS 差分，不提供词级、字符级对比或忽略空白/大小写开关；对比单行长串时请先按字符或词断行。",
        "两段行数之积超过上限会触发保护；对比超长日志时可先按段落或时间戳切片。"
      ],
      "aka": [
        "文本对比",
        "文本行级对比",
        "行级差分",
        "文件差异对比",
        "最长公共子序列差分",
        "统一差分",
        "Text Diff",
        "Line Diff",
        "Unified Diff",
        "LCS Diff",
        "Différences de Texte",
        "Unix diff"
      ]
    },
    "en": {
      "what": "**Line-by-Line Text Diff**: Compares two text blocks line by line and marks unchanged, deleted, and inserted lines in unified-diff style. Line-oriented diffing stems from **Douglas McIlroy** and **James W. Hunt**'s `1974–1976` Unix `diff` algorithm based on Longest Common Subsequence (LCS), later generalized by **Eugene W. Myers** (`1986`) with the $O(ND)$ shortest-edit-script algorithm.",
      "tips": [
        "The separator must be `---` on its own line (optional surrounding spaces); only the first standalone `---` splits text A and text B, while any later `---` stays inside text B.",
        "This operator performs case-sensitive line-level LCS diff only (no word-level, character-level, or ignore-whitespace modes); split single-line strings onto separate lines first for finer diffs.",
        "Input sizes are guarded against quadratic DP blow-up; slice very long logs into sections before diffing."
      ],
      "aka": [
        "Text Diff",
        "Line Diff",
        "Line-by-Line Diff",
        "Unified Diff",
        "LCS Diff",
        "Longest Common Subsequence Diff",
        "Text Comparison",
        "File Difference",
        "Patch Diff",
        "Unix diff",
        "Hunt-McIlroy Diff",
        "Différences de Texte"
      ]
    }
  },
  "d4-text-split": {
    "zh": {
      "what": "**文本分割 / 分组（Text Split）**：按指定字面分隔符拆分文本，或在留空分隔符时按固定宽度 $w$ 切成每行一块。定宽分组（尤其是每 `5` 字母一组）源自 19 世纪电报计费与军用密码电文的规范化排版，用于掩盖原始词长边界。",
      "tips": [
        "参数 `sep` 按纯字面字符串匹配（非正则表达式）；当 `sep` 留空时才启用按宽度 `width`（默认 `5`）切块。",
        "切块按 JavaScript UTF-16 码元索引执行，处理四字节代理对字符（如部分 Emoji）时可能从中间截断。",
        "本工具不支持“切成恰好 $K$ 等份”或“按词边界不截断单词”模式；若需按整词折行请先用空格切分再重组。"
      ],
      "aka": [
        "文本分割",
        "文本分组",
        "定宽切分",
        "五字母分组",
        "分隔符切分",
        "按长度切片",
        "Text Split",
        "Chunk Text",
        "Fixed-Width Split",
        "Split by Delimiter",
        "Découpage de Texte",
        "Cipher Block Grouping"
      ]
    },
    "en": {
      "what": "**Text Split / Fixed-Width Grouping**: Splits text by a literal delimiter or, when the delimiter is empty, slices it into fixed-width blocks of length $w$. Fixed-width grouping (especially 5-letter blocks) originates from 19th-century telegraphic conventions and military cipher transmissions used to conceal word boundaries.",
      "tips": [
        "`sep` is matched literally (not as a regular expression); fixed-width chunking by `width` (default `5`) activates only when `sep` is empty.",
        "Fixed-width slicing operates on JavaScript UTF-16 code units, so astral surrogate-pair characters (such as some emojis) can be split mid-pair.",
        "Modes such as splitting into exactly $K$ equal parts or keeping whole words intact are not included here."
      ],
      "aka": [
        "Text Split",
        "Chunk Text",
        "Fixed-Width Split",
        "Split by Delimiter",
        "Text Partition",
        "Block Grouping",
        "Five-Letter Grouping",
        "String Slicer",
        "Token Splitter",
        "Character Chunking",
        "Découpage de Texte",
        "Wrap Text"
      ]
    }
  },
  "d4-transposition-key": {
    "zh": {
      "what": "**换位密钥排位（Transposition Key）**：将字母关键词按字母表顺序（同字母从左到右稳定排序）转化为数字排位与列读取顺序。这种由易记单词导出列置换的方法是 19 至 20 世纪军用列换位密码（如 ADFGVX、Ubchi 与双列换位）的通用密钥编排规范。",
      "tips": [
        "输出同时给出 `排位`（1 起，每个关键词位置在字母序中的排名）与 `读取顺序`（0 起列索引，对应排位第 1、2、… 列的原始位置）；部分手工教程会用 1 起表示读取顺序，对照时请留意偏移 1。",
        "仅保留 ASCII 字母 `A`–`Z` 且不区分大小写，数字、空格与重音字母会被直接过滤。",
        "本工具仅作正向转换（关键词 → 置换），不含由数字置换反查英文/法文字典候选词的逆向检索功能。"
      ],
      "aka": [
        "换位密钥",
        "换位密钥排位",
        "列换位置换",
        "关键词数字序",
        "字母序排位",
        "柱状换位密钥",
        "Transposition Key",
        "Columnar Key Order",
        "Keyword Permutation",
        "Numerical Key",
        "Clé de Transposition",
        "Rank Key"
      ]
    },
    "en": {
      "what": "**Transposition Key Ranking**: Converts an alphabetic keyword into its alphabetical rank sequence and column read order (with left-to-right stable tie-breaking for repeated letters). Deriving column permutations from memorable keywords is the standard key-scheduling convention of 19th–20th-century military columnar transposition ciphers (including ADFGVX and Ubchi).",
      "tips": [
        "Output reports both 1-based `rank` (each keyword position's alphabetical order) and 0-based `read order` (original column indices read in ascending rank); manual guides often display 1-based read order, so watch for the off-by-one offset.",
        "Only ASCII letters `A`–`Z` are retained (case-insensitive); digits, spaces, and accented characters are stripped.",
        "Forward conversion only (keyword to permutation): dictionary lookup from a numeric key back to candidate words is not included."
      ],
      "aka": [
        "Transposition Key",
        "Columnar Key Order",
        "Keyword Permutation",
        "Numerical Key",
        "Alphabetical Rank Key",
        "Column Read Order",
        "Key Ranking",
        "Transposition Permutation",
        "Columnar Transposition Key",
        "Clé de Transposition",
        "Keyword to Numbers",
        "Lexicographic Key"
      ]
    }
  },
  "d4-typo-gen": {
    "zh": {
      "what": "**键盘错别字生成器（Typo Generator）**：模拟人类打字时的常见误触，按 **QWERTY** 或法语 **AZERTY** 键盘邻键拓扑生成替换错字，并支持缺漏、相邻互换、重复敲击及组合生成。**Frederick J. Damerau** 于 `1964` 年指出，单字符替换、删除、插入与相邻字符转置占据约 `80%` 的人工录入错误；该模型广泛用于拼写纠错、域名抢注（Typosquatting）检测与模糊词表扩展。",
      "principle": "工具内置 `qwerty`（美式标准键盘）与 `azerty`（法语键盘）的邻接表 $N(c)$，以及五种 `mode` 模式：\n\n- `replaced`：逐位把小写字母替换为物理邻键之一；\n- `missing`：逐位删除一个字符（模拟漏敲）；\n- `swapped`：交换任意相邻两个不同字符（模拟顺手颠倒）；\n- `repeated`：重复某一位字符（模拟长按或双击）；\n- `all`：合并上述四类编辑并去重输出。\n\n全量输入会先规整为小写，结果经 `Set` 去重后每行输出一个变体。",
      "usage": "单向执行，支持两个下拉参数：`keyboard`（`qwerty` 默认 / `azerty`）与 `mode`（`replaced` 默认 / `missing` / `swapped` / `repeated` / `all`）。输入任意单词（如 `hi` 或 `cat`），即逐行输出对应编辑距离为 `1` 的误触候选词。",
      "tips": [
        "邻接表仅覆盖 26 个英文字母在 QWERTY 与 AZERTY 布局上的物理邻键，数字与标点不会触发 `replaced` 替换。",
        "已支持缺漏、换位、重复与全量合并模式，但尚未实现“在原字符旁多敲入一个邻键（插入型错误）”及 Unicode 形近字（Homoglyph）变体。",
        "对长词选择 `all` 模式会产生 $O(n)$ 量级结果（每字符最多十余条），适合在生成域名巡检或弱口令字典前先控长。"
      ],
      "examples": [
        {
          "in": "hi",
          "out": "gi\nyi\nji\nni\nhu\nho\nhk",
          "desc": "QWERTY 默认邻键替换（mode=replaced）",
          "run": {
            "dir": "run",
            "params": {
              "keyboard": "qwerty",
              "mode": "replaced"
            }
          }
        },
        {
          "in": "cat",
          "out": "act\ncta",
          "desc": "AZERTY 布局下相邻字符换位（mode=swapped）",
          "run": {
            "dir": "run",
            "params": {
              "keyboard": "azerty",
              "mode": "swapped"
            }
          }
        }
      ],
      "aka": [
        "键盘错别字生成器",
        "拼写错误生成",
        "邻键误触生成",
        "域名抢注变体",
        "打字错字生成",
        "QWERTY 错字",
        "AZERTY 错字",
        "Typo Generator",
        "Typosquatting Generator",
        "Keyboard Fat-Finger",
        "Damerau Edit Variants",
        "Générateur de Fautes de Frappe"
      ]
    },
    "en": {
      "what": "**Keyboard Typo Generator**: Generates plausible human typing errors using **QWERTY** or French **AZERTY** physical key adjacency as well as single-character omission, adjacent transposition, and key repetition. **Frederick J. Damerau** (`1964`) showed that single substitution, deletion, insertion, and adjacent transposition account for roughly `80%` of human typing mistakes; this model underpins spell-checkers, typosquatting audits, and fuzzy wordlist expansion.",
      "principle": "The operator embeds physical neighbor tables $N(c)$ for both `qwerty` (US layout) and `azerty` (French layout) together with five `mode` options:\n\n- `replaced`: substitutes each letter with one of its adjacent keys;\n- `missing`: deletes one character at a time (omission);\n- `swapped`: transposes each pair of distinct adjacent characters;\n- `repeated`: duplicates one character at a time (double tap);\n- `all`: unions all four edit classes and deduplicates.\n\nInput is lowercased first and unique variants are emitted one per line.",
      "usage": "One-way generator with two select parameters: `keyboard` (`qwerty` default / `azerty`) and `mode` (`replaced` default / `missing` / `swapped` / `repeated` / `all`). Enter a word (e.g., `hi` or `cat`) to emit deduplicated distance-1 typo candidates one per line.",
      "tips": [
        "Neighbor maps cover the 26 Latin letters on QWERTY and AZERTY layouts only; digits and punctuation are skipped by `replaced`.",
        "Omission, transposition, repetition, and combined `all` modes are supported, whereas extra adjacent-key insertion and Unicode homoglyph substitution are not implemented.",
        "Running `all` on long strings emits $O(n)$ candidates; filter or bound input length when building typosquatting or audit wordlists."
      ],
      "examples": [
        {
          "in": "hi",
          "out": "gi\nyi\nji\nni\nhu\nho\nhk",
          "desc": "QWERTY adjacent-key substitution (mode=replaced)",
          "run": {
            "dir": "run",
            "params": {
              "keyboard": "qwerty",
              "mode": "replaced"
            }
          }
        },
        {
          "in": "cat",
          "out": "act\ncta",
          "desc": "Adjacent character transposition on AZERTY (mode=swapped)",
          "run": {
            "dir": "run",
            "params": {
              "keyboard": "azerty",
              "mode": "swapped"
            }
          }
        }
      ],
      "aka": [
        "Typo Generator",
        "Keyboard Typo Generator",
        "Fat-Finger Generator",
        "Typosquatting Generator",
        "QWERTY Typo",
        "AZERTY Typo",
        "Misspelling Generator",
        "Adjacent Key Errors",
        "Damerau-Levenshtein Variants",
        "Fuzzy Word Variants",
        "Typing Mistake Generator",
        "Générateur de Fautes de Frappe"
      ]
    }
  },
  "d4-ubchi": {
    "zh": {
      "what": "**Ubchi（Übchi）双列换位密码**：第一次世界大战初期（`1914` 年）德意志帝国陆军在西线使用的野战密码，源自法国军方早前研究过的双列换位体制，因复用同一关键词执行两次不规则列换位而得名。`1914` 年秋被法国密码局（Bureau du Chiffre，含 Georges Painvin 等破译专家）利用多份同密钥电文（同深度攻击）攻破；同年 `11` 月巴黎《晨报》（*Le Matin*）不慎泄露破译消息后，德军随即将其停用。",
      "tips": [
        "历史版 Übchi 在第一轮换位结束后会于末尾追加若干无意义空字符（null letters，数量通常等于口令词数），再执行第二轮换位；本工具省略空字符以保持严格可逆，若对接历史密文需先剔除或补齐空字符。",
        "本工具保留明文中的空格与大小写参与网格排布；若题目密文仅含大写字母无空格，请在加密前先去除空白字符。",
        "当两份密文长度相同且共用密钥时，双列换位仍易遭同深度多重重排攻击（multiple anagramming）；采用两把不同且互素的密钥可显著提高强度。"
      ],
      "aka": [
        "Ubchi 密码",
        "Übchi 双换位",
        "乌布奇密码",
        "一战德军双换位",
        "同密钥双列换位",
        "双列换位密码",
        "Ubchi Cipher",
        "Übchi Cipher",
        "Double Columnar Transposition",
        "WWI German Transposition",
        "Chiffre Ubchi",
        "Chiffre Übchi"
      ]
    },
    "en": {
      "what": "**Ubchi (Übchi) Double Columnar Transposition**: A World War I field cipher adopted by the Imperial German Army in `1914` (derived from an earlier French military double-transposition design) that applies irregular columnar transposition twice with the same keyword. In autumn `1914`, France's *Bureau du Chiffre* (including Georges Painvin) broke Ubchi via multiple-anagramming on messages sharing a key; after the Paris newspaper *Le Matin* leaked the breakthrough in November `1914`, Germany promptly retired the cipher.",
      "tips": [
        "Historical German Übchi appended dummy null letters (typically equal to the number of words in the keyphrase) between the two transpositions; this implementation omits nulls for exact reversibility, so adjust trailing nulls when interoperating with historical examples.",
        "Spaces and original casing are kept inside the transposition grid; strip spaces beforehand if matching pure A–Z ciphertexts.",
        "Reusing one key across messages of equal length exposes Ubchi to multiple-anagramming attacks; two distinct, coprime-length keywords are substantially stronger."
      ],
      "aka": [
        "Ubchi",
        "Übchi",
        "Ubchi Cipher",
        "Übchi Cipher",
        "Double Columnar Transposition",
        "Same-Key Double Transposition",
        "WWI German Field Cipher",
        "German Double Transposition",
        "Chiffre Ubchi",
        "Chiffre Übchi",
        "Two-Pass Columnar Cipher",
        "Columnar Transposition Twice"
      ]
    }
  },
  "d4-upside-down": {
    "zh": {
      "what": "**倒立文字（Upside-Down Text）**：借用 Unicode 中国际音标扩展区（IPA Extensions，`U+0250`–`U+02AF`，自 `Unicode 1.0` 起收录）、拉丁扩展区及西班牙语倒置标点（`¡`、`¿`）的形似字符，将文本旋转 `180°` 倒写呈现，常见于趣味社媒文案、CTF 视觉伪装与字符混淆。",
      "tips": [
        "编码端会自动将大写字母折为小写并强制反转字符顺序；不含“保持原序不翻转”开关，也不使用独立的大写倒置符号（如 `∀`、`Ǝ`、`Ⅎ`）。",
        "字符 `b`/`q`、`d`/`p`、`n`/`u`、`6`/`9` 在倒置映射中互为镜像，而 `o`/`s`/`x`/`z`/`0`/`8` 为自反字符，解码结果一律还原为小写。",
        "部分系统字体缺少少数倒置符号（如 `ʎ`、`ɯ`、`ɹ`），可能回退显示为豆腐块，复制原文本即可正常解码。"
      ],
      "aka": [
        "倒立文字",
        "翻转文字",
        "上下颠倒文本",
        "180度旋转文字",
        "倒写字体",
        "Unicode 倒置字符",
        "Upside-Down Text",
        "Flip Text",
        "Inverted Text",
        "Turned Text",
        "Écriture à l'Envers",
        "Texte Retourné"
      ]
    },
    "en": {
      "what": "**Upside-Down Text**: Simulates `180°`-rotated Latin text by substituting glyphs borrowed from Unicode IPA Extensions (`U+0250`–`U+02AF`, introduced in `Unicode 1.0`), Latin Extended blocks, and inverted Spanish punctuation (`¡`, `¿`), widely used in playful formatting and visual CTF obfuscation.",
      "tips": [
        "Encoding always folds uppercase letters to lowercase and reverses the character order; there is no non-reversed toggle or separate uppercase flipped-glyph table (`∀`, `Ǝ`, `Ⅎ`).",
        "Pairs `b`/`q`, `d`/`p`, `n`/`u`, `6`/`9` are mutual inverses while `o`/`s`/`x`/`z`/`0`/`8` are self-inverse; decoded letters are always lowercase.",
        "Some fonts lack rare turned IPA glyphs (`ʎ`, `ɯ`, `ɹ`) and render tofu boxes, though copying the raw Unicode string still decodes cleanly."
      ],
      "aka": [
        "Upside-Down Text",
        "Flip Text",
        "Inverted Text",
        "Turned Text",
        "180-Degree Rotated Text",
        "Unicode Flipped Text",
        "Backwards Upside Down",
        "Mirrored Upside-Down",
        "Turned IPA Text",
        "Écriture à l'Envers",
        "Texte Retourné",
        "Inverted Letters"
      ]
    }
  },
  "d4-uuid": {
    "zh": {
      "what": "**UUID / GUID 解析与生成（Universally Unique Identifier）**：用于分布式系统的 `128` 位全局唯一标识符（`8-4-4-4-12` 十六进制连字符格式）。该体系最早诞生于 `1980` 年代 Apollo 计算机公司的 NCS 与 OSF DCE 1.1，由 IETF **RFC 4122**（`2005` 年，同步对应 ISO/IEC 9834-8）标准化，并由 **RFC 9562**（`2024` 年）扩展纳入时间有序的 `v6`/`v7`/`v8` 版本。",
      "tips": [
        "解析模式（`parse`）可识别标准 36 字符（含连字符）或 32 字符紧凑十六进制 UUID，自动读取版本号、变体位，并对 `v1` 还原格里高利历 `1582-10-15` 起算的 100 纳秒时间戳。",
        "生成模式（`generate`）仅生成 RFC 4122 `v4` UUID（不含 `v1`/`v3` MD5/`v5` SHA-1/`v7` 生成），且底层使用普通伪随机数而非密码学安全随机源（CSPRNG），切勿直接用作安全令牌或会话密钥。",
        "在 CTF 流量与取证题中，若发现大量 `v1` UUID，可检查时钟序列与末尾 `48` 位 MAC 节点字段，常隐含发包时间线或伪造主机信息。"
      ],
      "aka": [
        "UUID 生成与解析",
        "全局唯一标识符",
        "GUID 解析",
        "RFC 4122 UUID",
        "RFC 9562 UUID",
        "UUIDv4 生成器",
        "UUIDv1 时间戳解析",
        "UUID",
        "GUID",
        "Universally Unique Identifier",
        "Globally Unique Identifier",
        "UUID Parser"
      ]
    },
    "en": {
      "what": "**UUID / GUID Parser & Generator (Universally Unique Identifier)**: `128`-bit globally unique identifiers rendered in canonical `8-4-4-4-12` hexadecimal format. Originating in Apollo Computer's `1980`s Network Computing System (NCS) and OSF DCE 1.1, UUIDs were standardized in IETF **RFC 4122** (`2005`, aligned with ISO/IEC 9834-8) and updated by **RFC 9562** (`2024`, adding time-ordered `v6`/`v7`/`v8`).",
      "tips": [
        "`parse` mode accepts both hyphenated (36-char) and compact (32-hex) UUIDs, extracting version, variant, and the `1582-10-15` Gregorian 100-ns timestamp for `v1`.",
        "`generate` mode produces RFC 4122 `v4` UUIDs only (no `v1`, `v3` MD5, `v5` SHA-1, or `v7` generation) using a standard PRNG rather than a CSPRNG—never use generated values as cryptographic secrets or session tokens.",
        "In forensics and CTF challenges, `v1` UUIDs expose both creation timestamps and a `48`-bit node/MAC field that can leak timeline or host clues."
      ],
      "aka": [
        "UUID",
        "GUID",
        "Universally Unique Identifier",
        "Globally Unique Identifier",
        "RFC 4122",
        "RFC 9562",
        "UUIDv4 Generator",
        "UUIDv1 Timestamp Decoder",
        "UUID Parser",
        "UUID Validator",
        "DCE UUID",
        "ISO/IEC 9834-8"
      ]
    }
  },
  "d4-vowel-consonant": {
    "zh": {
      "what": "**元音 / 辅音分类与二值编码（Vowels & Consonants）**：按拉丁字母音系将文本拆分为元音与辅音序列并统计元音占比，或直接将每个字母映射为 `0`/`1` 二进制比特流（用于元辅音二值隐写，类似将双字母编码思想用于字母类别）。支持切换半元音 `Y` 的归属，以兼顾英语与法语正字法差异。",
      "principle": "输入先经 Unicode NFD 规范化剥离重音符号并转为小写，仅处理 `a`–`z`：\n\n- 当 `yRole = vowel`（默认，贴合法语习惯）时，元音集 $V = \\{\\text{a},\\text{e},\\text{i},\\text{o},\\text{u},\\text{y}\\}$；当 `yRole = consonant` 时，$V = \\{\\text{a},\\text{e},\\text{i},\\text{o},\\text{u}\\}$。\n- `action = summary` 输出元音串、辅音串及元音占比 $|V|/(|V|+|C|)$；\n- `action = bin01` 将元音映射为 `0`、辅音映射为 `1`；`action = bin10` 则将元音映射为 `1`、辅音映射为 `0`（常接 5-bit Bacon 或 8-bit ASCII 解码）。",
      "usage": "单向执行，支持两个下拉参数：`yRole`（`vowel` 默认将 `Y` 视作元音 / `consonant` 视作辅音）与 `action`（`summary` 分类统计 / `bin01` 元音=0 辅音=1 / `bin10` 元音=1 辅音=0）。",
      "tips": [
        "法语常规将 `Y` 划为元音（`AEIOUY`），英语多数情况下将其视作辅音（但 `rhythm` 等词中作元音）；做二值隐写提取时务必尝试切换 `yRole` 与 `bin01`/`bin10`。",
        "带重音的拉丁字母（如 `é`、`ü`、`ç`）会先按 NFD 去除附加符号再归类；数字、标点与非拉丁字符一律跳过。",
        "本工具聚焦分类统计与二值比特流提取，不提供按 `CVCCV` 元辅音骨架模式搜索词典单词的功能。"
      ],
      "examples": [
        {
          "in": "rhythm",
          "out": "元音 (1): y\n辅音 (5): rhthm\n元音占比: 16.7%",
          "desc": "默认将 Y 视作元音（summary 模式）",
          "run": {
            "dir": "run",
            "params": {
              "yRole": "vowel",
              "action": "summary"
            }
          }
        },
        {
          "in": "rhythm",
          "out": "111111",
          "desc": "将 Y 视作辅音并转为元音=0/辅音=1 比特串",
          "run": {
            "dir": "run",
            "params": {
              "yRole": "consonant",
              "action": "bin01"
            }
          }
        }
      ],
      "aka": [
        "元音辅音统计",
        "元音辅音分类",
        "元辅音二值编码",
        "元音提取",
        "辅音提取",
        "元音占比",
        "Vowels and Consonants",
        "Vowel Consonant Binary",
        "CV Pattern",
        "Vowel Ratio",
        "Voyelles et Consonnes",
        "Semi-vowel Y Classifier"
      ]
    },
    "en": {
      "what": "**Vowels & Consonants Classifier / Binary Mapper**: Partitions Latin letters into vowels and consonants with vowel-ratio statistics, or converts each letter into a `0`/`1` bitstream for vowel/consonant binary steganography. Includes a toggle for treating the semi-vowel `Y` as either a vowel or a consonant to match English and French orthographic conventions.",
      "principle": "Input undergoes Unicode NFD accent stripping and lowercasing over `a`–`z`:\n\n- With `yRole = vowel` (default, French convention), $V = \\{\\text{a},\\text{e},\\text{i},\\text{o},\\text{u},\\text{y}\\}$; with `yRole = consonant`, $V = \\{\\text{a},\\text{e},\\text{i},\\text{o},\\text{u}\\}$.\n- `action = summary` lists extracted vowels, consonants, and the ratio $|V|/(|V|+|C|)$;\n- `action = bin01` maps vowel $\\to$ `0` and consonant $\\to$ `1`, while `action = bin10` maps vowel $\\to$ `1` and consonant $\\to$ `0` (ready to feed into 5-bit Bacon or 8-bit ASCII decoders).",
      "usage": "One-way analyzer with two select parameters: `yRole` (`vowel` default / `consonant`) and `action` (`summary` stats / `bin01` vowel=0, consonant=1 / `bin10` vowel=1, consonant=0).",
      "tips": [
        "French orthography classifies `Y` as a vowel (`AEIOUY`), whereas English often treats it as a consonant; test both `yRole` settings and both `bin01`/`bin10` polarities in steganography puzzles.",
        "Accented Latin letters (`é`, `ü`, `ç`) are stripped via Unicode NFD before classification; digits, punctuation, and non-Latin scripts are ignored.",
        "Dictionary search by vowel/consonant skeleton pattern (e.g., `CVCCV`) is not included in this operator."
      ],
      "examples": [
        {
          "in": "rhythm",
          "out": "元音 (1): y\n辅音 (5): rhthm\n元音占比: 16.7%",
          "desc": "Default Y-as-vowel summary mode",
          "run": {
            "dir": "run",
            "params": {
              "yRole": "vowel",
              "action": "summary"
            }
          }
        },
        {
          "in": "rhythm",
          "out": "111111",
          "desc": "Treat Y as consonant and output vowel=0 / consonant=1 bits",
          "run": {
            "dir": "run",
            "params": {
              "yRole": "consonant",
              "action": "bin01"
            }
          }
        }
      ],
      "aka": [
        "Vowels and Consonants",
        "Vowel Consonant Classifier",
        "Vowel Consonant Binary",
        "Vowel Ratio",
        "Vowel Extractor",
        "Consonant Extractor",
        "CV Bitstream",
        "Vowel-Consonant Steganography",
        "Semi-vowel Y Toggle",
        "Voyelles et Consonnes",
        "Letter Class Counter",
        "Latin Phonology Split"
      ]
    }
  },
  "d4-word-count": {
    "zh": {
      "what": "**词数 / 字符 / 字节统计（Word Count）**：一次性统计文本的字符数（含/不含空白）、UTF-8 字节数、词数、不重复词数、行数与句数。同类命令行计量范式源自 `1971` 年 Unix 第一版的 `wc` 工具，常用于写作字数核验、编码长度判断及密码题明文规模估算。",
      "tips": [
        "分词规则把连续的 Unicode 字母/数字及内部连字符/撇号（如 `don't`、`co-op`）视为一词；未加空格的连续中文句子会被视作单个词，中文统计请以“字符数（不含空白）”为准。",
        "UTF-8 字节数通过 `TextEncoder` 精确计算：ASCII 为 `1` 字节、常用汉字为 `3` 字节、部分 Emoji 为 `4` 字节。",
        "本工具输出汇总计数，不生成逐词词频排行榜，也不提供按词长过滤或检索特定目标词出现次数的选项。"
      ],
      "aka": [
        "词数统计",
        "字数统计",
        "字符计数",
        "字节数统计",
        "行数句数统计",
        "文本计数",
        "Word Count",
        "Character Count",
        "Byte Count",
        "Text Statistics",
        "Compteur de Mots",
        "Unix wc"
      ]
    },
    "en": {
      "what": "**Word, Character & Byte Counter**: Computes total characters, non-whitespace characters, UTF-8 byte length, word count, unique words, line count, and sentence count in one pass. This style of text measurement traces back to the original `1971` Unix `wc` utility and is useful for copy checks, encoding size audits, and cipher-length analysis.",
      "tips": [
        "Word tokenization groups contiguous Unicode letters/digits plus internal apostrophes or hyphens (`don't`, `co-op`); unspaced CJK text counts as a single run, so rely on non-whitespace character count for CJK prose.",
        "UTF-8 byte length is computed via `TextEncoder` (`1` byte for ASCII, `3` for typical CJK ideographs, `4` for astral emojis).",
        "Only aggregate counts are emitted—per-word frequency histograms, minimum-length filters, and specific-word search are not included."
      ],
      "aka": [
        "Word Count",
        "Word Counter",
        "Character Count",
        "UTF-8 Byte Counter",
        "Line Counter",
        "Sentence Counter",
        "Unique Word Count",
        "Text Statistics",
        "Text Metrics",
        "Unix wc",
        "Compteur de Mots",
        "Length Counter"
      ]
    }
  },
  "d4-zalgo": {
    "zh": {
      "what": "**Zalgo 故障文字（Zalgo Text）**：在每个基础字符后大量叠加 Unicode 组合附加符号区块（Combining Diacritical Marks，`U+0300`–`U+036F`）的上、中、下三向标音符，使文字在排版时向上下溢出呈现“扭曲/渗血”效果。“Zalgo”迷因由 **Dave Kelly（网名 Shmorky）** 于 `2004` 年在 Something Awful 论坛创作，`2009` 年起借由 Unicode 组合符号生成器风靡网络。",
      "tips": [
        "为保证同输入输出可复现，本工具采用确定性索引循环挑选上/中/下三组组合符号，而非每次随机抽样，且暂不提供单独开关上/中/下方向。",
        "解码通过移除 `U+0300`–`U+036F` 区间内的所有组合附加符号还原正文；若原文本采用 NFD 分解形式保存法语/德语重音（如 `e + U+0301`），这些重音也会被一并清除。",
        "高强度 Zalgo 会导致部分终端、PDF 渲染器或网页布局性能下降甚至截断，请将 `intensity` 控制在 `1`–`15` 以内。"
      ],
      "aka": [
        "Zalgo 故障文字",
        "Zalgo 文本",
        "鬼畜字符",
        "乱码叠加文字",
        "组合附加符号堆叠",
        "渗血字体",
        "Zalgo Text",
        "Glitch Text",
        "Cursed Text",
        "Combining Diacritics Stack",
        "Texte Zalgo",
        "Corrupted Text"
      ]
    },
    "en": {
      "what": "**Zalgo Glitch Text**: Stacks Unicode Combining Diacritical Marks (`U+0300`–`U+036F`) above, across, and below each base character so glyphs visually bleed vertically across lines. The Zalgo creepypasta meme originated with **Dave Kelly (Shmorky)** on the Something Awful forums in `2004`, with Unicode Zalgo text generators gaining widespread popularity in `2009`.",
      "tips": [
        "For reproducibility, this encoder deterministically cycles through fixed upper, middle, and lower combining-mark pools rather than sampling randomly, and does not provide separate up/mid/down checkboxes.",
        "Decoding strips every code point in `U+0300`–`U+036F`; if the underlying text stored accented letters in decomposed NFD form (e.g., `e + U+0301`), those accents will be stripped as well.",
        "High combining-mark densities can degrade text-shaping performance or clip in strict line-height containers (`intensity` is capped at `1`–`15`)."
      ],
      "aka": [
        "Zalgo Text",
        "Glitch Text",
        "Cursed Text",
        "Creepy Text",
        "Corrupted Text",
        "Combining Diacritics",
        "Unicode Mark Stack",
        "Zalgo Generator",
        "Zalgo Cleaner",
        "Texte Zalgo",
        "Diacritic Stripper",
        "He Comes Text"
      ]
    }
  },
  "d4-zbase32": {
    "zh": {
      "what": "**Z-Base-32 编码（Human-Oriented Base32）**：由密码学家 **Zooko Wilcox-O'Hearn** 于 `2002` 年为分布式存储系统 Mnet / MojoNation 设计（后用于 Tahoe-LAFS 与 ZRTP 协议）的人性化 32 进制编码。它剔除了易与数字或手写体混淆的 `0`、`l`、`v`、`2`，并按人类读写容错率重排字母表为 `ybndrfg8ejkmcpqxot1uwisza345h769`。",
      "tips": [
        "字母表顺序与 RFC 4648 Base32（`A`–`Z`, `2`–`7`）及 Crockford Base32 均不兼容；若串中出现 `0`、`l`、`v`、`2` 则绝非标准 z-base-32。",
        "标准 z-base-32 不使用 `=` 填充符；解码端会自动忽略空白、大小写以及误加的尾部 `=`。",
        "本工具固定按整字节 UTF-8 文本编解码，不提供十六进制/二进制字节视图，也不支持原始规范中非 8 比特整数倍的任意比特长度截断。"
      ],
      "aka": [
        "Z-Base-32 编码",
        "zbase32",
        "人性化 Base32",
        "Zooko Base32",
        "Tahoe-LAFS Base32",
        "无填充 32 进制",
        "z-base-32",
        "Human-Oriented Base32",
        "Zooko's Base32",
        "ZRTP Base32",
        "Encodage Z-Base-32",
        "Base32 Zooko"
      ]
    },
    "en": {
      "what": "**Z-Base-32 (Human-Oriented Base32)**: A human-friendly 32-symbol encoding designed by **Zooko Wilcox-O'Hearn** in `2002` for Mnet/MojoNation and later adopted in Tahoe-LAFS and ZRTP. It omits visually/acoustically confusing characters (`0`, `l`, `v`, `2`) and orders its alphabet `ybndrfg8ejkmcpqxot1uwisza345h769` to favor easily read symbols.",
      "tips": [
        "Incompatible with RFC 4648 Base32 (`A`–`Z`, `2`–`7`) and Crockford Base32; any string containing `0`, `l`, `v`, or `2` is not valid z-base-32.",
        "Canonical z-base-32 omits `=` padding; the decoder ignores whitespace, case, and any stray trailing `=`.",
        "Operates on byte-aligned UTF-8 text only (no raw hex/binary byte view and no arbitrary non-byte-multiple bit-length framing)."
      ],
      "aka": [
        "z-base-32",
        "Z-Base-32",
        "zbase32",
        "Human-Oriented Base32",
        "Zooko Base32",
        "Zooko's Base32",
        "Tahoe-LAFS Base32",
        "Mnet Base32",
        "ZRTP Base32",
        "Unpadded Base32",
        "Encodage Z-Base-32",
        "Base32 Variant"
      ]
    }
  },
  "d4-zwsp": {
    "zh": {
      "what": "**零宽字符隐写（Zero-Width Characters Steganography）**：利用 `Unicode 1.1`（`1993` 年）为南亚/阿拉伯文字排版与断行定义的不可见格式控制符（如零宽空格 `U+200B` ZWSP 与零宽不连字 `U+200C` ZWNJ），将秘密比特流嵌入普通明文之中，实现肉眼无痕的文本水印与 CTF 隐写。",
      "tips": [
        "本工具固定采用双符号二进制方案：`U+200B`=`0`、`U+200C`=`1`，每 8 位还原 1 个 UTF-8 字节；若题目同时使用了 `U+200D`（ZWJ）、`U+FEFF`（BOM）或 `U+2060` 构成三/四进制或分隔符隐写，需先按原始码点检视再映射。",
        "解码端会自动跳过除 `U+200B` 与 `U+200C` 外的一切可见载体字符，因此可直接粘贴整段含水印文本；但部分网页表单或聊天软件会自动清洗零宽字符。",
        "如怀疑文本藏有其他不可见控制符（含双向控制符、变体选择符），建议先转成十六进制或 Unicode 码点转义序列逐一排查。"
      ],
      "aka": [
        "零宽字符隐写",
        "零宽隐写",
        "零宽空格隐写",
        "不可见字符水印",
        "ZWSP 隐写",
        "ZWNJ 编码",
        "Zero-Width Steganography",
        "ZWSP Stego",
        "Unicode Invisible Watermark",
        "Zero-Width Space",
        "Caractères Zero-Width",
        "U+200B U+200C"
      ]
    },
    "en": {
      "what": "**Zero-Width Characters Steganography**: Hides secret bitstreams inside ordinary text using invisible formatting control characters introduced in `Unicode 1.1` (`1993`) for script shaping and line breaking—specifically Zero-Width Space (`U+200B`, ZWSP) and Zero-Width Non-Joiner (`U+200C`, ZWNJ)—widely used in text fingerprinting and CTF steganography.",
      "tips": [
        "This codec strictly uses a 2-symbol binary scheme (`U+200B`=`0`, `U+200C`=`1`, 8 bits per UTF-8 byte); puzzles using `U+200D` (ZWJ), `U+FEFF` (BOM), or `U+2060` in ternary/quaternary or delimiter-based schemes require inspecting raw code points first.",
        "Decoding ignores all characters other than `U+200B` and `U+200C`, so full cover paragraphs can be pasted directly; beware that some chat apps and web forms strip zero-width characters on paste.",
        "When suspecting other invisible controls (bidi overrides or variation selectors), inspect the text as hex or Unicode escape sequences first."
      ],
      "aka": [
        "Zero-Width Steganography",
        "Zero-Width Characters",
        "ZWSP Stego",
        "ZWSP ZWNJ Codec",
        "Invisible Text Watermark",
        "Unicode Zero-Width",
        "Zero-Width Space",
        "Zero-Width Non-Joiner",
        "Steganographic Whitespace",
        "Hidden Unicode Bits",
        "Caractères Zero-Width",
        "Invisible Character Encoding"
      ]
    }
  },
  "e1-antipodal": {
    "zh": {
      "what": "**对跖点坐标（Antipodal Coordinates）**：计算地球球面上与给定经纬度直径相对的另一端坐标（穿过地心的直线与球面的另一交点）。“对跖点”（Antipodes）源自古希腊语 *ἀντίποδες*（意为“足底相对者”），最早见于柏拉图《蒂迈欧篇》（约公元前 `360` 年）与亚里士多德对球形地球的论述。",
      "tips": [
        "仅接受十进制度（如 `48.8566, 2.3522`），不支持度分秒（DMS，如 `48°51'24\"N`）或带 `N/S/E/W` 字母后缀的输入，请先换算为带符号十进制度。",
        "球面与旋转椭球体（如 WGS-84）关于地心对称，因此纬度取反、经度加减 $180^\\circ$ 在几何上同样精确对应椭球面的对跖点（忽略局部海拔差异）。",
        "地球表面约 `71%` 为海洋，大多数陆地（除南美洲与东亚、新西兰与伊比利亚半岛等少数区域外）的对跖点均落于大洋之中。"
      ],
      "aka": [
        "对跖点",
        "对跖点坐标",
        "地球对面坐标",
        "地心对称点",
        "反向经纬度",
        "球面反点",
        "Antipodal Coordinates",
        "Antipodes",
        "Opposite Point on Earth",
        "Diametric Coordinates",
        "Coordonnées Antipodales",
        "Earth Antipode"
      ]
    },
    "en": {
      "what": "**Antipodal Coordinates**: Computes the diametrically opposite point on the Earth's sphere (the other intersection of the line through the Earth's center). The term *antipodes* comes from Ancient Greek *ἀντίποδες* (\"opposite feet\"), documented in Plato's *Timaeus* (c. `360` BCE) and Aristotle's discussions of a spherical Earth.",
      "tips": [
        "Accepts signed decimal degrees only (e.g., `48.8566, 2.3522`); DMS notation (`48°51'24\"N`) and `N/S/E/W` suffixes must be converted to decimal degrees first.",
        "Because both a sphere and a biaxial reference ellipsoid (such as WGS-84) are symmetric through the origin, negating latitude and shifting longitude by $180^\\circ$ yields the exact geometric antipode (ignoring terrain elevation).",
        "Roughly `71%` of Earth's surface is ocean, so most land points map to oceanic antipodes (notable land-to-land pairs include Spain–New Zealand and parts of China–Argentina)."
      ],
      "aka": [
        "Antipodal Coordinates",
        "Antipodes",
        "Antipode Calculator",
        "Opposite Side of Earth",
        "Diametrically Opposite Point",
        "Spherical Antipode",
        "Opposite Coordinates",
        "Earth Antipode",
        "Inverse Lat/Lon",
        "Coordonnées Antipodales",
        "Geodesic Antipode",
        "Point Antipodal"
      ]
    }
  },
  "e1-azimuth": {
    "zh": {
      "what": "**地理方位角（Azimuth / Forward Bearing）**：计算球面上从起点 $A$ 沿大圆弧出发指向终点 $B$ 时，与正北方向之间的顺时针夹角（`0°`–`360°`），并映射到 `16` 方位罗盘。英文 *azimuth* 源自中世纪阿拉伯语 *as-sumūt*（السُّمُوت，意为“方向/路径”），经由星盘天文测量（如 `1391` 年乔叟《星盘论》）传入欧洲并成为现代测绘与航海基准。",
      "usage": "单向计算，无额外参数。输入 `lat1, lon1, lat2, lon2`（逗号或分号分隔十进制度）；例如巴黎 `(48.8566, 2.3522)` 到伦敦 `(51.5074, -0.1278)` 输出正方位 `330.021°`（NNW）、简单反方位 `150.021°`。",
      "tips": [
        "输出中的“反方位角”按 $(\\theta + 180^\\circ) \\bmod 360^\\circ$ 计算，代表起点处的相反方向；若需要“站在 $B$ 点望向 $A$ 点的球面大圆出发方位”，请交换起终点重算（因经线收敛，长距离时二者相差数度）。",
        "仅支持十进制度数（不支持 DMS 度分秒），且基于标准球面模型而非 WGS-84 椭球大地线（Vincenty / Karney 算法）。",
        "与恒向线（Rhumb Line / 墨卡托等角航线）不同，大圆航线在行进过程中实时方位角会持续变化。"
      ],
      "aka": [
        "方位角",
        "地理方位角",
        "初始航向角",
        "大圆方位角",
        "真北方位角",
        "罗盘方位",
        "反方位角",
        "Azimuth",
        "Forward Bearing",
        "Initial Bearing",
        "True Bearing",
        "Calcul d'Azimut"
      ]
    },
    "en": {
      "what": "**Geographic Azimuth (Initial Bearing)**: Computes the clockwise angle (`0°`–`360°`) from true North to the initial great-circle tangent departing point $A$ toward point $B$, along with its `16`-wind compass direction. The word *azimuth* derives from Medieval Arabic *as-sumūt* (السُّمُوت, \"the directions\"), entering European astronomy and navigation via astrolabe treatises (including Chaucer's `1391` *Treatise on the Astrolabe*).",
      "usage": "One-way calculator with no extra parameters. Enter `lat1, lon1, lat2, lon2` in signed decimal degrees; Paris `(48.8566, 2.3522)` to London `(51.5074, -0.1278)` outputs initial bearing `330.021°` (NNW) and simple opposite bearing `150.021°`.",
      "tips": [
        "The printed opposite bearing is simply $(\\theta + 180^\\circ) \\bmod 360^\\circ$; for the true great-circle back-azimuth from $B$ toward $A$ (accounting for meridian convergence), swap the two coordinates and recompute.",
        "Accepts signed decimal degrees only (no DMS parser) and uses a spherical Earth model rather than WGS-84 ellipsoidal geodesics (Vincenty/Karney).",
        "Unlike a constant-bearing rhumb line (loxodrome), a great-circle path changes instantaneous bearing along its route."
      ],
      "aka": [
        "Azimuth",
        "Forward Bearing",
        "Initial Bearing",
        "True Bearing",
        "Compass Bearing",
        "Great-Circle Bearing",
        "Geographic Azimuth",
        "Azimuth Angle",
        "Heading Calculator",
        "Back Azimuth",
        "Calcul d'Azimut",
        "Spherical Bearing"
      ]
    }
  },
  "e1-cesar-progressif": {
    "zh": {
      "what": "**渐进凯撒密码（Progressive Caesar / Trithemius Cipher）**：每处理一个字母就按固定步长 $d$ 递增凯撒移位量的多表移位密码，是古典凯撒密码的线性推进推广。当初始偏移 $s_0=0$、步长 $d=1$ 时，即德国学者 **Johannes Trithemius** 于 `1508` 年撰写（`1518` 年刊行）的《多写术》（*Polygraphiae*）中提出的经典特里特米乌斯渐进密码。",
      "tips": [
        "本工具默认参数为 `start=1, step=1`（第 1 个字母即移位 `+1`）；若要复现经典 Trithemius 密码或以 `0` 起步的题面，请手动将 `start` 设为 `0`。",
        "步进计数器 $i$ 仅在遇到 ASCII 字母 `A`–`Z`/`a`–`z` 时递增，空格与标点原样保留且不消耗步数。",
        "当步长 `step` 与 `26` 互素时移位周期为 `26`（如 `step=1`）；若遇偶数步长则周期缩至 `13`，`step=13` 时仅在两个位移间交替。本工具暂不提供未知 $(s_0, d)$ 的自动穷举破解。"
      ],
      "aka": [
        "渐进凯撒密码",
        "递增移位密码",
        "特里特米乌斯密码",
        "步进凯撒",
        "变移位凯撒",
        "线性位移密码",
        "Progressive Caesar",
        "Trithemius Cipher",
        "Incremental Caesar",
        "Progressive Shift Cipher",
        "Chiffre César Progressif",
        "Ave Maria Cipher"
      ]
    },
    "en": {
      "what": "**Progressive Caesar Cipher**: A polyalphabetic shift cipher whose Caesar shift increases by a constant step $d$ for each successive letter. The special case $s_0=0, d=1$ is the classical **Trithemius cipher**, published by German abbot **Johannes Trithemius** in *Polygraphiae* (written `1508`, printed `1518`), the earliest printed *tabula recta* progression.",
      "tips": [
        "Default parameters are `start=1, step=1` (shifting the very first letter by `+1`); set `start=0` to match the classical Trithemius convention or zero-start variants.",
        "The letter index $i$ increments on ASCII letters `A`–`Z`/`a`–`z` only; whitespace and punctuation are preserved without advancing the shift.",
        "Shift period is `26` whenever $\\gcd(d, 26)=1$, shrinking to `13` for even steps and `2` for $d=13$. Automatic brute-forcing of unknown $(s_0, d)$ pairs is not included."
      ],
      "aka": [
        "Progressive Caesar",
        "Progressive Caesar Cipher",
        "Trithemius Cipher",
        "Incremental Shift Cipher",
        "Running Shift Caesar",
        "Stepping Caesar",
        "Linear Shift Cipher",
        "Tabula Recta Progression",
        "Chiffre César Progressif",
        "César Progressif",
        "Progressive Shift",
        "Polygraphiae Cipher"
      ]
    }
  },
  "e1-compass-route": {
    "zh": {
      "what": "**罗盘路径计算（Compass Route）**：解析八方位（`N`/`S`/`E`/`W`/`NE`/`NW`/`SE`/`SW` 及法语西向 `O`/`NO`/`SO`）步进指令序列，推算二维坐标终点、欧氏直线距离、曼哈顿距离及相对正北的顺时针方位角。八风罗盘玫瑰（Compass Rose）源自 13–14 世纪地中海波特兰海图的航位推算体系，广泛见于定向寻宝（Geocaching）与网格解谜题。",
      "tips": [
        "斜向指令（`NE`/`NW`/`SE`/`SW`）采用棋盘王步整数格位移 $(\\pm 1, \\pm 1)$（单步欧氏长度为 $\\sqrt{2}$），而非单位圆向量 $(\\pm 1/\\sqrt{2}, \\pm 1/\\sqrt{2})$；若题面按实际米数斜走需自行乘以 $1/\\sqrt{2}$ 换算。",
        "同时支持“数字在前”（`3N 2E`）与“方向在前”（`N3 E2`）以及省略 `1` 的单步写法（`N E S W`），兼容法语西向字母 `O`（Ouest）。",
        "本工具输出数值终点与方位角，不直接绘制二维路径矢量图；若需验证图形轨迹（如隐藏字母），可逐段记录坐标并绘图。"
      ],
      "aka": [
        "罗盘路径",
        "罗盘方向推算",
        "八方位步进",
        "方位坐标追踪",
        "航位推算",
        "指南针路线",
        "Compass Route",
        "Compass Directions",
        "Dead Reckoning",
        "Cardinal Steps",
        "Directions Boussole",
        "8-Wind Path"
      ]
    },
    "en": {
      "what": "**Compass Route Calculator**: Evaluates sequences of 8-wind compass steps (`N`/`S`/`E`/`W`/`NE`/`NW`/`SE`/`SW`, plus French `O`/`NO`/`SO`) to compute the final `(x, y)` displacement, Euclidean distance, Manhattan distance, and clockwise azimuth from North. The 8-wind compass rose stems from 13th–14th-century Mediterranean portolan dead-reckoning charts and is a staple of geocaching and grid treasure-hunt puzzles.",
      "tips": [
        "Diagonal steps (`NE`/`NW`/`SE`/`SW`) move by integer lattice deltas $(\\pm 1, \\pm 1)$ (Euclidean length $\\sqrt{2}$) rather than unit vectors $(\\pm 1/\\sqrt{2}, \\pm 1/\\sqrt{2})$; scale diagonals by $1/\\sqrt{2}$ if modeling true physical paces.",
        "Accepts count-first (`3N 2E`), direction-first (`N3 E2`), implicit-1 (`N E S W`), and French West notation (`O`/`NO`/`SO`).",
        "Outputs numeric displacement and azimuth only (no SVG path drawing); plot intermediate coordinates if a puzzle hides letters in the traced trail."
      ],
      "aka": [
        "Compass Route",
        "Compass Directions",
        "Dead Reckoning",
        "8-Wind Path",
        "Cardinal Directions",
        "Grid Path Calculator",
        "Compass Rose Steps",
        "Bearing & Displacement",
        "Treasure Map Steps",
        "Directions Boussole",
        "Rose des Vents",
        "Navigation Path"
      ]
    }
  },
  "e1-dept-fr": {
    "zh": {
      "what": "**法国省份代码查询（INSEE Départements）**：按法国国家统计与经济研究所（INSEE）《官方地理代码》（COG）双向互查全部 `101` 个法国省（本土 `96` 省含科西嘉 `2A`/`2B`，海外省 `971`–`976`）及 `8` 个海外领地/集体（`975`、`977`–`989`，共 `109` 条）。法国省制由国民制宪议会于法国大革命期间（`1790` 年 `3` 月 `4` 日生效，最初 `83` 省）确立；科西嘉于 `1976` 年拆分为 `2A`/`2B`，马约特（`976`）于 `2011` 年升格为第 `101` 省。",
      "tips": [
        "查号时对 1–9 省支持自动补前导零（输入 `1` 与 `01` 均匹配 `Ain`），查名称时不区分重音符号与大小写（`rhone` 可匹配 `Rhône`）。",
        "科西嘉岛于 `1976` 年从旧 `20` 拆为 `2A`（南科西嘉）与 `2B`（上科西嘉）；法国本土邮编通常仍以 `20` 开头，但 INSEE 省号须用 `2A`/`2B`。",
        "本表为纯离线参考索引，仅包含现行 `109` 条代码与名称，不附带省会（Préfecture）、所属大区、人口面积或 `1968` 年大巴黎区划重组前的旧省名。"
      ],
      "aka": [
        "法国省份代码",
        "法国省号查询",
        "INSEE 省代码",
        "法国行政区划",
        "法国海外省代码",
        "科西嘉 2A 2B",
        "French Departments",
        "Départements Français",
        "INSEE COG",
        "France Region Code",
        "DOM-TOM Codes",
        "French License Plate Code"
      ]
    },
    "en": {
      "what": "**French Département Lookup (INSEE COG)**: Bidirectional lookup between INSEE codes and names across all `101` French départements (`96` metropolitan including Corsica `2A`/`2B`, plus `5` overseas `971`–`976`) and `8` overseas collectivities/territories (`975`, `977`–`989`; `109` entries total). Created by the National Constituent Assembly during the French Revolution (effective March `4`, `1790`, originally `83` départements), the list gained `2A`/`2B` in `1976` and Mayotte (`976`) in `2011`.",
      "tips": [
        "Single-digit codes are automatically zero-padded (`1` and `01` both match `Ain`), and name lookup is case- and accent-insensitive (`rhone` matches `Rhône`).",
        "Corsica was split from code `20` into `2A` (Corse-du-Sud) and `2B` (Haute-Corse) in `1976`; French postal codes still start with `20`, whereas INSEE département codes use `2A`/`2B`.",
        "Offline reference index covering the `109` current codes and names only (no prefectures, administrative regions, demographics, or pre-`1968` Île-de-France codes)."
      ],
      "aka": [
        "French Departments",
        "French Départements",
        "INSEE Department Code",
        "INSEE COG",
        "Départements Français",
        "France Administrative Codes",
        "Corsica 2A 2B",
        "DOM-TOM Codes",
        "French Postal Prefix",
        "Metropolitan France Codes",
        "France Department Lookup",
        "COG France"
      ]
    }
  },
  "e1-geo-calc": {
    "zh": {
      "what": "**地理坐标综合计算（Geographic Coordinates Calculator）**：在球面模型上一次输出两点间的大圆距离（公里与英里）、初始正方位角以及沿大圆弧精确平分的球面中点坐标。球面三角大圆导航与中点向量法继承自中世纪球面天文学与现代大地测量学，常用于航线估算与地理类谜题坐标联动。",
      "tips": [
        "默认采用地球平均球半径 $R=6371\\text{ km}$（可在参数 `R` 中自定义，例如月球 `1737.4` 或火星 `3389.5`）；与 WGS-84 旋转椭球精确大地线相比，最大相对误差约 `0.5%`。",
        "球面中点通过三维单位向量相加再归一化求得，高纬度航线的中点纬度会明显偏离简单的算术平均 $(\\varphi_1+\\varphi_2)/2$；若两点互为对跖点，向量和为零，中点不唯一。",
        "仅接受带符号十进制度输入，不包含度分秒（DMS）、UTM、MGRS 或法国 Lambert 投影坐标系互转。"
      ],
      "aka": [
        "地理坐标计算",
        "GPS 综合计算",
        "球面大圆中点",
        "经纬度距离方位",
        "两点坐标工具",
        "大圆弧中点",
        "Geographic Calculator",
        "GPS Calculator",
        "Great-Circle Midpoint",
        "Spherical Midpoint",
        "Coordonnées Géographiques",
        "Geodesic Calculator"
      ]
    },
    "en": {
      "what": "**Geographic Coordinates Calculator**: Computes great-circle distance (in kilometers and miles), initial forward bearing, and the exact spherical midpoint along the connecting great-circle arc in one step. Grounded in classical spherical trigonometry and geodesy, it supports rapid route estimation and geographic puzzle solving.",
      "tips": [
        "Uses mean Earth radius $R=6371\\text{ km}$ by default (customizable via `R`, e.g., `1737.4` for the Moon or `3389.5` for Mars); differs from WGS-84 ellipsoidal geodesics by up to `~0.5%`.",
        "The midpoint is computed via normalized 3D Cartesian vector addition rather than averaging lat/lon; for exact antipodes the vector sum vanishes and infinitely many midpoints exist.",
        "Signed decimal degrees only—DMS, UTM, MGRS, and Lambert grid conversions are not included."
      ],
      "aka": [
        "Geographic Calculator",
        "GPS Coordinates Calculator",
        "Great-Circle Midpoint",
        "Spherical Midpoint",
        "Lat Lon Calculator",
        "Distance Bearing Midpoint",
        "Geodesic Midpoint",
        "Spherical Navigation",
        "Coordinate Geometry",
        "Coordonnées Géographiques",
        "Calculateur GPS",
        "Earth Distance Midpoint"
      ]
    }
  },
  "e1-haversine": {
    "zh": {
      "what": "**半正矢大圆距离（Haversine Distance）**：在球面模型上计算两点经纬度之间最短大圆弧长的经典数值稳定公式。半正矢函数 $\\operatorname{hav}(\\theta)=\\sin^2(\\theta/2)$ 的航海用表最早由 **José de Mendoza y Ríos** 于 `1801` 年编纂，英国数学家 **James Inman** 于 `1835` 年正式命名为 *haversine*（half versed sine），现代计算机实现则因 **Roger W. Sinnott** `1984` 年发表于 *Sky & Telescope* 的文章而广为普及。",
      "usage": "单向计算，参数 `unit` 可选 `km`（默认，$R=6371\\text{ km}$）或 `mi`（英里，$R=3958.7613\\text{ mi}$）。输入 `lat1, lon1, lat2, lon2`（十进制度）；巴黎到伦敦约 `343.556 km`（中心角 `3.089674°`）。",
      "tips": [
        "相比球面余弦定理 $\\cos\\delta = \\sin\\varphi_1\\sin\\varphi_2 + \\cos\\varphi_1\\cos\\varphi_2\\cos\\Delta\\lambda$，半正矢公式在短距离（几米到几公里）时不会遭遇 $\\cos\\delta \\approx 1$ 导致的浮点有效位丧失。",
        "仅支持公里 `km` 与法定英里 `mi`（不含海里 `nmi`，若需海里可将公里数除以 `1.852`），且仅接受十进制度输入。",
        "当两点极为接近对跖点（$a \\to 1$）时，$\\arcsin\\sqrt{a}$ 对舍入误差较敏感；高精度椭球大地测距需使用 Vincenty 或 Karney 算法。"
      ],
      "aka": [
        "半正矢距离",
        "大圆距离",
        "球面距离",
        "经纬度测距",
        "两点直线球距",
        "Haversine 公式",
        "Haversine",
        "Haversine Distance",
        "Great-Circle Distance",
        "Spherical Distance",
        "Distance Haversine",
        "Orthodromic Distance"
      ]
    },
    "en": {
      "what": "**Haversine Great-Circle Distance**: The numerically stable spherical formula for the shortest surface distance between two latitude/longitude points. Built on **José de Mendoza y Ríos**'s `1801` nautical tables and named *haversine* (half versed sine) by **James Inman** in `1835`, the formula became standard in modern software after **Roger W. Sinnott**'s December `1984` *Sky & Telescope* article.",
      "usage": "One-way calculator with `unit` = `km` (default, $R=6371\\text{ km}$) or `mi` ($R=3958.7613\\text{ mi}$). Enter `lat1, lon1, lat2, lon2` in decimal degrees; Paris to London yields `343.556 km` (central angle `3.089674°`).",
      "tips": [
        "Unlike the spherical law of cosines, the Haversine formula avoids catastrophic floating-point cancellation when $\\cos\\delta \\approx 1$ over short distances.",
        "Supports `km` and statute miles `mi` only (divide `km` by `1.852` for nautical miles) and requires signed decimal degrees.",
        "Near exact antipodes ($a \\to 1$), $\\arcsin\\sqrt{a}$ loses precision; use Vincenty or Karney algorithms for sub-meter WGS-84 ellipsoidal accuracy."
      ],
      "aka": [
        "Haversine",
        "Haversine Distance",
        "Haversine Formula",
        "Great-Circle Distance",
        "Orthodromic Distance",
        "Spherical Distance",
        "Lat Lon Distance",
        "GPS Distance",
        "Earth Surface Distance",
        "Distance Haversine",
        "Inman Formula",
        "Arc Distance"
      ]
    }
  },
  "e1-mult-vigenere": {
    "zh": {
      "what": "**乘法维吉尼亚密码（Multiplicative Vigenère）**：古典维吉尼亚密码（源自 **Giovan Battista Bellaso** `1553` 年著作，以 **Blaise de Vigenère** `1586` 年《密码论》定名）的整数乘法变体。与模 `26` 加法不同，本变体直接将明文字母序数与循环密钥字母序数相乘输出整数密文，因此无法再还原为单字母而以数字序列呈现。",
      "tips": [
        "默认 `base=1`（`A=1..Z=26`），密文整数落在 `1`–`676` 之间；若选 `base=0`（`A=0..Z=25`），密钥中一旦出现 `A`（值 `0`）会导致乘积恒为 `0` 且解码时报除零错误。",
        "密码分析特征显著：同一密钥列的所有密文整数均为该密钥字母序数的倍数，计算同列最大公约数（GCD）即可迅速反推密钥长度与各位密钥值。",
        "本工具的解码端要求提供正确密钥，暂未内置无密钥情况下的 GCD 自动破解功能。"
      ],
      "aka": [
        "乘法维吉尼亚",
        "乘法维吉尼亚密码",
        "乘积多表密码",
        "数字乘维吉尼亚",
        "序列乘积密码",
        "维吉尼亚乘法变体",
        "Multiplicative Vigenere",
        "Product Vigenere",
        "Vigenere Multiplication",
        "Chiffre Vigenère Multiplicatif",
        "Vigenère Multiplicatif",
        "Numeric Vigenere"
      ]
    },
    "en": {
      "what": "**Multiplicative Vigenère Cipher**: A numeric variant of the classical polyalphabetic Vigenère cipher (originating with **Giovan Battista Bellaso** in `1553` and named after **Blaise de Vigenère**'s `1586` *Traicté des Chiffres*). Instead of modular addition mod `26`, each plaintext letter index is multiplied directly by the cycling key letter index over the integers, producing a sequence of integer products.",
      "tips": [
        "With default `base=1` (`A=1..Z=26`), ciphertext integers lie in `1`–`676`; under `base=0` (`A=0..Z=25`), any key letter `A` (`0`) destroys the plaintext letter and fails on decode.",
        "Cryptanalysis signature: every ciphertext integer in the same key column is divisible by that column's key value, so taking column-wise GCDs rapidly recovers both key length and key letters.",
        "Decryption requires supplying the key; automatic keyless GCD key-recovery is not built into this operator."
      ],
      "aka": [
        "Multiplicative Vigenere",
        "Multiplicative Vigenère",
        "Product Vigenere Cipher",
        "Vigenere Multiplication",
        "Numeric Vigenere",
        "Integer Product Cipher",
        "Polyalphabetic Multiplication",
        "Chiffre Vigenère Multiplicatif",
        "Vigenère Multiplicatif",
        "A1Z26 Product Cipher",
        "Key-Product Cipher",
        "Multiplicative Polyalphabetic"
      ]
    }
  },
  "e2-cmatconj": {
    "zh": {
      "what": "**复矩阵共轭与共轭转置（Complex Matrix Conjugate & Hermitian Adjoint）**：一次性计算复数矩阵 $A$ 的逐元共轭 $\\overline{A}$ 与共轭转置（厄米特伴随）$A^* = A^\\dagger = \\overline{A}^\\mathsf{T}$，并在方阵时自动判定是否满足厄米特（$A^*=A$）或反厄米特（$A^*=-A$）性质。厄米特矩阵理论由法国数学家 **Charles Hermite** 于 `1855` 年系统提出，是线性代数谱定理、量子力学可观测量与信号处理的基石。",
      "tips": [
        "复数元素内部请勿插入空格：应写成 `1+2i`、`-3i`、`i`、`5-i`；若写成 `1 + 2i`，空白分隔符会将其误拆为多个矩阵元素。",
        "仅支持纯数值复数矩阵（上限 `12×12`），采用 IEEE 754 双精度浮点并在 $|x|<10^{-12}$ 时归零，不支持含字母符号的解析矩阵。",
        "满足 $A^* = A$ 的厄米特矩阵保证所有特征值为实数，而满足 $A^* A = I$ 的酉矩阵（Unitary）保持复内积与欧氏范数不变。"
      ],
      "aka": [
        "复矩阵共轭",
        "共轭转置矩阵",
        "厄米特伴随",
        "埃尔米特转置",
        "Hermitian 矩阵",
        "复数矩阵伴随",
        "Matrix Conjugate",
        "Conjugate Transpose",
        "Hermitian Adjoint",
        "Hermitian Transpose",
        "Matrice Conjuguée",
        "Dagger Matrix"
      ]
    },
    "en": {
      "what": "**Complex Matrix Conjugate & Hermitian Adjoint**: Computes both the entrywise complex conjugate $\\overline{A}$ and the conjugate transpose (Hermitian adjoint) $A^* = A^\\dagger = \\overline{A}^\\mathsf{T}$, automatically testing square matrices for Hermitian ($A^*=A$) and skew-Hermitian ($A^*=-A$) symmetry. Formalized by **Charles Hermite** in `1855`, Hermitian adjoints underpin the spectral theorem, quantum observables, and complex signal processing.",
      "tips": [
        "Write each complex entry without internal spaces (`1+2i`, `-3i`, `i`, `5-i`); writing `1 + 2i` causes whitespace tokenization to split it across multiple entries.",
        "Supports numeric complex matrices up to `12×12` in IEEE 754 double precision (clamping values below $10^{-12}$ to zero); symbolic entries are not supported.",
        "Hermitian matrices ($A^* = A$) always have real eigenvalues, and unitary matrices ($A^* A = I$) preserve complex inner products and Euclidean norms."
      ],
      "aka": [
        "Matrix Conjugate",
        "Complex Matrix Conjugate",
        "Conjugate Transpose",
        "Hermitian Adjoint",
        "Hermitian Transpose",
        "Adjoint Matrix",
        "Dagger Matrix",
        "Transjugate",
        "Star Matrix",
        "Matrice Conjuguée",
        "Matrice Transconjuguée",
        "Skew-Hermitian Check"
      ]
    }
  },
  "e2-fillapix": {
    "zh": {
      "what": "**Fill-a-Pix（马赛克涂黑逻辑谜题 / Mosaic）**：根据格内 `0`–`9` 数字线索推断每个方格涂黑或留白的像素画逻辑谜题，每个数字表示以自身为中心（含自身在内）最多 `9` 个 $3\\times 3$ 邻格中的黑格总数。该玩法由英国数学教师与谜题设计师 **Trevor Truran** 于 `1980` 年代以 *Mosaic* 之名创作（灵感部分来自康威生命游戏的邻域计数），后由 **Conceptis Puzzles** 于 `2003` 年完善并以 **Fill-a-Pix** 之名推向全球。",
      "tips": [
        "与扫雷（Minesweeper）的关键差异：Fill-a-Pix 的数字计入中心格自身（因此最大可为 `9`），而扫雷数字格本身必不是雷（最大为 `8`）。",
        "本满格版求解器要求输入矩阵每格均给出 `0`–`9` 线索（上限 `10×10`）；若原题存在大量空白未提示格（如 `.` 或 `?`），请改用支持稀疏线索的 Fill-a-Pix 通用求解器。",
        "角格邻域仅 `4` 格、边格仅 `6` 格；若发现角格出现大于 `4` 或边格大于 `6` 的数字，盘面即无解。"
      ],
      "aka": [
        "Fill-a-Pix 求解器",
        "马赛克谜题",
        "像素涂黑谜题",
        "九宫计数涂黑",
        "扫雷像素画",
        "填色像素谜题",
        "Fill-a-Pix",
        "Fill-A-Pix",
        "Mosaic Puzzle",
        "Nurie Puzzle",
        "Minesweeper Mosaic",
        "Conceptis Fill-a-Pix"
      ]
    },
    "en": {
      "what": "**Fill-a-Pix (Mosaic Logic Puzzle)**: A picture-forming grid puzzle where each `0`–`9` clue states how many cells in its inclusive $3\\times 3$ neighborhood (the cell itself plus up to 8 neighbors) must be shaded black. Originally invented by British puzzle designer **Trevor Truran** in the `1980`s as *Mosaic* (drawing inspiration from Conway's *Game of Life* neighborhoods), it was expanded and launched internationally as **Fill-a-Pix** by **Conceptis Puzzles** in `2003`.",
      "tips": [
        "Key difference from Minesweeper: Fill-a-Pix clues include the clue cell itself (range `0`–`9`), whereas Minesweeper clue cells are never mines (range `0`–`8`).",
        "This dense-grid variant expects a full rectangular matrix of `0`–`9` clues (up to `10×10`); for puzzles with blank unnumbered cells (`.` / `?`), use the sparse Fill-a-Pix solver instead.",
        "Corner neighborhoods contain only `4` cells and edge neighborhoods `6`, immediately capping valid clues at corners and borders."
      ],
      "aka": [
        "Fill-a-Pix",
        "Fill-A-Pix",
        "Mosaic Puzzle",
        "Mosaik",
        "Nurie Puzzle",
        "Minesweeper Mosaic",
        "Conceptis Fill-a-Pix",
        "Pixel Mosaic Solver",
        "3x3 Clue Grid",
        "Trevor Truran Mosaic",
        "Fillapix",
        "Picture Mosaic"
      ]
    }
  },
  "e2-hermite": {
    "zh": {
      "what": "**埃尔米特标准型（Hermite Normal Form, HNF）**：整数矩阵在幺模初等行变换下的唯一上三角标准型，可视为高斯消元简化行阶梯形（RREF）在整数环 $\\mathbb{Z}$ 上的精确对应。该标准型由法国数学家 **Charles Hermite** 于 `1851` 年在《克雷勒杂志》（*J. Reine Angew. Math.* 第 `41` 卷）中提出，是整数格基化简、线性丢番图方程求解与格密码分析的核心工具。",
      "tips": [
        "本工具采用**行风格 HNF**（左乘幺模矩阵 $H = U M$，上三角且主元为正、主元上方元素约化至 $[0, p-1]$）；部分数论教材（如 Henri Cohen 教材）采用列风格 $H = M U$，二者互为转置关系。",
        "全程基于任意精度 `BigInt` 整数运算，可严格验证 $U M = H$ 与 $|\\det U| = 1$（不会因中间系数膨胀产生浮点误差），但矩阵规模受限以防高维 HNF 系数指数级增长。",
        "与史密斯标准型（Smith Normal Form, SNF）的区别：HNF 仅允许单侧（行）幺模变换，得到上三角阵；SNF 同时允许左右幺模变换，得到对角阵。"
      ],
      "aka": [
        "埃尔米特标准型",
        "厄米特标准型",
        "赫米特标准型",
        "整数矩阵标准型",
        "行 HNF 分解",
        "幺模行化简",
        "Hermite Normal Form",
        "HNF",
        "Row HNF",
        "Unimodular Reduction",
        "Forme Normale d'Hermite",
        "Integer RREF"
      ]
    },
    "en": {
      "what": "**Hermite Normal Form (HNF)**: The unique upper-triangular canonical form of an integer matrix under unimodular integer row operations—the exact analog of Reduced Row Echelon Form (RREF) over the integers $\\mathbb{Z}$. Introduced by **Charles Hermite** in `1851` (*J. Reine Angew. Math.* Vol. `41`), HNF is foundational to lattice basis reduction, linear Diophantine equations, and lattice cryptography.",
      "tips": [
        "This operator uses the **row-HNF** convention ($H = U M$, upper-triangular with positive pivots and entries above each pivot reduced into $[0, p-1]$); some computational number theory texts (e.g., Cohen) use column-HNF $H = M U$ (the transpose convention).",
        "All steps run in exact arbitrary-precision `BigInt` arithmetic so $U M = H$ and $|\\det U| = 1$ hold exactly without floating-point drift.",
        "Unlike Smith Normal Form (which uses two-sided unimodular transforms to diagonalize $M$), HNF applies one-sided unimodular row transforms to yield an upper-triangular form."
      ],
      "aka": [
        "Hermite Normal Form",
        "HNF",
        "Row Hermite Normal Form",
        "Row HNF",
        "Integer Matrix Reduction",
        "Unimodular Row Reduction",
        "Integer Echelon Form",
        "Lattice Basis HNF",
        "Forme Normale d'Hermite",
        "Hermite Reduction",
        "Integer RREF",
        "Hermite Decomposition"
      ]
    }
  },
  "e2-invlaplace": {
    "zh": {
      "what": "**拉普拉斯逆变换（Inverse Laplace Transform）**：将复频域象函数 $F(s)$ 经有理分式部分分式分解还原为时域原函数 $f(t)=\\mathcal{L}^{-1}\\{F(s)\\}$。拉普拉斯变换源自 **Pierre-Simon Laplace**（`1782` 年及 `1812` 年《概率分析理论》），`1890` 年代由 **Oliver Heaviside** 引入电路与微分方程算子运算，其复平面围道反演公式则由 **Thomas John I'Anson Bromwich** 于 `1916` 年严格确立。",
      "tips": [
        "变量名固定为输入 `s`、输出 `t`，且要求分子次数严格小于分母次数（真有理分式）；假分式对应的狄拉克冲激 $\\delta(t)$ 及其导数暂未实现。",
        "分母分解先提取全部有理根（含重根），剩余不可约部分目前仅支持至多**一个**不可约二次因子（如 $s^2+4$ 或 $s^2+2s+5$）；若分母含两个以上不同不可约二次因子（如 $(s^2+1)(s^2+4)$）或不可约三次以上因子，请先手工拆项后再分别反演。",
        "暂不支持含符号常数（如 `1/(s-a)`）或指数时滞项 $e^{-as}$（对应单位阶跃 $u(t-a)$）的通用符号 CAS 反演。"
      ],
      "aka": [
        "拉普拉斯逆变换",
        "拉氏反变换",
        "拉普拉斯反演",
        "部分分式反变换",
        "频域转时域",
        "布罗姆维奇反演",
        "Inverse Laplace Transform",
        "Laplace Inversion",
        "Partial Fractions Laplace",
        "Transformée de Laplace Inverse",
        "Bromwich Inversion",
        "s-Domain to t-Domain"
      ]
    },
    "en": {
      "what": "**Inverse Laplace Transform**: Recovers the time-domain function $f(t) = \\mathcal{L}^{-1}\\{F(s)\\}$ from a frequency-domain rational function $F(s)$ via partial-fraction expansion. Rooted in **Pierre-Simon Laplace**'s integral work (`1782`/`1812`), popularized in engineering by **Oliver Heaviside**'s operational calculus (`1890`s), and formalized by **T. J. I'A. Bromwich**'s complex contour integral (`1916`).",
      "tips": [
        "Uses fixed variables `s` (input) and `t` (output) and requires a strictly proper rational function ($\\deg P < \\deg Q$); improper terms producing Dirac impulses $\\delta(t)$ are not supported.",
        "After factoring all rational roots (including multiplicities), at most **one** remaining irreducible quadratic factor (e.g., $s^2+4$ or $s^2+2s+5$) is handled; split denominators with multiple distinct irreducible quadratics such as $(s^2+1)(s^2+4)$ before inverting.",
        "Symbolic parameters (like `1/(s-a)`) and delay factors $e^{-as}$ (yielding Heaviside step shifts $u(t-a)$) are outside this rational solver's scope."
      ],
      "aka": [
        "Inverse Laplace Transform",
        "Laplace Inversion",
        "Laplace Inverse",
        "Rational Inverse Laplace",
        "Partial Fraction Inversion",
        "Bromwich Integral",
        "Heaviside Expansion",
        "s-Domain to t-Domain",
        "Transformée de Laplace Inverse",
        "Inverse s-Transform",
        "Control Transfer Inverse",
        "Laplace Table Solver"
      ]
    }
  },
  "e2-ode": {
    "zh": {
      "what": "**常微分方程数值求解（ODE / Classical RK4）**：采用经典四阶龙格-库塔法（Runge–Kutta 4）对一阶显式常微分方程初值问题 $y' = f(x, y),\\; y(x_0)=y_0$ 进行步进数值积分。该方法由德国数学家 **Carl Runge**（`1895` 年）奠基并由 **Martin Wilhelm Kutta**（`1901` 年）完善为经典四阶格式，全局截断误差达 $O(h^4)$。",
      "tips": [
        "本工具为纯**数值初值求解器**（输出采样点数值表与终点近似值），不输出含待定常数 $C$ 的符号解析通解，也不直接求解二阶及以上高阶微分方程（需人工化为一阶方程组并在其他工具求解）。",
        "仅支持显式形式右端 $f(x,y)$，可用初等函数含 `sin`/`cos`/`tan`/`exp`/`log`/`sqrt`/`abs` 及常数 `pi`/`e`；步长 $h=(x_1-x_0)/N$ 过大或遇刚性方程（如 $y'=-100y$）时可能产生数值振荡，应增大步数 `steps`（上限 `10000`）。",
        "若解在区间 $[x_0, x_1]$ 内存在有限时间爆破奇点（如 $y'=y^2,\\; y(0)=1$ 在 $x=1$ 处发散），数值积分会溢出报错。"
      ],
      "aka": [
        "常微分方程求解",
        "四阶龙格库塔",
        "RK4 数值积分",
        "一阶 ODE 求解器",
        "微分方程初值问题",
        "龙格-库塔法",
        "ODE Solver",
        "Runge-Kutta 4",
        "RK4",
        "Differential Equation",
        "Équation Différentielle",
        "Initial Value Problem"
      ]
    },
    "en": {
      "what": "**Ordinary Differential Equation Solver (Classical RK4)**: Numerically integrates first-order explicit initial value problems $y' = f(x, y),\\; y(x_0) = y_0$ using the classical 4th-order Runge–Kutta method. Developed by **Carl Runge** (`1895`) and **Martin Wilhelm Kutta** (`1901`), RK4 achieves global truncation error $O(h^4)$.",
      "tips": [
        "Strictly a **numeric first-order IVP integrator** (sampled trajectory and endpoint value): it does not produce symbolic closed-form general solutions with integration constants $C$ or solve second-order ODEs directly.",
        "Supports elementary math functions (`sin`, `cos`, `tan`, `exp`, `log`, `sqrt`, `abs`) and constants `pi`/`e`; for stiff equations (e.g., $y'=-100y$), increase `steps` (up to `10000`) to stay inside RK4's stability region.",
        "Solutions with finite-time singularities inside $[x_0, x_1]$ (such as $y'=y^2, y(0)=1$ at $x=1$) will overflow."
      ],
      "aka": [
        "ODE Solver",
        "Runge-Kutta 4",
        "RK4",
        "Classical Runge-Kutta",
        "Differential Equation Solver",
        "First-Order ODE",
        "Initial Value Problem",
        "IVP Integrator",
        "Numerical ODE",
        "Équation Différentielle",
        "Numerical Integration",
        "Cauchy Problem"
      ]
    }
  },
  "e2-schur": {
    "zh": {
      "what": "**实舒尔分解（Real Schur Decomposition）**：将实方阵 $A \\in \\mathbb{R}^{n\\times n}$ 正交相似化为 $A = Q T Q^\\mathsf{T}$，其中 $Q$ 为实正交矩阵（$Q^\\mathsf{T}Q = I$），$T$ 为准上三角矩阵（对角线由 $1\\times 1$ 实特征值块和对应共轭复特征值对的 $2\\times 2$ 实块构成）。舒尔三角化定理由德国数学家 **Issai Schur** 于 `1909` 年证明（*Math. Ann.* 第 `66` 卷），其现代数值计算依托 **J. G. F. Francis** 与 **Vera Kublanovskaya** 于 `1961` 年独立发明的 QR 迭代算法。",
      "tips": [
        "本工具输出**实舒尔分解**（$Q, T$ 均为实矩阵，复特征值保留为 $2\\times 2$ 实对角块）；若需要复数域下严格上三角的**复舒尔分解** $A = Q T Q^*$，请改用“矩阵三角化（Trigonalization）”算子。",
        "接受实数数值方阵（受 `steps` 预算 $2000 n^3 \\le 2\\times 10^8$ 保护，即 $n \\le 46$）：对称矩阵走雅可比旋转对角化，非对称矩阵先做 **Householder 上 Hessenberg 约化**，再执行 **Francis 隐式双位移 QR 迭代**（全矩阵相似更新 + 2×2 实块 Givens 三角化）。",
        "结果以最多 `12` 位小数输出，并同步给出正交残差 $\\|Q^\\mathsf{T}Q - I\\|_\\infty$ 与相似残差 $\\|Q^\\mathsf{T} A Q - T\\|_\\infty$，可直接核验数值精度。"
      ],
      "aka": [
        "舒尔分解",
        "实舒尔分解",
        "准上三角分解",
        "正交相似三角化",
        "QR 迭代舒尔形",
        "Schur 分解",
        "Schur Decomposition",
        "Real Schur Form",
        "Quasi-Triangular Form",
        "Orthogonal Similarity",
        "Décomposition de Schur",
        "QR Algorithm Schur"
      ]
    },
    "en": {
      "what": "**Real Schur Decomposition**: Orthogonal similarity factorization $A = Q T Q^\\mathsf{T}$ of a real square matrix $A \\in \\mathbb{R}^{n\\times n}$, where $Q$ is orthogonal ($Q^\\mathsf{T} Q = I$) and $T$ is quasi-upper-triangular with $1\\times 1$ diagonal blocks for real eigenvalues and $2\\times 2$ blocks for complex-conjugate eigenvalue pairs. Proved by **Issai Schur** (`1909`, *Math. Ann.* `66`) and computed numerically via the QR algorithm discovered independently by **J. G. F. Francis** and **Vera Kublanovskaya** (`1961`).",
      "tips": [
        "Produces the **Real Schur** form (real orthogonal $Q$ and real quasi-upper-triangular $T$ with $2\\times 2$ blocks for complex pairs); use **Matrix Trigonalization** for complex unitary upper-triangularization $A = Q T Q^*$.",
        "Accepts numeric real square matrices up to $n \\le 46$ (guarded by the $2000 n^3 \\le 2\\times 10^8$ `steps` budget): symmetric inputs use Jacobi rotations, while general non-symmetric inputs run **Householder upper-Hessenberg reduction** followed by **Francis implicit double-shift QR** with full-matrix similarity updates and Givens triangularization of $2\\times 2$ real blocks.",
        "Outputs up to `12` decimal digits together with explicit orthogonality $\\|Q^\\mathsf{T}Q - I\\|_\\infty$ and similarity $\\|Q^\\mathsf{T} A Q - T\\|_\\infty$ residuals for direct accuracy verification."
      ],
      "aka": [
        "Schur Decomposition",
        "Real Schur Decomposition",
        "Real Schur Form",
        "Quasi-Upper-Triangular Form",
        "Schur Factorization",
        "Orthogonal Similarity",
        "QR Schur Algorithm",
        "Francis QR Factorization",
        "Schur Theorem",
        "Décomposition de Schur",
        "2x2 Block Schur",
        "Matrix Schur Form"
      ]
    }
  },
  "e2-shapes": {
    "zh": {
      "what": "**几何形状命名查询（Polygons & Polyhedra Names）**：按边数（二维多边形，$n \\ge 3$）或面数（三维多面体，$f \\ge 4$）双向查询希腊词根法语标准几何名称与中文译名，涵盖正多边形及柏拉图五种正多面体。以希腊数词前缀加 `-gōnon`（角/边）与 `-edron`（面）命名的传统可追溯至欧几里得《几何原本》（约公元前 `300` 年），大数合成规则则由现代数学家（如 John H. Conway 与 Richard K. Guy）系统化扩展。",
      "tips": [
        "内置词表采用无重音 ASCII 法语拼写（如 `dodecagone`、`dodecaedre`、`icosaedre`），并支持从法语名称反查边/面数；英文后缀 `-gon`/`-hedron` 暂不能直接反查。",
        "常见特例速记：`100` 边为 `hectogone`、`1000` 边为 `chiliagone`、`10000` 边为 `myriagone`；三维多面体无 `1`–`3` 面体（欧拉示性数要求凸多面体 $F \\ge 4$）。",
        "若需查询更高维度多胞体（Polytope）或施莱夫利符号（Schläfli symbol），可先确认三维面数再对照多面体分类表。"
      ],
      "aka": [
        "几何形状名称",
        "多边形命名查询",
        "多面体名称查询",
        "希腊前缀几何名",
        "边数查多边形",
        "面数查多面体",
        "Geometric Shapes",
        "Polygon Names",
        "Polyhedron Names",
        "Formes Géométriques",
        "Noms des Polygones",
        "Platonic Solids Names"
      ]
    },
    "en": {
      "what": "**Geometric Shapes Name Lookup (Polygons & Polyhedra)**: Looks up Greek-root geometric names (French canonical spelling + Chinese labels) from side count ($n \\ge 3$ for 2D polygons) or face count ($f \\ge 4$ for 3D polyhedra), with reverse lookup from French names. The `-gon` (*gōnia*, angle) and `-hedron` (*hedra*, base/face) naming system dates to Ancient Greek geometry and Euclid's *Elements* (c. `300` BCE), later extended systematically for large counts by mathematicians such as John H. Conway and Richard K. Guy.",
      "tips": [
        "The built-in lookup table uses unaccented ASCII French spellings (`dodecagone`, `dodecaedre`, `icosaedre`); reverse lookup accepts those French names (not English `-gon`/`-hedron` spellings).",
        "Notable Greek roots: `100` = `hectogone`, `1000` = `chiliagone`, `10000` = `myriagone`; in 3D Euclidean space a closed flat-faced polyhedron requires at least $F \\ge 4$ faces (tetrahedron).",
        "Use `dim=2d` for polygons ($3..10000$) and `dim=3d` for polyhedra ($4..10000$)."
      ],
      "aka": [
        "Geometric Shapes",
        "Polygon Names",
        "Polyhedron Names",
        "Polygon Namer",
        "Polyhedra Namer",
        "Greek Numerical Prefixes",
        "2D Polygon Table",
        "3D Polyhedron Table",
        "Formes Géométriques",
        "Noms des Polygones",
        "Noms des Polyèdres",
        "Shape Count Lookup"
      ]
    }
  },
  "e2-sudoku-regions": {
    "zh": {
      "what": "**不规则宫数独求解器（Jigsaw / Chaos Sudoku）**：在 $n\\times n$（$4 \\le n \\le 9$）网格中，除每行、每列须填满 `1`–`n` 外，将传统矩形宫替换为任意形状的 $n$ 格连通多联骨牌区域（宫）。现代数独由美国建筑师 **Howard Garns** 于 `1979` 年以 *Number Place* 之名发表，并经日本 **Nikoli** 出版社于 `1984` 年定名推广；不规则锯齿宫（Jigsaw / Nonomino）是其最经典的几何变体之一。",
      "tips": [
        "当阶数 $n \\in \\{4, 6, 8, 9\\}$ 且 `regions` 留空时，自动回退为标准矩形宫（`2×2`、`2×3`、`2×4`、`3×3`）；对于 $5\\times 5$ 与 $7\\times 7$ 等素数阶网格，必须显式传入 `regions` 宫编号矩阵。",
        "每个宫编号在 `regions` 中必须恰好出现 $n$ 次，总宫数恰好为 $n$ 个；空白待填格可用 `0` 或 `.` 表示。",
        "本求解器采用位掩码 MRV 回溯验证唯一解或输出首批可行解，暂不含主对角线不重复（Sudoku-X）选项或逐步人工推理教程。"
      ],
      "aka": [
        "不规则宫数独",
        "锯齿数独",
        "混沌数独",
        "异形宫数独",
        "自定义宫数独",
        "几何数独",
        "Jigsaw Sudoku",
        "Chaos Sudoku",
        "Irregular Sudoku",
        "Nonomino Sudoku",
        "Sudoku Régions",
        "Squiggly Sudoku"
      ]
    },
    "en": {
      "what": "**Irregular-Region Sudoku Solver (Jigsaw / Chaos Sudoku)**: Solves $n\\times n$ ($4 \\le n \\le 9$) Sudoku grids where standard rectangular boxes are replaced by arbitrary $n$-cell polyomino regions while keeping unique `1`–`n` digits per row, column, and region. Modern Sudoku was created by **Howard Garns** (`1979`, *Number Place*) and popularized by **Nikoli** (`1984`); Jigsaw (Nonomino) Sudoku is its best-known irregular-box variant.",
      "tips": [
        "Leaving `regions` blank falls back to standard rectangular boxes for $n \\in \\{4, 6, 8, 9\\}$ (`2×2`, `2×3`, `2×4`, `3×3`); prime sizes $n=5$ and $n=7$ require an explicit `regions` matrix.",
        "Every distinct region label in `regions` must appear exactly $n$ times (forming $n$ regions of $n$ cells); use `0` or `.` for empty clues.",
        "Uses bitmask MRV backtracking to verify uniqueness or return valid completions; Sudoku-X diagonal rules and human-style step-by-step explanations are not included."
      ],
      "aka": [
        "Jigsaw Sudoku",
        "Irregular Sudoku",
        "Chaos Sudoku",
        "Nonomino Sudoku",
        "Squiggly Sudoku",
        "Geometric Sudoku",
        "Region Sudoku",
        "Custom Box Sudoku",
        "Polyomino Sudoku",
        "Sudoku Régions",
        "Sudoku Irrégulier",
        "Jigsaw Sudoku Solver"
      ]
    }
  },
  "e2-taylor": {
    "zh": {
      "what": "**泰勒 / 麦克劳林级数展开（Taylor / Maclaurin Series）**：在 $x=0$ 处用精确有理数（`BigInt` 分数）计算初等函数组合的截断幂级数（麦克劳林展开）。一般泰勒展开由英国数学家 **Brook Taylor** 于 `1715` 年在《正反增量法》（*Methodus Incrementorum*）中正式发表，零点特例因苏格兰数学家 **Colin Maclaurin** 于 `1742` 年《流数论》系统运用而得名（三角级数特例更早见于 `14–15` 世纪印度喀拉拉学派 Madhava 与 `1671` 年 James Gregory）。",
      "tips": [
        "本工具固定在 $x=0$ 处展开（麦克劳林级数）；若要在非零点 $x=a$ 处求泰勒展开，请将表达式中的 `x` 手动替换为 `(a + x)` 后再展开（如求 `ln(x)` 在 `x=1` 处展开，输入 `ln(1+x)`）。",
        "系数环为严格有理数 $\\mathbb{Q}$，不支持无理常数 `pi`、`e` 以及在 $x=0$ 处不可微或发散的写法（如 `1/x`、`ln(x)`、`sqrt(x)`）。",
        "所有分数系数按截断幂级数代数直接递推，零浮点误差；阶数 `order` 上限为 `15`，防止复合成倍高次展开导致分子分母爆炸。"
      ],
      "aka": [
        "泰勒级数展开",
        "麦克劳林级数",
        "幂级数展开",
        "有限展开",
        "零点泰勒展开",
        "精确分数泰勒",
        "Taylor Series",
        "Maclaurin Series",
        "Power Series Expansion",
        "Développement Limité",
        "Série de Taylor",
        "Truncated Power Series"
      ]
    },
    "en": {
      "what": "**Taylor / Maclaurin Series Expansion**: Computes exact rational-coefficient (`BigInt` fraction) truncated power-series expansions around $x = 0$ (Maclaurin series) for elementary function expressions. Published in general by **Brook Taylor** in `1715` (*Methodus Incrementorum*) and popularized at $x=0$ by **Colin Maclaurin** in `1742` (*Treatise of Fluxions*), building on earlier special series by Madhava (c. `1400`) and James Gregory (`1671`).",
      "usage": "One-way symbolic rational engine with parameter `order` (truncation degree `0..15`, default `7`). Enter an expression in `x`, e.g. `sin(x)` → `x - x^3/6 + x^5/120 - x^7/5040 + O(x^8)`.",
      "tips": [
        "Expands strictly around $x=0$ (Maclaurin series); to expand around a nonzero center $x=a$, substitute `(a + x)` manually (for example, input `ln(1+x)` to expand $\\ln(x)$ around $x=1$).",
        "Operates over exact rational coefficients $\\mathbb{Q}$ only—irrational constants (`pi`, `e`) and terms singular at $x=0$ (`1/x`, `ln(x)`, `sqrt(x)`) are rejected.",
        "Exact `BigInt` rational power-series arithmetic eliminates floating-point drift; `order` is capped at `15`."
      ],
      "aka": [
        "Taylor Series",
        "Maclaurin Series",
        "Power Series Expansion",
        "Taylor Polynomial",
        "Limited Expansion",
        "Exact Rational Taylor",
        "Formal Power Series",
        "Développement Limité",
        "Série de Taylor",
        "Série de Maclaurin",
        "Asymptotic Expansion at 0",
        "Truncated Power Series"
      ]
    }
  },
  "e2-trigonal": {
    "zh": {
      "what": "**矩阵复三角化（Complex Schur Trigonalization）**：将实方阵或复方阵 $A \\in \\mathbb{C}^{n\\times n}$ 在复数域 $\\mathbb{C}$ 上酉相似化为严格上三角矩阵 $A = Q T Q^*$，其中 $Q$ 为酉矩阵（$Q^* Q = I$），$T$ 的主对角线完整列出 $A$ 的全部实/复特征值（含代数重数）。**Issai Schur** 于 `1909` 年证明任何复方阵都存在酉三角化——即便矩阵不可对角化（亏损矩阵），仍可稳定三角化。",
      "tips": [
        "同时接受**实数数值方阵与复数数值方阵**（含虚数单位 `i`，如 `1+i`、`-2i`；暂不支持符号变量矩阵），受 `steps` 预算 $3000 n^3 \\le 2\\times 10^8$ 保护（阶数上限 $n \\le 40$）。",
        "算法先做**复 Householder 上 Hessenberg 约化**，再通过**移位复 Givens 旋转 QR 迭代**与 $2\\times 2$ 复酉消元保证 $T$ 严格上三角，以 `12` 位小数输出并同步报告酉误差 $\\|Q^* Q - I\\|_\\infty$ 与相似误差 $\\|Q^* A Q - T\\|_\\infty$。",
        "本工具给出的是数值稳定的酉三角化（舒尔形），并非非正交相似下的若尔当标准型（Jordan Normal Form）。"
      ],
      "aka": [
        "矩阵三角化",
        "复舒尔分解",
        "酉三角化",
        "上三角相似化",
        "复数域三角化",
        "舒尔三角化",
        "Matrix Trigonalization",
        "Complex Schur Form",
        "Unitary Triangularization",
        "Upper Triangular Similarity",
        "Trigonalisation de Matrice",
        "Triangularisation"
      ]
    },
    "en": {
      "what": "**Complex Matrix Trigonalization (Complex Schur Form)**: Unitarily transforms a real or complex square matrix $A \\in \\mathbb{C}^{n\\times n}$ into an upper-triangular complex matrix $A = Q T Q^*$ with unitary $Q$ ($Q^* Q = I$) and all real and complex eigenvalues appearing on the diagonal of $T$ with algebraic multiplicities. Proved by **Issai Schur** (`1909`), unitary triangularization exists for every square matrix—even defective (non-diagonalizable) ones.",
      "tips": [
        "Accepts both **numeric real and complex square matrices** (complex entries using `i`, such as `1+i` or `-2i`; symbolic matrices are not supported) up to $n \\le 40$ under the $3000 n^3 \\le 2\\times 10^8$ `steps` budget.",
        "Runs **complex Householder upper-Hessenberg reduction** followed by **shifted complex Givens QR** with full-matrix similarity updates and exact $2\\times 2$ unitary block elimination, outputting `12` decimal digits plus explicit unitarity $\\|Q^* Q - I\\|_\\infty$ and similarity $\\|Q^* A Q - T\\|_\\infty$ residuals.",
        "Computes a numerically stable unitary Schur triangularization rather than a non-unitary Jordan Normal Form."
      ],
      "aka": [
        "Matrix Trigonalization",
        "Matrix Triangularization",
        "Complex Schur Form",
        "Complex Schur Decomposition",
        "Unitary Triangularization",
        "Upper Triangular Similarity",
        "Schur Triangularization",
        "Trigonalisation de Matrice",
        "Triangularisation",
        "Eigenvalue Triangular Form",
        "Unitary Similarity",
        "Complex Upper Triangular"
      ]
    }
  },
  "e2-wheeling": {
    "zh": {
      "what": "**彩票缩水系统 / 覆盖设计（Lottery Wheeling / Covering Design）**：给定号码池大小 $n$、每注选号数 $k$ 与保底命中数 $g$，构造尽可能少的一组 $k$-子集（票面），使得任意 $g$ 个中奖号码至少同时出现在其中某一注里。其严格数学模型是组合数学中的 **$(n, k, g)$-覆盖设计**（Covering Design，$C(n,k,g)$），理论研究涵盖 **Paul Turán**（`1941`）、**Erdős–Hanani**（`1963`）与 **Johanan Schönheim**（`1964`）经典下界。",
      "formulas": [
        {
          "tex": "L_{\\text{Schönheim}}(n,k,g) = \\left\\lceil \\frac{n}{k} \\left\\lceil \\frac{n-1}{k-1} \\cdots \\left\\lceil \\frac{n-g+1}{k-g+1} \\right\\rceil \\cdots \\right\\rceil \\right\\rceil \\ge \\left\\lceil \\frac{\\binom{n}{g}}{\\binom{k}{g}} \\right\\rceil",
          "caption": "Schönheim（1964）迭代下界（如 $(6,3,2)$ 下界为 $6$）与较弱的简单体积计数下界（$(6,3,2)$ 为 $5$）"
        },
        {
          "tex": "\\bigcup_{S \\in \\mathcal{F}} \\binom{S}{g} = \\binom{\\{1,\\dots,n\\}}{g}",
          "caption": "全覆盖充要条件：票面集的所有 $g$-子集并集覆盖全部 $\\binom{n}{g}$ 种组合"
        }
      ],
      "usage": "单向构造，无额外参数。输入 `n, k, g`（空格或逗号分隔，$n \\le 20$ 且 $\\binom{n}{k} \\le 50000$）；例如 `6, 3, 2` 表示从 `6` 个号码每注选 `3` 个并保证覆盖全部 `15` 个二元组合，本贪心算法输出 `7` 注（理论最优值 $C(6,3,2)=6$）。",
      "tips": [
        "最小覆盖设计属 NP-hard 集合覆盖问题，本工具采用经典贪心算法（每步选覆盖最多未覆盖 $g$-子集的票面），结果可能略多于数学最优值——例如 `(6,3,2)` 最优为 `6` 注而本贪心解输出 `7` 注。",
        "仅计算“开出 $g$ 个号时保底中 $g$ 个号”的标准覆盖设计 $C(n,k,g)$，不包含四参数条件缩水 $C(n,k,m,g)$（如开 `6` 保 `4`）。",
        "当 $\\binom{n}{k} > 50000$ 时会触发规模保护；对更大规模彩票缩水通常需要查预计算覆盖表（如 La Jolla Covering Repository）或使用模拟退火搜索。"
      ],
      "examples": [
        {
          "in": "6, 3, 2",
          "out": "票面数 = 7",
          "desc": "6 选 3 保底覆盖全部 15 个二元组合（贪心解 7 注，理论最优 6 注）",
          "run": {
            "dir": "run",
            "match": "contains"
          }
        },
        {
          "in": "7, 3, 2",
          "out": "票面数 = 7",
          "desc": "7 选 3 保底 2 个（恰好达到 Fano 平面施泰纳三元系最优 7 注）",
          "run": {
            "dir": "run",
            "match": "contains"
          }
        }
      ],
      "aka": [
        "彩票缩水系统",
        "缩水旋转矩阵",
        "组合覆盖设计",
        "保底覆盖组号",
        "旋转矩阵缩水",
        "集合覆盖缩水",
        "Lottery Wheeling",
        "Covering Design",
        "Wheel System",
        "Systèmes Réducteurs",
        "Schönheim Bound",
        "Lotto Wheel"
      ]
    },
    "en": {
      "what": "**Lottery Wheeling System (Covering Design)**: Given pool size $n$, ticket size $k$, and guarantee size $g$, constructs a small family of $k$-subsets (tickets) so that every $g$-subset of drawn numbers is contained in at least one ticket. Mathematically this is a combinatorial **covering design** $C(n, k, g)$, studied since **Paul Turán** (`1941`), **Erdős & Hanani** (`1963`), and **Johanan Schönheim**'s `1964` lower bound.",
      "formulas": [
        {
          "tex": "L_{\\text{Schönheim}}(n,k,g) = \\left\\lceil \\frac{n}{k} \\left\\lceil \\frac{n-1}{k-1} \\cdots \\left\\lceil \\frac{n-g+1}{k-g+1} \\right\\rceil \\cdots \\right\\rceil \\right\\rceil \\ge \\left\\lceil \\frac{\\binom{n}{g}}{\\binom{k}{g}} \\right\\rceil",
          "caption": "True Schönheim (1964) iterated ceiling bound (gives $6$ for $(6,3,2)$) vs. the weaker volume bound (gives $5$)"
        },
        {
          "tex": "\\bigcup_{S \\in \\mathcal{F}} \\binom{S}{g} = \\binom{\\{1,\\dots,n\\}}{g}",
          "caption": "Full-coverage requirement: tickets cover all $\\binom{n}{g}$ target $g$-subsets"
        }
      ],
      "usage": "One-way constructor with no extra parameters. Enter `n, k, g` ($n \\le 20$ and $\\binom{n}{k} \\le 50000$); for `6, 3, 2`, greedy set cover emits `7` tickets covering all `15` pairs (the theoretical optimum is $C(6,3,2) = 6$).",
      "tips": [
        "Minimum covering design is NP-hard; greedy set cover is fast and guarantees full coverage but can exceed the true optimum by a few tickets (e.g., `7` vs. optimal `6` for `(6,3,2)`).",
        "Computes standard 3-parameter covering designs $C(n,k,g)$ (guaranteeing all $g$ numbers matched); 4-parameter conditional wheels $C(n,k,m,g)$ are not included.",
        "Input is capped at $n \\le 20$ and $\\binom{n}{k} \\le 50000$; larger optimal wheels are normally obtained from precomputed tables (e.g., the La Jolla Covering Repository)."
      ],
      "examples": [
        {
          "in": "6, 3, 2",
          "out": "票面数 = 7",
          "desc": "6 choose 3 covering all 15 pairs (greedy 7 tickets; optimum is 6)",
          "run": {
            "dir": "run",
            "match": "contains"
          }
        },
        {
          "in": "7, 3, 2",
          "out": "票面数 = 7",
          "desc": "7 choose 3 covering all 21 pairs (exact Fano-plane Steiner triple system: 7 tickets)",
          "run": {
            "dir": "run",
            "match": "contains"
          }
        }
      ],
      "aka": [
        "Lottery Wheeling",
        "Covering Design",
        "Lotto Wheel",
        "Abbreviated Wheel",
        "Combinatorial Covering",
        "Set Cover Wheel",
        "Schönheim Covering",
        "Steiner Triple System",
        "Systèmes Réducteurs",
        "Wheel Generator",
        "Guarantee Wheel",
        "Combinatorial Lottery System"
      ]
    }
  },
  "e3-crossword": {
    "zh": {
      "what": "**纵横填字网格回溯求解器（Crossword Grid Solver）**：在带黑格（`#`）的矩形棋盘上识别所有长度 $\\ge 2$ 的横向与纵向连续槽位，并根据用户提供的候选词表完成交叉约束回溯填词。现代纵横字谜由记者 **Arthur Wynne** 创作，于 `1913` 年 `12` 月 `21` 日首发于《纽约世界报》（*New York World*）。",
      "tips": [
        "词库须由用户在 `words` 参数中显式提供（每词至少覆盖盘面所需槽位），本工具不内置英/法语全量词典，也不解析文字谜面（Clue）或箭头格（Mots Fléchés）。",
        "网格中预填的固定字母须与候选词交叉位严格一致，若某槽位在词表中找不到等长且交叉匹配的词会立即回溯剪枝。",
        "如原题属于密码填字（Codeword / 数字代字母）或含双字提示格，请先按交叉长度筛选候选词表再导入本回溯器。"
      ]
    },
    "en": {
      "what": "**Crossword Grid Backtracking Solver**: Extracts all horizontal and vertical slots of length $\\ge 2$ separated by `#` blocks on a rectangular board and fills them via constraint-propagated backtracking from a user-supplied word bank. The modern crossword was invented by **Arthur Wynne** and first published in the *New York World* on December `21`, `1913`.",
      "tips": [
        "Candidate words must be supplied explicitly via the `words` parameter; no built-in dictionary, text-clue NLP, or arrow-box (Mots Fléchés) parser is included.",
        "Pre-filled letters on the grid act as hard intersection constraints that prune incompatible words immediately.",
        "For Codeword (numbered-letter) puzzles or cryptic crosswords, filter candidate words by slot length and pattern first before running this grid filler."
      ],
      "aka": [
        "Crossword Solver",
        "Crossword Grid Filler",
        "Fill-In Crossword",
        "Criss-Cross Solver",
        "Grid Word Placement",
        "Word Fit Solver",
        "Backtracking Crossword",
        "Mots Croisés",
        "Mots Fléchés",
        "Mots Codés",
        "Arrowword Grid",
        "Crossword Backtracker"
      ]
    }
  },
  "e3-hexword": {
    "zh": {
      "tips": [
        "本工具为通用交错行六邻域（Hex Lattice）无重复格路径搜索器，需由用户提供待查词表 `words`；并不内置商用字词游戏（如 AlphaBetty Saga 或 Alphamo）的专属棋盘机制、加分格或官方词库。",
        "奇数行默认向右错开半格（odd-r 交错布局），因此偶数行与奇数行的斜邻坐标偏移不同；请确保输入行与题面奇偶错位方向一致。",
        "路径搜索严格禁止重复经过同一格子，支持列出每条命中路径的起止与逐格坐标。"
      ]
    },
    "en": {
      "tips": [
        "This is a generic staggered-row 6-neighbor (hex lattice) simple-path word finder using an explicit `words` list—independent of commercial game mechanics, bonus tiles, or proprietary lexicons (such as AlphaBetty Saga or Alphamo).",
        "Odd rows are shifted half a column right (odd-r offset layout), so diagonal neighbor indices differ between even and odd rows; verify your board's stagger parity before searching.",
        "Each cell may be visited at most once per word path; matches report full cell coordinate chains."
      ],
      "aka": [
        "Hex Word Finder",
        "Hexagonal Word Search",
        "Hex Grid Word Path",
        "6-Neighbor Word Search",
        "Honeycomb Word Solver",
        "Odd-R Hex Path",
        "Hex Boggle Solver",
        "Staggered Grid Word Search",
        "AlphaBetty-Style Hex Grid",
        "Alphamo-Style Hex Grid",
        "Grille Hexagonale Mots",
        "Hex Lattice DFS"
      ]
    }
  },
  "e3-kakuro": {
    "zh": {
      "what": "**数和谜题求解器（Kakuro / Cross Sums）**：被称为“数学版纵横字谜”的经典数字逻辑谜题——每段连续横向或纵向白格须填入互不重复的 `1`–`9` 数字，使其和恰好等于左端或上端斜线格标注的目标和。该谜题最早由加拿大谜题作者 **Jacob E. Funk** 创作并于 `1950` 年 `5` 月发表于美国戴尔杂志（原名 *Cross Sums*），`1980` 年引入日本由 **Nikoli** 推广并于 `1986` 年简称为 **Kakuro**（加算クロス）。",
      "tips": [
        "常见唯一分解（Magic Blocks）是手工与剪枝突破口：2 格和 `3={1,2}`、`4={1,3}`、`16={7,9}`、`17={8,9}`；3 格和 `6={1,2,3}`、`24={7,8,9}`。",
        "线索格严格采用 `下和\\右和` 格式（如 `16\\` 仅向下、`\\4` 仅向右、`17\\23` 双向均有），`#` 表实心黑格、`.` 表待填白格（可预填已知数字）。",
        "仅支持标准 `1`–`9` 不重复规则（上限 `12×12`），不支持允许填 `0` 的 Kakuro-Zero 变体或单格提示模式。"
      ],
      "aka": [
        "数和谜题",
        "数和求解器",
        "Kakuro 求解器",
        "数字填字",
        "加算纵横",
        "交叉求和谜题",
        "Kakuro",
        "Cross Sums",
        "Kasan Kurosu",
        "Kakro",
        "Solveur Kakuro",
        "Number Crossword"
      ]
    },
    "en": {
      "what": "**Kakuro Solver (Cross Sums)**: A numerical crossword logic puzzle in which each contiguous horizontal or vertical run of white cells must be filled with distinct digits `1`–`9` summing to the clue printed in its leading slash cell. Created by **Jacob E. Funk** as *Cross Sums* in *Dell Pencil Puzzles* (`1950`), it was popularized in Japan by **Nikoli** (`1980`) and named **Kakuro** (*kasan kurosu*) in `1986`.",
      "tips": [
        "Unique sum combinations (magic blocks) anchor deductions: 2-cell sums `3={1,2}`, `4={1,3}`, `16={7,9}`, `17={8,9}`; 3-cell sums `6={1,2,3}` and `24={7,8,9}`.",
        "Clue cells use `down\\across` syntax (`16\\` down-only, `\\4` across-only, `17\\23` both), `#` marks solid black blocks, and `.` marks empty white cells.",
        "Enforces standard distinct `1`–`9` digits (up to `12×12`); Kakuro-Zero (allowing `0`) and single-cell hint reveal are not included."
      ],
      "aka": [
        "Kakuro",
        "Kakuro Solver",
        "Cross Sums",
        "Kasan Kurosu",
        "Kakro",
        "Number Crossword",
        "Digit Sum Puzzle",
        "Magic Block Solver",
        "Nikoli Kakuro",
        "Solveur Kakuro",
        "Sum Crossword",
        "Arithmetic Crossword"
      ]
    }
  },
  "e3-minesweeper": {
    "zh": {
      "what": "**扫雷确定性推理与概率求解器（Minesweeper Solver）**：对标准扫雷局部盘面（`0`–`8` 数字格、`.`/`?` 未知格、`*`/`F` 已知雷）执行约束传播与连通前沿精确枚举，找出必然安全格、必然地雷格并计算剩余未知格的精确含雷概率。现代扫雷由 **Robert Donner** 与 **Curt Johnson** 于 `1990` 年为微软 Windows 娱乐包开发（`1992` 年随 Windows 3.1 普及），数学家 **Richard Kaye** 于 `2000` 年证明一般扫雷一致性判定属 NP 完全问题。",
      "tips": [
        "注意与 Picture Sweep 等按行列总雷数提示的玩法区分：本求解器严格遵循经典扫雷 8 邻域计数规则（数字格自身绝不是雷，上限为 `8`）。",
        "当未知前沿包含多个互相独立的连通分量且题目给出全局剩余总雷数 `mines` 时，填写 `mines` 可触发全局组合计数，往往能额外推出局部无法确定的必安格或必雷格。",
        "若所有剩余候选格的概率均介于 `0%` 与 `100%` 之间，说明盘面存在经典“二选一”或概率博弈，优先点选含雷概率最低的格子。"
      ]
    },
    "en": {
      "what": "**Minesweeper Deduction & Probability Solver**: Applies constraint propagation and exact frontier-component enumeration to Minesweeper boards (`0`–`8` clues, `.`/`?` unknown, `*`/`F` flagged mines), identifying 100%-safe cells, 100%-certain mines, and exact mine probabilities. Popularized by **Robert Donner** and **Curt Johnson** (`1990`, Microsoft Windows Entertainment Pack; bundled in Windows 3.1 in `1992`), Minesweeper consistency was proved NP-complete by **Richard Kaye** (`2000`).",
      "tips": [
        "Distinct from Picture Sweep (which uses Nonogram-like row/column counts): this solver enforces classical 8-neighbor Minesweeper clues (`0`–`8`, clue cells themselves are never mines).",
        "Supplying the optional total `mines` count enables global counting across disconnected frontier components, often resolving cells that look ambiguous locally.",
        "When every remaining frontier cell has probability strictly between `0%` and `100%`, pick the cell with the lowest exact mine probability."
      ],
      "aka": [
        "Minesweeper Solver",
        "Minesweeper Probability",
        "Minefield Deduction",
        "Minesweeper Analyzer",
        "Frontier Enumeration Solver",
        "Safe Cell Finder",
        "Classic Minesweeper",
        "Windows Minesweeper",
        "Solveur Démineur",
        "Démineur",
        "Mine Constraint Solver",
        "NP-Complete Minesweeper"
      ]
    }
  },
  "e3-mrz": {
    "zh": {
      "what": "**机读区 MRZ 解析与校验（ICAO Doc 9303）**：解析并核验国际旅行证件底部的机读区（Machine Readable Zone）字段与 `7-3-1` 加权模 `10` 校验位，支持标准 `TD3` 护照（`2×44`）、`TD1` 身份证/居留证（`3×30`）与 `TD2` 证件（`2×36`）。MRZ 规范由国际民航组织 **ICAO Doc 9303**（`1980` 年首版）制定；欧盟 `2019/1157` 法规自 `2021` 年起统一将欧盟各国（含法国新版）身份证纳入标准 `TD1` 格式。",
      "tips": [
        "2021 年前发行的旧版法国国民身份证（旧版 2×36 塑料蓝卡 `IDFRA...`）虽同为 `2×36` 尺寸，但其字段切片与校验位布局不同于标准 ICAO `TD2`；本工具按标准 ICAO Doc 9303 解析，适用于 `2021` 年后欧盟统一 `TD1` 新版身份证及各国标准护照，不兼容旧版法式 `CNI`。",
        "姓名字段中 `<<` 分隔姓氏与名字，单个 `<` 既作词间空格也作行尾填充；字符映射为 `0`–`9`→`0..9`、`A`–`Z`→`10..35`、`<`→`0`。",
        "本工具为纯本地离线解析与校验器，不生成伪造 MRZ 编码；测试时建议使用 ICAO Doc 9303 官方公开样例（如 `UTO` 虚构国别码），切勿上传真实个人证件信息。"
      ],
      "aka": [
        "护照机读区解析",
        "MRZ 校验",
        "机读区解码",
        "ICAO 9303 解析",
        "护照校验位验证",
        "欧盟身份证 MRZ",
        "MRZ",
        "ICAO Doc 9303",
        "TD1 TD2 TD3",
        "Passport MRZ Parser",
        "Machine Readable Zone",
        "MRZ Passeport"
      ]
    },
    "en": {
      "what": "**MRZ Parser & Checksum Validator (ICAO Doc 9303)**: Decodes and validates Machine Readable Zone lines on passports (`TD3`, `2×44`), modern ID cards (`TD1`, `3×30`), and `TD2` travel documents (`2×36`), checking all `7-3-1` weighted mod-`10` check digits. Standardized in **ICAO Doc 9303** (first edition `1980`), with `TD1` mandated across European Union national ID cards by **Regulation (EU) 2019/1157** (effective `2021`).",
      "tips": [
        "Pre-`2021` legacy French national ID cards (`IDFRA...`, `2×36`) use a proprietary national layout that differs from standard ICAO `TD2`; this parser follows strict ICAO Doc 9303 (`TD1`/`TD2`/`TD3`), supporting post-`2021` EU `TD1` ID cards and standard passports only.",
        "In name fields, `<<` separates surname from given names and single `<` acts as space/padding; check digits map `0`–`9`→`0..9`, `A`–`Z`→`10..35`, `<`→`0` with repeating weights `7, 3, 1` mod `10`.",
        "Parse and validate only (no MRZ generator); test with official ICAO Doc 9303 sample strings (country `UTO`) rather than real personal IDs."
      ],
      "aka": [
        "MRZ",
        "MRZ Parser",
        "MRZ Validator",
        "Machine Readable Zone",
        "ICAO Doc 9303",
        "Passport MRZ",
        "TD1 ID Card MRZ",
        "TD2 MRZ",
        "TD3 Passport",
        "MRZ Check Digit",
        "EU ID Card MRZ",
        "MRZ Passeport"
      ]
    }
  },
  "e3-staff": {
    "zh": {
      "what": "**五线谱音符与 MIDI / ABC 换算（Musical Staff Notation）**：将科学音高记号（`C4`、`F#4`、`Bb3`）或法语唱名（`Do4`、`Fa#4`、`Sib3`）同步转换为 ASCII 高音谱表位置、MIDI 编号、十二平均律频率（Hz）及 ABC 记谱串。现代五线谱与唱名体系源自意大利修士 **Guido of Arezzo**（约 `1025` 年创制四线谱与 *ut–re–mi–fa–sol–la* 唱名），数字音乐接口 **MIDI 1.0** 发布于 `1983` 年，文本乐谱格式 **ABC Notation** 由 **Chris Walshaw** 于 `1993` 年创立。",
      "tips": [
        "每个音符都必须附带八度数字（如 `C4`、`Do4`、`Bb3`），不可省略为单纯的 `C` 或 `Do`；同时支持国际音名 `C D E F G A B` 与法语唱名 `Do Re Mi Fa Sol La Si`。",
        "ASCII 字符五线谱固定按**高音谱号**（五条线自下而上为 `E4–G4–B4–D5–F5`，支持下加一线 `C4` 等加线）绘制，且不额外标出 `#`/`b` 临时升降记号；精确半音请核对同步输出的 MIDI 编号、频率（Hz）与 ABC 串（`^` 表升、`_` 表降）。",
        "本工具为纯文本音高换算与预览，不支持低音/中音谱号切换、点击识谱或音频合成播放；请勿与“音乐五线谱字母替换密码”混淆。"
      ],
      "aka": [
        "五线谱音符换算",
        "高音谱表音高",
        "唱名转 MIDI",
        "科学音高记号",
        "十二平均律频率",
        "ABC 记谱转换",
        "Musical Staff",
        "Treble Clef Notes",
        "Scientific Pitch to MIDI",
        "ABC Notation",
        "Portée Musicale",
        "Solfège to Hz"
      ]
    },
    "en": {
      "what": "**Musical Staff, MIDI & ABC Pitch Converter**: Translates scientific pitch names (`C4`, `F#4`, `Bb3`) and French solfège (`Do4`, `Fa#4`, `Sib3`) into an ASCII treble-clef staff, MIDI note numbers, equal-temperament frequencies (Hz), and ABC notation. Modern staff notation and solfège trace back to **Guido of Arezzo** (c. `1025`), **MIDI 1.0** was standardized in `1983`, and **ABC notation** was invented by **Chris Walshaw** in `1993`.",
      "tips": [
        "Every note must include an explicit octave number (`C4`, `Do4`, `Bb3`); both scientific pitch (`C–B`) and French solfège (`Do–Si`) are accepted.",
        "The ASCII staff uses the **treble clef** (`E4–G4–B4–D5–F5` bottom to top) and does not draw `#`/`b` accidental symbols on the lines; read exact semitone alterations from the MIDI numbers, Hz frequencies, and ABC notation (`^` sharp, `_` flat).",
        "Text-only converter with no bass/alto clef switch, graphical click-to-read sheet, or audio playback; distinct from musical-staff letter-substitution ciphers."
      ],
      "aka": [
        "Musical Staff",
        "Treble Clef Notation",
        "Pitch to MIDI",
        "Note Frequency Hz",
        "ABC Notation",
        "Scientific Pitch Notation",
        "French Solfège",
        "Equal Temperament",
        "Staff Note Converter",
        "Portée Musicale",
        "Music Note Chart",
        "MIDI Note Number"
      ]
    }
  },
  "e3-tectonic": {
    "zh": {
      "what": "**Tectonic / Suguru 区域填数求解器**：将棋盘划分为若干不规则连通区域，要求每个含 $k$ 格的区域恰好填入 `1`–`k` 各一次，且任意两个含相同数字的格子在八邻域（上下左右及四条对角线）内不得接触。该谜题由日本著名谜题设计师 **Naoki Inaba（稻叶直贵）** 于 `2001` 年创作（原名 *Number Blocks* / ナンバーブロック），在欧美以 **Suguru**、**Tectonic** 与 **Kemaru** 之名广为流行。",
      "tips": [
        "输入分为上下两段并以独占一行的 `---` 隔开：上段用字母/符号标注每格所属区域（同字符归同区），下段填写已知数字（空格用 `.` 或 `0`），两段行列数须完全一致。",
        "任何区域的合法填值区间自动由该区格数 $|R|$ 决定（如 1 格区必填 `1`，5 格区填 `1`–`5`），与传统数独不同，行列内可以出现重复数字，只要不处于八邻域接触即可。",
        "斜对角（45° 相邻）同样禁止同数字，是手工推理与回溯剪枝最容易遗漏的约束。"
      ]
    },
    "en": {
      "what": "**Tectonic / Suguru Region Puzzle Solver**: Partitions a grid into irregular regions where each $k$-cell region must contain every digit `1`..`k` once, with no two identical digits touching orthogonally or diagonally (8-neighbor King-move separation). Invented in `2001` by Japanese puzzle designer **Naoki Inaba** as *Number Blocks* (*Nanba Burokku*), and published worldwide as **Suguru**, **Tectonic**, and **Kemaru**.",
      "tips": [
        "Separate the region-label grid (top) and known-digit grid (bottom, using `.` or `0` for blanks) with a standalone `---` line; both blocks must share identical dimensions.",
        "Each region's allowed digits are `1..|R|` based on its cell count; unlike Sudoku, rows and columns may repeat digits as long as identical numbers never touch in any of the 8 surrounding cells.",
        "Diagonal adjacency is forbidden too—often the key deduction rule separating valid placements."
      ],
      "aka": [
        "Tectonic",
        "Tectonic Solver",
        "Suguru",
        "Suguru Solver",
        "Kemaru",
        "Number Blocks",
        "Nanba Burokku",
        "Ripple Effect Variant",
        "Naoki Inaba Puzzle",
        "Region Digit Puzzle",
        "8-Neighbor Region Puzzle",
        "Solveur Tectonic"
      ]
    }
  },
  "e4-alphuck": {
    "zh": {
      "what": "**Alphuck 深奥编程语言（Brainfuck 字母替换变体）**：瑞士开发者 **Urban Müller** 于 `1993` 年创造的极简图灵完备语言 **Brainfuck** 的等价单字母替换衍生方言，用 8 个拉丁字母（`e i a c p s j o`）一一替代 Brainfuck 的 `+ - > < [ ] . ,` 八条指令，使可执行代码外观酷似无意义英文词串。",
      "tips": [
        "重要区别：本工具的 `encode` 仅做 **Brainfuck 源码 → Alphuck 指令**的一对一字符替换，不会把普通英文明文自动编译成打印该明文的 Alphuck 程序；如需从纯文本生成代码，请先用 Brainfuck 文本生成器得到 BF 源码再转写。",
        "`decode` 方向运行内置 `30,000` 格 8 位循环纸带解释器（单格值 `0`–`255` 模 256 回绕），可通过 `input` 提供标准输入字节，通过 `maxSteps`（默认 `5,000,000`）防止死循环挂死。",
        "映射表固定为 `e=+`、`i=-`、`a=>`、`c=<`、`p=[`、`s=]`、`j=.`、`o=,`，其余字母与空白在执行时自动视作注释忽略。"
      ],
      "aka": [
        "Alphuck 语言",
        "字母 Brainfuck",
        "Brainfuck 字母方言",
        "深奥编程语言 Alphuck",
        "BF 字母替换",
        "Alphuck 解释器",
        "Alphuck",
        "Alphuck Language",
        "Alphuck Interpreter",
        "Brainfuck Letter Variant",
        "Langage Alphuck",
        "Esoteric BF Dialect"
      ]
    },
    "en": {
      "what": "**Alphuck Esoteric Language (Brainfuck Substitution Variant)**: A trivial-substitution derivative of **Urban Müller**'s `1993` Turing-complete minimalist language **Brainfuck**, replacing its 8 punctuation commands (`+ - > < [ ] . ,`) with the 8 letters `e i a c p s j o` so executable programs resemble alphabetic text.",
      "tips": [
        "Important distinction: `encode` translates **Brainfuck source** to Alphuck tokens 1-to-1; it does not synthesize a print program from arbitrary plaintext (convert plaintext to Brainfuck first if needed).",
        "`decode` executes the program on a `30,000`-cell 8-bit wrapping tape VM with optional `input` and `maxSteps` guard (default `5,000,000`) against infinite loops.",
        "Fixed mapping: `e=+`, `i=-`, `a=>`, `c=<`, `p=[`, `s=]`, `j=.`, `o=,`; all other characters are ignored as comments."
      ],
      "aka": [
        "Alphuck",
        "Alphuck Language",
        "Alphuck Interpreter",
        "Alphuck Esoteric Language",
        "Brainfuck Substitution",
        "Letter Brainfuck",
        "BF Letter Variant",
        "Esolang Alphuck",
        "Langage Alphuck",
        "Trivial Brainfuck Substitution",
        "Alphabetic Brainfuck",
        "Alphuck VM"
      ]
    }
  },
  "e4-binaryfuck": {
    "zh": {
      "what": "**Binaryfuck 二进制深奥编程语言**：将 **Urban Müller**（`1993`）的 **Brainfuck** 八条指令按固定 `3` 比特二进制操作码编码的衍生方言（`000=>`、`001=<`、`010=+`、`011=-`、`100=.`、`101=,`、`110=[`、`111=]`），整段程序仅由 `0` 与 `1` 构成，常在 CTF 中伪装为普通二进制比特流。",
      "tips": [
        "`encode` 将现有 **Brainfuck 源码**转为 3-bit Binaryfuck 比特串（并非直接把普通英文明文编译成打印程序）；`decode` 则按每 3 位拆解并在 30,000 格 8 位纸带 VM 上执行输出结果。",
        "解码端自动忽略空格与换行，但有效 `0`/`1` 总位数必须是 `3` 的整数倍；部分大整数打包变体会在最前附加 1 个哨兵位 `1`（导致总位长满足 $3k+1$），遇到此类题目请先去掉首位 `1`。",
        "在 CTF 中遇到长度是 3 的倍数、直接按 8-bit ASCII 解码乱码、且频繁出现 `010`（`+`）长连串的二进制串时，可优先怀疑 Binaryfuck。"
      ],
      "aka": [
        "Binaryfuck 语言",
        "二进制 Brainfuck",
        "3 位 BF 方言",
        "01 深奥语言",
        "二进制深奥编程语言",
        "Binaryfuck 解释器",
        "Binaryfuck",
        "Binaryfuck Language",
        "3-Bit Brainfuck",
        "Binary BF",
        "Langage Binaryfuck",
        "Esolang Binaryfuck"
      ]
    },
    "en": {
      "what": "**Binaryfuck Esoteric Language**: A `3`-bit binary encoding of **Urban Müller**'s `1993` **Brainfuck** instruction set (`000=>`, `001=<`, `010=+`, `011=-`, `100=.`, `101=,`, `110=[`, `111=]`), turning executable Brainfuck programs into pure `0`/`1` bitstreams often disguised as raw binary data in CTF challenges.",
      "tips": [
        "`encode` translates **Brainfuck source** into 3-bit opcodes (it does not compile plain text into a printing program); `decode` executes the 3-bit program on a 30,000-cell 8-bit tape VM.",
        "Whitespace is ignored, and total `0`/`1` bits must be divisible by `3`; if a challenge uses integer-packed Binaryfuck with a leading sentinel `1` bit (length $3k+1$), strip that leading `1` first.",
        "CTF fingerprint: a bitstring whose length is a multiple of `3` (not valid 8-bit ASCII) with long repeated runs of `010` (`+`)."
      ],
      "aka": [
        "Binaryfuck",
        "Binaryfuck Language",
        "Binaryfuck Interpreter",
        "3-Bit Brainfuck",
        "Binary Brainfuck",
        "Bitwise Brainfuck",
        "01 Esolang",
        "Langage Binaryfuck",
        "Trivial Brainfuck Binary",
        "BF 3-Bit Opcodes",
        "Binaryfuck VM",
        "Esoteric Binary Language"
      ]
    }
  },
  "e4-charabia": {
    "zh": {
      "what": "**拉丁黑话（Charabia Latin / Mock Latin）**：将每个单词的字母整体倒序后追加拉丁风格后缀（默认 `-US`）的趣味伪拉丁语变体。法语词 *charabia* 原指“晦涩难懂的胡言乱语”，此类“倒序 + `-us`/`-um`/`-ix` 后缀”文字游戏源自欧洲常见的戏谑假拉丁语（Dog Latin / *latin de cuisine*）文字娱乐与谜题混淆。",
      "tips": [
        "解码端仅自动剥离以下 `12` 个固定两字母后缀（且仅在词长 $>2$ 时触发）：`US`、`UM`、`IS`、`ES`、`OS`、`AS`、`IX`、`AX`、`EX`、`OX`、`ER`、`OR`；若编码时使用了此列表之外或非两字母的自定义 `suffix`，解码将无法自动去除。",
        "固有歧义：若某个原词倒序后本身恰好以 `US`/`ER` 等双字母结尾且编码未加后缀，解码器也会误剥两字母，因此仅适合与已知规则配对使用。",
        "仅反转连续字母词段，数字、空格与标点符号保持原位不动。"
      ],
      "aka": [
        "拉丁黑话",
        "伪拉丁语倒写",
        "胡言拉丁语",
        "单词倒序加后缀",
        "假拉丁文",
        "法式拉丁黑话",
        "Charabia Latin",
        "Mock Latin",
        "Dog Latin",
        "Latin de Cuisine",
        "Reverse Word Suffix",
        "Pseudo-Latin"
      ]
    },
    "en": {
      "what": "**Charabia Latin (Mock-Latin Word Reversal)**: A playful pseudo-Latin word obfuscation that reverses each word and appends a Latin-sounding ending (default `-US`). Drawing from French *charabia* (\"gibberish\") and European mock-Latin (*latin de cuisine* / dog Latin) word games, it creates humorous cipher-like text.",
      "tips": [
        "Decoding strips only 12 built-in two-letter endings when word length $> 2$: `US`, `UM`, `IS`, `ES`, `OS`, `AS`, `IX`, `AX`, `EX`, `OX`, `ER`, `OR`; custom suffixes outside this set are not stripped automatically.",
        "Inherent ambiguity: any word whose natural reversal ends in one of those 12 bigrams can collide with an encoded form, so treat decoding as heuristic unless the suffix convention is known.",
        "Punctuation, digits, and whitespace stay in place while only alphabetic word tokens are reversed."
      ],
      "aka": [
        "Charabia Latin",
        "Mock Latin",
        "Dog Latin",
        "Pseudo-Latin",
        "Latin de Cuisine",
        "Reversed Latin Slang",
        "Word-Reversal Suffix",
        "Pig Latin Variant",
        "French Gibberish Latin",
        "Suffix Reversal Cipher",
        "Latinized Reversal",
        "Charabia"
      ]
    }
  },
  "e4-codabar": {
    "zh": {
      "what": "**Codabar 条形码（NW-7 / USD-4）**：由 **Pitney Bowes** 旗下 **Monarch Marking Systems** 于 `1972` 年开发的自校验离散型一维条形码（后标准化为 **ANSI/AIM BC3-1995**），支持数字 `0`–`9`、六个符号（`-`、`$`、`:`、`/`、`.`、`+`）及四个起止保护符（`A`–`D`）。因无需高昂印刷精度即可被早期光学扫描器可靠识读，曾广泛应用于血库标本、图书馆借阅标签与联邦快递早期运单。",
      "tips": [
        "每字符由 `7` 根交替条空（`4` 条 `3` 空）组成，`1` 表示窄元素、`2` 表示宽元素；标准起始/终止保护符为 `A`–`D`（部分旧文献亦称 `T`/`N`/`*`/`E`），默认包裹在 `A ... A` 中。",
        "标准差异披露：本工具对加号 `+` 采用 `1122222`（5 宽 2 窄）宽窄模式，而官方 ANSI/AIM BC3-1995 规范定义的 `+` 为 `1121212`（3 宽条 4 窄空）；跨系统校验含 `+` 的 Codabar 条码时请注意核对。",
        "解码端仅识别空格分隔的 `1`/`2` 宽窄串（且须保留起止符），不直接解析 `0`/`1` 黑白模块位图串，亦不支持可选 Mod-16 校验位附加。"
      ],
      "aka": [
        "Codabar 条形码",
        "库德巴码",
        "NW-7 条码",
        "USD-4 条码",
        "血库条形码",
        "图书馆条形码",
        "Codabar",
        "ANSI/AIM BC3",
        "Code 2 of 7",
        "ABC Codabar",
        "Code-Barres Codabar",
        "Monarch Barcode"
      ]
    },
    "en": {
      "what": "**Codabar Barcode (NW-7 / USD-4)**: A discrete, self-checking 1D linear barcode developed by **Pitney Bowes / Monarch Marking Systems** in `1972` and standardized as **ANSI/AIM BC3-1995**. Encoding `0`–`9`, six symbols (`-`, `$`, `:`, `/`, `.`, `+`), and four start/stop guards (`A`–`D`), it was widely adopted by blood banks, libraries, and early courier airbills.",
      "tips": [
        "Each character uses `7` alternating bars/spaces (`4` bars, `3` spaces) encoded as narrow (`1`) or wide (`2`), framed by start/stop guards `A`–`D` (alternatively `T`/`N`/`*`/`E` in legacy docs; default `A ... A`).",
        "Spec divergence note: this implementation encodes `+` as `1122222`, whereas the official ANSI/AIM BC3-1995 standard defines `+` as `1121212` (3 wide bars, 4 narrow elements); verify `+` when interoperating with industrial scanners.",
        "Decoding expects space-separated `1`/`2` width tokens with start/stop guards—not raw `0`/`1` module bitstrings—and does not append an optional Mod-16 check digit."
      ],
      "aka": [
        "Codabar",
        "Codabar Barcode",
        "NW-7",
        "USD-4",
        "ABC Codabar",
        "Code 2 of 7",
        "ANSI/AIM BC3-1995",
        "Monarch Barcode",
        "Library Barcode",
        "Blood Bank Barcode",
        "Ames Code",
        "Code-Barres Codabar"
      ]
    }
  },
  "e4-code93": {
    "zh": {
      "what": "**Code 93 条形码（AIM USS-93）**：由 **Intermec** 公司的 **David Allais** 于 `1982` 年设计（标准化为 **AIM USS-93** / ANSI/AIM BC5）的连续高密度一维条形码，旨在替代 Code 39 并提供更高信息密度与强制双模 `47` 校验位（`C` 与 `K`）。每个字符占 `9` 个模块（含 `3` 条 `3` 空），通过四个控制移位符号 `($)`、`(%)`、`(/)`、`(+)` 可无损扩展至完整 `128` 字符 ASCII。",
      "tips": [
        "标准校验位 `C` 按从右向左 `1..20` 循环加权模 `47` 计算，而官方 AIM USS-93 规定第二校验位 `K` 的最大权重为 `15`；本实现为 `K` 同样使用上限 `20`，因此当符号序列长度超过 `15` 时，本工具计算的 `K` 位会与商用扫描器产生分歧。",
        "编码端映射 Full-ASCII 时，将 `$`、`%` 与 `+` 转写为两字符移位对 `(/)D`、`(/)E`、`(/)K`（而非直接占用 43 个原生单符号码位 `39`/`42`/`41`）；解码端同时兼容原生单符号与双符号移位两种写法。",
        "完整条码固定以起始码 `*`（`101011110`）开头，并在末尾终止码 `*` 后附加 `1` 位结束黑条 `1`；本工具按标准 AIM 编号 `43=($)`、`44=(%)`、`45=(/)`、`46=(+)` 实现。"
      ],
      "aka": [
        "Code 93 条形码",
        "93 码",
        "USS-93 条码",
        "双校验位条形码",
        "全 ASCII 条码",
        "高密度一维条码",
        "Code 93",
        "Code93",
        "AIM USS-93",
        "ANSI/AIM BC5",
        "Code-Barres 93",
        "Full ASCII Code 93"
      ]
    },
    "en": {
      "what": "**Code 93 Barcode (AIM USS-93)**: A continuous, high-density 1D barcode designed by **David Allais** at **Intermec** in `1982` (standardized as **AIM USS-93** / ANSI/AIM BC5) as a denser successor to Code 39 with mandatory dual modulo-`47` check characters (`C` and `K`). Each symbol spans `9` modules (`3` bars, `3` spaces) and supports full `128`-character ASCII via four control shift symbols: `($)`, `(%)`, `(/)`, and `(+)`.",
      "tips": [
        "Under AIM USS-93, check digit `C` cycles weights `1..20` mod `47` while `K` cycles `1..15`; this implementation uses weight cap `20` for both `C` and `K`, so `K` diverges from industrial scanners once the payload exceeds `15` codewords.",
        "When encoding ASCII `$`, `%`, and `+`, the encoder emits two-symbol Full-ASCII shift pairs (`(/)D`, `(/)E`, `(/)K`) instead of their native single-symbol values (`39`, `42`, `41`), whereas the decoder accepts both forms.",
        "Frames follow `*` (`101011110`) + payload + `C` + `K` + `*` + termination bar `1`, using standard AIM shift indices `43=($)`, `44=(%)`, `45=(/)`, `46=(+)`."
      ],
      "aka": [
        "Code 93",
        "Code93",
        "Code 93 Barcode",
        "USS-93",
        "AIM USS-93",
        "ANSI/AIM BC5",
        "Code 93 Extended",
        "Full ASCII Code 93",
        "Dual Checksum Barcode",
        "Intermec Code 93",
        "Code-Barres 93",
        "Modulo-47 Barcode"
      ]
    }
  },
  "e4-crypt": {
    "zh": {
      "what": "**Unix `crypt()` 口令哈希（MD5-crypt / SHA-256-crypt）**：按 POSIX/Linux `/etc/shadow` 模块化密码格式（MCF）计算带盐多轮口令派生哈希，支持 `$1$`（MD5-crypt）与 `$5$`（SHA-256-crypt）。传统 Unix `crypt(3)` 始于 `1970` 年代贝尔实验室（Ken Thompson 与 Robert Morris 的 25 轮改良 DES）；`$1$` MD5-crypt 由 **Poul-Henning Kamp** 于 `1994` 年为 FreeBSD 设计，`$5$` SHA-256-crypt 则由 **Ulrich Drepper** 于 `2008` 年为 GNU C 库（glibc）制定。",
      "usage": "单向哈希计算，参数：`algo`（`md5` 输出 `$1$` / `sha256` 输出 `$5$`）、`salt`（盐值，MD5 截取前 `8` 字符、SHA-256 截取前 `16` 字符）及 `rounds`（仅 SHA-256 生效，默认 `5000`）。例如口令 `HELLO` 配合盐 `12345678` 生成 `$1$12345678$RSIQGPs7mrfKzPo1VyBha.`。",
      "tips": [
        "输出使用 Unix `crypt` 专属 64 字符表 `./0-9A-Za-z`（小端字节序重排编码），与标准 RFC 4648 Base64 截然不同。",
        "本工具仅实现 `$1$`（MD5-crypt）与 `$5$`（SHA-256-crypt）正向计算，不含传统 13 字符 DES `crypt`、`$2b$` bcrypt、`$6$` SHA-512-crypt、`$argon2id$`，也不提供字典破解或哈希识别。",
        "`$1$` 仅迭代 `1000` 轮 MD5，在现代 GPU 面前已不再安全；生产系统口令存储应选用 Argon2id、scrypt 或高成本 bcrypt。"
      ],
      "examples": [
        {
          "in": "HELLO",
          "out": "$1$12345678$RSIQGPs7mrfKzPo1VyBha.",
          "desc": "MD5-crypt（1000 轮，salt=12345678）",
          "run": {
            "dir": "run",
            "params": {
              "algo": "md5",
              "salt": "12345678"
            }
          }
        },
        {
          "in": "HELLO",
          "out": "$5$12345678$7fv6UgHaCt.Z2t8oeZrEqkHH9VlytL0AwCRcbP4PqGC",
          "desc": "SHA-256-crypt（5000 轮，salt=12345678）",
          "run": {
            "dir": "run",
            "params": {
              "algo": "sha256",
              "salt": "12345678"
            }
          }
        }
      ],
      "aka": [
        "Unix crypt 哈希",
        "Linux shadow 密码哈希",
        "MD5-crypt",
        "SHA-256-crypt",
        "加盐口令哈希",
        "模块化密码格式",
        "Unix crypt()",
        "MCF Hash",
        "FreeBSD MD5 Crypt",
        "glibc SHA256 Crypt",
        "Fonction Hachage Crypt",
        "Shadow Password Hash"
      ]
    },
    "en": {
      "what": "**Unix `crypt()` Password Hash (MD5-crypt / SHA-256-crypt)**: Computes salted, multi-round Modular Crypt Format (MCF) hashes used in Linux/BSD `/etc/shadow`, supporting `$1$` (MD5-crypt) and `$5$` (SHA-256-crypt). Descending from Bell Labs' `1970`s `crypt(3)` (Ken Thompson & Robert Morris), `$1$` was authored by **Poul-Henning Kamp** for FreeBSD (`1994`) and `$5$` by **Ulrich Drepper** for glibc (`2008`).",
      "usage": "One-way password hash with parameters `algo` (`md5` for `$1$` / `sha256` for `$5$`), `salt` (up to `8` chars for MD5, `16` for SHA-256), and `rounds` (SHA-256 only, default `5000`). For example, `HELLO` with salt `12345678` produces `$1$12345678$RSIQGPs7mrfKzPo1VyBha.`.",
      "tips": [
        "Encoding uses the Unix `crypt` alphabet `./0-9A-Za-z` with byte-reordered little-endian packing, incompatible with standard RFC 4648 Base64.",
        "Forward hashing for `$1$` (MD5-crypt) and `$5$` (SHA-256-crypt) only—legacy DES crypt, `$2b$` bcrypt, `$6$` SHA-512-crypt, Argon2id, and password cracking are not included.",
        "`$1$` uses only `1000` MD5 rounds and is deprecated for production security; use Argon2id, scrypt, or high-cost bcrypt for real credentials."
      ],
      "examples": [
        {
          "in": "HELLO",
          "out": "$1$12345678$RSIQGPs7mrfKzPo1VyBha.",
          "desc": "MD5-crypt (1000 rounds, salt=12345678)",
          "run": {
            "dir": "run",
            "params": {
              "algo": "md5",
              "salt": "12345678"
            }
          }
        },
        {
          "in": "HELLO",
          "out": "$5$12345678$7fv6UgHaCt.Z2t8oeZrEqkHH9VlytL0AwCRcbP4PqGC",
          "desc": "SHA-256-crypt (5000 rounds, salt=12345678)",
          "run": {
            "dir": "run",
            "params": {
              "algo": "sha256",
              "salt": "12345678"
            }
          }
        }
      ],
      "aka": [
        "Unix crypt",
        "crypt(3)",
        "MD5-crypt",
        "SHA-256-crypt",
        "Modular Crypt Format",
        "MCF Hash",
        "Linux Shadow Hash",
        "FreeBSD MD5 Crypt",
        "glibc SHA256 Crypt",
        "Salted Password Hash",
        "Fonction Hachage Crypt",
        "POSIX Crypt"
      ]
    }
  },
  "e4-digrafid": {
    "zh": {
      "what": "**Digrafid 双格分数化密码**：将明文两两成对（双字母组 Digraph），通过一组 `3×9` 横格、一组 `9×3` 纵格及居中共享的 `3×3` 数字表映射为三元组坐标，再按固定分块做行转置重组的高级手工古典密码。该密码由美国密码协会（ACA）成员以笔名 **“KNUTE”** 发明，首刊于 `1960` 年 `9–10` 月号《*The Cryptogram*》，融合了 Félix Delastelle 的二分密码（Bifid）与三分密码（Trifid）思想。",
      "usage": "双向 `encode`/`decode`，参数 `grid1Key`（横格关键词，可空）与 `grid2Key`（纵格关键词，可空），27 字符集为 `A`–`Z` 加 `#`。默认空密钥下 `HELLO` 加密为 `HRKRKY`（自动补 `#` 成 6 字符，解码还原 `HELLO`）；密钥 `SECRET`/`KEYWORD` 下 `CIPHER` ↔ `CWQDKO`。",
      "tips": [
        "与 Bifid/Trifid 类似，Digrafid 兼有替换与分数化扩散特性；由于同时引入 27 字符集与第 27 号字符 `#`，不再像 `5×5` 棋盘那样强行合并 `I`/`J`。",
        "本实现将分数化周期固定为每块 `3` 个双字母组（即 `6` 字符一块；若末块不足 6 字符按实际双字母对数转置），暂不提供自定义周期参数。",
        "当输入长度为奇数时加密端会自动在末尾补 `#` 凑成偶数，解码端会自动剥离尾部填充的 `#`。"
      ],
      "examples": [
        {
          "in": "HELLO",
          "out": "HRKRKY",
          "desc": "默认空密钥加密（自动补 # 为 6 字符块）",
          "run": {
            "dir": "encode",
            "params": {}
          }
        },
        {
          "in": "HRKRKY",
          "out": "HELLO",
          "desc": "默认空密钥解密并自动剥离尾部 #",
          "run": {
            "dir": "decode",
            "params": {}
          }
        },
        {
          "in": "CIPHER",
          "out": "CWQDKO",
          "desc": "双关键词加密（grid1Key=SECRET, grid2Key=KEYWORD）",
          "run": {
            "dir": "encode",
            "params": {
              "grid1Key": "SECRET",
              "grid2Key": "KEYWORD"
            }
          }
        }
      ],
      "aka": [
        "Digrafid 密码",
        "双格分数化密码",
        "双字母分数化密码",
        "ACA Digrafid",
        "二分三分混合密码",
        "三表分数化密码",
        "Digrafid",
        "Digrafid Cipher",
        "Chiffre Digrafide",
        "Digraphic Fractionation",
        "KNUTE Cipher",
        "The Cryptogram Digrafid"
      ]
    },
    "en": {
      "what": "**Digrafid Fractionating Cipher**: A classical digraphic fractionating cipher that maps letter pairs through a `3×9` grid, a `9×3` grid, and a shared `3×3` central number square into coordinate triples, then transposes those triples across blocks. Invented by American Cryptogram Association (ACA) member **\"KNUTE\"** and first published in the September–October `1960` issue of *The Cryptogram*, blending Félix Delastelle's Bifid and Trifid concepts.",
      "usage": "Bidirectional `encode`/`decode` with optional `grid1Key` (first `3×9` grid) and `grid2Key` (second `9×3` grid) over the 27-character alphabet `A`–`Z` + `#`. With default empty keys, `HELLO` encrypts to `HRKRKY` (padded with `#` to 6 chars, decoding back to `HELLO`); with keys `SECRET`/`KEYWORD`, `CIPHER` ↔ `CWQDKO`.",
      "tips": [
        "Using a 27-character alphabet (`A`–`Z` plus `#`) avoids merging `I`/`J` while preserving fractionated diffusion across digraph pairs.",
        "Fractionation period is fixed at `3` digraphs (`6` characters per block, with any shorter trailing block transposed over its actual digraph count); custom block periods are not exposed.",
        "Odd-length plaintexts are padded with `#` on `encode`, and trailing `#` characters are stripped automatically on `decode`."
      ],
      "examples": [
        {
          "in": "HELLO",
          "out": "HRKRKY",
          "desc": "Default empty-key encryption (auto-pads # to 6 chars)",
          "run": {
            "dir": "encode",
            "params": {}
          }
        },
        {
          "in": "HRKRKY",
          "out": "HELLO",
          "desc": "Default empty-key decryption (strips trailing #)",
          "run": {
            "dir": "decode",
            "params": {}
          }
        },
        {
          "in": "CIPHER",
          "out": "CWQDKO",
          "desc": "Dual-keyword encryption (grid1Key=SECRET, grid2Key=KEYWORD)",
          "run": {
            "dir": "encode",
            "params": {
              "grid1Key": "SECRET",
              "grid2Key": "KEYWORD"
            }
          }
        }
      ],
      "aka": [
        "Digrafid",
        "Digrafid Cipher",
        "Chiffre Digrafide",
        "Digraphic Fractionation",
        "KNUTE Digrafid",
        "ACA Digrafid",
        "Bifid-Trifid Hybrid",
        "Two-Grid Fractionating Cipher",
        "3x9 9x3 Digrafid",
        "Polygraphic Fractionation",
        "The Cryptogram Cipher",
        "Digraph Fractionation"
      ]
    }
  },
  "e4-geek": {
    "zh": {
      "what": "**极客代码解析器（Geek Code v3.12）**：解析 `1990` 年代 Usenet 新闻组与电子邮件签名档中流行的紧凑型极客身份短码（常包裹在 `-----BEGIN GEEK CODE BLOCK-----` 中）。该规范由 **Robert A. Hayden** 于 `1993` 年创立并迭代至 `1996` 年定型的 **v3.12**，用单双字母类别前缀配合 `+`/`-`/`!`/`?`/`@`/`>` 等修饰符概括职业领域、操作系统偏好与流行文化品味。",
      "tips": [
        "常见修饰符含义：`+`/`++`/`+++` 表示程度递增，`-`/`--` 表示递减，`!` 表示拒绝或否定，`?` 表示未知或无知，`@` 表示视情况而定，`>` 表示“向往成为”，括号 `( )` 表示范围波动。",
        "可直接粘贴整段 `-----BEGIN GEEK CODE BLOCK----- ... -----END GEEK CODE BLOCK-----`（含 `Version: 3.12` 行），也可直接输入单行空格分隔的词元（如 `GCS d- s: a C++ UL++`）。",
        "本解析器输出结构化的类别名与修饰含义清单（对应 v3.12 主流类别），不生成原版规范中幽默段子式的自然语言长句翻译。"
      ],
      "aka": [
        "极客代码解析",
        "Geek Code 解析",
        "Usenet 极客签名",
        "极客代码 v3.12",
        "程序猿签名短码",
        "极客身份编码",
        "Geek Code",
        "Geek Code v3.12",
        "The Geek Code",
        "Usenet Geek Signature",
        "Code Geek",
        "Robert Hayden Geek Code"
      ]
    },
    "en": {
      "what": "**Geek Code Parser (v3.12)**: Decodes the compact `1990`s Usenet and email signature shorthand (often wrapped in `-----BEGIN GEEK CODE BLOCK-----`) created by **Robert A. Hayden** in `1993` and standardized through **v3.12** in `1996`. Short category prefixes combined with modifiers (`+`, `-`, `!`, `?`, `@`, `>`) summarize technical specialties, OS preferences, and cultural interests.",
      "tips": [
        "Core modifiers: `+`/`++`/`+++` increasing degree, `-`/`--` decreasing degree, `!` refusal/negation, `?` no knowledge, `@` variable/depends, `>` \"wannabe\", and `( )` range/crossover.",
        "Accepts full `-----BEGIN GEEK CODE BLOCK-----` signatures (including `Version: 3.12`) as well as bare space-separated tokens like `GCS d- s: a C++ UL++`.",
        "Outputs structured category and modifier interpretations per v3.12 rather than humorous prose paragraph translations."
      ],
      "aka": [
        "Geek Code",
        "The Geek Code",
        "Geek Code v3.12",
        "Geek Code Decoder",
        "Geek Code Parser",
        "Geek Code Block",
        "Usenet Signature Code",
        "Robert Hayden Geek Code",
        "Code Geek",
        "GCS Code",
        "Nerd Code",
        "Geek Block Decoder"
      ]
    }
  },
  "e4-pikalang": {
    "zh": {
      "what": "**Pikalang 皮卡丘深奥编程语言**：**Urban Müller**（`1993`）极简图灵完备语言 **Brainfuck** 的趣味主题同构方言，以皮卡丘拟声词元（`pi`、`ka`、`pipi`、`pichu`、`pika`、`chu`、`pikachu`、`pikapi`）逐一替代 Brainfuck 的 8 条符号指令，是 CTF 杂项与趣味隐写中常见的伪装代码。",
      "tips": [
        "重要区分：`encode` 仅把已有的 **Brainfuck 源码**逐指令替换为 Pikalang 词元，不会直接把普通英文句子编译成可打印程序；`decode` 则将 Pikalang 转回 Brainfuck 并在 30,000 格 8 位纸带 VM 上运行输出。",
        "词元以空白分隔、不区分大小写，标准对照为：`pi=+`、`ka=-`、`pipi=>`、`pichu=<`、`pika=[`、`chu=]`、`pikachu=.`、`pikapi=,`（不在该表中的词会被忽略）。",
        "默认步数上限 `maxSteps = 5,000,000`，若程序等待输入字符请填写 `input` 参数。"
      ],
      "aka": [
        "Pikalang 语言",
        "皮卡丘编程语言",
        "皮卡语 Brainfuck",
        "皮卡丘代码",
        "Pikachu 密码",
        "Pikalang 解释器",
        "Pikalang",
        "Pikalang Language",
        "Pikachu Esolang",
        "Brainfuck Pikalang",
        "Langage Pikalang",
        "Pokemon Brainfuck"
      ]
    },
    "en": {
      "what": "**Pikalang Esoteric Language**: A themed trivial-substitution dialect of **Urban Müller**'s `1993` **Brainfuck**, mapping its 8 commands onto Pikachu vocalizations (`pi`, `ka`, `pipi`, `pichu`, `pika`, `chu`, `pikachu`, `pikapi`). Frequently seen in CTF miscellaneous challenges.",
      "tips": [
        "`encode` translates **Brainfuck source** 1-to-1 into Pikalang tokens (it does not compile arbitrary plaintext into a printing program); `decode` executes the program on a 30,000-cell 8-bit wrapping tape VM.",
        "Tokens are whitespace-separated and case-insensitive: `pi=+`, `ka=-`, `pipi=>`, `pichu=<`, `pika=[`, `chu=]`, `pikachu=.`, `pikapi=,`; unrecognized words are ignored.",
        "Execution stops if `maxSteps` (default `5,000,000`) is exceeded; supply `input` when the program uses `pikapi` (`,`)."
      ],
      "aka": [
        "Pikalang",
        "Pikalang Language",
        "Pikalang Interpreter",
        "Pikachu Programming Language",
        "Pikachu Esolang",
        "Pokemon Brainfuck",
        "Brainfuck Pikalang",
        "Langage Pikalang",
        "Trivial Brainfuck Pikachu",
        "Pikalang VM",
        "Esoteric Pikalang",
        "Pi Ka Chu Code"
      ]
    }
  },
  "e4-postal-fr": {
    "zh": {
      "what": "**法国邮政分拣条码（La Poste Fluorescent Postal Barcode）**：法国邮政（La Poste）自动分拣系统印于信封底部的橙色荧光邮编条码。每位十进制数字由 `6` 个位置编码（恰好 `4` 条竖线 `|` 与 `2` 个圆点 `.`，属 `2-of-6` 恒重双态码），且整串数字按**从右向左**的顺序排列。需注意：尽管部分俗称常泛称其为“邮政条码/4 态条码”，本编码实际仅使用“点/竖线”**两种**物理形态，不同于英国 RM4SCC 或美国 IMb 的真正四态条码。",
      "tips": [
        "真实信封上的法国邮政荧光条码整段呈**从右向左**排列，因此编解码均自动将数字序列反转处理（如 `75001` 编码时最左侧 6 位组对应末位 `1`）。",
        "每个合法 6 位码组必含恰好 `4` 根 `|` 与 `2` 个 `.`（$\\binom{6}{2} = 15$ 种组合中选取 `10` 种对应 `0`–`9`），天然具备单点污损检错能力。",
        "请勿与英国皇家邮政 RM4SCC、荷兰 KIX（4 态高低杠）或美国 POSTNET（2-of-5 长短杠）混淆；解码时支持直接粘贴含空格或连续无空格的 `.`/`|` 串。"
      ],
      "aka": [
        "法国邮政条码",
        "La Poste 邮编条码",
        "法国荧光邮编码",
        "法国信封底部条码",
        "点杠邮编条码",
        "6选2邮政码",
        "French Postal Barcode",
        "La Poste Barcode",
        "Code-Barres Postal Français",
        "Code Postal Orange",
        "2-of-6 Postal Code",
        "France Envelope Barcode"
      ]
    },
    "en": {
      "what": "**French Postal Barcode (La Poste Routing Code)**: The fluorescent orange sorting barcode printed along the bottom edge of automated French mail by **La Poste**. Each decimal digit occupies `6` slots containing exactly `4` tall vertical bars (`|`) and `2` dots (`.`)—a constant-weight `2-of-6` encoding—arranged **right-to-left**. Note: although casually grouped with 4-state postal codes in some menus, this symbology uses **two** physical states (dot vs. bar), distinct from true 4-state barcodes such as UK RM4SCC, Dutch KIX, or USPS IMb.",
      "tips": [
        "French La Poste fluorescent envelope barcodes are read **right-to-left**, so encoding reverses the digit string (for `75001`, the leftmost 6-symbol group encodes the trailing digit `1`).",
        "Every valid 6-slot symbol contains exactly `4` bars (`|`) and `2` dots (`.`)—selecting `10` patterns out of $\\binom{6}{2}=15$ for built-in single-error detection.",
        "Do not confuse with true 4-state barcodes (UK RM4SCC, Dutch KIX, USPS IMb) or US POSTNET (2-of-5); both spaced and compact `.`/`|` strings decode cleanly."
      ],
      "aka": [
        "French Postal Barcode",
        "La Poste Barcode",
        "La Poste Routing Code",
        "Code-Barres Postal Français",
        "Fluorescent Orange Postal Code",
        "French Envelope Barcode",
        "2-of-6 Postal Barcode",
        "Dot-Bar Postal Code",
        "Right-to-Left Postal Code",
        "France Zip Barcode",
        "Poste Française Barcode",
        "Mail Sorting Barcode FR"
      ]
    }
  },
  "e4-reversefuck": {
    "zh": {
      "what": "**ReverseFuck 反向 Brainfuck 深奥语言**：将 **Urban Müller**（`1993`）**Brainfuck** 的四对互补指令两两对调（`+`↔`-`、`>`↔`<`、`[`↔`]`、`.`↔`,`）而成的对合反转方言。因保留了完全相同的 8 个标点字符，未察觉反转时直接丢进普通 Brainfuck 解释器会立即因括号配对颠倒（`]` 在 `[` 前）或无尽减法而报错。",
      "tips": [
        "重要区分：`encode` 对已有 **Brainfuck 源码**执行四对指令对合互换（并不把普通明文自动编译成打印程序）；`decode` 则先还原回 Brainfuck 再在 30,000 格 8 位纸带 VM 上执行输出。",
        "CTF 快速识别特征：外观酷似 Brainfuck，但整段代码由大量 `-` 起头、以 `,` 结尾，或循环体写成 `] ... [`（右方括号先于左方括号出现），即可基本锁定 ReverseFuck。",
        "字符替换本身是自反的（执行两次 `encode` 回到原 BF 源码），但注意 `decode` 方向在本工具中代表**解释执行**而非仅做源码互换。"
      ],
      "aka": [
        "ReverseFuck 语言",
        "反向 Brainfuck",
        "反转 BF 方言",
        "括号倒置 Brainfuck",
        "对合 Brainfuck",
        "ReverseFuck 解释器",
        "ReverseFuck",
        "Reversefuck Language",
        "Inverted Brainfuck",
        "Reversed BF",
        "Langage ReverseFuck",
        "Opposite Brainfuck"
      ]
    },
    "en": {
      "what": "**ReverseFuck Esoteric Language**: A pairwise-inverted dialect of **Urban Müller**'s `1993` **Brainfuck** that swaps every complementary instruction pair (`+`↔`-`, `>`↔`<`, `[`↔`]`, `.`↔`,`). Because it uses the exact same 8 punctuation symbols, feeding ReverseFuck into a standard Brainfuck interpreter immediately breaks loop matching (`]` before `[`) or inverts arithmetic.",
      "tips": [
        "`encode` swaps the four command pairs on existing **Brainfuck source** (it does not compile arbitrary plaintext into a print program); `decode` un-flips and executes the program on a 30,000-cell 8-bit tape VM.",
        "CTF fingerprint: code looks like Brainfuck but starts with long runs of `-`, ends with `,`, or opens loops with `]` and closes them with `[`.",
        "Although the symbol swap itself is an involution, `decode` here runs the VM rather than returning raw Brainfuck source."
      ],
      "aka": [
        "ReverseFuck",
        "Reversefuck",
        "ReverseFuck Language",
        "ReverseFuck Interpreter",
        "Inverted Brainfuck",
        "Reversed Brainfuck",
        "Opposite Brainfuck",
        "Flipped BF",
        "Langage ReverseFuck",
        "Brainfuck Involution",
        "ReverseFuck VM",
        "Esoteric ReverseFuck"
      ]
    }
  },
  "e4-trevanion": {
    "zh": {
      "what": "**Trevanion 标点隐写提取（Trevanion Cipher）**：一种经典的空密码（Null Cipher）文本隐写术——在看似正常的书信正文中，每遇到一个标点符号就向后数第 $N$ 个字母（传统常取 $N=3$）拼出秘密消息。该密码得名于 `17` 世纪英国内战时期（约 `1643` 年）保皇党骑士 **Sir John Trevanion** 凭密信从科尔切斯特城堡越狱的著名传奇（史学考证真正的特雷瓦尼翁爵士已于 `1643` 年布里斯托尔围城战阵亡，该故事实为近代密码史广为流传的经典逸闻）。",
      "usage": "单向提取（不伪造载体编码），参数：`offset`（标点后第 $N$ 个字母，`1..100`，留空默认 `1`，传统 Trevanion 请填 `3`）与 `punct`（触发标点集，默认 `.,;!?`）。例如以 `offset=3` 解析 `Stay, in high hills. An echo fades! By lake shore; to land safely? At once.` 即可提取 `HELLO`。",
      "tips": [
        "代码默认 `offset=1`（尽管输入框占位提示为 `3`），经典 Trevanion 题型请务必显式填写 `offset=3`；若不确定偏移，可手动依次尝试 `1`–`5`（本工具暂不自动穷举偏移量）。",
        "默认触发标点集合为 `.,;!?`（不含冒号 `:`、引号或连字符），如题面把冒号或括号也作锚点，请自行添加到 `punct` 参数中。",
        "计数严格只统计 Unicode 字母（跳过空格与数字），且若在数够 $N$ 个字母前遇到下一个触发标点，本段计数即刻中止，不会跨标点借位。"
      ],
      "examples": [
        {
          "in": "Stay, in high hills. An echo fades! By lake shore; to land safely? At once.",
          "out": "HELLO",
          "desc": "经典 N=3：每个标点后第 3 个字母拼出 HELLO",
          "run": {
            "dir": "run",
            "params": {
              "offset": "3"
            },
            "match": "contains"
          }
        }
      ],
      "aka": [
        "Trevanion 密码",
        "特雷瓦尼翁隐写",
        "标点后第 N 字母隐写",
        "标点空密码",
        "书信标点隐写",
        "标点锚点提取",
        "Trevanion Cipher",
        "Punctuation Null Cipher",
        "Third Letter After Punctuation",
        "Sir John Trevanion",
        "Chiffre de Trevanion",
        "Null Cipher Punctuation"
      ]
    },
    "en": {
      "what": "**Trevanion Punctuation Null Cipher**: A classical null-cipher steganography scheme that conceals a secret message as the $N$-th letter (classically $N=3$) following each punctuation mark in an innocent-looking letter. Named after the celebrated `17`th-century English Civil War legend (c. `1643`) of imprisoned Royalist **Sir John Trevanion** escaping Colchester Castle via a coded note (historians note the real Sir John Trevanion fell at Bristol in `1643`, rendering the Colchester episode a famous apocryphal cipher story).",
      "usage": "Extraction-only operator (no synthetic covertext encoding) with parameters `offset` ($N$-th letter after each punctuation mark, `1..100`, defaults to `1` when blank—enter `3` for classic Trevanion) and `punct` (default `.,;!?`). With `offset=3`, `Stay, in high hills. An echo fades! By lake shore; to land safely? At once.` extracts `HELLO`.",
      "tips": [
        "When `offset` is blank it defaults to `1` (even though the placeholder hints `3`); enter `3` explicitly for classic Trevanion puzzles, or manually probe `1`–`5` (no auto-bruteforce mode).",
        "Default `punct` is `.,;!?` (colon `:`, quotes, and hyphens are excluded unless you append them to `punct`).",
        "Counting includes Unicode letters only (skipping spaces and digits) and aborts if another trigger punctuation mark appears before reaching the $N$-th letter."
      ],
      "examples": [
        {
          "in": "Stay, in high hills. An echo fades! By lake shore; to land safely? At once.",
          "out": "HELLO",
          "desc": "Classic N=3: third letter after each punctuation mark spells HELLO",
          "run": {
            "dir": "run",
            "params": {
              "offset": "3"
            },
            "match": "contains"
          }
        }
      ],
      "aka": [
        "Trevanion Cipher",
        "Sir John Trevanion Cipher",
        "Punctuation Null Cipher",
        "Null Cipher",
        "Third Letter After Punctuation",
        "Nth Letter After Punctuation",
        "Colchester Castle Cipher",
        "Punctuation Steganography",
        "Chiffre de Trevanion",
        "Trevanion Stego",
        "Letter After Punctuation",
        "Text Punctuation Extract"
      ]
    }
  },
  "game-bullscows": {
    "zh": {
      "what": "**猜数字求解器（Bulls and Cows / 1A2B）**：根据历次猜测与反馈（位置和数字均对计 `B`/`A` 即“公牛”，数字对但位置错计 `C`/`B` 即“母牛”）迭代筛选所有相容候选密码并推荐下一步探测。这项历史悠久的英国纸笔破译游戏启发以色列工程师 **Mordecai Meirowitz** 于 `1970` 年发明了商用桌游《珠玑妙算》（*Mastermind*），计算机科学家 **Donald Knuth** 则于 `1976–1977` 年证明标准四色六孔 Mastermind 至多 `5` 步必胜。",
      "tips": [
        "默认按经典 4 位互不重复数字（`0`–`9`，共 $P(10,4)=5040$ 种，允许首位为 `0`）求解；每行输入一条历史记录，格式为 `猜测 公牛数 母牛数`（如 `1234 1 1`）。",
        "若题目允许数字重复（即标准 Mastermind / 珠玑妙算规则）或使用字母/颜色符号，请改用支持重复符号的 Mastermind 求解器。",
        "当候选集缩至唯一项时即确定答案；若输出候选数为 `0`，请立即复查是否有某条历史记录的公牛/母牛数抄错。"
      ]
    },
    "en": {
      "what": "**Bulls and Cows Solver (1A2B)**: Filters all consistent secret codes from past guesses and feedback counts (`B` = bulls, right digit & position; `C` = cows, right digit in wrong position) and recommends the next probe. This traditional British paper-and-pencil codebreaking game inspired **Mordecai Meirowitz**'s *Mastermind* (`1970`), whose 5-guess worst-case bound was famously proved by **Donald Knuth** (`1976–1977`).",
      "tips": [
        "Solves classic distinct-digit codes (`0`–`9`, leading `0` allowed; $P(10,4)=5040$ for length `4`), reading one `guess bulls cows` record per line (e.g., `1234 1 1`).",
        "Unlike *Mastermind* (which allows repeated colors/digits), classic Bulls and Cows forbids duplicate digits inside the secret.",
        "If `0` candidates remain, double-check every recorded bull/cow feedback count for transcription errors."
      ],
      "aka": [
        "Bulls and Cows",
        "Bulls & Cows Solver",
        "1A2B Solver",
        "Cows and Bulls",
        "Number Mastermind",
        "Distinct-Digit Mastermind",
        "Digit Codebreaker",
        "Taureaux et Vaches",
        "Solveur Taureaux Vaches",
        "Guess the Number 1A2B",
        "Bulls Cows Deduction",
        "4-Digit Codebreaker"
      ]
    }
  },
  "game-cryptarithm": {
    "zh": {
      "what": "**字母算式求解器（Cryptarithm / Alphametic）**：求解以字母代替 `0`–`9` 互不相同十进制数字、且多位数首位不为 `0` 的算术谜题。最负盛名的 `SEND + MORE = MONEY` 由英国谜题大师 **Henry Ernest Dudeney** 创作并刊于 `1924` 年 `7` 月号《海滨杂志》（*The Strand Magazine*）；“Cryptarithm”一词由比利时数学家 **Maurice Kraitchik** 于 `1931` 年首创，可读单词型则由 **J. A. H. Hunter** 于 `1955` 年命名为 “Alphametic”。",
      "tips": [
        "标准十进制算式中不同字母总数不得超过 `10` 个，且所有长度 $\\ge 2$ 的单词首字母自动禁止取 `0`（单字母项允许为 `0`）。",
        "支持加（`+`）、减（`-`）、乘（`*`）与等号（`=`或`==`）；暂不支持自定义非十进制基数（如 16 进制）或除法/幂次算式。",
        "经典手工突破口：如 `SEND + MORE = MONEY` 因两四位数相加得五位数，最高进位立即锁定 `M = 1`，随后推得 `S = 9`、`O = 0`。"
      ]
    },
    "en": {
      "what": "**Cryptarithm / Alphametic Solver**: Solves verbal arithmetic puzzles where distinct letters map to distinct decimal digits `0`–`9` with no leading zeros on multi-digit words. The iconic `SEND + MORE = MONEY` was published by **Henry Ernest Dudeney** in *The Strand Magazine* (July `1924`); **Maurice Kraitchik** coined *cryptarithm* (`1931`, *Sphinx*), and **J. A. H. Hunter** coined *alphametic* (`1955`).",
      "tips": [
        "Base-`10` puzzles allow at most `10` distinct letters, and leading letters of all multi-digit words are forbidden from taking `0`.",
        "Supports `+`, `-`, `*`, and `=` (or `==`) in base `10` only; non-decimal bases, division `/`, and exponentiation are not included.",
        "Classic manual shortcut: in `SEND + MORE = MONEY`, a 4-digit + 4-digit sum yielding 5 digits immediately forces carry `M = 1`."
      ],
      "aka": [
        "Cryptarithm",
        "Cryptarithm Solver",
        "Alphametic",
        "Alphametic Solver",
        "Verbal Arithmetic",
        "Letter Arithmetic Puzzle",
        "Cryptarithmetic",
        "SEND MORE MONEY",
        "Solveur Cryptarithme",
        "Cryptarithme",
        "Word Addition Puzzle",
        "Dudeney Puzzle"
      ]
    }
  },
  "game-hanoi": {
    "zh": {
      "what": "**汉诺塔最优步序求解器（Tower of Hanoi）**：计算将 $n$ 个大小递增圆盘在三根柱子（`A`/`B`/`C`）之间按“每次仅移一盘、大盘绝不压小盘”规则完整迁移的最少步数 $2^n - 1$ 并输出最优移动序列。该经典递归谜题由法国数论学家 **Édouard Lucas** 于 `1883` 年发明（以字母易位笔名 *N. Claus de Siam* 发行，并附带 `64` 片金盘需 $2^{64}-1$ 步的梵塔传说）。",
      "tips": [
        "标准三柱汉诺塔最少步数恒为 $2^n - 1$，且第 $k$ 步移动的圆盘编号恰好等于 $k$ 的二进制表示中最低位 `1` 的位置（等价于 $n$ 位格雷码相邻翻转位）。",
        "盘数较大时仅输出精确步数（`BigInt`）并截断明细步骤，避免 $2^n - 1$ 行输出造成页面卡顿。",
        "本工具针对经典三柱汉诺塔；若遇四柱及以上变体（Reve's Puzzle），最优步数遵循 Frame–Stewart 算法而非 $2^n - 1$。"
      ]
    },
    "en": {
      "what": "**Tower of Hanoi Optimal Solver**: Computes the exact minimum move count $2^n - 1$ and generates the optimal sequence of disk moves across three pegs (`A`/`B`/`C`) without ever placing a larger disk atop a smaller one. Invented in `1883` by French mathematician **Édouard Lucas** (published under the anagram pseudonym *N. Claus de Siam*) alongside the 64-golden-disk legend.",
      "tips": [
        "Minimum moves for 3 pegs equal $2^n - 1$; move $k$ always shifts the disk indexed by the lowest set bit of $k$ (isomorphic to an $n$-bit reflected Gray code).",
        "Large $n$ values report the exact `BigInt` move count while truncating explicit move listings to avoid exponential output blow-up.",
        "Applies to classic 3-peg Tower of Hanoi; 4-peg variants (Reve's Puzzle) follow the Frame–Stewart algorithm instead of $2^n - 1$."
      ],
      "aka": [
        "Tower of Hanoi",
        "Towers of Hanoi",
        "Tower of Brahma",
        "Lucas Tower",
        "Hanoi Solver",
        "Hanoi Moves",
        "3-Peg Hanoi",
        "Recursive Disk Puzzle",
        "Tours de Hanoï",
        "Tour de Hanoï",
        "Gray Code Tower",
        "Edouard Lucas Puzzle"
      ]
    }
  },
  "game-latin": {
    "zh": {
      "what": "**拉丁方阵生成与补全求解器（Latin Square）**：在 $n\\times n$ 方阵中使 $n$ 个不同符号在每一行与每一列均恰好出现一次，支持按阶数直接生成或对含空位（`.`/`0`）的残缺方阵回溯补全。“拉丁方”由 **Leonhard Euler** 于 `1782` 年在《新型幻方研究》中因用拉丁字母标记符号而定名（并提出著名的“36 军官问题”）；更早的 `9` 阶正交拉丁方见于朝鲜数学家 **崔锡鼎（Choi Seok-jeong）** 约 `1700` 年所著《九数略》。",
      "tips": [
        "输入单个整数 $n$ 可直接生成标准循环拉丁方，输入含 `.` 或 `0` 空白格的 $n\\times n$ 网格则执行回溯补全并检测唯一性。",
        "与数独的区别：拉丁方仅约束行与列不重复，没有宫（Sub-grid）约束；任意有限群的乘法表（Cayley Table）都是一个拉丁方。",
        "拉丁方补全在一般情形下属 NP 完全问题（Colbourn, `1984`）；本工具求解单个拉丁方，不含互相正交的希腊-拉丁方（MOLS）联立构造。"
      ]
    },
    "en": {
      "what": "**Latin Square Generator & Completion Solver**: Constructs $n\\times n$ arrays or completes partial grids (with `.`/`0` blanks) so that each of $n$ symbols appears exactly once in every row and every column. Named by **Leonhard Euler** in `1782` (*Recherches sur une nouvelle espèce de quarrés magiques*, tied to the 36 Officers problem), with earlier order-9 orthogonal Latin squares recorded in **Choi Seok-jeong**'s *Gusuryak* (c. `1700`).",
      "tips": [
        "Enter an integer $n$ to generate a canonical Latin square, or supply an $n\\times n$ grid with `.`/`0` blanks for backtracking completion.",
        "Unlike Sudoku, Latin squares enforce row and column uniqueness without box constraints; every finite group's Cayley multiplication table is a Latin square.",
        "Partial Latin square completion is NP-complete in general (Colbourn, `1984`); this solver handles single Latin squares rather than mutually orthogonal Graeco-Latin pairs (MOLS)."
      ],
      "aka": [
        "Latin Square",
        "Latin Square Solver",
        "Latin Square Generator",
        "Partial Latin Square",
        "Euler Square",
        "Cayley Table Grid",
        "Carré Latin",
        "Solveur Carré Latin",
        "Combinatorial Design Square",
        "Row-Column Unique Grid",
        "Quasigroup Table",
        "Sudoku Without Boxes"
      ]
    }
  },
  "game-lightsout": {
    "zh": {
      "what": "**点灯游戏求解器（Lights Out / $\\mathbb{F}_2$ 高斯消元）**：在二态开关矩阵上求解将灯阵全部熄灭（`off`）或全部点亮（`on`）的按键方案，支持经典**十字邻域**（自身 + 上下左右 5 格）与**九宫邻域**（3×3 共 9 格）两种翻转规则。该游戏由 **Tiger Electronics** 于 `1995` 年以 5×5 掌机形式推出，其基于二元有限域 $\\mathbb{F}_2$ 线性方程组的完整代数解法由 **Marlow Anderson** 与 **Todd Feil** 于 `1998` 年在 *Mathematics Magazine* 经典论述。",
      "principle": "二态翻转在模 `2` 意义下满足交换律与自反性（同一格按两次等于没按），因此每个按钮只需决定按 `1` 次或 `0` 次。设初始灯态向量为 $s \\in \\mathbb{F}_2^{mn}$，目标态为 $t \\in \\mathbb{F}_2^{mn}$（全灭时 $t=\\mathbf{0}$，全亮时 $t=\\mathbf{1}$），则按法向量 $x \\in \\mathbb{F}_2^{mn}$ 满足线性方程组：\n\n$$A x \\equiv s \\oplus t \\pmod{2}$$\n\n其中邻接矩阵 $A$ 由 `pattern` 决定：`plus` 对应自身与四正交邻格（曼哈顿距离 $\\le 1$），`square` 对应 $3\\times 3$ 九宫格（切比雪夫距离 $\\le 1$）。工具在 $\\mathbb{F}_2$ 上用异或高斯消元求解；若存在自由变量（如经典 `5×5` 十字盘面的零空间维度为 `2`），可叠加“静默模式（Quiet Pattern）”寻找更少点击次数。",
      "usage": "单向求解，支持两个下拉参数：`target`（`off` 全熄灭，默认 / `on` 全点亮）与 `pattern`（`plus` 十字 5 格，默认 / `square` 九宫 3×3）。输入每行由 `0`/`1`（或 `.`/`#`）组成的矩阵，输出点击矩阵（`1` 表需点击该格）与总点击数。",
      "tips": [
        "支持任意两态矩形矩阵与 `target`（全灭/全亮）、`pattern`（十字 5 格 / 九宫 3×3）组合；输出矩阵中的 `1` 表示点击位置，点击先后顺序完全不影响结果。",
        "并非所有初始局面都有解：经典 `5×5` 十字盘面的矩阵 $A$ 秩为 `23`（零空间 2 维），仅 `1/4` 的随机状态可解；遇到无解提示时请先核对 `0`/`1` 抄录及翻转规则是否选对。",
        "本工具仅针对两态（模 `2`）非环绕边界盘面，不含三态循环（Lights Out 2000，模 `3`）、对角 X 邻域或上下左右环绕的环面变体。"
      ],
      "examples": [
        {
          "in": "1 0 1\n0 1 0\n1 0 1",
          "out": "111\n111\n111\n共点击 9 次",
          "desc": "3×3 棋盘十字邻域全熄灭（target=off, pattern=plus）",
          "run": {
            "dir": "run",
            "params": {
              "target": "off",
              "pattern": "plus"
            }
          }
        },
        {
          "in": "0 0 0\n0 0 0\n0 0 0",
          "out": "000\n010\n000\n共点击 1 次",
          "desc": "3×3 空盘九宫 3×3 邻域全点亮（仅点中心 1 次）",
          "run": {
            "dir": "run",
            "params": {
              "target": "on",
              "pattern": "square"
            }
          }
        }
      ]
    },
    "en": {
      "what": "**Lights Out Solver ($\\mathbb{F}_2$ Gaussian Elimination)**: Solves binary toggle-grid puzzles to turn all lights off (`off`) or all lights on (`on`), supporting both the classic **5-cell cross (`plus`)** and **3×3 square (`square`)** toggle neighborhoods. Released as a 5×5 handheld puzzle by **Tiger Electronics** in `1995`, its complete linear-algebra solution over $\\mathbb{F}_2$ was famously presented by **Marlow Anderson** and **Todd Feil** (*Mathematics Magazine*, `1998`).",
      "principle": "Binary toggles commute and are self-inverse modulo `2`, so each cell is pressed either `0` or `1` time. Given initial state $s \\in \\mathbb{F}_2^{mn}$ and target state $t$ ($\\mathbf{0}$ for `off`, $\\mathbf{1}$ for `on`), the press vector $x \\in \\mathbb{F}_2^{mn}$ solves:\n\n$$A x \\equiv s \\oplus t \\pmod{2}$$\n\nHere $A$ is defined by `pattern`: `plus` toggles cells at Manhattan distance $\\le 1$ (5-cell cross), while `square` toggles the full $3\\times 3$ block (Chebyshev distance $\\le 1$). Gaussian elimination over $\\mathbb{F}_2$ solves the system; when $A$ is singular (e.g., the classic `5×5` cross board has a 2D nullspace of quiet patterns), multiple valid solutions exist.",
      "usage": "One-way solver with two select parameters: `target` (`off` all-off default / `on` all-on) and `pattern` (`plus` 5-cell cross default / `square` 3×3 9-cell block). Enter rows of `0`/`1` (or `.`/`#`) to get the click matrix (`1` = press) and total press count.",
      "tips": [
        "Supports arbitrary 2-state rectangular grids with selectable `target` (`off`/`on`) and `pattern` (`plus` cross / `square` 3×3); press order never matters.",
        "Not every initial board is solvable: the classic `5×5` cross matrix has rank `23` over $\\mathbb{F}_2$, so only `1/4` of states are solvable—double-check board transcription and `pattern` if reported unsolvable.",
        "Restricted to binary (mod `2`) non-toroidal grids; 3-state (Lights Out 2000), diagonal-only X patterns, and wrap-around torus boards are not included."
      ],
      "examples": [
        {
          "in": "1 0 1\n0 1 0\n1 0 1",
          "out": "111\n111\n111\n共点击 9 次",
          "desc": "3×3 cross-pattern all-off solution (target=off, pattern=plus)",
          "run": {
            "dir": "run",
            "params": {
              "target": "off",
              "pattern": "plus"
            }
          }
        },
        {
          "in": "0 0 0\n0 0 0\n0 0 0",
          "out": "000\n010\n000\n共点击 1 次",
          "desc": "3×3 square-pattern all-on from blank board (single center click)",
          "run": {
            "dir": "run",
            "params": {
              "target": "on",
              "pattern": "square"
            }
          }
        }
      ],
      "aka": [
        "Lights Out",
        "Lights Out Solver",
        "Toggle Grid Puzzle",
        "GF(2) Lights Out",
        "F2 Linear Algebra Puzzle",
        "Flip Tile Solver",
        "All Lights Off",
        "All Lights On",
        "3x3 Toggle Puzzle",
        "Tiger Electronics Lights Out",
        "Solveur Lights Out",
        "Quiet Pattern Solver"
      ]
    }
  },
  "game-set": {
    "zh": {
      "what": "**SET 纸牌组合查找器（SET Card Game / $\\mathbb{F}_3^4$ 仿射直线）**：在 `81` 张含四维三元属性（数量、颜色、填充、形状）的 SET 纸牌中，找出全部满足“四项属性各自全同或全异”的合法三牌组（SET）。该游戏由群体遗传学家 **Marsha Jean Falco** 于 `1974` 年研究犬类癫痫遗传组合时构思，并于 `1991` 年由 Set Enterprises 正式发行；数学上每张牌对应有限仿射空间 $\\mathbb{F}_3^4$ 中的一点，一个合法 SET 正好是一条仿射直线（满足 $a+b+c \\equiv \\mathbf{0} \\pmod{3}$），最多可摆出 `20` 张无 SET 的牌（著名的帽集问题 Cap Set），因此 `21` 张牌必含至少一个 SET。",
      "tips": [
        "四维三元编码等价于 $\\mathbb{F}_3^4$ 向量：任意两张不同的牌 $a, b$ 唯一确定补牌 $c \\equiv -(a+b) \\pmod{3}$，因此牌桌枚举本质是查表验证第三张是否在场。",
        "每张牌可用 `4` 位属性简码（数量 `1/2/3`、颜色、填充、形状或直接用 `0/1/2` 四元组）表示，每行或空格分隔一张牌。",
        "经典桌游规则：常规发 `12` 张牌时无 SET 的概率约 `3.2%`，补发至 `15` 张仍无 SET 的概率骤降至约 `0.04%`，达到 `21` 张则数学上 `100%` 必然存在 SET。"
      ]
    },
    "en": {
      "what": "**SET Card Game Solver (Affine Lines in $\\mathbb{F}_3^4$)**: Finds every valid 3-card SET from a deal of cards having four 3-valued attributes (number, color, shading, shape), where each attribute is independently all-same or all-different. Invented in `1974` by geneticist **Marsha Jean Falco** while diagramming canine epilepsy genetics and published by Set Enterprises in `1991`, SET cards correspond to points in $\\mathbb{F}_3^4$ and valid SETs to affine lines ($a+b+c \\equiv \\mathbf{0} \\pmod{3}$): at most `20` cards can avoid forming a SET (the Cap Set bound), so any `21` cards guarantee one.",
      "tips": [
        "In $\\mathbb{F}_3^4$, any two distinct cards $a, b$ uniquely determine the completing third card $c \\equiv -(a+b) \\pmod{3}$, enabling fast hash-table lookup across a deal.",
        "Encode each card as a 4-character attribute code (or 4-digit `0/1/2` tuple), separated by spaces or newlines.",
        "Probability of zero SETs is `~3.2%` among `12` random cards and `~0.04%` among `15`, dropping to `0%` once `21` cards are dealt."
      ],
      "aka": [
        "SET Card Game",
        "SET Solver",
        "SET Triple Finder",
        "Game of SET",
        "Marsha Falco SET",
        "F3^4 Affine Lines",
        "Cap Set Game",
        "81-Card Pattern Game",
        "Jeu de SET",
        "Jeu SET Cartes",
        "Four-Attribute Triple",
        "Finite Geometry SET"
      ]
    }
  },
  "game-sudoku": {
    "zh": {
      "what": "经典 **9×9 数独（Sudoku / Number Place）**求解器：最早由美国建筑师 **Howard Garns** 于 `1979` 年以 *Number Place* 之名发表（源流可溯至欧拉 `1782` 年拉丁方），`1984` 年由日本 Nikoli 社命名为「数独」风靡全球。输入 81 格数字（空格写 `0`、`.` 或 `_`），输出满足行、列及 3×3 宫各含 `1–9` 的唯一或首个合法解。",
      "tips": [
        "每行可用 9 个数字字符，也可把 81 个字符拼成单行；空白行会被跳过，但非零合法数字加空格总数必须恰好为 `81`。",
        "若初始盘面同一行/列/3×3 宫已有重复数字，会直接报冲突错误；本求解器仅覆盖标准 9×9 数独并输出首个解，不含对角线/杀手/不规则宫或全解枚举。",
        "标准 9×9 数独最少需要 `17` 个已知数才可能具有唯一解（McGuire 等人于 `2012` 年完成计算机穷举证明）。"
      ]
    },
    "en": {
      "what": "Classic **9x9 Sudoku (Number Place)** solver: invented by **Howard Garns** in `1979` (building on Euler's `1782` Latin squares) and popularized as *Sudoku* by Nikoli in `1984`. Accepts an 81-cell grid (`0`, `.`, or `_` for blanks) and outputs a valid `1–9` completion across every row, column, and 3x3 box.",
      "tips": [
        "Provide nine lines of 9 characters or one flat 81-character string; blank lines are ignored, while total cell tokens must equal `81`.",
        "Immediate row, column, or 3x3 box conflicts are rejected upfront. This solver targets standard 9x9 Sudoku (first solution only) and does not cover Diagonal, Killer, Jigsaw, or 16x16 variants.",
        "A proper 9x9 Sudoku with a unique solution requires at least `17` given clues (proved by McGuire, Tugemann & Civario in `2012`)."
      ],
      "aka": [
        "Sudoku solver",
        "9x9 Sudoku",
        "Number Place",
        "Latin square puzzle",
        "MRV Sudoku backtracking",
        "grid constraint solver",
        "classic Sudoku",
        "exact cover Sudoku",
        "Nikoli Sudoku",
        "9x9 grid solver"
      ]
    }
  },
  "game-takuzu": {
    "zh": {
      "what": "**Takuzu**（又称 **Binairo / Binero / 二进制数独**，2000 年代后期流行于比利时与荷兰谜题刊物）求解器：在偶数阶 $N \\times N$（$4 \\le N \\le 12$）网格中填入 `0` 与 `1`，满足无连续三个相同、每行每列 `0`/`1` 等量、且任意两行及任意两列互不相同。",
      "tips": [
        "空位支持 `.`、`_`、`?` 或 `-`，每行长度必须相同且为 `4..12` 之间的偶数。",
        "三大规则的直观推论：出现 `00` 时两侧必为 `1`，出现 `0.0` 时中间必为 `1`；单行填满 $N/2$ 个 `0` 后其余格必为 `1`。",
        "本求解器受同步回溯预算约束，网格阶数上限为 `12×12` 且返回首个合法解，不枚举多解。"
      ]
    },
    "en": {
      "what": "**Takuzu** (also known as **Binairo** or **Binero**, popularized in Belgian and Dutch puzzle magazines in the late 2000s) solver: fills an even $N \\times N$ grid ($4 \\le N \\le 12$) with `0` and `1` under no-triple, equal-count, and unique-row/column constraints.",
      "tips": [
        "Mark blanks with `.`, `_`, `?`, or `-`; all rows must share the same even width between `4` and `12`.",
        "Key deductions: `00` forces `1` on both flanks, `0.0` forces `1` in the middle, and once $N/2$ copies of a bit appear in a line, all remaining cells take the opposite bit.",
        "Grid size is capped at `12x12` for synchronous backtracking budget safety and outputs the first valid solution."
      ],
      "aka": [
        "Takuzu",
        "Binairo",
        "Binero",
        "binary Sudoku",
        "Tohu-Wa-Vohu",
        "binary logic puzzle",
        "0/1 grid solver",
        "balanced binary grid",
        "even grid binary puzzle",
        "Takuzu solver"
      ]
    }
  },
  "game-taquin": {
    "zh": {
      "what": "**推盘拼图（Taquin / 8-Puzzle / 15-Puzzle / 数字华容道）**最短步求解器：15 数码由美国邮局长 **Noyes Palmer Chapman** 于 `1874` 年发明，数学家 **Wm. Woolsey Johnson** 与 **William E. Story** 于 `1879` 年证明奇偶置换可解性定理（民间常误传为 Sam Loyd 所发明）。本工具对 `3×3` 用 BFS、对 `4×4` 用带线性冲突的 IDA* 搜索最短移动序列。",
      "tips": [
        "用 `0`、`.` 或 `_` 表示空格，所有数字必须恰好覆盖 `0..8`（`3×3`）或 `0..15`（`4×4`）。",
        "奇偶可解性不变量：仅把 `14` 和 `15` 对调的经典 `15-Puzzle` 盘面逆序数奇偶翻转，数学上严格无解；求解器会在搜索前直接判死。",
        "本工具仅支持标准 `3×3` 与 `4×4` 正方盘面（不含任意 $M \\times N$ 矩形盘面），`4×4` 深盘面受 IDA* 节点扩展预算保护。"
      ]
    },
    "en": {
      "what": "**Sliding tile puzzle (Jeu de Taquin / 8-Puzzle / 15-Puzzle)** optimal solver: the 15-puzzle was invented by **Noyes Palmer Chapman** in `1874`, and its parity solvability invariant was proved by **Johnson & Story** in `1879` (often misattributed to Sam Loyd). Solves `3x3` via exact BFS and `4x4` via IDA* with Manhattan distance plus Linear Conflict.",
      "tips": [
        "Use `0`, `.`, or `_` for the blank; tile numbers must be a permutation of `0..8` (`3x3`) or `0..15` (`4x4`).",
        "Parity invariant: swapping only tiles `14` and `15` flips permutation parity and is provably unsolvable; the solver checks parity before searching.",
        "Supports standard square `3x3` and `4x4` boards (not arbitrary rectangular $M \\times N$ boards), with an IDA* node-expansion budget on deep 15-puzzle instances."
      ],
      "aka": [
        "Taquin",
        "Jeu de Taquin",
        "15-puzzle",
        "8-puzzle",
        "sliding tile puzzle",
        "sliding block solver",
        "IDA* 15-puzzle",
        "Noyes Chapman puzzle",
        "number slide puzzle",
        "optimal sliding puzzle"
      ]
    }
  },
  "lex-anagram": {
    "zh": {
      "what": "**变位词检索器（Anagram）**：字谜传统可溯至古希腊诗人 Lycophron（公元前 3 世纪），文艺复兴时期伽利略（`1610`）、惠更斯与胡克亦常用变位词作为科学发现的优先权时间戳。本工具按字母多重集签名在离线英/法词库中找出全部单词级变位词，支持 `?` 通配符。",
      "tips": [
        "变位词只比较字母多重集，忽略大小写与非字母字符；含 `?` 时每个通配符可匹配任意单个 `a–z` 字母。",
        "内置词库为轻量离线精选词表（英/法），仅检索**单个词条**且最多返回 `200` 条；如需多词短语变位词或生僻专有名词，请自行提供扩展词表。",
        "在 CTF 古典密码中，变位词检索常用于验证换位密码（如栅栏、列换位）还原出的字母集合是否构成有意义单词。"
      ]
    },
    "en": {
      "what": "**Anagram finder**: anagramming dates back to ancient Greek poet Lycophron (3rd c. BCE) and was famously used by Galileo (`1610`), Huygens, and Hooke as priority timestamps. Matches letter-multiset signatures against built-in offline English/French wordlists, with optional `?` wildcards.",
      "tips": [
        "Comparison uses the sorted letter multiset only (case-insensitive, non-letters ignored); each `?` wildcard matches any single `a–z` letter.",
        "Searches compact built-in offline single-word lexicons (capped at `200` results) rather than multi-word phrase anagrams or unabridged dictionaries.",
        "Useful in CTF cryptanalysis to verify whether transposition-cipher output letters form valid English or French words."
      ],
      "aka": [
        "anagram finder",
        "anagram solver",
        "letter rearrangement",
        "word jumble solver",
        "unscramble letters",
        "letter permutation lookup",
        "anagramme",
        "wildcard anagram",
        "multiset word search",
        "transposition word check"
      ]
    }
  },
  "lex-isogram": {
    "zh": {
      "what": "**异字词 / 无重复字母词（Isogram / Heterogram）**判定与检索工具：趣味语言学术语由 **Dmitri Borgmann**（*Language on Vacation*, `1965`）推广。本工具检测给定词是否满足每个字母至多出现一次（一阶异字词），或从离线英/法词库筛选最长异字词。",
      "tips": [
        "语言学中广义 `k` 阶 isogram 允许每个字母恰好出现 `k` 次（如 `deed` 为二阶）；本工具默认检验最常用的一阶异字词（heterogram，无任何重复字母）。",
        "在古典密码学中，无重复字母的长单词（如 `UNCOPYRIGHTABLE`、`DERMATOGLYPHICS`）常被选作单表替换密钥词，因为无需去重即可直接填表。",
        "大小写会被统一归一化，且仅统计字母字符；空白与标点不计入重复检测。"
      ]
    },
    "en": {
      "what": "**Isogram (heterogram)** checker and finder: popularized in recreational logology by **Dmitri Borgmann** (*Language on Vacation*, `1965`). Tests whether a word has no repeated letters (first-order isogram) or searches the offline English/French lexicons for long isograms.",
      "tips": [
        "Broadly, a $k$-th order isogram repeats every letter exactly $k$ times (e.g., `deed` for $k=2$); this tool tests standard first-order isograms (heterograms, every letter unique).",
        "Long heterograms like `UNCOPYRIGHTABLE` and `DERMATOGLYPHICS` are classic monoalphabetic substitution keywords because no deduplication is required.",
        "Evaluation is case-insensitive and ignores spaces/punctuation; offline lexicon search is bounded by the built-in English/French wordlists."
      ],
      "aka": [
        "isogram",
        "heterogram",
        "nonpattern word",
        "unique letter word",
        "no repeated letters",
        "first-order isogram",
        "isogramme",
        "logology checker",
        "distinct letter finder",
        "substitution keyword check"
      ]
    }
  },
  "lex-ladder": {
    "zh": {
      "what": "**单词阶梯（Word Ladder / Doublets）**最短路径求解器：由《爱丽丝梦游仙境》作者 **Lewis Carroll** 于 `1877` 年圣诞发明（`1879` 年连载于 *Vanity Fair*），后被 Donald Knuth 收录为《The Stanford GraphBase》（`1993`）经典图论基准题。每次仅改一个字母，用 BFS 在离线词库中求起止等长单词的最短变换链。",
      "tips": [
        "起点与终点必须等长，每一步严格要求汉明距离为 `1`（仅替换一个位置上的单个字母，不支持增删字母的编辑距离阶梯）。",
        "求解器会自动把起点词与终点词并入图节点集，但中间过渡词必须命中内置离线英/法词库；若词库未收录某关键桥接词则可能报不可达。",
        "相同长度下可能存在多条等长最短路径，BFS 保证步数全局最少并返回其中一条。"
      ]
    },
    "en": {
      "what": "**Word Ladder (Doublets)** shortest-path solver: invented by **Lewis Carroll** in `1877` (serialized in *Vanity Fair*, `1879`) and studied by Donald Knuth in *The Stanford GraphBase* (`1993`). Runs BFS over equal-length words differing by one letter (Hamming distance 1) in the offline lexicon.",
      "tips": [
        "Start and target words must have identical length; every transition changes exactly one character (substitution only—insertions and deletions are not enabled).",
        "Endpoints are automatically inserted into the search graph, while intermediate steps must exist in the compact offline English/French wordlist.",
        "BFS guarantees minimum hop count and returns one shortest chain when multiple optimal paths exist."
      ],
      "aka": [
        "Word Ladder",
        "Doublets",
        "Lewis Carroll Doublets",
        "word golf",
        "word chain solver",
        "one-letter step path",
        "Hamming-1 word graph",
        "mots-echelle",
        "BFS word ladder",
        "laddergram"
      ]
    }
  },
  "lex-longest": {
    "zh": {
      "what": "**最长单词检索（Le Mot le plus long / Countdown Letters）**：源自法国经典益智节目 *Des chiffres et des lettres*（Armand Jammot 创立于 `1965` 年，英国版为 `1982` 年开播的 *Countdown*）。给定一组可用字母牌（支持 `?` 百搭牌），在离线词库中按词长降序找出能拼出的最长单词。",
      "tips": [
        "每个给定字母最多使用其出现次数，不像变位词那样必须用完所有字母；`?` 可充当任意单字母通配符。",
        "内置词库为轻量离线英/法精选词表，不包含完整官方 ODS 法语拼字词典或全量专有名词。",
        "当字母池含多个元音与高频辅音（如 `E/A/R/S/T/N`）时，结果按长度从长到短分组展示。"
      ]
    },
    "en": {
      "what": "**Longest Word Finder (Le Mot le plus long / Countdown Letters)**: inspired by Armand Jammot's `1965` French TV show *Des chiffres et des lettres* and its `1982` British counterpart *Countdown*. Finds the longest words formable from a letter rack (with `?` wildcards) in the built-in offline lexicons.",
      "tips": [
        "Each letter may be used at most as many times as it appears in the rack, without needing to consume every tile; `?` acts as a single-letter wildcard.",
        "Results come from the compact offline English/French wordlists rather than full ODS or unabridged tournament dictionaries.",
        "Matches are sorted longest-first, making it fast to spot top-length sub-anagrams."
      ],
      "aka": [
        "longest word finder",
        "Countdown letters solver",
        "Le Mot le plus long",
        "sub-anagram solver",
        "word unscrambler",
        "letter rack solver",
        "maximum length word",
        "Des chiffres et des lettres",
        "subset word finder",
        "tile rack word builder"
      ]
    }
  },
  "lex-pendu": {
    "zh": {
      "what": "**猜词游戏助手（Hangman / Le Pendu）**：维多利亚时代经典纸笔猜词游戏（`1894` 年 Alice Bertha Gomme 在《英伦传统游戏》中已有记载）。输入已知字母掩码（未知位用 `.`、`_` 或 `?`）与已排除的错误字母，筛选离线词库候选词并按覆盖频率推荐下一字母。",
      "tips": [
        "请把已经猜错的字母全部填入排除列表，同时注意 Hangman 规则下已揭晓字母不会再出现在未知空位中。",
        "推荐字母按「出现在多少个候选词中」（文档频次）排序，而非考虑最坏情况分支划分的信息熵；候选词少时可直接人工核对。",
        "候选词来自离线英/法精选词库，若目标为极生僻词或专有名词可能不在结果中。"
      ]
    },
    "en": {
      "what": "**Hangman (Le Pendu) helper**: a classic Victorian paper-and-pencil guessing game documented by Alice Bertha Gomme in *The Traditional Games of England, Scotland, and Ireland* (`1894`). Filters offline English/French candidates by pattern mask and excluded letters, then ranks the best next letter to guess.",
      "tips": [
        "Include all previously missed letters in the exclusion parameter, and keep in mind that revealed letters cannot appear again in blank slots under standard Hangman rules.",
        "Next-letter suggestions are ranked by candidate-word document frequency rather than full minimax entropy; inspect candidates directly once the list is small.",
        "Matching uses the compact offline English/French lexicons, so rare proper nouns or slang may not appear."
      ],
      "aka": [
        "Hangman solver",
        "Le Pendu helper",
        "masked word guesser",
        "word guessing assistant",
        "letter frequency guesser",
        "missing letter finder",
        "Hangman cheat",
        "pattern exclusion search",
        "blind word solver",
        "next letter recommender"
      ]
    }
  },
  "lex-scrabble": {
    "zh": {
      "what": "**Scrabble 拼字计分与选词助手**：Scrabble 由美国建筑师 **Alfred Mosher Butts** 于 `1938` 年基于《纽约时报》头版字母频率设计（原名 *Criss-Crosswords*，`1948` 年与 James Brunot 注册为 Scrabble）。本工具根据所选手牌与语言（英语或法语分值表）在离线词库中找出高分可拼单词。",
      "tips": [
        "英语与法语版 Scrabble 字母分值不同（例如英语 `K=5, W=4, Z=10`，法语 `K=10, W=10, Y=10`）；百搭空牌 `?` 按官方规则记 `0` 分。",
        "本工具仅计算单词基础牌面总分，不计入棋盘上的双倍/三倍字母格（DL/TL）、双倍/三倍词格（DW/TW）或七牌全出 `50` 分奖励。",
        "结果来自离线英/法精简词库，不等同官方竞赛词典（TWL/CSW/ODS）。"
      ]
    },
    "en": {
      "what": "**Scrabble word finder and scorer**: invented by **Alfred Mosher Butts** in `1938` (*Criss-Crosswords*, calibrating letter values from *The New York Times* front page) and trademarked with James Brunot in `1948`. Finds high-scoring rack words in offline English or French lexicons.",
      "tips": [
        "English and French Scrabble use different tile-value tables (e.g., `K=5, W=4` in English vs `K=10, W=10` in French); `?` blank tiles always score `0` points.",
        "Scores reflect base tile face values only—board premium squares (DL/TL/DW/TW), cross-word hooks, and the `50`-point bingo bonus are not modeled.",
        "Suggestions draw from built-in compact offline wordlists rather than official tournament dictionaries (CSW/NWL/ODS)."
      ],
      "aka": [
        "Scrabble solver",
        "Scrabble word finder",
        "Scrabble score calculator",
        "tile rack word finder",
        "Criss-Crosswords helper",
        "word game rack solver",
        "blank tile word finder",
        "high score word search",
        "English French Scrabble",
        "letter value scorer"
      ]
    }
  },
  "lex-search": {
    "zh": {
      "what": "**词库通配符检索（Crossword / Pattern Word Search）**：填字缺字检索起源于 `1913` 年 Arthur Wynne 在《纽约世界报》发表的首篇现代填字游戏，并结合了 Stephen Kleene（`1951`）形式化的模式匹配思想。支持用 `?`（任意单字母）和 `*`（任意长字母串）在离线英/法词库中匹配词条。",
      "tips": [
        "`?` 或 `.` 匹配恰好一个字母，`*` 匹配零个或多个任意字母；例如 `c?t*` 可匹配 `cat`、`cats`、`catch` 等。",
        "相比复杂填字语法，本工具不支持元音/辅音专用占位符（如 `@`/`#`）或同字母反向引用，仅覆盖基础通配检索并受内置离线词库规模限制。",
        "在破译部分已知字母的古典密码明文片段（如残缺 crib）时，用通配模式检索非常高效。"
      ]
    },
    "en": {
      "what": "**Wildcard & Crossword Pattern Search**: rooted in Arthur Wynne's first modern crossword (`1913`, *New York World*) and Stephen Kleene's pattern formalism (`1951`). Searches built-in offline English and French wordlists using `?` (single letter) and `*` (zero or more letters).",
      "tips": [
        "Use `?` (or `.`) for any single letter and `*` for zero or more letters—for example, `c?t*` matches `cat`, `cats`, and `catch`.",
        "This tool implements basic wildcard matching over compact offline wordlists; specialized vowel/consonant symbols (`@`/`#`) and back-references are not supported.",
        "Handy for recovering partial plaintext cribs when only scattered letters of a classical cipher are known."
      ],
      "aka": [
        "wildcard word search",
        "crossword solver",
        "pattern word finder",
        "missing letters search",
        "glob dictionary search",
        "crib word matcher",
        "mots-avec",
        "fill in the blank word",
        "dictionary pattern lookup",
        "English French word search"
      ]
    }
  },
  "lex-wordle": {
    "zh": {
      "what": "**Wordle / Sutom 猜词推理助手**：Wordle 由软件工程师 **Josh Wardle** 于 `2021` 年 10 月发布（机制脱胎于 `1955` 年的 Jotto 与 Mastermind 珠玑妙算），`2022` 年被《纽约时报》收购。输入历史猜测词及绿（位置正确）/黄（字母存在但位置错）/灰（不存在）反馈，过滤离线词库候选词。",
      "tips": [
        "多轮历史猜测按行输入（如 `CRANE BYGGB` 或对应参数格式），绿/黄/灰反馈可逐步收紧候选集合。",
        "处理**重复字母**时需注意：若同一猜测词中某字母出现两次且一次标黄/绿、一次标灰，离线筛选器可能对重复上限做保守放宽，建议人工复核剩余少量候选词。",
        "候选词来自通用离线英/法词库，并非《纽约时报》官方人工精选的 2309 个答案子集。"
      ]
    },
    "en": {
      "what": "**Wordle / Sutom constraint solver**: Wordle was created by **Josh Wardle** in October `2021` (evolving from Jotto, `1955`, and Mastermind) and acquired by *The New York Times* in `2022`. Filters offline lexicon candidates from green (exact), yellow (misplaced), and gray (absent) feedback.",
      "tips": [
        "Enter prior guesses with their green/yellow/gray feedback to progressively narrow the candidate pool.",
        "Watch out for **repeated letters**: when a guess contains two copies of the same letter with one green/yellow and one gray, review the final shortlist manually if exact multiplicity upper bounds matter.",
        "Candidates come from the built-in general English/French wordlists rather than *The New York Times*' curated 2,309-word answer subset."
      ],
      "aka": [
        "Wordle solver",
        "Wordle helper",
        "Sutom solver",
        "5-letter word deduction",
        "green yellow gray filter",
        "Jotto word solver",
        "Wordle constraint solver",
        "NYT Wordle assistant",
        "Mastermind word game",
        "five-letter puzzle solver"
      ]
    }
  },
  "math-armstrong": {
    "zh": {
      "what": "**Armstrong 数（水仙花数 / 自恋数 / Narcissistic Number，OEIS A005188）**：指一个 $d$ 位非负十进制整数恰好等于其各位数字的 $d$ 次幂之和。数学家 G. H. Hardy 于 `1940` 年在《一个数学家的辩白》中提及 `153, 370, 371, 407`，`1960` 年代以 **Michael F. Armstrong** 命名；支持单数判定与区间列举。",
      "tips": [
        "十进制下共有恰好 **`89` 个非负**（即 **`88` 个正**）Armstrong 数（D. Winter 于 `1985` 年证明有限性），最大者为 39 位数 `115132219018763992565095597973971522401`。",
        "「水仙花数」狭义上常特指 3 位的 `153, 370, 371, 407`，广义上等同任意位数的十进制自恋数；本工具固定在十进制下计算（不支持自定义进制 $b$），并将 `0` 计为合法非负 Armstrong 数。"
      ],
      "aka": [
        "Armstrong 数",
        "阿姆斯特朗数",
        "水仙花数",
        "自恋数",
        "自幂数",
        "超完全数字不变数",
        "narcissistic number",
        "pluperfect digital invariant",
        "PPDI",
        "OEIS A005188"
      ]
    },
    "en": {
      "what": "An **Armstrong number** (also **narcissistic number** or **pluperfect digital invariant**, OEIS A005188) is a non-negative $d$-digit base-10 integer equal to the sum of the $d$-th powers of its digits. Noted by G. H. Hardy (`1940`, for `153, 370, 371, 407`) and named after **Michael F. Armstrong** (`1960s`); supports checking and range listing.",
      "tips": [
        "In base 10 there are exactly **`89` non-negative** (**`88` positive**) Armstrong numbers (proved complete by D. Winter in `1985`), the largest being the 39-digit integer `115132219018763992565095597973971522401`.",
        "This tool operates strictly in base 10 (no arbitrary radix $b$) and treats `0` as a valid non-negative Armstrong number (`0^1 = 0`)."
      ],
      "aka": [
        "Armstrong number",
        "narcissistic number",
        "pluperfect digital invariant",
        "PPDI",
        "plus perfect number",
        "daffodil number",
        "self-power number",
        "base-10 narcissistic number",
        "OEIS A005188",
        "Michael Armstrong number"
      ]
    }
  },
  "math-basefactorial": {
    "zh": {
      "what": "**阶乘进制（Factoradic / 阶乘数系）**：一种以 $1!, 2!, 3!, \\dots$ 为位权的混合基数记数法，由 **Georg Cantor**（`1869`）系统提出、**Charles-Ange Laisant**（`1888`）命名为 *numération factorielle*，并与全排列的 Lehmer 码（`1960`）一一对应。",
      "tips": [
        "**表示口径说明**：本工具省略恒为 `0` 的末位 $0!$，从 $1!$ 位开始输出（且 `0` 记作 `[]`），而标准 Lehmer 码或部分教材常保留末尾 `0!` 位（如将 `463` 写为 `341010` 而非 `[3, 4, 1, 0, 1]`）。",
        "每个非负整数都有唯一的阶乘进制展开；在组合数学与 CTF 中常用于把第 $k$ 个字典序全排列与整数双向映射。"
      ],
      "aka": [
        "阶乘进制",
        "阶乘数系",
        "混合基数阶乘",
        "Cantor 阶乘表示",
        "Lehmer 码",
        "排列编号",
        "factoradic",
        "factorial base",
        "factorial number system",
        "mixed-radix factorial"
      ]
    },
    "en": {
      "what": "The **factorial number system (factoradic)** is a mixed-radix representation with place values $1!, 2!, 3!, \\dots$, formalized by **Georg Cantor** (`1869`), named *numération factorielle* by **Charles-Ange Laisant** (`1888`), and central to **Lehmer codes** (`1960`) for ranking permutations.",
      "tips": [
        "**Convention note**: this tool omits the always-zero $0!$ trailing digit (representing `0` as `[]` and `463` as `[3, 4, 1, 0, 1]`), whereas full Lehmer-code notation appends a trailing `0` (`341010`).",
        "Every non-negative integer has a unique factoradic expansion, giving a bijection with the $n!$ permutations in lexicographic order."
      ],
      "aka": [
        "factorial base",
        "factoradic",
        "factorial number system",
        "Lehmer code",
        "Cantor mixed radix",
        "permutation ranking",
        "Laisant numeration",
        "mixed-radix factorial",
        "factorial representation",
        "OEIS A007623"
      ]
    }
  },
  "math-bell": {
    "zh": {
      "what": "**Bell 数（贝尔数，$B_n$，OEIS A000110）**计算将 $n$ 元集合划分为若干非空无序子集的方案总数（$B_0=1, B_1=1, B_2=2, B_3=5, B_4=15, B_5=52, \\dots$）。早在日本室町时代「源氏香」便完整列出了 $B_5 = 52$ 种五香组合，后因 **Eric Temple Bell**（`1934`）的系列论文而得名。",
      "aka": [
        "Bell 数",
        "贝尔数",
        "集合划分数",
        "贝尔三角形",
        "源氏香组合数",
        "第二类 Stirling 数和",
        "Bell number",
        "set partitions",
        "exponential numbers",
        "OEIS A000110"
      ]
    },
    "en": {
      "what": "The **Bell numbers** $B_n$ (OEIS A000110) count the partitions of an $n$-element set into non-empty subsets ($1, 1, 2, 5, 15, 52, \\dots$). All $B_5 = 52$ partitions appeared centuries earlier in Japanese *Genji-mon* incense diagrams; the sequence was popularized by **Eric Temple Bell** (`1934`).",
      "aka": [
        "Bell number",
        "set partition count",
        "Bell triangle",
        "Aitken array",
        "Peirce triangle",
        "Dobinski formula",
        "exponential numbers",
        "Stirling second-kind sum",
        "Genji-mon partitions",
        "OEIS A000110"
      ]
    }
  },
  "math-carmichael": {
    "zh": {
      "what": "**Carmichael 数（卡迈克尔数 / 绝对 Fermat 伪素数，OEIS A002997）**：对一切与 $n$ 互素的底数 $a$ 均满足 $a^{n-1} \\equiv 1 \\pmod n$ 的奇合数。**Alwin Korselt** 于 `1899` 年给出充要判据，**Robert D. Carmichael** 于 `1910` 年找到最小例 `561 = 3 × 11 × 17`，`1994` 年 Alford–Granville–Pomerance 证明其有无穷多个。",
      "aka": [
        "Carmichael 数",
        "卡迈克尔数",
        "绝对伪素数",
        "Fermat 伪素数",
        "Korselt 判据",
        "561 伪素数",
        "Carmichael number",
        "absolute pseudoprime",
        "Fermat liar",
        "OEIS A002997"
      ]
    },
    "en": {
      "what": "A **Carmichael number** (OEIS A002997) is an odd composite integer $n$ satisfying $a^{n-1} \\equiv 1 \\pmod n$ for every $a$ coprime to $n$. Characterized by **Alwin Korselt** (`1899`), first exemplified by **Robert D. Carmichael** (`1910`, `561 = 3 × 11 × 17`), and proved infinite by Alford, Granville & Pomerance (`1994`).",
      "aka": [
        "Carmichael number",
        "absolute pseudoprime",
        "Korselt criterion",
        "Fermat pseudoprime",
        "universal Fermat liar",
        "square-free pseudoprime",
        "561 pseudoprime",
        "primality test fooler",
        "OEIS A002997",
        "composite Fermat witness"
      ]
    }
  },
  "math-derangement": {
    "zh": {
      "what": "**错位排列数（Derangement / 副阶乘 `!n`，OEIS A000166）**：计算 $n$ 个元素全排列中**没有任何元素停留在原位**（无不动点）的方案数。最早由 **Pierre Rémond de Montmort** 于 `1708` 年作为「配对问题（*problème des rencontres* / 信封问题）」提出，`1751` 年由 **Leonhard Euler** 给出闭式，`!n` 记号由 W. A. Whitworth（`1878`）引入。",
      "aka": [
        "错位排列",
        "全错排列",
        "错排数",
        "副阶乘",
        "次阶乘",
        "信封问题",
        "Montmort 数",
        "derangement",
        "subfactorial",
        "OEIS A000166"
      ]
    },
    "en": {
      "what": "The **derangement number** (or **subfactorial** `!n`, OEIS A000166) counts permutations of $n$ items with **no fixed points**. First studied by **Pierre Rémond de Montmort** (`1708`, *problème des rencontres* / hat-check problem), solved by **Leonhard Euler** (`1751`), and notated `!n` by W. A. Whitworth (`1878`).",
      "aka": [
        "derangement",
        "subfactorial",
        "Montmort number",
        "hat-check problem",
        "fixed-point-free permutation",
        "complete derangement",
        "rencontres number",
        "!n notation",
        "1/e permutation limit",
        "OEIS A000166"
      ]
    }
  },
  "math-digitsum": {
    "zh": {
      "what": "**数位和与数字根（Digit Sum & Digital Root，OEIS A007953 / A010888）**：数位和是将十进制整数 $|n|$ 各位数字相加，数字根则是反复求数位和直至得到单个数字（$0$–$9$）。该性质正是中世纪花剌子模与斐波那契《算盘书》（`1202`）中「弃九法（casting out nines）」验算的核心依据。",
      "tips": [
        "数字根满足 $dr(n) \\equiv |n| \\pmod 9$（$n \\neq 0$ 时将余数 `0` 映射为 `9`），因此可一步判断整数能否被 `3` 或 `9` 整除。",
        "本工具仅按**十进制**统计数字并忽略负号（不含自定义进制 $b$ 的数位和）；超大整数可直接以 `BigInt` 精确计算。"
      ],
      "aka": [
        "数位和",
        "数字和",
        "数字根",
        "树根",
        "弃九法",
        "各位数字之和",
        "digit sum",
        "digital root",
        "iterated digit sum",
        "OEIS A007953"
      ]
    },
    "en": {
      "what": "**Digit Sum & Digital Root** (OEIS A007953 / A010888): sums the base-10 digits of $|n|$ and iterates until a single digit (`0`–`9`) remains. This congruence underlies **casting out nines**, documented by Al-Khwarizmi (9th c.) and Fibonacci's *Liber Abaci* (`1202`).",
      "tips": [
        "For $n \\neq 0$, $dr(n) = 1 + ((|n|-1) \\bmod 9)$, giving an instant divisibility test by `3` and `9`.",
        "Operates strictly in base 10 (ignoring a leading minus sign) with exact `BigInt` support; arbitrary-base digit sums are not included."
      ],
      "aka": [
        "digit sum",
        "digital root",
        "iterated digit sum",
        "repeated digital sum",
        "casting out nines",
        "cross sum",
        "modulo 9 residue",
        "sum of digits",
        "OEIS A007953",
        "OEIS A010888"
      ]
    }
  },
  "math-doublefactorial": {
    "zh": {
      "what": "**双阶乘（Double Factorial / Semifactorial，$n!!$，OEIS A006882）**：从 $n$ 开始每次递减 `2` 连乘至 `1`（奇数）或 `2`（偶数），约定 $0!! = 1$。记号 $n!!$ 由物理学家 **Arthur Schuster** 于 `1902` 年引入、Bruce E. Meserve（`1948`）在数学界推广，常见于 Wallis 乘积与半整数伽马函数。",
      "tips": [
        "切勿混淆：$n!!$ 是隔项连乘，**不等于**嵌套阶乘 $(n!)!$（例如 $5!! = 5 \\times 3 \\times 1 = 15$，而 $(5!)! = 120!$）。",
        "本工具接受 $0 \\le n \\le 2000$ 的非负整数（精确 `BigInt`）；数学中常见的解析延拓 $(-1)!! = 1$ 与负奇数双阶乘不在此输入域内。"
      ],
      "aka": [
        "双阶乘",
        "半阶乘",
        "隔项阶乘",
        "n!!",
        "奇数连乘",
        "偶数连乘",
        "double factorial",
        "semifactorial",
        "Wallis product factorial",
        "OEIS A006882"
      ]
    },
    "en": {
      "what": "The **double factorial** (or **semifactorial**, $n!!$, OEIS A006882) multiplies every second positive integer from $n$ down to `1` (odd) or `2` (even), with $0!! = 1$. The notation was introduced by **Arthur Schuster** (`1902`) and popularized by **Bruce E. Meserve** (`1948`).",
      "tips": [
        "Do not confuse $n!!$ with the iterated factorial $(n!)!$: for instance, $5!! = 5 \\times 3 \\times 1 = 15$, whereas $(5!)! = 120!$.",
        "Accepts non-negative integers $0 \\le n \\le 2000$ with exact `BigInt` output; analytic extensions such as $(-1)!! = 1$ are outside this tool's domain."
      ],
      "aka": [
        "double factorial",
        "semifactorial",
        "n!!",
        "skip factorial",
        "odd product factorial",
        "even product factorial",
        "Schuster notation",
        "Wallis factorial",
        "step-2 factorial",
        "OEIS A006882"
      ]
    }
  },
  "math-factorial": {
    "zh": {
      "what": "**阶乘（Factorial，$n!$，OEIS A000142）**：定义为 $n! = \\prod_{k=1}^n k$ 且 $0! = 1$。感叹号记号 `n!` 由法国数学家 **Christian Kramp** 于 `1808` 年正式提出，**James Stirling** 于 `1730` 年建立大 $n$ 渐近公式。本工具对 $n \\le 2000$ 给出精确 `BigInt` 全展开，对更大 $n$ 给出位数、科学记数法与精确末尾零个数。",
      "tips": [
        "末尾零个数由 Legendre 公式 $\\sum_{k \\ge 1} \\lfloor n/5^k \\rfloor$ 精确算出，即使 $n > 2000$ 走 Stirling 对数近似分支，末尾零计数仍是严格精确的。",
        "本工具仅支持非负整数 $n$（不含非整数的连续 $\\Gamma(x+1)$ 延拓）；当 $n > 2000$ 时为保护内存不输出完整数字串。"
      ],
      "aka": [
        "阶乘",
        "n!",
        "阶乘计算",
        "大数阶乘",
        "斯特林近似",
        "阶乘末尾零",
        "factorial",
        "Stirling approximation",
        "Kramp factorial",
        "OEIS A000142"
      ]
    },
    "en": {
      "what": "The **factorial** $n! = \\prod_{k=1}^n k$ ($0! = 1$, OEIS A000142) counts permutations of $n$ distinct items. The exclamation notation `n!` was introduced by **Christian Kramp** (`1808`), and large-$n$ asymptotics were established by **James Stirling** (`1730`). Outputs exact `BigInt` values up to $n = 2000$ and log10 scientific notation beyond.",
      "tips": [
        "Trailing zeros are always computed exactly via Legendre's formula $\\sum_{k \\ge 1} \\lfloor n/5^k \\rfloor$, even when $n > 2000$ switches to logarithmic scientific notation.",
        "Supports non-negative integers only (does not evaluate the continuous Gamma function $\\Gamma(x+1)$ for fractional inputs)."
      ],
      "aka": [
        "factorial",
        "n!",
        "big integer factorial",
        "Stirling approximation",
        "factorial trailing zeros",
        "factorial digit count",
        "Kramp notation",
        "permutation count",
        "Legendre trailing zeros",
        "OEIS A000142"
      ]
    }
  },
  "math-fraction": {
    "zh": {
      "what": "**精确分数化简与四则运算（Exact Fraction Calculator）**：基于《几何原本》卷七（约公元前 `300` 年）的欧几里得最大公约数算法，使用任意精度 `BigInt` 对有理数分数执行化简与加减乘除，输出最简分数与十进制小数。",
      "tips": [
        "除法同时支持 `/`、`÷` 与 `:`（例如 `2/3 : 4/5`），亦支持直接输入单个分数（如 `42/56`）完成约分；多步嵌套括号表达式请分步输入。",
        "**输出格式说明**：本工具统一输出最简假分数/真分数 `rn/rd` 与 10 位小数近似，**不自动转换为带分数**（如 `7/3` 不写成 `2 1/3`）。"
      ],
      "aka": [
        "分数化简",
        "分数计算器",
        "有理数运算",
        "最简分数",
        "约分工具",
        "欧几里得约分",
        "fraction calculator",
        "rational arithmetic",
        "reduce fraction",
        "exact fraction simplifier"
      ]
    },
    "en": {
      "what": "**Exact Fraction Simplifier & Calculator**: performs arbitrary-precision `BigInt` rational reduction and four-operation arithmetic using the Euclidean GCD algorithm (*Euclid's Elements*, Book VII, c. `300 BCE`), displaying both the lowest-terms fraction and decimal approximation.",
      "tips": [
        "Division accepts `/`, `÷`, or `:` (e.g., `2/3 : 4/5`), and entering a single fraction (`42/56`) reduces it to lowest terms; chained multi-operator or parenthesized expressions are not parsed.",
        "**Output note**: results are printed as reduced improper/proper fractions `rn/rd` plus a 10-decimal approximation—mixed-number formatting (such as `2 1/3`) is not emitted."
      ],
      "aka": [
        "fraction calculator",
        "fraction simplifier",
        "rational arithmetic",
        "reduce fraction",
        "lowest terms fraction",
        "exact rational math",
        "Euclidean GCD reduction",
        "add subtract fractions",
        "multiply divide fractions",
        "improper fraction reducer"
      ]
    }
  },
  "math-goldbach": {
    "zh": {
      "what": "**Goldbach 猜想分拆器（哥德巴赫猜想，OEIS A002375）**：源于 `1742` 年 6 月 7 日 **Christian Goldbach** 致 **Leonhard Euler** 的信件——「每个不小于 `4` 的偶数都可写成两个素数之和」（已由 Oliveira e Silva 等人验证至 $4 \\times 10^{18}$，至今未证）。本工具用埃氏筛列出偶数 $n$ 的全部无序素数对。",
      "tips": [
        "本工具仅处理**强哥德巴赫猜想**（偶数 $n = p + q$），不分解奇数的三素数和（弱哥德巴赫猜想已由 Harald Helfgott 于 `2013` 年给出完整证明）。",
        "输出按 $p \\le q$ 去重并给出分拆组数 $G(n)$（又称 Goldbach 彗星函数）；大偶数受筛表与输出字符预算保护。"
      ],
      "aka": [
        "Goldbach 分拆",
        "哥德巴赫猜想",
        "两素数之和",
        "偶素数分拆",
        "Goldbach 彗星",
        "哥德巴赫分解",
        "Goldbach conjecture",
        "Goldbach partition",
        "sum of two primes",
        "OEIS A002375"
      ]
    },
    "en": {
      "what": "**Goldbach Partition Finder** (OEIS A002375): explores the conjecture posed by **Christian Goldbach** in a June 7, `1742` letter to **Leonhard Euler**—that every even integer $n \\ge 4$ is the sum of two primes (verified up to $4 \\times 10^{18}$ by Oliveira e Silva et al., `2012`, yet still open). Lists all unordered pairs $p + q = n$.",
      "tips": [
        "Targets the **strong (binary) Goldbach conjecture** for even $n \\ge 4$ only; odd ternary decompositions (weak Goldbach, proved by Harald Helfgott in `2013`) are not computed here.",
        "Pairs are deduplicated with $p \\le q$, and the pair count equals the Goldbach comet function $G(n)$; large $n$ is bounded by sieve and output budgets."
      ],
      "aka": [
        "Goldbach conjecture",
        "Goldbach partition",
        "sum of two primes",
        "Goldbach comet",
        "strong Goldbach",
        "even prime pairs",
        "Euler Goldbach problem",
        "binary Goldbach decomposition",
        "prime pair sum",
        "OEIS A002375"
      ]
    }
  },
  "math-harshad": {
    "zh": {
      "what": "**Harshad 数（哈沙德数 / Niven 数，OEIS A005349）**：能被自身十进制各位数字之和整除的正整数。由印度数学家 **D. R. Kaprekar** 于 `1955` 年定义并取名自梵语 *harṣa-da*（意为「带来喜悦」），后因 **Ivan Niven** `1977` 年的演讲亦称 **Niven 数**；支持单数判定与区间列举。",
      "tips": [
        "所有 1–10 的正整数均为 Harshad 数；Cooper 与 Kennedy（`1993`）证明了十进制中不存在连续 `21` 个 Harshad 数，但存在连续 `20` 个。",
        "本工具固定在**十进制**下判定（不支持其他进制 $b$ 的 $b$-Harshad 数或全 Harshad 数校验）。"
      ],
      "aka": [
        "Harshad 数",
        "哈沙德数",
        "Niven 数",
        "尼文数",
        "多数字和整除数",
        "Kaprekar 喜悦数",
        "Harshad number",
        "Niven number",
        "multidigital number",
        "OEIS A005349"
      ]
    },
    "en": {
      "what": "A **Harshad number** (or **Niven number**, OEIS A005349) is a positive base-10 integer divisible by the sum of its digits. Defined by **D. R. Kaprekar** (`1955`, from Sanskrit *harṣa-da*, 'joy-giver') and popularized by **Ivan Niven** (`1977`); supports single-number checking and range listing.",
      "tips": [
        "Every integer from `1` to `10` is Harshad; Cooper & Kennedy (`1993`) proved no `21` consecutive base-10 integers can all be Harshad, though runs of `20` exist.",
        "This tool evaluates strictly in **base 10** (arbitrary radix $b$-Harshad and all-Harshad tests are not included)."
      ],
      "aka": [
        "Harshad number",
        "Niven number",
        "Kaprekar Harshad",
        "digit-sum divisible",
        "multidigital number",
        "base-10 Niven number",
        "joy-giver number",
        "divisible by digit sum",
        "OEIS A005349",
        "Harshad sequence"
      ]
    }
  },
  "math-lookandsay": {
    "zh": {
      "what": "**外观数列（Look-and-Say / Conway 音频活性衰变数列，OEIS A005150）**：从种子数字串（默认 `1`）出发，每一步按连续游程朗读上一项得到下一项：`1, 11, 21, 1211, 111221, 312211, …`。数学家 **John Horton Conway** 于 `1986` 年提出宇宙学定理，证明项长渐近按 Conway 常数 $\\lambda \\approx 1.303577269$（71 次多项式的唯一正实根）指数增长。",
      "aka": [
        "外观数列",
        "Conway 数列",
        "康威数列",
        "游程朗读数列",
        "音频活性衰变",
        "Morris 数列",
        "look-and-say sequence",
        "Conway constant",
        "audioactive decay",
        "OEIS A005150"
      ]
    },
    "en": {
      "what": "The **Look-and-Say sequence** (also **Conway's audioactive sequence**, OEIS A005150) starts from a seed string (default `1`) and reads each run of identical digits aloud: `1, 11, 21, 1211, 111221, 312211, ...`. Analyzed by **John Horton Conway** (`1986`), whose Cosmological Theorem showed lengths grow by Conway's constant $\\lambda \\approx 1.303577269$ (a degree-71 algebraic root).",
      "aka": [
        "look-and-say sequence",
        "Conway sequence",
        "Morris number sequence",
        "audioactive decay",
        "Conway constant",
        "run-length sequence",
        "Cosmological Theorem",
        "1 11 21 1211",
        "cuckoo egg sequence",
        "OEIS A005150"
      ]
    }
  },
  "math-lychrel": {
    "zh": {
      "what": "**Lychrel 数检验（196 算法 / 逆序相加，OEIS A023108）**：对非负十进制整数反复执行「自身加十进制反转」$x \\mapsto x + \\operatorname{rev}(x)$。该「196 算法」可溯至 **D. H. Lehmer**（`1938`），**Wade VanLandingham** 于 `2002` 年将永不生成回文数的候选命名为 **Lychrel 数**（`196` 是否为真 Lychrel 数至今未证）。",
      "tips": [
        "`89` 需要整整 `24` 步才收敛到回文数 `8813200023188`；`196` 在十亿步以上仍未出现回文，但十进制下是否存在真 Lychrel 数仍属未解猜想（二进制下已被证明存在）。",
        "本工具上限为 `200` 步十进制迭代：超过 `200` 步仅标记为「疑似 Lychrel 数」，不能作为永不收敛的数学证明。"
      ],
      "aka": [
        "Lychrel 数",
        "利克瑞尔数",
        "196 算法",
        "196 猜想",
        "逆序相加回文",
        "反序相加",
        "Lychrel number",
        "reverse and add",
        "196 problem",
        "OEIS A023108"
      ]
    },
    "en": {
      "what": "**Lychrel Number Tester (196-Algorithm / Reverse-and-Add**, OEIS A023108): repeatedly replaces a non-negative integer $x$ with $x + \\operatorname{rev}(x)$ until a palindrome emerges. Studied since **D. H. Lehmer** (`1938`) and named by **Wade VanLandingham** (`2002`); whether base-10 Lychrel numbers (such as `196`) truly exist remains open.",
      "tips": [
        "`89` takes `24` steps to reach palindrome `8813200023188`; `196` has been tested past a billion iterations with no palindrome, though no base-10 proof exists (unlike base 2, where Lychrel numbers are proven).",
        "This tool caps base-10 iteration at `200` steps: non-convergence within `200` steps flags a *suspected* Lychrel candidate rather than a mathematical proof."
      ],
      "aka": [
        "Lychrel number",
        "196 algorithm",
        "196 problem",
        "reverse and add",
        "delayed palindrome",
        "palindrome iteration",
        "VanLandingham Lychrel",
        "non-palindrome candidate",
        "base-10 Lychrel test",
        "OEIS A023108"
      ]
    }
  },
  "math-negabase": {
    "zh": {
      "what": "**负进制转换（Negative Base / Negabinary，base $-2 \\dots -36$）**：以负整数 $b \\le -2$ 为基数的位值记数系统，无需正负号即可唯一表示全体正负整数。最早由意大利数学家 **Vittorio Grünwald** 于 `1885` 年系统提出，后经 **Zdzisław Pawlak**（`1957` 年用于波兰 BINEG 计算机）与 **Donald Knuth**（`1955/1960`）深入研究。",
      "aka": [
        "负进制",
        "负二进制",
        "负十进制",
        "无符号位进制",
        "负基数转换",
        "negabase",
        "negabinary",
        "negadecimal",
        "negative radix",
        "base -2"
      ]
    },
    "en": {
      "what": "**Negative-Base Converter** (bases $-2$ through $-36$, including **negabinary** base $-2$ and **negadecimal** base $-10$): represents every signed integer uniquely without a minus sign. Introduced by **Vittorio Grünwald** (`1885`) and developed for computing by **Zdzisław Pawlak** (`1957`, Polish BINEG machine) and **Donald Knuth** (`1955`/`1960`).",
      "aka": [
        "negative base",
        "negabase",
        "negabinary",
        "negadecimal",
        "base -2",
        "base -10",
        "negative radix",
        "signless positional notation",
        "Grunwald negative base",
        "OEIS A039724"
      ]
    }
  },
  "math-pascal": {
    "zh": {
      "what": "**Pascal 三角（杨辉三角 / 贾宪三角，OEIS A007318）**：以二项式系数 $\\binom{n}{k}$ 排成的算术三角形。历史上先后见于印度 Pingala（约公元前 2 世纪）、波斯 Al-Karaji 与 Omar Khayyám、中国北宋**贾宪**（约 `1050`）与南宋**杨辉**（`1261`），以及法国 **Blaise Pascal** 的《论算术三角形》（`1654` 成书，`1665` 出版）。",
      "aka": [
        "Pascal 三角",
        "帕斯卡三角",
        "杨辉三角",
        "贾宪三角",
        "二项式系数表",
        "算术三角形",
        "组合数三角",
        "Pascal triangle",
        "binomial coefficients",
        "OEIS A007318"
      ]
    },
    "en": {
      "what": "**Pascal's Triangle** (also **Yang Hui's** / **Jia Xian's** / **Khayyam's triangle**, OEIS A007318) displays binomial coefficients $\\binom{n}{k}$ row by row. Known to Pingala (India), Al-Karaji & Omar Khayyám (Persia), **Jia Xian** (c. `1050`) and **Yang Hui** (`1261`, China), and systematized by **Blaise Pascal** in *Traité du triangle arithmétique* (`1654`/`1665`).",
      "aka": [
        "Pascal triangle",
        "Yang Hui triangle",
        "Jia Xian triangle",
        "Khayyam triangle",
        "Tartaglia triangle",
        "binomial coefficients",
        "n choose k table",
        "arithmetic triangle",
        "combinatorial triangle",
        "OEIS A007318"
      ]
    }
  },
  "math-primorial": {
    "zh": {
      "what": "**素数阶乘 / 质数阶乘（Primorial，$p_k\\#$，OEIS A002110）**：术语由 **Harvey Dubner** 于 `1987` 年仿照 factorial 创制，其结构最早见于欧几里得证明素数无穷多时的构造 $p_1 p_2 \\cdots p_k + 1$。本工具计算**前 $k$ 个素数的连乘积** $p_k\\# = \\prod_{i=1}^k p_i$（如 $k=5$ 得 $2 \\times 3 \\times 5 \\times 7 \\times 11 = 2310$）。",
      "tips": [
        "**定义口径区分（极易混淆）**：文献中存在两种素数阶乘——「前 $k$ 个素数之积」$p_k\\#$（OEIS A002110，$k=5 \\Rightarrow 2310$）与「不超过 $n$ 的素数之积」$n\\#$（OEIS A034386，$5\\# = 2 \\times 3 \\times 5 = 30$）。本工具严格实现**前者 $p_k\\#$**。",
        "前 $k$ 个素数连乘积加减 1（$p_k\\# \\pm 1$）称为欧几里得数或素数阶乘素数候选；注意 $p_6\\# + 1 = 30031 = 59 \\times 509$ 即为合数。"
      ],
      "aka": [
        "素数阶乘",
        "质数阶乘",
        "前k个素数乘积",
        "欧几里得数",
        "p_k#",
        "primorial",
        "prime factorial",
        "product of first k primes",
        "Dubner primorial",
        "OEIS A002110"
      ]
    },
    "en": {
      "what": "**Primorial** ($p_k\\#$, OEIS A002110): coined by **Harvey Dubner** (`1987`) by analogy with factorial, and famous from Euclid's proof of infinitely many primes ($p_1 \\cdots p_k + 1$). This tool computes the **product of the first $k$ primes** $p_k\\# = \\prod_{i=1}^k p_i$ (e.g., $k=5 \\Rightarrow 2 \\cdot 3 \\cdot 5 \\cdot 7 \\cdot 11 = 2310$).",
      "tips": [
        "**Important convention distinction**: literature defines two primorials—$p_k\\#$ (product of the *first $k$ primes*, OEIS A002110: $k=5 \\Rightarrow 2310$) versus $n\\#$ (product of *primes $\\le n$*, OEIS A034386: $5\\# = 30$). This op strictly computes **$p_k\\#$**.",
        "Values $p_k\\# \\pm 1$ are Euclid numbers / primorial-prime candidates; note that $p_6\\# + 1 = 30031 = 59 \\times 509$ is already composite."
      ],
      "aka": [
        "primorial",
        "prime factorial",
        "product of first k primes",
        "p_k#",
        "Euclid number base",
        "Dubner primorial",
        "consecutive prime product",
        "primorial number",
        "primorielle",
        "OEIS A002110"
      ]
    }
  },
  "math-pythagorean": {
    "zh": {
      "what": "**毕达哥拉斯三元组 / 勾股数生成器（Pythagorean Triples）**：满足 $a^2 + b^2 = c^2$ 的正整数组 $(a, b, c)$。早在约公元前 `1800` 年古巴比伦泥板 **Plimpton 322** 与中国《周髀算经》中即有记载，欧几里得《几何原本》卷十（约公元前 `300` 年）给出本原勾股数的完整参数公式。本工具列举斜边 $c \\le L$ 的全部勾股数。",
      "aka": [
        "毕达哥拉斯三元组",
        "勾股数",
        "本原勾股数",
        "直角三角形整数组",
        "商高数",
        "勾三股四弦五",
        "Pythagorean triples",
        "primitive Pythagorean triples",
        "Euclid triple formula",
        "Plimpton 322 triples"
      ]
    },
    "en": {
      "what": "**Pythagorean Triples Generator**: lists all positive integer triples $(a, b, c)$ with $a^2 + b^2 = c^2$ and hypotenuse $c \\le L$. Known from the Old Babylonian tablet **Plimpton 322** (c. `1800 BCE`) and the *Zhoubi Suanjing*, and parametrized completely in *Euclid's Elements* Book X (c. `300 BCE`).",
      "aka": [
        "Pythagorean triples",
        "primitive Pythagorean triples",
        "right triangle integer sides",
        "Euclid formula triples",
        "a^2 + b^2 = c^2",
        "Plimpton 322",
        "Diophantine triples",
        "Pythagorean triplets",
        "integer right triangles",
        "hypotenuse bound triples"
      ]
    }
  },
  "math-sydney": {
    "zh": {
      "what": "**Syracuse 高度与轨迹（Collatz 猜想 / $3n+1$ 问题 / 冰雹序列）**：由德国数学家 **Lothar Collatz** 于 `1937` 年提出，因 Helmut Hasse 于 `1950` 年代在雪城大学（Syracuse University）广为传播而得名 Syracuse 猜想（至今未证）。本工具输出正整数 $n$ 迭代至 `1` 的标准步数、轨迹峰值及前 60 项摘要。",
      "tips": [
        "经典小整数 `27` 具有惊人的长飞行时间：按标准单步计数共 `111` 步才回到 `1`，最高峰攀升至 `9232`。",
        "本工具采用标准未压缩单步计数（奇数仅走 `3x+1`，不合并下一步 `/2` 为 `(3x+1)/2`）；若需完整长轨迹而非前 60 项摘要，可使用主工具箱的 Collatz 算子。"
      ],
      "aka": [
        "Syracuse 轨迹",
        "雪城猜想",
        "考拉兹猜想",
        "冰雹序列",
        "3n+1 问题",
        "角谷猜想",
        "Collatz conjecture",
        "Syracuse problem",
        "hailstone sequence",
        "Collatz stopping time"
      ]
    },
    "en": {
      "what": "**Syracuse Height & Trajectory (Collatz Conjecture / $3n+1$ Problem / Hailstone Sequence)**: proposed by **Lothar Collatz** (`1937`) and dubbed the *Syracuse problem* after Helmut Hasse popularized it at Syracuse University in the `1950s` (still unsolved). Reports standard stopping time, maximum peak, and the first 60 terms.",
      "tips": [
        "$n = 27$ famously climbs to peak `9232` and takes `111` standard steps to reach `1`.",
        "Steps use the uncompressed map ($3x+1$ and $x/2$ counted separately, not the shortcut $(3x+1)/2$), and output is capped at the first 60 terms for readability."
      ],
      "aka": [
        "Syracuse conjecture",
        "Syracuse trajectory",
        "Collatz conjecture",
        "Collatz height",
        "3n+1 problem",
        "hailstone sequence",
        "Kakutani problem",
        "Ulam conjecture",
        "total stopping time",
        "Hasse algorithm"
      ]
    }
  },
  "math-v2adic": {
    "zh": {
      "what": "**2-adic 赋值 $v_2(n)$（2 进赋值 / 标尺函数 ruler function，OEIS A007814）**：$p$-adic 赋值概念由 **Kurt Hensel** 于 `1897` 年创立。对非零整数 $n$，$v_2(n)$ 定义为质因数分解中素因子 `2` 的最高次幂（等价于 $|n|$ 二进制表示的末尾零个数），并同步输出奇部 $|n|/2^{v_2(n)}$。",
      "tips": [
        "所有奇数的 $v_2(n) = 0$，2 的幂满足 $v_2(2^k) = k$；由 Legendre 公式（`1808`）有 $v_2(n!) = n - s_2(n)$，其中 $s_2(n)$ 为 $n$ 的二进制 `1` 比特数。",
        "本工具仅接受非零整数（拒绝 `0` 因 $v_2(0)=+\\infty$），**不直接解析有理分数 `a/b`**；如需计算分数赋值，可分别求分子分母后取差 $v_2(a/b) = v_2(a) - v_2(b)$。"
      ],
      "aka": [
        "2-adic 赋值",
        "2进赋值",
        "二进赋值",
        "标尺函数",
        "奇部",
        "二进制末尾零",
        "2-adic valuation",
        "2-adic order",
        "ruler function",
        "OEIS A007814"
      ]
    },
    "en": {
      "what": "The **2-adic valuation** $v_2(n)$ (also **ruler function**, OEIS A007814; $p$-adic valuations were introduced by **Kurt Hensel** in `1897`) is the exponent of the highest power of `2` dividing a nonzero integer $n$—equivalently, the count of trailing zero bits in $|n|$—along with its odd part $|n|/2^{v_2(n)}$.",
      "tips": [
        "Every odd integer has $v_2(n) = 0$; Legendre's formula (`1808`) connects factorial valuation to binary popcount: $v_2(n!) = n - s_2(n)$.",
        "Accepts nonzero integers only (rejects `0` since $v_2(0) = +\\infty$) and does not parse rational fractions `a/b`; for a fraction, compute $v_2(a) - v_2(b)$ separately."
      ],
      "aka": [
        "2-adic valuation",
        "2-adic order",
        "dyadic valuation",
        "ruler function",
        "trailing zero bits",
        "ctz integer",
        "odd part decomposition",
        "Hensel valuation",
        "Legendre 2-adic",
        "OEIS A007814"
      ]
    }
  },
  "math-vonmangoldt": {
    "zh": {
      "what": "**von Mangoldt 函数 $\\Lambda(n)$**：由德国数学家 **Hans Carl Friedrich von Mangoldt** 于 `1894–1895` 年在严格证明黎曼显式公式时引入，是解析数论中第二 Chebyshev 函数 $\\psi(x) = \\sum_{n \\le x} \\Lambda(n)$ 的权重核——当 $n = p^k$（素数幂，$k \\ge 1$）时取 $\\ln p$，否则取 `0`。",
      "tips": [
        "虽然 $\\Lambda(n)$ 本身不是积性函数，但它在 Dirichlet 卷积意义下满足 $\\Lambda = \\mu * \\ln$，且 $\\sum_{d \\mid n} \\Lambda(d) = \\ln n$。",
        "素数幂如 `8 = 2^3`、`27 = 3^3` 均非零，含多个不同素因子的合数（如 `6`、`12`）取 `0`；数学定义 $\\Lambda(1) = 0$，但本工具输入校验要求 $n \\ge 2$。"
      ],
      "aka": [
        "von Mangoldt 函数",
        "冯·曼戈尔特函数",
        "曼戈尔特函数",
        "素数幂对数",
        "Λ(n)",
        "Chebyshev psi",
        "von Mangoldt function",
        "Lambda(n)",
        "prime power logarithm",
        "Mangoldt arithmetic function"
      ]
    },
    "en": {
      "what": "The **von Mangoldt function** $\\Lambda(n)$—introduced by **Hans Carl Friedrich von Mangoldt** (`1894–1895`) to prove Riemann's explicit formula for $\\psi(x) = \\sum_{n \\le x} \\Lambda(n)$—equals $\\ln p$ whenever $n = p^k$ ($p$ prime, $k \\ge 1$) and `0` otherwise.",
      "tips": [
        "Although $\\Lambda(n)$ is not multiplicative, its divisor sum satisfies $\\sum_{d \\mid n} \\Lambda(d) = \\ln n$ (i.e., $\\Lambda = \\mu * \\ln$).",
        "Prime powers such as `8` and `27` are nonzero whereas `6` or `12` give `0`. Mathematically $\\Lambda(1) = 0$, but this op's input guard requires $n \\ge 2$."
      ],
      "aka": [
        "von Mangoldt function",
        "Lambda(n)",
        "Mangoldt lambda",
        "Chebyshev psi weight",
        "prime power logarithm",
        "Dirichlet convolution log",
        "analytic number theory weight",
        "Riemann explicit formula",
        "Mangoldt arithmetic function",
        "prime power indicator"
      ]
    }
  },
  "math-wordvalue": {
    "zh": {
      "what": "**单词数值（Word Value / 字母求和）**：汇集四种历史字母数值体系——**希腊 Isopséphie**（米利都字母记数，约公元前 6 世纪）、**希伯来 Gematria**（拉比传统与卡巴拉）、近代**毕达哥拉斯模 9 表**及 **Cheiro（`1926`）迦勒底 1–8 表**，按所选体系计算字母数值总和（历史数秘术并无科学依据，常用于解谜与密码题）。",
      "usage": "在主输入框输入待求值单词或铭文，参数 `mode` 选择 `pyth`（默认）、`chald`、`heb`、`greek` 或 `all`。\n\n```text\n输入: CRYPTO, mode=all\n输出: 毕达哥拉斯：3+9+7+7+2+6 = 34\n      迦勒底：3+2+1+8+4+7 = 25\n      ...\n```",
      "examples": [
        {
          "in": "CRYPTO",
          "param": "mode=pyth",
          "out": "毕达哥拉斯：3+9+7+7+2+6 = 34",
          "desc": "毕达哥拉斯模 9 字母数值求和",
          "run": {
            "dir": "run",
            "params": {
              "mode": "pyth"
            },
            "match": "exact"
          }
        },
        {
          "in": "CRYPTO",
          "param": "mode=chald",
          "out": "迦勒底：3+2+1+8+4+7 = 25",
          "desc": "迦勒底 1..8 体系求和",
          "run": {
            "dir": "run",
            "params": {
              "mode": "chald"
            },
            "match": "exact"
          }
        },
        {
          "in": "שלום",
          "param": "mode=heb",
          "out": "希伯来 Gematria：300+30+6+40 = 376",
          "desc": "希伯来原生字母 Gematria 求和（词尾 ם=40）",
          "run": {
            "dir": "run",
            "params": {
              "mode": "heb"
            },
            "match": "exact"
          }
        }
      ],
      "tips": [
        "**实现差异声明（重要）**：本工具迦勒底表 `chald` 将字母 **`S` 赋值为 `1`**，而 Cheiro（`1926`）传统迦勒底表及多数在线工具中 **`S = 3`**；含字母 `S` 的词跨工具对拍时结果会相差 `2`。",
        "希伯来 `heb` 与希腊 `greek` 仅识别原生字母码位（不支持拉丁转写）；且希伯来 5 个词尾形 `ךםןףץ` 按常规值（Mispar Hechrechi：`20, 40, 50, 80, 90`）计分，不按 `500–900`（Mispar Gadol）计分。",
        "毕达哥拉斯 `pyth` 按 `A..I=1..9` 模 9 循环，不等同 `A=1..Z=26` 简单字母序和（后者请用 `a1z26`）；如需把总和递归缩至数字根，请配合 `math-digitsum`。"
      ],
      "aka": [
        "单词数值",
        "字母求和",
        "毕达哥拉斯字母值",
        "迦勒底数值",
        "希伯来 Gematria",
        "希伯来数秘",
        "希腊 Isopsephy",
        "等值字谜",
        "word value",
        "gematria"
      ]
    },
    "en": {
      "what": "**Word Value** sums letter values across four historical alphanumeric traditions: **Greek Isopsephy** (Milesian numerals, c. 6th c. BCE), **Hebrew Gematria**, modern **Pythagorean** cyclic `1–9` numerology, and **Cheiro's (`1926`) Chaldean** `1–8` system (numerology has no scientific basis, though it appears frequently in puzzles).",
      "usage": "Enter text in the main input box and choose `mode` (`pyth`, `chald`, `heb`, `greek`, or `all`).\n\n```text\nInput: CRYPTO (mode=pyth)\nOutput: 毕达哥拉斯：3+9+7+7+2+6 = 34\n```",
      "examples": [
        {
          "in": "CRYPTO",
          "param": "mode=pyth",
          "out": "毕达哥拉斯：3+9+7+7+2+6 = 34",
          "desc": "Pythagorean mod-9 sum of CRYPTO",
          "run": {
            "dir": "run",
            "params": {
              "mode": "pyth"
            },
            "match": "exact"
          }
        },
        {
          "in": "CRYPTO",
          "param": "mode=chald",
          "out": "迦勒底：3+2+1+8+4+7 = 25",
          "desc": "Chaldean 1–8 sum of CRYPTO",
          "run": {
            "dir": "run",
            "params": {
              "mode": "chald"
            },
            "match": "exact"
          }
        },
        {
          "in": "ΑΛΦΑ",
          "param": "mode=greek",
          "out": "希腊 Isopséphie：1+30+500+1 = 532",
          "desc": "Greek isopsephy sum of ΑΛΦΑ",
          "run": {
            "dir": "run",
            "params": {
              "mode": "greek"
            },
            "match": "exact"
          }
        }
      ],
      "tips": [
        "**Implementation divergence (important)**: the live `chald` lookup assigns **`S = 1`** rather than standard Cheiro (`1926`) Chaldean **`S = 3`**; words containing `S` will differ by `2` per `S` compared with standard Chaldean charts.",
        "`heb` and `greek` match native Hebrew (`א–ת`) and Greek (`Α–Ω`) code points only (no Latin transliteration). Final Hebrew letters `ךםןףץ` take standard Mispar Hechrechi values (`20, 40, 50, 80, 90`), not Mispar Gadol (`500–900`).",
        "Pythagorean (`A=1..I=9, J=1..`) differs from `A=1..Z=26` sums (`a1z26`); for recursive digital-root reduction, chain with `math-digitsum`."
      ],
      "aka": [
        "word value",
        "letter value sum",
        "Pythagorean numerology",
        "Chaldean numerology",
        "Hebrew gematria",
        "Greek isopsephy",
        "isopsephia",
        "alphanumeric word sum",
        "Cheiro numerology",
        "Mispar Hechrechi"
      ]
    }
  },
  "num-bengali": {
    "zh": {
      "what": "**孟加拉数字（Bengali / Assamese Numerals，`০১২৩৪৫৬৭৮৯`）**：源自古印度婆罗米数字（公元前 3 世纪），经笈多文、悉昙体演变为东天城体（Eastern Nagari），收录于 Unicode 1.0（`1991`）`U+09E6..U+09EF`。本工具执行阿拉伯数字 `0–9` 与孟加拉数字的双向逐位替换。",
      "tips": [
        "**CTF 经典视觉陷阱**：孟加拉数字 `৪`（实际为 **`4`**）外观酷似阿拉伯 `8`，`৭`（实际为 **`7`**）外观酷似 `9`，`৮`（实际为 `8`）与 `৩`（`3`）也常被误读；切勿凭肉眼猜测，务必查 Unicode 码位。",
        "仅映射 `0–9` 与 `০–৯` 之间的十个数字字符，标点、空格、小数点及非数字文本原样透传。"
      ],
      "aka": [
        "孟加拉数字",
        "阿萨姆数字",
        "东天城数字",
        "০১২৩",
        "Bengali numerals",
        "Bengali digits",
        "Assamese numerals",
        "Eastern Nagari digits",
        "Bangla numbers",
        "Unicode U+09E6"
      ]
    },
    "en": {
      "what": "**Bengali–Assamese (Eastern Nagari) Numerals** (`০১২৩৪৫৬৭৮৯`): base-10 positional digits descended from ancient Indian Brahmi numerals via Gupta and Siddham scripts, encoded since Unicode 1.0 (`1991`) at `U+09E6..U+09EF`. Performs bidirectional digit-for-digit conversion with ASCII `0–9`.",
      "tips": [
        "**Classic visual false-friends**: Bengali `৪` represents **`4`** (not `8`!) and `৭` represents **`7`** (not `9`!). Always verify by Unicode code point rather than eyeballing glyphs.",
        "Only digits `0–9` and `০–৯` are substituted; spaces, punctuation, decimal points, and letters pass through unchanged."
      ],
      "aka": [
        "Bengali numerals",
        "Bengali digits",
        "Bangla numbers",
        "Assamese numerals",
        "Eastern Nagari digits",
        "Brahmi derived digits",
        "Unicode U+09E6",
        "Indic decimal numerals",
        "Bengali script digits",
        "Bangla digits converter"
      ]
    }
  },
  "num-dice": {
    "zh": {
      "what": "**骰子数字（Dice Numerals，`⚀⚁⚂⚃⚄⚅`）**：相对面之和为 `7` 的六面立方骰子可溯至约公元前 `3000` 年美索不达米亚与印度河文明，六个点面符号于 Unicode 3.2（`2002`）收录在 `U+2680..U+2685`。本工具实现数字 `1–6` 与骰面符号的双向逐位映射。",
      "tips": [
        "数字 `0` 及 `7–9` 不在六面骰域内，编码时会显式报错；非数字字符（如空格、分隔符）原样保留。若需把普通十进制数转为六进制骰子表示，须先做进制转换并注意 `0..5` 与 `1..6` 的偏移。",
        "通用骰子绘文字 `🎲`（`U+1F3B2`）不属于 `U+2680..U+2685` 六个确定点面，不会被解码为数字。"
      ],
      "aka": [
        "骰子数字",
        "骰子点数",
        "色子符号",
        "六面骰子",
        "⚀⚁⚂⚃⚄⚅",
        "dice numerals",
        "die face symbols",
        "Unicode dice",
        "pips 1 to 6",
        "U+2680 dice"
      ]
    },
    "en": {
      "what": "**Dice Numerals** (`⚀⚁⚂⚃⚄⚅`): cubical six-sided dice (opposite faces summing to `7`) date to ~`3000 BCE` Mesopotamia and the Indus Valley, and Unicode 3.2 (`2002`) standardized the six pip faces at `U+2680..U+2685`. Maps digits `1–6` bidirectionally to Unicode die faces.",
      "tips": [
        "Digits `0` and `7–9` throw an error during encoding, while non-digit separators pass through untouched. Note that this is direct digit substitution—not automatic base-10 to base-6 conversion.",
        "The generic game-die emoji `🎲` (`U+1F3B2`) is outside `U+2680..U+2685` and is not decoded."
      ],
      "aka": [
        "dice numerals",
        "die face symbols",
        "Unicode dice",
        "six-sided die faces",
        "dice pip encoding",
        "U+2680..U+2685",
        "1-6 die symbols",
        "pip numerals",
        "cube dice code",
        "dice digit converter"
      ]
    }
  },
  "num-domino": {
    "zh": {
      "what": "**多米诺数字（Domino Numerals）**：骨牌起源于中国南宋（周密《武林旧事》已有记载），18 世纪在意大利与法国定型为含 0 点空面的欧洲双六多米诺，Unicode 5.1（`2008`）收录了全部 49 枚横置（`U+1F031..U+1F061`）与 49 枚竖置（`U+1F063..U+1F093`）牌面。本工具支持 `0–6` 两位点数对与横/竖多米诺牌面的双向转换。",
      "principle": "每枚双六多米诺由两半点数 $(a, b) \\in \\{0,\\dots,6\\}^2$ 组成，共 $7 \\times 7 = 49$ 种有序组合。横置码位为 $\\text{U+1F031} + 7a + b$，竖置码位为 $\\text{U+1F063} + 7a + b$。\n\n参数 `orientation` 控制横置（`horizontal`，默认）或竖置（`vertical`），`pairFormat` 控制数字对格式（`short` 连写如 `0066`、`dash` 如 `0-0 6-6`、`comma` 如 `0,0`、`slash` 如 `0/0`）。解码端自动识别横/竖全部 98 枚牌面（`U+1F030`/`U+1F062` 牌背仍拒绝）。",
      "usage": "参数：`orientation`（`horizontal` 横置 / `vertical` 竖置）与 `pairFormat`（`short` / `dash` / `comma` / `slash`）。\n\n```text\n编码 (default): 00 66  → 🀱🁡\n编码 (vertical + dash): 0-0 6-6 → 🁣🂓\n解码 (vertical + dash): 🁣🂓 → 0-0 6-6\n```",
      "examples": [
        {
          "in": "00 66",
          "param": "encode",
          "out": "🀱🁡",
          "desc": "默认横置连写：00 → 🀱，66 → 🁡",
          "run": {
            "dir": "encode",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "🀱🁡",
          "param": "decode",
          "out": "0066",
          "desc": "解码横置多米诺牌面",
          "run": {
            "dir": "decode",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "0-0 6-6",
          "param": "encode, orientation=vertical, pairFormat=dash",
          "out": "🁣🂓",
          "desc": "竖置 + 连字符格式编码",
          "run": {
            "dir": "encode",
            "params": {
              "orientation": "vertical",
              "pairFormat": "dash"
            },
            "match": "exact"
          }
        }
      ],
      "tips": [
        "**默认档位细节**：当 `orientation=horizontal` 且 `pairFormat=short`（默认组合）时，编码走原始快速通道，仅剥离空白后按偶数位两两切分（不接受 `-`、`,`、`/` 分隔符）；切换任意非默认参数（如 `pairFormat=dash` 或 `orientation=vertical`）后编码端即支持 `-`、`,`、`/` 分隔。",
        "横置与竖置牌背符号 `🀰`（`U+1F030`）与 `🁢`（`U+1F062`）不含点数，解码时会报错；若字体缺失多米诺区块，字符可能显示为方框但底层码位仍准确无误。"
      ],
      "aka": [
        "多米诺数字",
        "多米诺骨牌",
        "双六多米诺",
        "横置多米诺",
        "竖置多米诺",
        "骨牌点数",
        "domino numerals",
        "domino tiles",
        "Unicode domino",
        "U+1F031 domino"
      ]
    },
    "en": {
      "what": "**Domino Numerals**: dominoes trace back to Song-dynasty China (*gupai* bone tiles, 12th c.) and evolved into double-six tiles in 18th-century Italy and France. Unicode 5.1 (`2008`) encoded all 49 horizontal (`U+1F031..U+1F061`) and 49 vertical (`U+1F063..U+1F093`) tiles. Converts `0–6` pip pairs bidirectionally with horizontal or vertical Unicode tiles.",
      "principle": "Each ordered pip pair $(a, b) \\in \\{0,\\dots,6\\}^2$ maps to `U+1F031` $+ 7a + b$ (horizontal) or `U+1F063` $+ 7a + b$ (vertical).\n\nParameter `orientation` selects `horizontal` (default) or `vertical`, and `pairFormat` selects `short` (`00`), `dash` (`0-0`), `comma` (`0,0`), or `slash` (`0/0`). Decoding recognizes all 98 horizontal and vertical tile faces while rejecting tile backs (`U+1F030`, `U+1F062`).",
      "usage": "Parameters: `orientation` (`horizontal` / `vertical`) and `pairFormat` (`short` / `dash` / `comma` / `slash`).\n\n```text\nEncode (default): 00 66 -> 🀱🁡\nEncode (vertical, dash): 0-0 6-6 -> 🁣🂓\nDecode (vertical, dash): 🁣🂓 -> 0-0 6-6\n```",
      "examples": [
        {
          "in": "00 66",
          "param": "encode",
          "out": "🀱🁡",
          "desc": "Default horizontal encode: 00 -> 🀱, 66 -> 🁡",
          "run": {
            "dir": "encode",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "🀱🁡",
          "param": "decode",
          "out": "0066",
          "desc": "Decode horizontal domino tiles",
          "run": {
            "dir": "decode",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "0-0 6-6",
          "param": "encode, orientation=vertical, pairFormat=dash",
          "out": "🁣🂓",
          "desc": "Vertical dominoes with dash-separated pip pairs",
          "run": {
            "dir": "encode",
            "params": {
              "orientation": "vertical",
              "pairFormat": "dash"
            },
            "match": "exact"
          }
        }
      ],
      "tips": [
        "**Default-mode quirk**: when both `orientation=horizontal` and `pairFormat=short` (defaults) are active, encoding uses the legacy fast path that strips whitespace only and rejects `-`, `,`, or `/` separators; choosing any non-default `orientation` or `pairFormat` enables delimiter-aware pair parsing.",
        "Tile-back code points `🀰` (`U+1F030`) and `🁢` (`U+1F062`) have no pips and are rejected on decode; missing system fonts may render tofu boxes even though the Unicode code points are exact."
      ],
      "aka": [
        "domino numerals",
        "domino tiles",
        "Unicode dominoes",
        "double-six domino",
        "horizontal domino tiles",
        "vertical domino tiles",
        "domino pip pairs",
        "U+1F031..U+1F093",
        "domino encoding",
        "gupai dominoes"
      ]
    }
  },
  "num-frenchwords": {
    "zh": {
      "what": "**法语数字读法（Nombre en lettres）**：融合拉丁十进制词根与古凯尔特/诺曼二十进制遗存（`quatre-vingts` = $4 \\times 20$），遵循法国学术院 `1990` 年拼写改革（复合数统一加连字符）与欧洲长级制（Chuquet `1484`：`million` $=10^6$、`milliard` $=10^9$、`billion` $=10^{12}$）。支持法国标准、比利时与瑞士三种方言的双向转换。",
      "principle": "整数域 $0 \\le n < 10^{15}$ 按 $10^{12}$ (`billion`)、$10^9$ (`milliard`)、$10^6$ (`million`)、$10^3$ (`mille`) 分级递归展开：`mille` 永不加复数 `s` 且使前置 `cents`/`quatre-vingts` 去 `s`；`cents` 仅在整百且位于末尾时加 `s`。\n\n参数 `dialect` 切换十位体系：`fr_90`（法国 1990 规范，使用 `soixante-dix`/`quatre-vingts`/`quatre-vingt-dix`）、`fr_be`（比利时法语：`septante`/`quatre-vingts`/`nonante`）、`fr_ch`（瑞士法语：`septante`/`huitante`/`nonante`）。解码时 `fr_be`/`fr_ch` 兼容 `octante`。",
      "usage": "双向 `encode`/`decode`，参数 `dialect` 可选 `fr_90`（默认）、`fr_be`（比利时）或 `fr_ch`（瑞士）。\n\n```text\nencode (fr_90): 99 → quatre-vingt-dix-neuf\nencode (fr_ch): 97 → nonante-sept\ndecode (fr_ch): nonante-sept → 97\n```",
      "examples": [
        {
          "in": "99",
          "param": "encode",
          "out": "quatre-vingt-dix-neuf",
          "desc": "标准法国 1990 规范：99 → quatre-vingt-dix-neuf",
          "run": {
            "dir": "encode",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "quatre-vingt-dix-neuf",
          "param": "decode",
          "out": "99",
          "desc": "法语读法还原为整数",
          "run": {
            "dir": "decode",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "97",
          "param": "encode, dialect=fr_ch",
          "out": "nonante-sept",
          "desc": "瑞士法语方言：97 → nonante-sept",
          "run": {
            "dir": "encode",
            "params": {
              "dialect": "fr_ch"
            },
            "match": "exact"
          }
        }
      ],
      "tips": [
        "在默认 `fr_90` 下解码仅接受法国本土词形；若输入包含 `septante`、`huitante`、`octante` 或 `nonante`，请把 `dialect` 切到 `fr_be` 或 `fr_ch`。",
        "**边界与级制说明**：本工具采用欧洲长级制（`billion` $= 10^{12}$，上限 $10^{15}-1$），不覆盖小数或负号；且对恰好为 `1` 个 `million`/`milliard`/`billion` 时省略前缀 `un`（输出 `million` 而非 `un million`）。"
      ],
      "aka": [
        "法语数字读法",
        "法语数词",
        "法文数字",
        "比利时法语数字",
        "瑞士法语数字",
        "nombre en lettres",
        "French number words",
        "rectifiée 1990",
        "septante huitante nonante",
        "quatre-vingts"
      ]
    },
    "en": {
      "what": "**French Number Words (Nombre en lettres)**: blends Latin decimal stems with medieval vigesimal (base-20) forms (`quatre-vingts` = $4 \\times 20$), following the `1990` Académie française hyphenation reform and European long scale (`million` $= 10^6$, `milliard` $= 10^9$, `billion` $= 10^{12}$). Converts integers $0 \\le n < 10^{15}$ across Metropolitan, Belgian, and Swiss French dialects.",
      "principle": "Decomposes $n$ by long-scale periods (`billion`, `milliard`, `million`, `mille`), keeping `mille` invariable and dropping trailing `s` on `cents`/`quatre-vingts` before `mille` or trailing units.\n\nParameter `dialect` selects `fr_90` (Metropolitan 1990 standard: `soixante-dix`/`quatre-vingts`/`quatre-vingt-dix`), `fr_be` (Belgian: `septante`/`quatre-vingts`/`nonante`), or `fr_ch` (Swiss: `septante`/`huitante`/`nonante`). Decoding under `fr_be`/`fr_ch` also accepts `octante`.",
      "usage": "Bidirectional `encode`/`decode` with parameter `dialect` (`fr_90` default, `fr_be`, or `fr_ch`).\n\n```text\nEncode (fr_90): 99 -> quatre-vingt-dix-neuf\nEncode (fr_ch): 97 -> nonante-sept\nDecode (fr_ch): nonante-sept -> 97\n```",
      "examples": [
        {
          "in": "99",
          "param": "encode",
          "out": "quatre-vingt-dix-neuf",
          "desc": "Metropolitan French 1990 spelling for 99",
          "run": {
            "dir": "encode",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "quatre-vingt-dix-neuf",
          "param": "decode",
          "out": "99",
          "desc": "Decode French number words to integer",
          "run": {
            "dir": "decode",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "97",
          "param": "encode, dialect=fr_ch",
          "out": "nonante-sept",
          "desc": "Swiss French dialect: 97 -> nonante-sept",
          "run": {
            "dir": "encode",
            "params": {
              "dialect": "fr_ch"
            },
            "match": "exact"
          }
        }
      ],
      "tips": [
        "Under the default `fr_90` dialect, decoding only accepts Metropolitan vocabulary; switch `dialect` to `fr_be` or `fr_ch` to decode `septante`, `huitante`, `octante`, or `nonante`.",
        "**Scale & boundary notes**: uses European long scale (`billion` $= 10^{12}$, range $0 \\dots 10^{15}-1$, integers only without decimals/signs) and omits leading `un` before single `million`/`milliard`/`billion`."
      ],
      "aka": [
        "French number words",
        "nombre en lettres",
        "French numeral spelling",
        "French 1990 orthography",
        "Belgian French numerals",
        "Swiss French numerals",
        "septante huitante nonante",
        "quatre-vingts vigesimal",
        "French long scale",
        "numbers in French"
      ]
    }
  },
  "num-shadok": {
    "zh": {
      "what": "**Shadok 四进制记数（Numération Shadok，`GA / BU / ZO / MEU`）**：出自法国漫画家 **Jacques Rouxel** 创作的荒诞派电视动画《*Les Shadoks*》（`1968` 年 4 月 29 日首播于法国 ORTF）。动画设定 Shadok 只有 4 个脑细胞、词汇仅 4 个音节，故自然采用 `GA=0, BU=1, ZO=2, MEU=3` 的四进制位值记数法。",
      "tips": [
        "**分隔符差异说明**：本工具输出以**空格分隔**音节（如 `42` → `ZO ZO ZO`），解码端也按空白、逗号或分号切词，**不会自动拆分连写词串**（遇到 `GABUZOMEU` 或 `ZOZOZO` 请先按音节插入空格再解码）。",
        "由于恰好是标准四进制，任意 2 比特二进制对应一个 Shadok 音节（`00=GA, 01=BU, 10=ZO, 11=MEU`），常在 CTF 脑洞题中作为二进制/十六进制的替代外衣。"
      ],
      "aka": [
        "Shadok 记数",
        "夏多克四进制",
        "GA BU ZO MEU",
        "法式四进制",
        "Les Shadoks",
        "四音节计数",
        "Shadok numerals",
        "Shadok base 4",
        "Jacques Rouxel",
        "base-4 syllables"
      ]
    },
    "en": {
      "what": "**Shadok Base-4 Numerals** (`GA = 0`, `BU = 1`, `ZO = 2`, `MEU = 3`): invented by **Jacques Rouxel** for the cult French animated series *Les Shadoks* (premiered April 29, `1968` on ORTF), whose bird-like creatures have a four-syllable vocabulary forming a positional base-4 numeral system.",
      "tips": [
        "**Delimiter note**: encoding emits **space-separated** syllables (`42` -> `ZO ZO ZO`), and decoding splits on whitespace, commas, or semicolons—it does **not** auto-segment concatenated strings such as `GABUZOMEU` or `ZOZOZO` (insert spaces between syllables first).",
        "Because each syllable encodes exactly 2 bits (`00=GA, 01=BU, 10=ZO, 11=MEU`), Shadok numerals frequently appear as a playful base-4 wrapper over binary or hex data."
      ],
      "aka": [
        "Shadok numerals",
        "Shadok base 4",
        "GA BU ZO MEU",
        "Les Shadoks",
        "Jacques Rouxel numerals",
        "French base-4 syllables",
        "numeration Shadok",
        "quaternary syllables",
        "Shadok cipher",
        "2-bit syllable code"
      ]
    }
  },
  "num-soroban": {
    "zh": {
      "what": "**日式算盘（Soroban / 1+4 算盤）ASCII 编解码**：日式算盘源于 16 世纪由中国传入的 2+5 珠算盘，经江户时代演变并于 `1930` 年代定型为现代「上 1 珠（值 `5`）+ 下 4 珠（各值 `1`）」的五二混合进制（bi-quinary）结构。本工具在非负整数与 6 行 Unicode 框线算盘图之间双向转换。",
      "tips": [
        "**格式差异说明**：本工具使用 6 行 Unicode 框线图（`┌━┐`/`━`/`●`）展示每列拨珠状态，而非单行字符记法（如 `O-|-OOOO`）；解码时依赖包含 `|` 的上珠行与紧随其后的靠梁下珠行，且每列固定宽 `4` 字符。",
        "支持任意位非负整数（包括 `0`，输出单列空档算盘框）；每列数值严格等于 $5 h + u$（$h \\in \\{0,1\\},\\; u \\in \\{0,1,2,3,4\\}$）。"
      ],
      "aka": [
        "日式算盘",
        "Soroban",
        "算盤",
        "一四算盘",
        "珠算",
        "五二进制算盘",
        "Japanese abacus",
        "soroban ASCII",
        "bi-quinary abacus",
        "abacus numerals"
      ]
    },
    "en": {
      "what": "**Japanese Soroban (1+4 Abacus) ASCII Codec**: descended from the Chinese 2+5 *suanpan* brought to Japan in the 16th century and standardized in the `1930s` as the modern bi-quinary 1+4 layout (one 5-value heaven bead above the beam, four 1-value earth beads below). Converts non-negative integers bidirectionally with a 6-line Unicode box-drawing diagram.",
      "tips": [
        "**Format note**: outputs a 6-line Unicode box-drawing frame (`┌━┐`, beam `━`, beads `●`) rather than single-line rod strings (such as `O-|-OOOO`). Decoding reads the first `|` row as heaven beads and the second `|` row as raised earth beads at fixed 4-character column width.",
        "Supports arbitrarily large non-negative integers including `0` (rendered as a single empty rod), with each column encoding $5 h + u$ ($h \\in \\{0,1\\},\\; u \\in \\{0..4\\}$)."
      ],
      "aka": [
        "soroban",
        "Japanese abacus",
        "1+4 abacus",
        "bi-quinary abacus",
        "soroban ASCII",
        "heaven earth beads",
        "abacus numerals",
        "boulier soroban",
        "counting frame",
        "suanpan soroban"
      ]
    }
  },
  "num-tally": {
    "zh": {
      "what": "**计数符 / 一元计数划痕（Unary Tally Marks）**：人类最古老的记数传统，考古实证可溯至旧石器时代刻痕骨（如 Lebombo 骨与约 2 万年前的 Ishango 骨），近代欧美通行「四竖一斜杠（five-bar gate）」五笔分组法（东亚通行五画「正」字）。本工具在非负整数与 ASCII 划痕串 `||||/` 之间双向转换。",
      "tips": [
        "本工具固定采用纯 ASCII 记法：`||||/` 代表 `5`、`|` 代表 `1`、`0` 单独表示零（且 `0` 不可与划痕混用）；不支持 Unicode 计数符区块（`U+1D372..U+1D378`）或汉字「正」字解码。",
        "一元表示长度与数值 $n$ 成正比（$\\Theta(n)$ 字符），超大整数会触发输出字符预算保护而拒绝展开。"
      ],
      "aka": [
        "计数符",
        "一元计数",
        "划痕计数",
        "五笔分组",
        "画杠计数",
        "正字计数",
        "tally marks",
        "unary numeral system",
        "five-bar gate",
        "hash marks counting"
      ]
    },
    "en": {
      "what": "**Unary Tally Marks**: humanity's oldest counting notation—attested on Paleolithic notched bones such as the Lebombo (~44,000 BP) and Ishango (~20,000 BP) bones—standardized in Western five-bar gate grouping (four vertical strokes crossed by a fifth). Converts non-negative integers bidirectionally with ASCII `||||/` groups.",
      "tips": [
        "Uses plain ASCII tokens strictly: `||||/` for `5`, `|` for `1`, and `0` alone for zero (cannot be mixed with bars). Unicode tally code points (`U+1D372..U+1D378`) and CJK `正` strokes are not parsed.",
        "Output length grows linearly with $n$ ($\\Theta(n)$ characters), so very large inputs are stopped by the output character budget."
      ],
      "aka": [
        "tally marks",
        "unary tally",
        "unary numeral system",
        "five-bar gate",
        "hash marks",
        "stroke counting",
        "marques unaires",
        "stick counting",
        "base-1 representation",
        "Ishango tally"
      ]
    }
  },
  "num-tifinagh": {
    "zh": {
      "what": "**提非纳字母（Tifinagh / Neo-Tifinagh，`U+2D30..U+2D7F`）**：源自公元前 3 世纪北非古代利比亚-柏柏尔铭文，经图阿雷格人传承并于 `2003` 年由摩洛哥皇家阿马齐格文化研究院（IRCAM）标准化为现代新提非纳字母，Unicode 4.1（`2005`）正式收录。本工具提供 `22` 个拉丁字母与新提非纳码位的双向映射。",
      "principle": "表内共 `22` 对唯一拉丁—提非纳单字映射：`A→ⴰ, B→ⴱ, D→ⴷ, E→ⴻ, F→ⴼ, G→ⴳ, H→ⵀ, I→ⵉ, J→ⵊ, K→ⴽ, L→ⵍ, M→ⵎ, N→ⵏ, Q→ⵇ, R→ⵔ, S→ⵙ, T→ⵜ, U→ⵓ, W→ⵡ, X→ⵅ, Y→ⵢ, Z→ⵣ`。**共有 `4` 个拉丁字母未纳入映射：`C`、`O`、`P`、`V`**（其中 `O` 因基础柏柏尔三元音系仅含 `a/i/u` 而在本子集中缺失），编解码时均原样保留。",
      "usage": "无参数，双向 `encode`/`decode`；编码不区分大小写，解码还原为大写字母，未映射的 `C/O/P/V` 及非字母符号原样透传。\n\n```text\n编码: HELLO    → ⵀⴻⵍⵍO（注意 O 未映射而原样保留）\n编码: AMAZIGH  → ⴰⵎⴰⵣⵉⴳⵀ\n解码: ⴰⵎⴰⵣⵉⴳⵀ  → AMAZIGH\n```",
      "tips": [
        "**映射覆盖差异声明**：本工具仅覆盖 `22` 个拉丁字母，**省略了 `C`、`O`、`P`、`V` 共 4 个字母**（例如 `HELLO` 编码为 `ⵀⴻⵍⵍO`）；而部分 26 字母全表工具会把这 4 字母额外映射为 `C→ⵛ, O→ⵄ, P→ⵒ, V→ⵠ`（本工具解码时不会识别 `ⵛ/ⵄ/ⵒ/ⵠ`）。",
        "完整 IRCAM 新提非纳字母表含 `33` 个字符（含咽音化辅音与 `ⵛ/ⵄ/ⵖ/ⵃ/ⴹ/ⵟ/ⵚ/ⵥ` 等），本子集不包含复辅音或扩展音位字符。"
      ],
      "aka": [
        "提非纳字母",
        "新提非纳",
        "柏柏尔字母",
        "阿马齐格文字",
        "图阿雷格文字",
        "IRCAM 提非纳",
        "Tifinagh",
        "Neo-Tifinagh",
        "Berber alphabet",
        "Unicode U+2D30"
      ]
    },
    "en": {
      "what": "**Tifinagh (Neo-Tifinagh, `U+2D30..U+2D7F`)**: descended from the ancient North African Libyco-Berber script (attested from at least the 3rd c. BCE), preserved by the Tuareg, standardized by Morocco's **IRCAM** in `2003`, and added to Unicode 4.1 (`2005`). Maps a `22`-letter Latin subset bidirectionally to Neo-Tifinagh code points.",
      "principle": "Defines `22` one-to-one pairs: `A→ⴰ, B→ⴱ, D→ⴷ, E→ⴻ, F→ⴼ, G→ⴳ, H→ⵀ, I→ⵉ, J→ⵊ, K→ⴽ, L→ⵍ, M→ⵎ, N→ⵏ, Q→ⵇ, R→ⵔ, S→ⵙ, T→ⵜ, U→ⵓ, W→ⵡ, X→ⵅ, Y→ⵢ, Z→ⵣ`. **Exactly `4` Latin letters are omitted—`C`, `O`, `P`, and `V`**—and pass through untouched (note that `O` is absent alongside `C/P/V`).",
      "usage": "No parameters; bidirectional `encode`/`decode`. Encoding is case-insensitive, decoding returns uppercase Latin, and unmapped characters (`C`, `O`, `P`, `V`, digits, punctuation) pass through.\n\n```text\nEncode: HELLO   -> ⵀⴻⵍⵍO (note O passes through unchanged)\nEncode: AMAZIGH -> ⴰⵎⴰⵣⵉⴳⵀ\nDecode: ⴰⵎⴰⵣⵉⴳⵀ -> AMAZIGH\n```",
      "tips": [
        "**Coverage divergence**: this table maps only `22` letters and **omits `C`, `O`, `P`, and `V`** (4 letters, not 3—e.g. `HELLO` becomes `ⵀⴻⵍⵍO`). Full 26-letter transliteration tables often map `C→ⵛ, O→ⵄ, P→ⵒ, V→ⵠ`, which this decoder leaves unchanged.",
        "Full IRCAM Neo-Tifinagh contains `33` letters (including emphatic and pharyngeal consonants such as `ⵛ, ⵄ, ⵖ, ⵃ, ⴹ, ⵟ, ⵚ, ⵥ`) not covered by this 22-letter subset."
      ],
      "aka": [
        "Tifinagh",
        "Neo-Tifinagh",
        "Berber alphabet",
        "Amazigh script",
        "Libyco-Berber script",
        "Tuareg Tifinagh",
        "IRCAM Tifinagh",
        "Tamazight script",
        "Unicode U+2D30",
        "North African Berber"
      ]
    }
  },
  "sym-altcodes": {
    "zh": {
      "what": "**Alt-Codes（IBM PC / DOS CP437 键盘码，1–255）**：源自 `1981` 年 IBM PC 5150 BIOS ROM 与 DOS 代码页 **CP437**——按住 `Alt` 键并在小键盘输入 `1–255` 十进制数即可直接键入笑脸、花色、制表框线及希腊/数学符号（区别于 Windows 带前导零的 `Alt+0NNN` CP1252）。本工具按完整 CP437 表执行十进制码与字符双向转换。",
      "tips": [
        "`Alt+1..31` 对应 CP437 图形控制符（`☺ ☻ ♥ ♦ ♣ ♠` 等），`Alt+128..255` 对应 CP437 扩展拉丁、单双框线与数学符号（不同于 Windows 带前导零的 `Alt+0128..0255` CP1252/ANSI 表，也与西欧 DOS CP850 高位略有差异）。",
        "所附参考原图仅覆盖 CP850 低位 1–31 图形控制符，高位 128–255 请以本工具内置完整 CP437 映射表为准。",
        "输入多个 Alt 码时用空格、逗号或换行分隔，支持带或不带 `Alt+` 前缀。"
      ]
    },
    "en": {
      "what": "**Alt-Codes (IBM PC / DOS CP437, 1–255)**: originated with the `1981` IBM PC 5150 ROM BIOS and DOS **Code Page 437**—holding `Alt` while typing `1–255` on the numeric keypad inserts CP437 glyphs (distinct from leading-zero `Alt+0NNN` Windows-1252/ANSI codes). Converts `1–255` codes bidirectionally against the full CP437 table.",
      "tips": [
        "`Alt+1..31` produce CP437 graphic control glyphs (`☺ ☻ ♥ ♦ ♣ ♠`, etc.) and `Alt+128..255` produce CP437 accented, box-drawing, and math symbols—differing from Windows leading-zero `Alt+0128..0255` (CP1252) and slightly from DOS CP850 in the upper half.",
        "The attached reference image covers only low CP850 graphic control values (`1–31`); use this tool's full CP437 mapping for the `128–255` upper range.",
        "Separate multiple numeric codes with spaces, commas, or newlines (optional `Alt+` prefix accepted)."
      ],
      "aka": [
        "Alt codes",
        "Alt-Codes",
        "CP437 Alt codes",
        "OEM Alt numpad",
        "DOS character codes",
        "IBM PC 437 symbols",
        "Windows Alt numpad",
        "Alt+1..255 table",
        "OEM code page 437",
        "extended ASCII Alt codes"
      ]
    }
  },
  "sym-braille-gs8": {
    "zh": {
      "what": "**GS8 八点盲文（Gardner–Salinas 8-Dot Braille）**：由俄勒冈州立大学物理学家 **John A. Gardner** 与 Salinas 于 `1990` 年代提出，利用 Unicode 3.0（`1999`）`U+2800..U+28FF` 八点盲文单元（加入第 7/8 点区分大小写与数字）无歧义表示 ASCII 与数学符号。本算子保留历史兼容字母映射，与标准 GS8 在部分字母上有明确差异。",
      "tips": [
        "**兼容映射差异（务必核对）**：本算子沿用历史兼容表，与所附 GS8 原表在 `e`/`f`（互换：`e→⠋, f→⠑`）、`o`/`p`（互换：`o→⠏, p→⠕`）、`w→⠪` 与 `z→⠯` 处不同（例如 `hello` 编为 `⠓⠋⠇⠇⠏`）；若需严格标准 6 点盲文请改用主工具箱 `braille` 算子。",
        "八点盲文通过点 7（`+0x40`）和点 8（`+0x80`）把 6 点盲文的 64 种状态扩展至 256 种，从而单格即可表达大小写字母、数字和标点。"
      ]
    },
    "en": {
      "what": "**GS8 8-Dot Braille (Gardner–Salinas Braille)**: designed by physicist **John A. Gardner** (Oregon State University) and Salinas in the `1990s` using 8-dot Unicode 3.0 (`1999`) Braille cells (`U+2800..U+28FF`, adding dots 7 and 8 for case and numerals). This op retains a legacy compatibility letter table with documented differences from standard GS8.",
      "tips": [
        "**Legacy compatibility divergences**: compared with the attached standard GS8 chart, this op swaps `e`/`f` (`e→⠋, f→⠑`) and `o`/`p` (`o→⠏, p→⠕`) and maps `w→⠪`, `z→⠯` (so `hello` encodes as `⠓⠋⠇⠇⠏`). Use the main `braille` op for standard 6-dot Braille.",
        "Adding dots 7 (`+0x40`) and 8 (`+0x80`) expands the 64 six-dot Braille cells to 256 patterns so uppercase, digits, and punctuation fit in single cells."
      ],
      "aka": [
        "GS8 Braille",
        "Gardner-Salinas Braille",
        "8-dot Braille",
        "computer Braille",
        "Unicode Braille U+2800",
        "eight-dot Braille code",
        "GS8 table",
        "Gardner Braille",
        "ASCII 8-dot Braille",
        "Braille patterns block"
      ]
    }
  },
  "sym-hexagram": {
    "zh": {
      "what": "**易经六十四卦（I Ching Hexagrams，`U+4DC0..U+4DFF`）**：源自中国西周《周易》（约公元前 1000–750 年）的六爻符号体系，Unicode 4.0（`2003`）严格按传统**文王卦序**（第 1 卦乾 `䷀` 至第 64 卦未济 `䷿`）收录。本工具按文王序号 `1–64` 与六十四卦符号双向互转，支持单卦详情查询与多卦序列批处理。",
      "principle": "Unicode 码位与文王卦序 $n \\in [1, 64]$ 满足线性关系 $\\text{codePoint}(n) = \\text{0x4DC0} + (n - 1)$。编码时：输入单个序号（`1..64`）输出「卦象 + 序号 + 卦名 + 码位」详情；输入空格/逗号分隔的多个序号（如 `1 2 64`）直接拼接输出对应卦象串（`䷀䷁䷿`）。解码时：单枚卦象返回详情，连续多枚卦象逐个还原为空格分隔的 `1..64` 序号序列。",
      "usage": "双向 `encode`/`decode`，无参数：\n- 单卦查表：`encode` 输入 `1` 得 `䷀ 第1卦 乾（Unicode HEXAGRAM U+4DC0）`；\n- 多卦批转：`encode` 输入 `1 2 64` 得 `䷀䷁䷿`，`decode` 输入 `䷀䷁䷿` 还原 `1 2 64`。\n\n```text\nencode: 1 2 64 → ䷀䷁䷿\ndecode: ䷀䷁䷿  → 1 2 64\n```",
      "examples": [
        {
          "in": "1",
          "param": "encode",
          "out": "䷀ 第1卦 乾（Unicode HEXAGRAM U+4DC0）",
          "desc": "单卦序号查询：输出卦象、卦名与 Unicode 码位",
          "run": {
            "dir": "encode",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "1 2 64",
          "param": "encode",
          "out": "䷀䷁䷿",
          "desc": "多卦序号序列批量编码为连续卦象",
          "run": {
            "dir": "encode",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "䷀䷁䷿",
          "param": "decode",
          "out": "1 2 64",
          "desc": "连续卦象序列批量解码回文王序号",
          "run": {
            "dir": "decode",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "tips": [
        "**用途范围声明**：本工具实现的是《周易》**文王序 1–64 索引与卦象符号的双向互转**（支持单卦与多卦序列），并非「将任意文本按 6 比特 Base64 编码为卦象」的密文密码；若遇 64 卦密文需按 Base64 还原，可先解码出 1–64 序号再减 1 映射为 6-bit 索引。",
        "注意区分两种卦序：Unicode `U+4DC0..U+4DFF` 及本工具采用**文王后天卦序**（第 1 卦乾、第 2 卦坤），而北宋邵雍「先天六十四卦方圆图」（启发莱布尼茨 `1703` 年二进制论文）则按六爻阴 `0`/阳 `1` 的纯二进制顺序排列。"
      ],
      "aka": [
        "易经六十四卦",
        "周易卦象",
        "六十四卦",
        "文王卦序",
        "卦象序号",
        "易经符号",
        "I Ching hexagrams",
        "Yijing hexagrams",
        "King Wen sequence",
        "Unicode U+4DC0"
      ]
    },
    "en": {
      "what": "**I Ching Hexagrams (`U+4DC0..U+4DFF`)**: the 64 six-line figures of the Chinese classic *I Ching* (*Zhouyi*, Western Zhou, c. `1000–750 BCE`), standardized by Unicode 4.0 (`2003`) in traditional **King Wen sequence** (`1` = Qian `䷀` through `64` = Weiji `䷿`). Converts `1–64` indices bidirectionally with hexagram glyphs for both single lookups and multi-hexagram sequences.",
      "principle": "Unicode maps King Wen index $n \\in [1, 64]$ linearly via $\\text{codePoint}(n) = \\text{0x4DC0} + (n - 1)$. Encoding a single index prints the glyph, traditional Chinese name, and Unicode code point; encoding multiple separated numbers (`1 2 64`) outputs the concatenated hexagram string (`䷀䷁䷿`). Decoding supports both single glyphs (detailed) and multi-glyph sequences (`䷀䷁䷿` -> `1 2 64`).",
      "usage": "Bidirectional `encode`/`decode`, no parameters:\n- Single lookup: `encode` `1` -> `䷀ 第1卦 乾（Unicode HEXAGRAM U+4DC0）`\n- Sequence mode: `encode` `1 2 64` -> `䷀䷁䷿`; `decode` `䷀䷁䷿` -> `1 2 64`.\n\n```text\nEncode: 1 2 64 -> ䷀䷁䷿\nDecode: ䷀䷁䷿  -> 1 2 64\n```",
      "examples": [
        {
          "in": "1",
          "param": "encode",
          "out": "䷀ 第1卦 乾（Unicode HEXAGRAM U+4DC0）",
          "desc": "Single hexagram lookup with traditional name and Unicode code point",
          "run": {
            "dir": "encode",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "1 2 64",
          "param": "encode",
          "out": "䷀䷁䷿",
          "desc": "Encode multiple King Wen indices into a hexagram sequence",
          "run": {
            "dir": "encode",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "䷀䷁䷿",
          "param": "decode",
          "out": "1 2 64",
          "desc": "Decode a multi-hexagram string back to King Wen indices",
          "run": {
            "dir": "decode",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "tips": [
        "**Scope note**: converts between **King Wen 1–64 numbers and Unicode hexagrams** (both single items and sequences), rather than directly acting as a Base64-over-hexagrams text cipher. For Base64-styled hexagram puzzles, decode the `1–64` indices first and shift to `0–63`.",
        "Distinguish the two classic orderings: Unicode `U+4DC0..U+4DFF` follows the traditional **King Wen sequence**, whereas Shao Yong's 11th-century *Xiantian* order (which inspired Leibniz's `1703` binary-arithmetic paper) sorts strictly by 6-bit yin/yang binary value."
      ],
      "aka": [
        "I Ching hexagrams",
        "Yijing hexagrams",
        "64 hexagrams",
        "King Wen sequence",
        "Zhouyi hexagrams",
        "Unicode U+4DC0",
        "Book of Changes symbols",
        "hexagram converter",
        "yin yang six-line symbols",
        "hexagram index lookup"
      ]
    }
  },
  "txt-accents": {
    "zh": {
      "what": "**去除重音符号（Remove Accents / Diacritics）**：基于 **Unicode UAX #15** 规范分解（NFD），将法语、西语、德语、拼音等预组合带音符字母拆为基字母与组合附加符号（`U+0300..U+036F`）并剥离，保留纯基础字母，常用于古典密码预处理。",
      "tips": [
        "本工具仅剥离 `NFD` 分解出的 `U+0300..U+036F` 组合变音符号；**不会**自动展开无法通过 NFD 拆分的连字或斜杠字母（如 `œ`、`æ`、`ß`、`ø`、`ł`、`đ` 会原样保留）。",
        "对法语、德语等含重音明文执行维吉尼亚或单表替换前先去除重音，可避免带音符字符被密码器跳过。"
      ],
      "aka": [
        "去除重音",
        "去重音符号",
        "去除变音符",
        "重音剥离",
        "NFD 去音标",
        "拉丁字母归一化",
        "remove accents",
        "strip diacritics",
        "diacritic removal",
        "Unicode NFD strip"
      ]
    },
    "en": {
      "what": "**Remove Accents (Strip Diacritics)**: uses **Unicode UAX #15** canonical decomposition (NFD) to split precomposed accented letters into base letters plus Combining Diacritical Marks (`U+0300..U+036F`) and strips the marks—useful before classical cipher processing.",
      "tips": [
        "Strips only combining marks in `U+0300..U+036F` produced by NFD; non-decomposing ligatures and stroked letters (`œ`, `æ`, `ß`, `ø`, `ł`, `đ`) pass through unchanged.",
        "Useful as a preprocessing step for French, Spanish, or German plaintexts before running ASCII-only classical ciphers."
      ],
      "aka": [
        "remove accents",
        "strip diacritics",
        "diacritic removal",
        "accent stripper",
        "Unicode NFD folding",
        "unaccent text",
        "remove umlauts cedillas",
        "plain Latin letters",
        "enlever accents",
        "deaccentify"
      ]
    }
  },
  "txt-case": {
    "zh": {
      "tips": [
        "内置四种模式：`upper`（全大写）、`lower`（全小写）、`invert`（大小写翻转）与 `alt`（奇偶交替，首字母大写）；不含首字母大写（Title Case）、句首大写或元音/辅音分色模式。",
        "**字符集边界说明**：`invert` 与 `alt` 通过正则 `[a-zA-Zà-ÿÀ-Ÿ]` 识别字母，不覆盖希腊/西里尔/拉丁扩展-A 字母，且该码位区间意外包含乘号 `×`（`U+00D7`）与除号 `÷`（`U+00F7`），在 `alt` 模式下会推进奇偶计数器。"
      ],
      "aka": [
        "大小写转换",
        "转大写",
        "转小写",
        "大小写翻转",
        "交替大小写",
        "驼峰波浪大小写",
        "case converter",
        "swap case",
        "alternating case",
        "toggle case"
      ]
    },
    "en": {
      "tips": [
        "Provides four modes: `upper`, `lower`, `invert` (swap case), and `alt` (alternating case starting uppercase). Title Case, Sentence Case, and vowel/consonant casing are not included.",
        "**Regex boundary note**: `invert` and `alt` match `[a-zA-Zà-ÿÀ-Ÿ]`, which omits Greek/Cyrillic/Latin Extended-A letters and incidentally includes `×` (`U+00D7`) and `÷` (`U+00F7`), advancing the `alt` parity toggle."
      ],
      "aka": [
        "case converter",
        "uppercase lowercase",
        "swap case",
        "invert case",
        "alternating case",
        "spongebob case",
        "toggle case",
        "text capitalization",
        "letter case switcher",
        "change text case"
      ]
    }
  },
  "txt-count": {
    "zh": {
      "tips": [
        "总字符数取 JavaScript 的 UTF-16 码元长度（`String.prototype.length`），因此超出基本多文种平面的绘文字或生僻汉字（代理对）会按 `2` 个码元计。",
        "本工具不输出 UTF-8 字节数与字符频次直方图；如需精确 UTF-8 字节统计或单字符频率分析，请配合主工具箱的字符计数或词频分析算子。"
      ],
      "aka": [
        "字符统计",
        "字数统计",
        "行数统计",
        "单词计数",
        "文本长度统计",
        "wc 统计",
        "character counter",
        "word counter",
        "line counter",
        "text statistics"
      ]
    },
    "en": {
      "tips": [
        "Total character count uses JavaScript UTF-16 code units (`String.prototype.length`), so supplementary-plane emoji and rare CJK surrogate pairs count as `2` units.",
        "UTF-8 byte length and per-character frequency histograms are not included here; use dedicated byte-count or frequency-analysis tools when exact byte size matters."
      ],
      "aka": [
        "character counter",
        "word counter",
        "line counter",
        "letter and digit count",
        "text length statistics",
        "string length tool",
        "wc text count",
        "non-whitespace count",
        "text counter",
        "compteur caracteres"
      ]
    }
  },
  "txt-keysmash": {
    "zh": {
      "what": "**键盘乱敲生成器（Keysmash）**：源自 1990–2000 年代网络聊天与同人社群的拟声情绪表达，模拟双手在 **QWERTY 中排基准键**（`asdfghjkl`）上快速交替乱拍产生的无连续重复字母串。",
      "tips": [
        "本工具为纯生成器：仅使用 QWERTY 中排 `asdfghjkl`（9 字母）并通过密码学安全随机数避免相邻字符重复，不含「乱敲文本检测器」或 AZERTY/DVORAK 键盘布局切换。",
        "由于每次输出均为真随机采样，同一长度多次运行结果不同（切勿将其当作高熵安全密码使用，字符空间仅 9 字母且禁相邻重复，每字符熵仅 `3` 比特）。"
      ],
      "aka": [
        "键盘乱敲",
        "乱敲生成器",
        "胡乱敲键盘",
        "中排随机串",
        "asdfghjkl",
        "keysmash",
        "keyboard mash",
        "keyboard smash",
        "home row mash",
        "random keysmash"
      ]
    },
    "en": {
      "what": "**Keysmash Generator**: modeled on expressive 1990s–2000s internet slang produced by rapidly alternating fingers across the **QWERTY home row** (`asdfghjkl`), generating a CSPRNG sequence with no consecutive duplicate letters.",
      "tips": [
        "Generator-only over the 9-letter QWERTY home row `asdfghjkl` (no keysmash detector and no AZERTY/DVORAK layout options).",
        "Output is randomized on every run; never use keysmash strings as passwords (only 9 symbols with no adjacent repeats gives just `3` bits of entropy per character)."
      ],
      "aka": [
        "keysmash",
        "keyboard mash",
        "keyboard smash",
        "asdfghjkl generator",
        "home row smash",
        "random keysmash",
        "internet slang mash",
        "QWERTY home row random",
        "key smash generator",
        "nonsense keystroke generator"
      ]
    }
  },
  "txt-mixletters": {
    "zh": {
      "tips": [
        "与 `txt-typoglycemia` 不同，本工具连同每个单词的首尾字母一起重排；长度 $\\le 1$ 的单字及非字母分隔符原样保留。",
        "**实现细节披露**：正则 `[A-Za-zà-ÿ]{2,}` 未覆盖大写带重音字母 `À–Ÿ`；且 `mode=random` 内部使用随机比较器 `.sort(() => randInt(2)*2 - 1)` 而非严格均匀的 Fisher–Yates 洗牌（仅用于趣味乱序，不可用于密码学洗牌）。也不含反转或循环移位模式。"
      ],
      "aka": [
        "词内字母打乱",
        "打乱字母",
        "字母重排",
        "字母排序",
        "单词乱序",
        "字谜打乱",
        "letter scrambler",
        "shuffle letters",
        "jumble letters",
        "anagram scrambler"
      ]
    },
    "en": {
      "tips": [
        "Unlike `txt-typoglycemia`, this tool rearranges **all** letters inside every word including the first and last; single-character words and non-letter punctuation pass through untouched.",
        "**Implementation notes**: regex `[A-Za-zà-ÿ]{2,}` omits uppercase accented `À–Ÿ`, and `mode=random` uses a random comparator `.sort(() => randInt(2)*2 - 1)` rather than uniform Fisher–Yates shuffling (fine for puzzles, not cryptographic shuffling). Reverse and cyclic-shift modes are not included."
      ],
      "aka": [
        "letter scrambler",
        "shuffle letters",
        "mix letters",
        "word jumble generator",
        "letter sorter",
        "in-word letter shuffle",
        "scramble word letters",
        "anagram maker",
        "melangeur lettres",
        "letter permutation"
      ]
    }
  },
  "txt-mixwords": {
    "zh": {
      "what": "**单词顺序洗牌（Shuffle Word Order）**：按空白切分文本，使用基于密码学安全随机数的 **Fisher–Yates**（`1938` / Durstenfeld `1964`）无偏洗牌算法随机打乱整词排列顺序，每个单词内部拼写保持不变。",
      "tips": [
        "**功能差异声明**：本工具打乱的是句子中**整词之间的顺序**（并把连续空白归一为单个空格），而非将两个单词的字母混合拼成新造混成词（portmanteau）。",
        "单行多词输入每次运行都会产生不同随机排列；若仅输入单个词，因 $1! = 1$ 输出恒等于原词。"
      ],
      "aka": [
        "打乱单词顺序",
        "单词洗牌",
        "词序打乱",
        "随机词序",
        "句子洗牌",
        "Fisher-Yates 洗牌",
        "word shuffler",
        "shuffle words",
        "mix word order",
        "randomize words"
      ]
    },
    "en": {
      "what": "**Word Order Shuffler**: splits text on whitespace and permutes whole-word order uniformly via a CSPRNG **Fisher–Yates** (`1938` / Durstenfeld `1964`) shuffle while leaving each word's internal spelling intact.",
      "tips": [
        "**Scope distinction**: shuffles the **order of whole words** (collapsing whitespace runs into single spaces), rather than blending the letters of two words into portmanteau coinages.",
        "Multi-word inputs produce a fresh random permutation on each run; a single-word input always returns unchanged ($1! = 1$)."
      ],
      "aka": [
        "word shuffler",
        "shuffle words",
        "randomize word order",
        "mix words",
        "sentence word scrambler",
        "Fisher-Yates word shuffle",
        "word order randomizer",
        "permute words",
        "word list shuffler",
        "melangeur mots"
      ]
    }
  },
  "txt-typoglycemia": {
    "zh": {
      "what": "**Typoglycemia（词内字母换位 / 俗称「剑桥效应」）**：保留每个单词的首尾字母不动、仅重排内部字母的心理语言学现象。需澄清的是，2003 年疯传的「剑桥大学研究」电邮实为网络杜撰，真实学术出处为 **Graham Rawlinson**（`1976`，诺丁汉大学博士论文）以及 **Rayner, White, Johnson & Liversedge**（`2006`，*Psychological Science*）。",
      "tips": [
        "**史实勘误**：剑桥大学从未发表过该网传段落；Rayner 等人（`2006`）的眼动实验表明，保留首尾打乱中间虽通常仍可读，但阅读速度实际下降约 `11%`，且长词、生僻词或相邻音节剧烈破坏时会显著变难辨认。",
        "长度为 `1–3` 的词没有多于 `1` 个内部字母可换位，故输出不变；正则 `[A-Za-zà-ÿ]{3,}` 仅匹配基本拉丁与小写重音字母（未覆盖大写重音 `À–Ÿ` 及汉字/数字）。"
      ],
      "aka": [
        "Typoglycemia",
        "剑桥效应",
        "剑桥阅读效应",
        "首尾保留打乱",
        "词内字母重排",
        "词内换位阅读",
        "Rawlinson 效应",
        "scrambled inner letters",
        "Cambridge effect",
        "inner letter transposition"
      ]
    },
    "en": {
      "what": "**Typoglycemia (Interior Letter Transposition)**: fixes each word's first and last letters while rearranging interior letters. Historically, the viral `2003` 'Cambridge University research' email was an internet hoax; the real psycholinguistic research comes from **Graham Rawlinson** (`1976`, University of Nottingham PhD thesis) and **Rayner, White, Johnson & Liversedge** (`2006`, *Psychological Science*).",
      "tips": [
        "**Historical fact-check**: no Cambridge University study produced the viral meme; Rayner et al. (`2006`) measured an ~`11%` reading-speed slowdown for scrambled interiors, with sharp drops on long or unfamiliar words.",
        "Words of length `1–3` have at most one interior character and cannot change; regex `[A-Za-zà-ÿ]{3,}` skips uppercase accented letters `À–Ÿ` and sorts uppercase before lowercase in `fixe` mode."
      ],
      "aka": [
        "Typoglycemia",
        "Typoglycémie",
        "Cambridge effect",
        "Rawlinson effect",
        "scrambled inner letters",
        "word interior shuffle",
        "first and last letter scramble",
        "transposed letter effect",
        "inner letter transposition",
        "reading scramble generator"
      ]
    }
  }
};
