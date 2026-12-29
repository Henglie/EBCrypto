// Source-aware word-game education; each entry documents its actual local semantics.
export default {
  "d3-boggle": {
    "zh": {
      "what": "从字母棋盘沿八邻接路径找词，同一条路径不可重复使用格子。结果相对于给定词表，不能代表其他游戏关卡答案或完整玩法。",
      "principle": "前缀树只沿词表有效前缀搜索，找到的词去重后按长度降序排列。标准Boggle的QU合格、原站通配/空洞/环绕/禁对角等选项没有在本入口实现；WordBrain的消除与重力也不属于静态路径核心。",
      "usage": "逐行填写等宽字母，行列至少2，总格数≤64；实际代码按总格数限制，因此不是严格每边≤8。`min`默认3，会夹至2..6，`lang`默认en（另fr）；单行`===`后可给独立词表。\n\n```text\nCA\nTR\n===\ncat\ncar\ncart\ndog\n```",
      "tips": [
        "200万路径节点为预算；不提供最优计分、所有路径坐标或官方词典认证。棋盘和可选词表应作为同等级对象，建议可点字母格加独立词表框，目前仍是文本载体。",
        "来源与接口差异：[solveur-boggle-nxn](https://www.dcode.fr/solveur-boggle-nxn)"
      ],
      "formulas": [
        {
          "tex": "p_{i+1}\\in N_8(p_i),\\quad p_i\\ne p_j\\ (i\\ne j)",
          "caption": "本入口实际使用的约束或构造关系。"
        }
      ],
      "aka": [
        "Boggle",
        "Big Boggle",
        "Super Big Boggle",
        "Boggle NxN",
        "Boggle word finder",
        "eight-neighbour word grid",
        "nonrepeating word path",
        "八邻接搜词",
        "字母网格搜词",
        "Boggle词表过滤"
      ],
      "examples": [
        {
          "in": "CA\nTR\n===\ncat\ncar\ncart\ndog",
          "param": "lang=en, min=3",
          "out": "找到 3 词",
          "desc": "逐一核对三词能走八邻接路径，DOG没有对应字母。",
          "run": {
            "dir": "run",
            "params": {
              "lang": "en",
              "min": "3"
            },
            "match": "contains"
          }
        }
      ]
    },
    "en": {
      "what": "Finds dictionary words along eight-neighbour paths without reusing a cell. Results belong to the supplied list, not a private level database or a complete clone of every mapped word game.",
      "principle": "A prefix tree prunes impossible prefixes; found words are deduplicated and sorted by decreasing length. QU tiles, wildcards, holes, wraparound and source-site adjacency variants are absent. WordBrain gravity and tile removal are not static Boggle rules.",
      "usage": "Use equal-width letter rows, at least two rows and columns and at most 64 cells. The actual bound is area, not an enforced eight-cell side limit. `min` defaults to 3 and clamps to 2..6; `lang` defaults to en, with fr available. A line `===` introduces an optional supplied dictionary.\n\n```text\nCA\nTR\n===\ncat\ncar\ncart\ndog\n```",
      "tips": [
        "Search has a 2 million node budget. No optimal scoring or complete path list is provided. Grid and dictionary deserve separate peer controls; the current carrier remains text.",
        "Sources and interface comparison: [solveur-boggle-nxn](https://www.dcode.fr/solveur-boggle-nxn)"
      ],
      "formulas": [
        {
          "tex": "p_{i+1}\\in N_8(p_i),\\quad p_i\\ne p_j\\ (i\\ne j)",
          "caption": "Constraint or construction used by this entry."
        }
      ],
      "aka": [
        "Boggle",
        "Big Boggle",
        "Super Big Boggle",
        "Boggle NxN",
        "Boggle word finder",
        "eight-neighbour word grid",
        "nonrepeating word path",
        "八邻接搜词",
        "字母网格搜词",
        "Boggle词表过滤"
      ],
      "examples": [
        {
          "in": "CA\nTR\n===\ncat\ncar\ncart\ndog",
          "param": "lang=en, min=3",
          "out": "找到 3 词",
          "desc": "CA/TR with diagonal non-reuse paths gives cat, car, cart; dog impossible.",
          "run": {
            "dir": "run",
            "params": {
              "lang": "en",
              "min": "3"
            },
            "match": "contains"
          }
        }
      ]
    }
  },
  "d3-wordfind": {
    "zh": {
      "what": "从有限字母架找可拼词，允许最多两个问号通配；词可以只用部分字母。它是字母匹配辅助，不包含Wordscapes交叉网格或关卡挑选的答案集合。",
      "principle": "逐词比较每种字母需求，短缺总量不超过通配个数即保留。可选长度列表进一步过滤，输出按长度分组。原站也明确词典合法词未必被具体关卡接受。",
      "usage": "第一行2..15个字母或`?`，第二行可填目标长度如`3,4`；非字母在字母架中会被过滤。`===`后自带词表优先，否则`lang=en/fr`。\n\n```text\ncat\n===\ncat\nat\nact\ndog\n```",
      "tips": [
        "至多200000命中，超限报错。建议字母块架、独立词表和长度筛选；长度/语言是配置，不应当作第二个谜题输入。",
        "来源与接口差异：[solveur-word-cookies](https://www.dcode.fr/solveur-word-cookies)、[solveur-wordscapes](https://www.dcode.fr/solveur-wordscapes)"
      ],
      "formulas": [
        {
          "tex": "\\sum_c\\max(0,n_w(c)-n_R(c))\\le q",
          "caption": "本入口实际使用的约束或构造关系。"
        }
      ],
      "aka": [
        "letter rack search",
        "rack word finder",
        "Word Cookies helper",
        "Wordscapes letter helper",
        "letter multiset subset",
        "wildcard rack",
        "字母架找词",
        "字母袋匹配",
        "通配字母找词",
        "限定长度找词"
      ],
      "examples": [
        {
          "in": "cat\n===\ncat\nat\nact\ndog",
          "param": "lang=en",
          "out": "命中 3 词",
          "desc": "核字母多重集可拼CAT、ACT和AT。",
          "run": {
            "dir": "run",
            "params": {
              "lang": "en"
            },
            "match": "contains"
          }
        }
      ]
    },
    "en": {
      "what": "Finds words constructible from a finite letter rack with at most two question-mark blanks. Unused letters are allowed. It does not solve Wordscapes crossings or know a level’s selected answers.",
      "principle": "The sum of per-letter deficits must fit the blank count. Optional word lengths filter further, and results are grouped by length. Dictionary words can still be rejected by a particular game.",
      "usage": "First line: 2..15 letters or `?`. An optional second line gives lengths such as `3,4`. Nonletter rack characters are filtered. A dictionary after `===` overrides the en/fr bundled list.\n\n```text\ncat\n===\ncat\nat\nact\ndog\n```",
      "tips": [
        "More than 200000 hits raises an error. A letter rack and independent dictionary are appropriate editors; length and language remain configuration.",
        "Sources and interface comparison: [solveur-word-cookies](https://www.dcode.fr/solveur-word-cookies)、[solveur-wordscapes](https://www.dcode.fr/solveur-wordscapes)"
      ],
      "formulas": [
        {
          "tex": "\\sum_c\\max(0,n_w(c)-n_R(c))\\le q",
          "caption": "Constraint or construction used by this entry."
        }
      ],
      "aka": [
        "letter rack search",
        "rack word finder",
        "Word Cookies helper",
        "Wordscapes letter helper",
        "letter multiset subset",
        "wildcard rack",
        "字母架找词",
        "字母袋匹配",
        "通配字母找词",
        "限定长度找词"
      ],
      "examples": [
        {
          "in": "cat\n===\ncat\nat\nact\ndog",
          "param": "lang=en",
          "out": "命中 3 词",
          "desc": "Multiset subset admits cat, act and at, not dog.",
          "run": {
            "dir": "run",
            "params": {
              "lang": "en"
            },
            "match": "contains"
          }
        }
      ]
    }
  },
  "d3-spellingbee": {
    "zh": {
      "what": "使用允许字母集合并强制包含一个中心字母，字母可重复；含全部允许字母的词标为pangram。默认计分采用Spelling Bee式，不是Blossom完整评分。",
      "principle": "四字母词记1分，更长词记词长，pangram加7分。本地泛化到3..12个不同字母；标准蜂巢通常为7个。Blossom另有12词回合和奖励花瓣，不应由相同筛选条件推断其评分相同。",
      "usage": "首行写字母集合，重复字母先去重；`center`留空用第一个字母，指定时必须属于集合。`lang=en/fr`或`===`后词表；仅收长度至少4的词。\n\n```text\nabcd\n===\nabad\ncab\nbcd\nabcde\n```",
      "tips": [
        "超过2000候选报错。中心和周围字母适合花瓣编辑器，词表独立；本批没有新增花瓣控件。原站分数说明存在歧义，正文明确描述本地执行公式，不据此宣称官方日题词库一致。",
        "来源与接口差异：[solveur-spelling-bee](https://www.dcode.fr/solveur-spelling-bee)、[solveur-blossom](https://www.dcode.fr/solveur-blossom)"
      ],
      "formulas": [
        {
          "tex": "c\\in w,\\quad \\operatorname{set}(w)\\subseteq A,\\quad |w|\\ge4",
          "caption": "本入口实际使用的约束或构造关系。"
        }
      ],
      "aka": [
        "Spelling Bee",
        "mandatory center letter",
        "pangram word finder",
        "honeycomb word search",
        "Spelling Bee score",
        "中心字母必用",
        "蜂巢找词",
        "全字母词",
        "重复字母找词",
        "字母集合筛选"
      ],
      "examples": [
        {
          "in": "abcd\n===\nabad\ncab\nbcd\nabcde",
          "param": "center=a, lang=en",
          "out": "1\tabad",
          "desc": "ABAD含中心A，四字母且不是全字母词，计1分。",
          "run": {
            "dir": "run",
            "params": {
              "center": "a",
              "lang": "en"
            },
            "match": "contains"
          }
        }
      ]
    },
    "en": {
      "what": "Filters words to an allowed alphabet and a mandatory center letter; letters may repeat. Words using every allowed letter are marked as pangrams. Scoring follows the local Spelling Bee-style rule, not complete Blossom scoring.",
      "principle": "Four-letter words score 1, longer words score their length, and pangrams add 7. The local generalization accepts 3..12 distinct letters rather than only seven. Blossom’s 12-word rounds and bonus petals are absent.",
      "usage": "Enter letters on the first line; duplicates are removed. Empty `center` uses the first letter; an explicit center must occur in the set. Use en/fr or a dictionary after `===`; words need at least four letters.\n\n```text\nabcd\n===\nabad\ncab\nbcd\nabcde\n```",
      "tips": [
        "Over 2000 candidates raises an error. A center-and-petals editor plus separate dictionary is appropriate but not implemented in this batch. The stated scoring is the actual local formula, not a claim of daily-answer-list parity.",
        "Sources and interface comparison: [solveur-spelling-bee](https://www.dcode.fr/solveur-spelling-bee)、[solveur-blossom](https://www.dcode.fr/solveur-blossom)"
      ],
      "formulas": [
        {
          "tex": "c\\in w,\\quad \\operatorname{set}(w)\\subseteq A,\\quad |w|\\ge4",
          "caption": "Constraint or construction used by this entry."
        }
      ],
      "aka": [
        "Spelling Bee",
        "mandatory center letter",
        "pangram word finder",
        "honeycomb word search",
        "Spelling Bee score",
        "中心字母必用",
        "蜂巢找词",
        "全字母词",
        "重复字母找词",
        "字母集合筛选"
      ],
      "examples": [
        {
          "in": "abcd\n===\nabad\ncab\nbcd\nabcde",
          "param": "center=a, lang=en",
          "out": "1\tabad",
          "desc": "abad has length4, mandatory a and allowed letters; not pangram, score1.",
          "run": {
            "dir": "run",
            "params": {
              "center": "a",
              "lang": "en"
            },
            "match": "contains"
          }
        }
      ]
    }
  },
  "d3-letterboxed": {
    "zh": {
      "what": "四边字母组成单词，相邻字母不能来自同一边；相邻单词首尾相接，并覆盖全部字母。字母可以跨词或在词内再次使用。",
      "principle": "先筛选边规则合法且长度≥3的词，再对末字母与覆盖掩码做BFS。本地每边至少2字母、总共≤16个；原站通常每边3个。修复了先遇两词链就提前退出、漏掉后面一词解却声称最短的问题。",
      "usage": "四个同等级输入框依次为上、左、右、下。旧直接调用首行以空格分四边，`===`后可给词表；现用四框尚没有独立词表槽。`lang`选择默认词表。\n\n```text\nab cd ef gh\n```",
      "tips": [
        "最多5000合法词、每个起词50000搜索状态、链长≤8；超限报错，未找到只说明当前词表和界限。建议四边可点布局；不能复制原站“总有两词解”当作任意用户输入保证。",
        "来源与接口差异：[solveur-letter-boxed](https://www.dcode.fr/solveur-letter-boxed)"
      ],
      "formulas": [
        {
          "tex": "\\operatorname{side}(w_i)\\ne\\operatorname{side}(w_{i+1}),\\quad \\bigcup_j\\operatorname{set}(W_j)=A",
          "caption": "本入口实际使用的约束或构造关系。"
        }
      ],
      "aka": [
        "Letter Boxed",
        "Letterboxed solver",
        "four-side letter puzzle",
        "alternating-side words",
        "word-chain coverage",
        "四边字母游戏",
        "字母方框",
        "首尾词链",
        "全部字母覆盖",
        "Letter Boxed最短链"
      ],
      "examples": [
        {
          "in": "ab cd ef gh",
          "param": "lang=en",
          "out": "覆盖 8/8 字母",
          "desc": "核四边约束、词链首尾和全部八字母覆盖；具体最短词链不固定。",
          "run": {
            "dir": "run",
            "params": {
              "lang": "en"
            },
            "fields": {
              "top": "ab",
              "left": "cd",
              "right": "ef",
              "bottom": "gh"
            },
            "match": "contains"
          }
        }
      ]
    },
    "en": {
      "what": "Build words with consecutive letters from different sides, connect words by their last and first letters, and cover the entire alphabet. Letter reuse is allowed.",
      "principle": "Valid words of length at least three feed BFS states containing the final letter and covered-letter mask. Local sides have at least two letters and at most sixteen distinct letters in total. Early termination at two words was corrected because a later starting word can cover all letters alone.",
      "usage": "The four equal-rank fields are top, left, right and bottom. Legacy calls use four space-separated sides and may append a dictionary after `===`; the current four-field UI lacks a dictionary slot. `lang` chooses the bundled list.\n\n```text\nab cd ef gh\n```",
      "tips": [
        "Limits are 5000 valid words, 50000 states per starting word and eight words per chain. No result is a bounded-list conclusion. Source claims about daily two-word solutions do not guarantee arbitrary user puzzles.",
        "Sources and interface comparison: [solveur-letter-boxed](https://www.dcode.fr/solveur-letter-boxed)"
      ],
      "formulas": [
        {
          "tex": "\\operatorname{side}(w_i)\\ne\\operatorname{side}(w_{i+1}),\\quad \\bigcup_j\\operatorname{set}(W_j)=A",
          "caption": "Constraint or construction used by this entry."
        }
      ],
      "aka": [
        "Letter Boxed",
        "Letterboxed solver",
        "four-side letter puzzle",
        "alternating-side words",
        "word-chain coverage",
        "四边字母游戏",
        "字母方框",
        "首尾词链",
        "全部字母覆盖",
        "Letter Boxed最短链"
      ],
      "examples": [
        {
          "in": "ab cd ef gh",
          "param": "lang=en",
          "out": "覆盖 8/8 字母",
          "desc": "Bundled-list witness hebe→egad→decaf has alternating sides, linked endpoints and complete coverage; exact chosen chain is not asserted.",
          "run": {
            "dir": "run",
            "params": {
              "lang": "en"
            },
            "fields": {
              "top": "ab",
              "left": "cd",
              "right": "ef",
              "bottom": "gh"
            },
            "match": "contains"
          }
        }
      ]
    }
  },
  "d3-wordextend": {
    "zh": {
      "what": "在当前词表里查找单字母插入、删除、替换，或以原词为前后缀的更长词。每种模式有明确含义，不等同于任意重排和多字母编辑。",
      "principle": "add尝试各位置插入a..z；remove删除一位；change替换一位；extend扫描严格更长且以输入开头或结尾的词。结果去重排序。原站的指定字母、多次编辑、混排及同时包前后缀并未全部实现。",
      "usage": "首行输入至少2字母，`mode=add/remove/change/extend`，默认add；`lang=en/fr`或`===`后自带词表。\n\n```text\ncat\n===\ncat\ncart\ncoat\ncut\nat\n```",
      "tips": [
        "输入单词与可选词表是数据，编辑种类是配置。建议单词大框加独立词表；本地插入/替换字母表仅a..z，不能宣称覆盖所有重音字母变换。",
        "来源与接口差异：[ajout-lettre-mot](https://www.dcode.fr/ajout-lettre-mot)、[retrait-lettre-mot](https://www.dcode.fr/retrait-lettre-mot)、[changement-lettre-mot](https://www.dcode.fr/changement-lettre-mot)、[prolongement-mot](https://www.dcode.fr/prolongement-mot)"
      ],
      "formulas": [
        {
          "tex": "\\text{change}:\\ |u|=|v|,\\quad d_H(u,v)=1",
          "caption": "本入口实际使用的约束或构造关系。"
        }
      ],
      "aka": [
        "letter insertion",
        "letter deletion",
        "letter substitution",
        "word extension",
        "Prolonger un mot",
        "Ajouter une lettre",
        "Retirer une lettre",
        "字母增删改",
        "单字母变换",
        "单词前后缀延长"
      ],
      "examples": [
        {
          "in": "cat\n===\ncat\ncart\ncoat\ncut\nat",
          "param": "mode=add, lang=en",
          "out": "cart\ncoat",
          "desc": "按选中模式检查一次编辑或前后缀延长。",
          "run": {
            "dir": "run",
            "params": {
              "mode": "add",
              "lang": "en"
            },
            "match": "contains"
          }
        },
        {
          "in": "cat\n===\ncat\ncart\ncoat\ncut\nat",
          "param": "mode=remove, lang=en",
          "out": "\nat",
          "desc": "按选中模式检查一次编辑或前后缀延长。",
          "run": {
            "dir": "run",
            "params": {
              "mode": "remove",
              "lang": "en"
            },
            "match": "contains"
          }
        },
        {
          "in": "cat\n===\ncat\ncart\ncoat\ncut\nat",
          "param": "mode=change, lang=en",
          "out": "\ncut",
          "desc": "按选中模式检查一次编辑或前后缀延长。",
          "run": {
            "dir": "run",
            "params": {
              "mode": "change",
              "lang": "en"
            },
            "match": "contains"
          }
        },
        {
          "in": "cat\n===\ncat\ncats\nbobcat\ncart",
          "param": "mode=extend, lang=en",
          "out": "bobcat\ncats",
          "desc": "按选中模式检查一次编辑或前后缀延长。",
          "run": {
            "dir": "run",
            "params": {
              "mode": "extend",
              "lang": "en"
            },
            "match": "contains"
          }
        }
      ]
    },
    "en": {
      "what": "Searches a dictionary for one-letter insertion, deletion or substitution, or longer words beginning or ending with the input. These modes are not arbitrary anagrams or multi-letter edits.",
      "principle": "Add inserts a..z at every position; remove deletes one position; change replaces one position; extend selects strictly longer prefix/suffix extensions. Results are deduplicated and sorted. Source mixing, selected-letter and multiple-edit variants are absent.",
      "usage": "Enter a word of at least two letters. `mode` is add/remove/change/extend, default add. Select en/fr or append a supplied dictionary after `===`.\n\n```text\ncat\n===\ncat\ncart\ncoat\ncut\nat\n```",
      "tips": [
        "Word and optional dictionary are data; edit kind is configuration. The inserted/substituted alphabet is a..z, so accented-language edits are not complete.",
        "Sources and interface comparison: [ajout-lettre-mot](https://www.dcode.fr/ajout-lettre-mot)、[retrait-lettre-mot](https://www.dcode.fr/retrait-lettre-mot)、[changement-lettre-mot](https://www.dcode.fr/changement-lettre-mot)、[prolongement-mot](https://www.dcode.fr/prolongement-mot)"
      ],
      "formulas": [
        {
          "tex": "\\text{change}:\\ |u|=|v|,\\quad d_H(u,v)=1",
          "caption": "Constraint or construction used by this entry."
        }
      ],
      "aka": [
        "letter insertion",
        "letter deletion",
        "letter substitution",
        "word extension",
        "Prolonger un mot",
        "Ajouter une lettre",
        "Retirer une lettre",
        "字母增删改",
        "单字母变换",
        "单词前后缀延长"
      ],
      "examples": [
        {
          "in": "cat\n===\ncat\ncart\ncoat\ncut\nat",
          "param": "mode=add, lang=en",
          "out": "cart\ncoat",
          "desc": "One insertion retaining order: cart and coat.",
          "run": {
            "dir": "run",
            "params": {
              "mode": "add",
              "lang": "en"
            },
            "match": "contains"
          }
        },
        {
          "in": "cat\n===\ncat\ncart\ncoat\ncut\nat",
          "param": "mode=remove, lang=en",
          "out": "\nat",
          "desc": "One deletion gives at.",
          "run": {
            "dir": "run",
            "params": {
              "mode": "remove",
              "lang": "en"
            },
            "match": "contains"
          }
        },
        {
          "in": "cat\n===\ncat\ncart\ncoat\ncut\nat",
          "param": "mode=change, lang=en",
          "out": "\ncut",
          "desc": "One substitution gives cut.",
          "run": {
            "dir": "run",
            "params": {
              "mode": "change",
              "lang": "en"
            },
            "match": "contains"
          }
        },
        {
          "in": "cat\n===\ncat\ncats\nbobcat\ncart",
          "param": "mode=extend, lang=en",
          "out": "bobcat\ncats",
          "desc": "Longer prefix/suffix extensions.",
          "run": {
            "dir": "run",
            "params": {
              "mode": "extend",
              "lang": "en"
            },
            "match": "contains"
          }
        }
      ]
    }
  },
  "d3-anacyclic": {
    "zh": {
      "what": "列举词表中互为倒序的不同单词，例如dog与god。这里刻意排除回文；原站较宽的anacyclique定义包含回文，因此本入口是其中的不同词对子集。",
      "principle": "对词建立集合，反转后若另词存在且词典顺序较大，只输出一次。首段普通输入不作为被测单词，而在报告中说明忽略；真正数据来自词表。",
      "usage": "用`===`后每行一词提供词表，否则按`lang`选en/fr。`min`是最短长度，至少2。\n\n```text\n===\ndog\ngod\nlevel\n```",
      "tips": [
        "原站还可分析某个词或短语中的倒序片段，本地没有该路径。应给独立词表编辑器，语言和最短长度是配置，不让用户误以为主框单词会被逐一判断。",
        "来源与接口差异：[generateur-anacycliques](https://www.dcode.fr/generateur-anacycliques)"
      ],
      "formulas": [
        {
          "tex": "v=\\operatorname{reverse}(w),\\quad v\\ne w,\\quad v,w\\in D",
          "caption": "本入口实际使用的约束或构造关系。"
        }
      ],
      "aka": [
        "Anacyclique",
        "Semordnilap",
        "reverse word pair",
        "reversed dictionary words",
        "dog god pair",
        "倒序单词对",
        "反转成词",
        "异词倒读",
        "非回文倒序词",
        "词典反向匹配"
      ],
      "examples": [
        {
          "in": "===\ndog\ngod\nlevel",
          "param": "lang=en, min=2",
          "out": "dog ↔ god",
          "desc": "DOG与GOD互为不同倒序词；LEVEL回文排除。",
          "run": {
            "dir": "run",
            "params": {
              "lang": "en",
              "min": "2"
            },
            "match": "contains"
          }
        }
      ]
    },
    "en": {
      "what": "Lists pairs of distinct dictionary words that reverse into each other, such as dog and god. Palindromes are deliberately excluded, unlike the source’s broader anacyclique definition.",
      "principle": "A set lookup checks each reversal; lexical ordering outputs each pair once. Ordinary text before the separator is ignored and reported as such; the actual input data is the dictionary.",
      "usage": "Place one word per line after `===`, or use the bundled en/fr list. `min` selects the minimum length, at least two.\n\n```text\n===\ndog\ngod\nlevel\n```",
      "tips": [
        "Source analysis of portions of a word or phrase is absent. A dictionary editor is the correct data control; language and minimum length are settings.",
        "Sources and interface comparison: [generateur-anacycliques](https://www.dcode.fr/generateur-anacycliques)"
      ],
      "formulas": [
        {
          "tex": "v=\\operatorname{reverse}(w),\\quad v\\ne w,\\quad v,w\\in D",
          "caption": "Constraint or construction used by this entry."
        }
      ],
      "aka": [
        "Anacyclique",
        "Semordnilap",
        "reverse word pair",
        "reversed dictionary words",
        "dog god pair",
        "倒序单词对",
        "反转成词",
        "异词倒读",
        "非回文倒序词",
        "词典反向匹配"
      ],
      "examples": [
        {
          "in": "===\ndog\ngod\nlevel",
          "param": "lang=en, min=2",
          "out": "dog ↔ god",
          "desc": "Only distinct reversed words; palindrome level excluded.",
          "run": {
            "dir": "run",
            "params": {
              "lang": "en",
              "min": "2"
            },
            "match": "contains"
          }
        }
      ]
    }
  },
  "d3-wordpyramid": {
    "zh": {
      "what": "从种子词出发，每步增加一个字母并可重排，直到目标词长。目标是长度，不是必须到达某个特定终词。",
      "principle": "按词长与排序字母建立候选索引，深度优先返回第一条到达目标长度的链。修复旧代码把链条级数当作词长，从两字母以上种子出发会错误失败的问题。",
      "usage": "首行种子词，`target`默认5且最多10；代码把目标提高到至少种子长度+1。多字母种子必须在词表内，单字母种子可作起点。`lang`或`===`后给词表。\n\n```text\nat\n===\nat\ncat\ncart\n```",
      "tips": [
        "预算200000节点，输出一条链，不枚举所有金字塔；原站还支持由基底向上删字母。本地仅加字母方向，种子与词表是数据，目标长度为配置。",
        "来源与接口差异：[pyramide-mots](https://www.dcode.fr/pyramide-mots)"
      ],
      "formulas": [
        {
          "tex": "|w_{i+1}|=|w_i|+1,\\quad n_{w_{i+1}}=n_{w_i}+e_c",
          "caption": "本入口实际使用的约束或构造关系。"
        }
      ],
      "aka": [
        "word pyramid",
        "pyramide de mots",
        "anagram ladder",
        "add-a-letter chain",
        "word growth chain",
        "单词金字塔",
        "逐级加字母",
        "变位词阶梯",
        "字母多重集扩展",
        "词长递增链"
      ],
      "examples": [
        {
          "in": "at\n===\nat\ncat\ncart",
          "param": "target=4, lang=en",
          "out": "at → cat → cart",
          "desc": "从两字母AT到四字母CART，目标按词长停止。",
          "run": {
            "dir": "run",
            "params": {
              "target": "4",
              "lang": "en"
            },
            "match": "contains"
          }
        }
      ]
    },
    "en": {
      "what": "Starts with a seed word, adds one letter per step with optional rearrangement, and stops at a target word length. The target is a length, not a specified final word.",
      "principle": "Candidates are indexed by length and sorted-letter signature; DFS returns one chain. The stopping condition now uses word length instead of chain depth, fixing failures from seeds longer than one letter.",
      "usage": "First line is the seed. `target` defaults to five, is at most ten, and is raised to at least seed length plus one. Multi-letter seeds must be in the dictionary; a one-letter seed need not be. Use en/fr or `===` plus a list.\n\n```text\nat\n===\nat\ncat\ncart\n```",
      "tips": [
        "Search is limited to 200000 nodes and returns one chain. Source downward/deletion pyramids are not implemented. Seed and dictionary are data; target length is configuration.",
        "Sources and interface comparison: [pyramide-mots](https://www.dcode.fr/pyramide-mots)"
      ],
      "formulas": [
        {
          "tex": "|w_{i+1}|=|w_i|+1,\\quad n_{w_{i+1}}=n_{w_i}+e_c",
          "caption": "Constraint or construction used by this entry."
        }
      ],
      "aka": [
        "word pyramid",
        "pyramide de mots",
        "anagram ladder",
        "add-a-letter chain",
        "word growth chain",
        "单词金字塔",
        "逐级加字母",
        "变位词阶梯",
        "字母多重集扩展",
        "词长递增链"
      ],
      "examples": [
        {
          "in": "at\n===\nat\ncat\ncart",
          "param": "target=4, lang=en",
          "out": "at → cat → cart",
          "desc": "Word lengths2,3,4; each multiset adds one letter.",
          "run": {
            "dir": "run",
            "params": {
              "target": "4",
              "lang": "en"
            },
            "match": "contains"
          }
        }
      ]
    }
  },
  "d3-missingletters": {
    "zh": {
      "what": "根据删除全部元音或全部辅音后留下的有序骨架找候选词，保留字母顺序。它只恢复单个词的可能性，不理解句子语境。",
      "principle": "vowels模式从词表词删元音后比较；consonants模式只保留元音后比较。本地把Y固定算元音，并列有常见重音元音；原站可选择Y政策和已知缺失位置，本地未提供这些开关。",
      "usage": "首行非空骨架，`mode=vowels/consonants`默认vowels；`lang`或`===`词表。最多2000候选，超限报错。\n\n```text\nct\n===\ncat\ncot\ncut\ndog\n```",
      "tips": [
        "查询骨架与词表应独立，删哪类字母是配置。重音不统一、非字母被过滤；缺失位置约束、整句恢复与删除编码方向不在本入口。",
        "来源与接口差异：[voyelles-manquantes](https://www.dcode.fr/voyelles-manquantes)、[consonnes-manquantes](https://www.dcode.fr/consonnes-manquantes)"
      ],
      "formulas": [
        {
          "tex": "\\operatorname{filter}_{\\neg V}(w)=p\\quad\\text{or}\\quad\\operatorname{filter}_{V}(w)=p",
          "caption": "本入口实际使用的约束或构造关系。"
        }
      ],
      "aka": [
        "missing vowels",
        "missing consonants",
        "consonant skeleton",
        "vowel skeleton",
        "Voyelles manquantes",
        "Consonnes manquantes",
        "缺元音",
        "缺辅音",
        "辅音骨架",
        "元音骨架找词"
      ],
      "examples": [
        {
          "in": "ct\n===\ncat\ncot\ncut\ndog",
          "param": "mode=vowels, lang=en",
          "out": "cat\ncot\ncut",
          "desc": "逐词删除指定字母类别，保留骨架顺序。",
          "run": {
            "dir": "run",
            "params": {
              "mode": "vowels",
              "lang": "en"
            },
            "match": "contains"
          }
        },
        {
          "in": "a\n===\ncat\ncar\ndog",
          "param": "mode=consonants, lang=en",
          "out": "car\ncat",
          "desc": "逐词删除指定字母类别，保留骨架顺序。",
          "run": {
            "dir": "run",
            "params": {
              "mode": "consonants",
              "lang": "en"
            },
            "match": "contains"
          }
        }
      ]
    },
    "en": {
      "what": "Finds words whose ordered consonant or vowel skeleton matches the input after deleting the other class. It proposes individual words without sentence-level understanding.",
      "principle": "Vowels mode removes vowels; consonants mode keeps them. Y is always a vowel locally, along with listed accented vowels. The source’s selectable Y policy and known-gap positions are not available.",
      "usage": "Enter a nonempty skeleton. `mode` defaults to vowels; consonants is the alternative. Use en/fr or a supplied list after `===`. More than 2000 candidates raises an error.\n\n```text\nct\n===\ncat\ncot\ncut\ndog\n```",
      "tips": [
        "Skeleton and dictionary are peer data; the removed class is configuration. Accent folding, sentence recovery, position-specific gaps and a separate deletion direction are absent.",
        "Sources and interface comparison: [voyelles-manquantes](https://www.dcode.fr/voyelles-manquantes)、[consonnes-manquantes](https://www.dcode.fr/consonnes-manquantes)"
      ],
      "formulas": [
        {
          "tex": "\\operatorname{filter}_{\\neg V}(w)=p\\quad\\text{or}\\quad\\operatorname{filter}_{V}(w)=p",
          "caption": "Constraint or construction used by this entry."
        }
      ],
      "aka": [
        "missing vowels",
        "missing consonants",
        "consonant skeleton",
        "vowel skeleton",
        "Voyelles manquantes",
        "Consonnes manquantes",
        "缺元音",
        "缺辅音",
        "辅音骨架",
        "元音骨架找词"
      ],
      "examples": [
        {
          "in": "ct\n===\ncat\ncot\ncut\ndog",
          "param": "mode=vowels, lang=en",
          "out": "cat\ncot\ncut",
          "desc": "Removing vowels leaves ct for three words.",
          "run": {
            "dir": "run",
            "params": {
              "mode": "vowels",
              "lang": "en"
            },
            "match": "contains"
          }
        },
        {
          "in": "a\n===\ncat\ncar\ndog",
          "param": "mode=consonants, lang=en",
          "out": "car\ncat",
          "desc": "Removing consonants leaves a.",
          "run": {
            "dir": "run",
            "params": {
              "mode": "consonants",
              "lang": "en"
            },
            "match": "contains"
          }
        }
      ]
    }
  },
  "d3-wordregex": {
    "zh": {
      "what": "在词表里做整词通配或JavaScript正则检索。原站使用PCRE且可做非锚定搜索和去重音；本地强制整词匹配，不能当作同一种正则引擎。",
      "principle": "glob只把`*`作为任意长、`?`作为一个字符，其他元字符转义；regex包装为`^(?:模式)$`并忽略大小写。两者都最多显示500条。",
      "usage": "首行模式最多120字符，`mode=glob/regex`默认glob；可在`===`后给词表，语言默认en。模式、词表是两个对象，选引擎是配置。\n\n```text\nc?t\n===\ncat\ncot\ncoat\n```",
      "tips": [
        "正则仅拒部分嵌套量词，2秒检查每5000个词执行一次，不能中断单次灾难性匹配；这不是强超时保证。无数值推导，使用代码语法说明，不强加公式。",
        "来源与接口差异：[recherche-mot](https://www.dcode.fr/recherche-mot)、[recherche-mot-motif](https://www.dcode.fr/recherche-mot-motif)、[recherche-mot-regexp](https://www.dcode.fr/recherche-mot-regexp)"
      ],
      "formulas": [],
      "aka": [
        "dictionary regex search",
        "word regular expression",
        "glob word search",
        "wildcard dictionary",
        "Recherche de mot regexp",
        "词表正则检索",
        "单词通配匹配",
        "整词正则",
        "星号问号词检索",
        "正则找词"
      ],
      "examples": [
        {
          "in": "c?t\n===\ncat\ncot\ncoat",
          "param": "mode=glob, lang=en",
          "out": "cat\ncot",
          "desc": "整词匹配一个中间字符，COAT长度不符。",
          "run": {
            "dir": "run",
            "params": {
              "mode": "glob",
              "lang": "en"
            },
            "match": "contains"
          }
        },
        {
          "in": "c.t\n===\ncat\ncot\ncoat",
          "param": "mode=regex, lang=en",
          "out": "cat\ncot",
          "desc": "整词匹配一个中间字符，COAT长度不符。",
          "run": {
            "dir": "run",
            "params": {
              "mode": "regex",
              "lang": "en"
            },
            "match": "contains"
          }
        }
      ]
    },
    "en": {
      "what": "Searches whole dictionary words using globs or JavaScript regular expressions. The source uses PCRE and supports unanchored matching and accent folding; those semantics are not interchangeable.",
      "principle": "Glob interprets only `*` and `?`, escaping other punctuation. Regex wraps the pattern in `^(?:pattern)$` with case-insensitive matching. Both display at most 500 hits.",
      "usage": "First line: pattern of at most 120 characters. `mode` defaults to glob, with regex available. An optional list follows `===`; language defaults to en. Pattern and dictionary are data, engine mode is configuration.\n\n```text\nc?t\n===\ncat\ncot\ncoat\n```",
      "tips": [
        "The nested-quantifier filter is partial. Time is checked every 5000 words, so it cannot interrupt one expensive regex call. This is not a hard timeout. Syntax is best expressed as code; no mathematical derivation is required.",
        "Sources and interface comparison: [recherche-mot](https://www.dcode.fr/recherche-mot)、[recherche-mot-motif](https://www.dcode.fr/recherche-mot-motif)、[recherche-mot-regexp](https://www.dcode.fr/recherche-mot-regexp)"
      ],
      "formulas": [],
      "aka": [
        "dictionary regex search",
        "word regular expression",
        "glob word search",
        "wildcard dictionary",
        "Recherche de mot regexp",
        "词表正则检索",
        "单词通配匹配",
        "整词正则",
        "星号问号词检索",
        "正则找词"
      ],
      "examples": [
        {
          "in": "c?t\n===\ncat\ncot\ncoat",
          "param": "mode=glob, lang=en",
          "out": "cat\ncot",
          "desc": "? matches exactly one character.",
          "run": {
            "dir": "run",
            "params": {
              "mode": "glob",
              "lang": "en"
            },
            "match": "contains"
          }
        },
        {
          "in": "c.t\n===\ncat\ncot\ncoat",
          "param": "mode=regex, lang=en",
          "out": "cat\ncot",
          "desc": "Anchored dot matches exactly one character.",
          "run": {
            "dir": "run",
            "params": {
              "mode": "regex",
              "lang": "en"
            },
            "match": "contains"
          }
        }
      ]
    }
  },
  "d3-wordorder": {
    "zh": {
      "what": "找给定词在所选词表排序后的相邻词；查询不在词表时，返回它插入位置两侧的词。不是按词性选第七个名词的S+7工具。",
      "principle": "词表先筛纯字母、去重并使用JavaScript字符串顺序排序，再二分找下界。在表内时跳过查询本身；不在表内时下界项就是后词。",
      "usage": "首行查询词，`lang`默认en，或`===`后自带列表。输出序号从1开始；边界没有前词或后词时显示“无”。\n\n```text\ncow\n===\ncat\ndog\nbee\n```",
      "tips": [
        "原站可取10个邻词，本地只给各一个；没有语言学排序和重音折叠。独立查询与词表更合适，语言只是配置。",
        "来源与接口差异：[mot-prececent](https://www.dcode.fr/mot-prececent)、[mot-suivant](https://www.dcode.fr/mot-suivant)"
      ],
      "formulas": [
        {
          "tex": "i=\\min\\{j:D_j\\ge q\\}",
          "caption": "本入口实际使用的约束或构造关系。"
        }
      ],
      "aka": [
        "previous dictionary word",
        "next dictionary word",
        "dictionary neighbours",
        "lexical insertion position",
        "Mot précédent",
        "Mot suivant",
        "词典前词",
        "词典后词",
        "字典序邻居",
        "单词插入位置"
      ],
      "examples": [
        {
          "in": "cow\n===\ncat\ndog\nbee",
          "param": "lang=en",
          "out": "前一个：cat\n后一个：dog",
          "desc": "COW插入CAT和DOG之间。",
          "run": {
            "dir": "run",
            "params": {
              "lang": "en"
            },
            "match": "contains"
          }
        }
      ]
    },
    "en": {
      "what": "Returns adjacent words in a sorted dictionary, or the two neighbours of an absent query’s insertion position. It does not implement noun-aware S+7 substitution.",
      "principle": "Pure-letter entries are deduplicated and sorted using JavaScript string order. Binary lower-bound search selects neighbours, skipping an exact query itself.",
      "usage": "Enter the query on the first line, with en/fr or a list after `===`. Positions are one-based and absent boundary neighbours are explicitly reported.\n\n```text\ncow\n===\ncat\ndog\nbee\n```",
      "tips": [
        "The source can return ten neighbours; this entry returns one on each side. Linguistic collation and accent folding are absent. Query and dictionary are peer data.",
        "Sources and interface comparison: [mot-prececent](https://www.dcode.fr/mot-prececent)、[mot-suivant](https://www.dcode.fr/mot-suivant)"
      ],
      "formulas": [
        {
          "tex": "i=\\min\\{j:D_j\\ge q\\}",
          "caption": "Constraint or construction used by this entry."
        }
      ],
      "aka": [
        "previous dictionary word",
        "next dictionary word",
        "dictionary neighbours",
        "lexical insertion position",
        "Mot précédent",
        "Mot suivant",
        "词典前词",
        "词典后词",
        "字典序邻居",
        "单词插入位置"
      ],
      "examples": [
        {
          "in": "cow\n===\ncat\ndog\nbee",
          "param": "lang=en",
          "out": "前一个：cat\n后一个：dog",
          "desc": "Lexical insertion between cat and dog.",
          "run": {
            "dir": "run",
            "params": {
              "lang": "en"
            },
            "match": "contains"
          }
        }
      ]
    }
  },
  "d3-jotto": {
    "zh": {
      "what": "Jotto反馈只说明猜词与目标的共同字母数，不说明位置。重复字母按两词出现次数的较小值计数，不能按字符集合去重。",
      "principle": "保留与每条历史多重集交集计数相符、长度相同的词。标准常见五字母游戏，本地按首条猜测长度泛化；混合长度和大于词长的分数现在明确拒绝。",
      "usage": "每行`猜词:分数`，`===`后可给词表，否则`lang=en/fr`。最多5000候选。\n\n```text\ncat:3\n===\ncat\nact\ndog\n```",
      "tips": [
        "原站可禁重复字母并建议最优下一猜，本地只有候选过滤。历史适合“词/共同数”重复行，词表独立；没有数学之外的对手秘密输入。",
        "来源与接口差异：[solveur-jotto](https://www.dcode.fr/solveur-jotto)"
      ],
      "formulas": [
        {
          "tex": "s(g,w)=\\sum_c\\min(n_g(c),n_w(c))",
          "caption": "本入口实际使用的约束或构造关系。"
        }
      ],
      "aka": [
        "Jotto",
        "Jotto solver",
        "shared-letter count",
        "word multiset overlap",
        "Jotto feedback filter",
        "共同字母数",
        "Jotto猜词",
        "字母交集反馈",
        "重复字母计数",
        "无位置猜词"
      ],
      "examples": [
        {
          "in": "cat:3\n===\ncat\nact\ndog",
          "param": "lang=en",
          "out": "cat\nact",
          "desc": "CAT和ACT的共同字母数均为3，忽略位置。",
          "run": {
            "dir": "run",
            "params": {
              "lang": "en"
            },
            "match": "contains"
          }
        }
      ]
    },
    "en": {
      "what": "Jotto feedback counts common letters without revealing positions. Repeats contribute the minimum multiplicity in the two words, not merely distinct-set overlap.",
      "principle": "Candidates must have the shared guess length and match every recorded overlap. The classic game often uses five letters; this implementation generalizes to the first guess length. Mixed widths and impossible scores are rejected.",
      "usage": "Use one `guess:count` row per turn, then optionally `===` and a dictionary. Otherwise select en/fr. More than 5000 candidates raises an error.\n\n```text\ncat:3\n===\ncat\nact\ndog\n```",
      "tips": [
        "No optimal next guess or no-repeat rule is implemented. A repeated word/count table plus independent dictionary fits the data; the opponent’s secret is not a solver input.",
        "Sources and interface comparison: [solveur-jotto](https://www.dcode.fr/solveur-jotto)"
      ],
      "formulas": [
        {
          "tex": "s(g,w)=\\sum_c\\min(n_g(c),n_w(c))",
          "caption": "Constraint or construction used by this entry."
        }
      ],
      "aka": [
        "Jotto",
        "Jotto solver",
        "shared-letter count",
        "word multiset overlap",
        "Jotto feedback filter",
        "共同字母数",
        "Jotto猜词",
        "字母交集反馈",
        "重复字母计数",
        "无位置猜词"
      ],
      "examples": [
        {
          "in": "cat:3\n===\ncat\nact\ndog",
          "param": "lang=en",
          "out": "cat\nact",
          "desc": "Multiset overlap3 ignores letter positions.",
          "run": {
            "dir": "run",
            "params": {
              "lang": "en"
            },
            "match": "contains"
          }
        }
      ]
    }
  },
  "d3-motus": {
    "zh": {
      "what": "按已知首字母、词长和完整猜测反馈过滤候选词。Motus、Sutom、Tusmo的具体回合、词表与多人规则不同，本地只提供共同的反馈约束。",
      "principle": "先匹配完全正确位置，再按剩余字母次数分配黄色，精确比较G/Y/点号反馈，能区分重复字母。原站输入已知位置、错位字母、排除字母，本地采用逐次完整历史。",
      "usage": "首行`长度 首字母`，长度2..15；随后`猜测:GY...`，每次猜测和反馈均应等于长度。`lang`或`===`后词表，候选≤5000。\n\n```text\n3 c\ncat:G.G\n===\ncat\ncot\ncut\ndog\n```",
      "tips": [
        "建议首字母/长度规则与逐格可点反馈行，词表独立；当前仍是文本。G只是本地正确位置记号，不要求原游戏真的用绿色。",
        "来源与接口差异：[solveur-motus](https://www.dcode.fr/solveur-motus)"
      ],
      "formulas": [
        {
          "tex": "w_1=c,\\quad |w|=L,\\quad \\operatorname{feedback}(g,w)=f",
          "caption": "本入口实际使用的约束或构造关系。"
        }
      ],
      "aka": [
        "Motus",
        "Sutom",
        "Tusmo",
        "Lingo",
        "Motus solver",
        "first-letter Wordle",
        "首字母猜词",
        "Motus反馈过滤",
        "红黄蓝猜词",
        "首字母候选筛选"
      ],
      "examples": [
        {
          "in": "3 c\ncat:G.G\n===\ncat\ncot\ncut\ndog",
          "param": "lang=en",
          "out": "cot\ncut",
          "desc": "C与T位置固定，中间A必须不存在。",
          "run": {
            "dir": "run",
            "params": {
              "lang": "en"
            },
            "match": "contains"
          }
        }
      ]
    },
    "en": {
      "what": "Filters words by a known initial letter, length and complete guess feedback. Motus, Sutom and Tusmo have different round, list and multiplayer rules; this entry implements shared candidate constraints only.",
      "principle": "Exact positions are scored first, then remaining counts allocate yellows. Full G/Y/dot feedback is compared, preserving duplicate-letter semantics. Source known/present/absent controls differ from this full-history format.",
      "usage": "First line: `length initial`, length 2..15. Subsequent `guess:GY...` rows must match that width. Use en/fr or an optional dictionary; at most 5000 candidates.\n\n```text\n3 c\ncat:G.G\n===\ncat\ncot\ncut\ndog\n```",
      "tips": [
        "A per-position feedback table is the intended editor. G denotes an exact position locally, regardless of the original game’s display color.",
        "Sources and interface comparison: [solveur-motus](https://www.dcode.fr/solveur-motus)"
      ],
      "formulas": [
        {
          "tex": "w_1=c,\\quad |w|=L,\\quad \\operatorname{feedback}(g,w)=f",
          "caption": "Constraint or construction used by this entry."
        }
      ],
      "aka": [
        "Motus",
        "Sutom",
        "Tusmo",
        "Lingo",
        "Motus solver",
        "first-letter Wordle",
        "首字母猜词",
        "Motus反馈过滤",
        "红黄蓝猜词",
        "首字母候选筛选"
      ],
      "examples": [
        {
          "in": "3 c\ncat:G.G\n===\ncat\ncot\ncut\ndog",
          "param": "lang=en",
          "out": "cot\ncut",
          "desc": "G.G fixes c,t and excludes a.",
          "run": {
            "dir": "run",
            "params": {
              "lang": "en"
            },
            "match": "contains"
          }
        }
      ]
    }
  },
  "d3-phrasefilter": {
    "zh": {
      "what": "用已知字母位置过滤用户自带短语库，不内置节目或游戏关卡答案库，也不从单词词典组合出所有自然短语。",
      "principle": "`_`、`.`、`?`每个匹配一个字符，空白匹配一段空白，其他标点按字面、忽略大小写。正式插件输入适配把查询中的`-`转为空位；不会执行原站已猜错字母排除或“同字母全揭示”规则。",
      "usage": "模式与候选短语是同等级输入；旧直接调用用`===`分隔。词库必须提供。现用两个字段仍为joined，独立调用多行短语可用，标准化字段载体的多行限制待迁移。\n\n```text\nHELLO W____\n===\nhello world\n```",
      "tips": [
        "推荐按词分组的可点击空位＋独立短语列表。此为文本模式语法，没有必要的数学推导，正文使用代码块说明。",
        "来源与接口差异：[solveur-roue-de-la-fortune](https://www.dcode.fr/solveur-roue-de-la-fortune)、[solveur-what-the-phrase](https://www.dcode.fr/solveur-what-the-phrase)"
      ],
      "formulas": [],
      "aka": [
        "phrase pattern filter",
        "Wheel of Fortune helper",
        "What’s the Phrase helper",
        "multiword hangman",
        "Roue de la Fortune",
        "短语模式过滤",
        "多词猜谜",
        "短语库筛选",
        "已知字母短语",
        "轮盘猜词辅助"
      ],
      "examples": [
        {
          "in": "HELLO W____\n===\nhello world",
          "param": "",
          "out": "hello world",
          "desc": "匹配HELLO WORLD中四个未知字符。",
          "run": {
            "dir": "run",
            "params": {},
            "fields": {
              "pattern": "HELLO W____",
              "phrases": "hello world"
            },
            "match": "contains"
          }
        }
      ]
    },
    "en": {
      "what": "Filters a supplied phrase list by known character positions. It bundles no television or game-answer database and does not generate natural phrases from a word dictionary.",
      "principle": "Each `_`, `.` or `?` matches one character; whitespace matches whitespace runs and other punctuation is literal, ignoring case. Plugin adaptation also treats query hyphens as blanks. Wrong-letter exclusion and reveal-all-occurrences rules are absent.",
      "usage": "Pattern and candidate phrases are peer inputs, serialized with `===` in legacy calls. A phrase list is required. Current joined fields still have a multiline-normalization limitation awaiting slot migration.\n\n```text\nHELLO W____\n===\nhello world\n```",
      "tips": [
        "Word-shaped clickable blanks and a separate phrase list are the suitable controls. This is syntax rather than a mathematical derivation, so code examples are used.",
        "Sources and interface comparison: [solveur-roue-de-la-fortune](https://www.dcode.fr/solveur-roue-de-la-fortune)、[solveur-what-the-phrase](https://www.dcode.fr/solveur-what-the-phrase)"
      ],
      "formulas": [],
      "aka": [
        "phrase pattern filter",
        "Wheel of Fortune helper",
        "What’s the Phrase helper",
        "multiword hangman",
        "Roue de la Fortune",
        "短语模式过滤",
        "多词猜谜",
        "短语库筛选",
        "已知字母短语",
        "轮盘猜词辅助"
      ],
      "examples": [
        {
          "in": "HELLO W____\n===\nhello world",
          "param": "",
          "out": "hello world",
          "desc": "Four unknowns after W match orld; retained single phrase fixture.",
          "run": {
            "dir": "run",
            "params": {},
            "fields": {
              "pattern": "HELLO W____",
              "phrases": "hello world"
            },
            "match": "contains"
          }
        }
      ]
    }
  },
  "d3-wordsearch": {
    "zh": {
      "what": "在字母或数字网格中沿八个直线方向找指定词，与可拐弯的Boggle不同。每个目标只返回搜索顺序遇到的第一个位置。",
      "principle": "逐起点、逐方向比较目标字符并检查边界，找到后输出从1开始的行列起止坐标与箭头。原站还可自动猜词、统计使用次数和剩余字母，本地只找用户列出的目标。",
      "usage": "逐行等宽网格，行列至少2且总格数≤400；实际不是严格每边20。`===`后每行一个目标词，长度至少2；目标中的非字母数字会过滤。\n\n```text\nCAT\nDOG\n===\ncat\ndog\ncd\n```",
      "tips": [
        "网格和目标词表是同等级数据，适合棋盘＋待找清单，结果路径可高亮。本批未新增棋盘、不做OCR或图像识别。",
        "来源与接口差异：[solveur-mots-meles](https://www.dcode.fr/solveur-mots-meles)"
      ],
      "formulas": [
        {
          "tex": "p_k=p_0+k\\,d,\\quad d\\in\\{-1,0,1\\}^2\\setminus\\{(0,0)\\}",
          "caption": "本入口实际使用的约束或构造关系。"
        }
      ],
      "aka": [
        "word search grid",
        "Mots mêlés",
        "Nombres mêlés",
        "straight-line word finder",
        "eight-direction search",
        "找词网格",
        "隐藏单词",
        "直线找词",
        "字母矩阵定位",
        "词语起止坐标"
      ],
      "examples": [
        {
          "in": "CAT\nDOG\n===\ncat\ndog\ncd",
          "param": "",
          "out": "CAT: (1,1) → (1,3) →",
          "desc": "第一行CAT的方向为向右，坐标从1开始。",
          "run": {
            "dir": "run",
            "params": {},
            "match": "contains"
          }
        }
      ]
    },
    "en": {
      "what": "Finds specified words along eight straight directions in a letter or digit grid. Unlike Boggle, paths never turn. Only the first occurrence found for each target is returned.",
      "principle": "Each start and direction is checked character by character with board bounds. Reports use one-based start/end coordinates and an arrow. Automatic dictionary searching, usage heatmaps and leftover-letter extraction are absent.",
      "usage": "Use equal-width rows with at least two rows and columns, at most 400 cells; the code does not separately cap each side at twenty. Put target words after `===`; targets shorter than two or filtered non-alphanumerics do not produce normal searches.\n\n```text\nCAT\nDOG\n===\ncat\ndog\ncd\n```",
      "tips": [
        "Grid and target list are peer data. A board with highlighted straight paths is appropriate but remains pending; no OCR is included.",
        "Sources and interface comparison: [solveur-mots-meles](https://www.dcode.fr/solveur-mots-meles)"
      ],
      "formulas": [
        {
          "tex": "p_k=p_0+k\\,d,\\quad d\\in\\{-1,0,1\\}^2\\setminus\\{(0,0)\\}",
          "caption": "Constraint or construction used by this entry."
        }
      ],
      "aka": [
        "word search grid",
        "Mots mêlés",
        "Nombres mêlés",
        "straight-line word finder",
        "eight-direction search",
        "找词网格",
        "隐藏单词",
        "直线找词",
        "字母矩阵定位",
        "词语起止坐标"
      ],
      "examples": [
        {
          "in": "CAT\nDOG\n===\ncat\ndog\ncd",
          "param": "",
          "out": "CAT: (1,1) → (1,3) →",
          "desc": "First row spells CAT left-to-right; other targets independently bounded.",
          "run": {
            "dir": "run",
            "params": {},
            "match": "contains"
          }
        }
      ]
    }
  },
  "d3-anagram-gen": {
    "zh": {
      "what": "生成2..8字母的全部不同排列；没有词表时也会输出无意义字符串。提供词表才只保留其中存在的词，不能称为自然语言短语生成。",
      "principle": "枚举字母位置排列、用集合去重并排序；重复字母减少不同结果数，但实现仍按位置枚举，最多 $8! = 40320$ 条分支终点。",
      "usage": "第一行字母，非字母会过滤；可在`===`后提供词表。无参数。示例aab恰有aab、aba、baa三种。\n\n```text\naab\n```",
      "tips": [
        "原站支持多词短语、包含/排除和词长条件，本地不支持。字母串与可选词表是独立数据，应分别编辑。",
        "来源与接口差异：[generateur-anagrammes](https://www.dcode.fr/generateur-anagrammes)"
      ],
      "formulas": [
        {
          "tex": "N=\\frac{n!}{\\prod_c n_c!}",
          "caption": "本入口实际使用的约束或构造关系。"
        }
      ],
      "aka": [
        "anagram permutations",
        "distinct letter permutations",
        "anagram generator",
        "Générateur d’anagrammes",
        "multiset permutations",
        "字母全排列",
        "去重变位词",
        "字母重排生成",
        "重复字母排列",
        "词表限定排列"
      ],
      "examples": [
        {
          "in": "aab",
          "param": "",
          "out": "aab\naba\nbaa",
          "desc": "重复A按多重集去重，或再按给定词表过滤。",
          "run": {
            "dir": "run",
            "params": {},
            "match": "contains"
          }
        },
        {
          "in": "aab\n===\naba\ndog",
          "param": "",
          "out": "变位词 1 个：\naba",
          "desc": "重复A按多重集去重，或再按给定词表过滤。",
          "run": {
            "dir": "run",
            "params": {},
            "match": "contains"
          }
        }
      ]
    },
    "en": {
      "what": "Generates distinct permutations of 2..8 letters. Without a dictionary it also returns meaningless strings; an optional list filters results to supplied words. This is not natural multi-word phrase generation.",
      "principle": "Position permutations are enumerated, deduplicated in a set and sorted. Repeated letters reduce distinct outputs, although enumeration still visits up to $8! = 40320$ leaves.",
      "usage": "First line is the letter string; nonletters are filtered. A dictionary may follow `===`. There are no configuration parameters. aab has exactly aab, aba and baa.\n\n```text\naab\n```",
      "tips": [
        "Source phrase, inclusion/exclusion and word-length constraints are absent. Letters and an optional dictionary are separate data objects.",
        "Sources and interface comparison: [generateur-anagrammes](https://www.dcode.fr/generateur-anagrammes)"
      ],
      "formulas": [
        {
          "tex": "N=\\frac{n!}{\\prod_c n_c!}",
          "caption": "Constraint or construction used by this entry."
        }
      ],
      "aka": [
        "anagram permutations",
        "distinct letter permutations",
        "anagram generator",
        "Générateur d’anagrammes",
        "multiset permutations",
        "字母全排列",
        "去重变位词",
        "字母重排生成",
        "重复字母排列",
        "词表限定排列"
      ],
      "examples": [
        {
          "in": "aab",
          "param": "",
          "out": "aab\naba\nbaa",
          "desc": "3!/2!=3 distinct permutations.",
          "run": {
            "dir": "run",
            "params": {},
            "match": "contains"
          }
        },
        {
          "in": "aab\n===\naba\ndog",
          "param": "",
          "out": "变位词 1 个：\naba",
          "desc": "Only aba occurs in supplied filter list.",
          "run": {
            "dir": "run",
            "params": {},
            "match": "contains"
          }
        }
      ]
    }
  },
  "d3-palindrome-gen": {
    "zh": {
      "what": "把输入与倒序副本拼接，确定性构造偶长回文。字符模式按Unicode码点倒序，词模式按空白分词后反转词序。",
      "principle": "char生成`s+reverse(s)`；word输出原词列表再接反向列表。词序回文并不保证逐字符也是回文；首尾空白被trim，词模式内部空白统一为一个空格。",
      "usage": "非空文本，`mode=char/word`默认char。abc→abccba；one two→one two two one。\n\n```text\nabc\n```",
      "tips": [
        "原站尝试用词典切出有意义句子，本地只机械镜像，没有语法或语义生成。组合字符不是完整字素分段，带重音组合符的视觉回文需自行核。",
        "来源与接口差异：[generateur-palindromes](https://www.dcode.fr/generateur-palindromes)"
      ],
      "formulas": [
        {
          "tex": "P=s\\,\\operatorname{reverse}(s)",
          "caption": "本入口实际使用的约束或构造关系。"
        }
      ],
      "aka": [
        "palindrome mirror",
        "character palindrome",
        "word palindrome",
        "symmetric concatenation",
        "Générateur de palindromes",
        "回文构造",
        "字符镜像回文",
        "词序回文",
        "首尾对称串",
        "反向拼接"
      ],
      "examples": [
        {
          "in": "abc",
          "param": "mode=char",
          "out": "abccba",
          "desc": "按字符或按词序镜像，两个方向定义不同。",
          "run": {
            "dir": "run",
            "params": {
              "mode": "char"
            },
            "match": "exact"
          }
        },
        {
          "in": "one two",
          "param": "mode=word",
          "out": "one two two one",
          "desc": "按字符或按词序镜像，两个方向定义不同。",
          "run": {
            "dir": "run",
            "params": {
              "mode": "word"
            },
            "match": "exact"
          }
        }
      ]
    },
    "en": {
      "what": "Constructs an even-length palindrome by concatenating input with its reverse. Character mode reverses Unicode code points; word mode reverses whitespace-separated tokens.",
      "principle": "Char uses `s+reverse(s)`. Word appends the reversed token list, producing a token palindrome that need not be a character palindrome. Outer whitespace is trimmed and word-mode separators become single spaces.",
      "usage": "Use nonempty text with `mode=char/word`, default char. abc becomes abccba; one two becomes one two two one.\n\n```text\nabc\n```",
      "tips": [
        "The source helps form meaningful dictionary phrases; this entry is mechanical mirroring. Combining characters are not grapheme clusters, so visual palindromes need separate checking.",
        "Sources and interface comparison: [generateur-palindromes](https://www.dcode.fr/generateur-palindromes)"
      ],
      "formulas": [
        {
          "tex": "P=s\\,\\operatorname{reverse}(s)",
          "caption": "Constraint or construction used by this entry."
        }
      ],
      "aka": [
        "palindrome mirror",
        "character palindrome",
        "word palindrome",
        "symmetric concatenation",
        "Générateur de palindromes",
        "回文构造",
        "字符镜像回文",
        "词序回文",
        "首尾对称串",
        "反向拼接"
      ],
      "examples": [
        {
          "in": "abc",
          "param": "mode=char",
          "out": "abccba",
          "desc": "s+reverse(s).",
          "run": {
            "dir": "run",
            "params": {
              "mode": "char"
            },
            "match": "exact"
          }
        },
        {
          "in": "one two",
          "param": "mode=word",
          "out": "one two two one",
          "desc": "Word list followed by reversed list.",
          "run": {
            "dir": "run",
            "params": {
              "mode": "word"
            },
            "match": "exact"
          }
        }
      ]
    }
  },
  "d3-card": {
    "zh": {
      "what": "查询法式52张牌的点面、花色、传统人物名及本地缩写，或列出全表。不含大小王。人物名是法式传统画面的约定，不是所有国家和牌厂通用身份。",
      "principle": "支持V♥、Dame de Pique、Queen of Hearts或Lahire等人物查询。输出缩写采用P/C/K/T四花色字母，这一选择避免Coeur/Carreau同首字母，但不等于原站所有模糊缩写；输出的数字把A记14，只是本地排序值，不代表所有游戏点数。",
      "usage": "当前页面只展示静态52张对照表和科普，没有输入框或执行按钮。以下查询格式只记录兼容函数API：`mode=lookup`默认，空输入也列52张；`mode=list`列全表。VP/DC等输出缩写不能直接再当牌名解析。\n\n```text\nQueen of Hearts\n```",
      "tips": [
        "原站指出桥牌honors包括10、J、Q、K、A，不等同于三种人物牌，本地文案已去掉错误等号。牌名是符号命名表，没有需推导的公式；更合适的输入是牌面选择器或名称搜索，目前仍为文本。",
        "来源与接口差异：[cartes-a-jouer](https://www.dcode.fr/cartes-a-jouer)"
      ],
      "formulas": [],
      "aka": [
        "French playing cards",
        "Cartes à jouer",
        "card figure names",
        "French card abbreviations",
        "52-card reference",
        "法式扑克牌",
        "扑克牌人物名",
        "扑克牌花色",
        "法英牌名",
        "扑克牌缩写查询"
      ],
      "examples": [
        {
          "in": "Queen of Hearts",
          "param": "mode=lookup",
          "out": "Queen of Hearts",
          "desc": "核法英牌名与52张列表，牌值不当作通用游戏得分。",
          "run": {
            "dir": "run",
            "params": {
              "mode": "lookup"
            },
            "match": "contains"
          }
        },
        {
          "in": "",
          "param": "mode=list",
          "out": "法式 52 张牌",
          "desc": "核法英牌名与52张列表，牌值不当作通用游戏得分。",
          "run": {
            "dir": "run",
            "params": {
              "mode": "list"
            },
            "match": "contains"
          }
        }
      ]
    },
    "en": {
      "what": "Looks up ranks, suits, traditional French court-figure names and local abbreviations, or lists a 52-card deck without jokers. Figure identities are French-pattern conventions, not universal across countries and manufacturers.",
      "principle": "Accepted inputs include V♥, Dame de Pique, Queen of Hearts and Lahire. Output suit initials use P/C/K/T, a local distinction between Coeur and Carreau. Ace is reported as 14 for local ordering, not a universal game score.",
      "usage": "This page is a static 52-card reference with documentation and no input or Run control. Query syntax below documents the retained function API: `mode=lookup` is default, empty input lists the deck, and list mode ignores the query. VP/DC output abbreviations are not accepted lookup syntax.\n\n```text\nQueen of Hearts\n```",
      "tips": [
        "Bridge honors include ten, jack, queen, king and ace, so they are not synonymous with court cards; that misleading label was corrected. This naming reference needs no mathematical formula. A card selector is planned, not yet implemented.",
        "Sources and interface comparison: [cartes-a-jouer](https://www.dcode.fr/cartes-a-jouer)"
      ],
      "formulas": [],
      "aka": [
        "French playing cards",
        "Cartes à jouer",
        "card figure names",
        "French card abbreviations",
        "52-card reference",
        "法式扑克牌",
        "扑克牌人物名",
        "扑克牌花色",
        "法英牌名",
        "扑克牌缩写查询"
      ],
      "examples": [
        {
          "in": "Queen of Hearts",
          "param": "mode=lookup",
          "out": "Queen of Hearts",
          "desc": "Standard English card naming, French figure Judith.",
          "run": {
            "dir": "run",
            "params": {
              "mode": "lookup"
            },
            "match": "contains"
          }
        },
        {
          "in": "",
          "param": "mode=list",
          "out": "法式 52 张牌",
          "desc": "13 ranks×4 suits; not including jokers.",
          "run": {
            "dir": "run",
            "params": {
              "mode": "list"
            },
            "match": "contains"
          }
        }
      ]
    }
  },
  "d3-mastermind": {
    "zh": {
      "what": "根据猜测的黑白反馈枚举颜色代码：黑为颜色和位置都对，白为颜色对但位置错。重复颜色按剩余次数匹配，不重复计数。",
      "principle": "枚举所给字母表的全部长度L字符串，保留所有历史反馈一致项。它不运行Knuth最优下一猜策略，因此不承诺五步解题；原站可禁颜色重复及允许未知反馈，本地没有这些变体。",
      "usage": "首行`长度 颜色字母表`，L=1..6，字母表2..8个不同英文字母；随后`猜测:黑,白`。全部空间≤1000000，输出≤5000。未知颜色或反馈总数超过L现在明确拒绝。\n\n```text\n2 RG\nRG:2,0\n```",
      "tips": [
        "颜色字母表/长度是规则，历史为重复行数据，建议颜色可点击记录表。当前文本仍需按格式输入；秘密代码不是求解输入。",
        "来源与接口差异：[solveur-mastermind](https://www.dcode.fr/solveur-mastermind)"
      ],
      "formulas": [
        {
          "tex": "B=\\sum_i[c_i=g_i],\\quad W=\\sum_a\\min(n_c(a),n_g(a))-B",
          "caption": "本入口实际使用的约束或构造关系。"
        }
      ],
      "aka": [
        "Mastermind",
        "Mastermind solver",
        "black white feedback",
        "color-code candidate filter",
        "codebreaker puzzle",
        "猜颜色",
        "黑白反馈",
        "颜色密码候选",
        "Mastermind枚举",
        "重复颜色计数"
      ],
      "examples": [
        {
          "in": "2 RG\nRG:2,0",
          "param": "",
          "out": "一致候选 1 个：\nRG",
          "desc": "两个位置全中，唯一代码为RG。",
          "run": {
            "dir": "run",
            "params": {},
            "match": "contains"
          }
        }
      ]
    },
    "en": {
      "what": "Enumerates color codes consistent with black/white feedback: black matches color and position, white matches a remaining color elsewhere. Multiplicity is consumed exactly once.",
      "principle": "All length-L strings over the supplied alphabet are filtered against every turn. No Knuth next-guess optimization or five-guess guarantee is implemented. No-repeat and unknown-feedback variants are absent.",
      "usage": "First line: `length alphabet`, length 1..6 and 2..8 distinct ASCII letters. Then use `guess:black,white`. Search space is at most 1 million and outputs at most 5000. Unknown colors and excessive feedback counts are rejected.\n\n```text\n2 RG\nRG:2,0\n```",
      "tips": [
        "Alphabet and width are rules; turn history is repeated data. A clickable color-history editor is appropriate but pending. The hidden secret is not a solver input.",
        "Sources and interface comparison: [solveur-mastermind](https://www.dcode.fr/solveur-mastermind)"
      ],
      "formulas": [
        {
          "tex": "B=\\sum_i[c_i=g_i],\\quad W=\\sum_a\\min(n_c(a),n_g(a))-B",
          "caption": "Constraint or construction used by this entry."
        }
      ],
      "aka": [
        "Mastermind",
        "Mastermind solver",
        "black white feedback",
        "color-code candidate filter",
        "codebreaker puzzle",
        "猜颜色",
        "黑白反馈",
        "颜色密码候选",
        "Mastermind枚举",
        "重复颜色计数"
      ],
      "examples": [
        {
          "in": "2 RG\nRG:2,0",
          "param": "",
          "out": "一致候选 1 个：\nRG",
          "desc": "Two exact positions uniquely fix RG.",
          "run": {
            "dir": "run",
            "params": {},
            "match": "contains"
          }
        }
      ]
    }
  },
  "d3-chess": {
    "zh": {
      "what": "只解析国际象棋记谱：FEN六字段局面、UCI起止坐标、SAN棋子/目标/吃子/升变标记。它不是棋规引擎，不验证走法合法、将军真假、王的数量或整盘棋谱演进。",
      "principle": "从白方看，文件a..h从左至右、横线1..8从下至上。FEN大写白棋、小写黑棋，KQ为白方易位权、kq为黑方；原站SAN/FEN部分文字有行列/颜色笔误，不能照抄。",
      "usage": "`mode=fen/uci/san`默认fen。FEN读首行且必须六字段，半回合非负、回合从1开始；UCI用e2e4或e7e8q；SAN用Nf3、exd5、O-O等，使用国际字母。\n\n```text\n8/8/8/8/8/8/8/8 w - - 0 1\n```",
      "tips": [
        "不支持带回合编号的整段PGN、注释、0-0写法或本地化棋子字母。FEN提示已改为“语法有效”，空棋盘可通过语法不等于合法局面。记谱语法用代码块最清楚，无需塞公式；未来棋盘只是编辑器，不应冒充落子校验。",
        "来源与接口差异：[notation-san-echecs](https://www.dcode.fr/notation-san-echecs)、[notation-echecs-uci](https://www.dcode.fr/notation-echecs-uci)、[notation-echecs-fen](https://www.dcode.fr/notation-echecs-fen)"
      ],
      "formulas": [],
      "aka": [
        "FEN",
        "Forsyth Edwards Notation",
        "UCI move notation",
        "Standard Algebraic Notation",
        "SAN parser",
        "国际象棋记谱",
        "FEN解析",
        "UCI坐标",
        "SAN记号",
        "象棋局面文本"
      ],
      "examples": [
        {
          "in": "8/8/8/8/8/8/8/8 w - - 0 1",
          "param": "mode=fen",
          "out": "未核局面合法性",
          "desc": "只核记谱字段，不把语法通过当合法落子证明。",
          "run": {
            "dir": "run",
            "params": {
              "mode": "fen"
            },
            "match": "contains"
          }
        },
        {
          "in": "e2e4 e7e8q",
          "param": "mode=uci",
          "out": "2. e7 → e8 升变=Q",
          "desc": "只核记谱字段，不把语法通过当合法落子证明。",
          "run": {
            "dir": "run",
            "params": {
              "mode": "uci"
            },
            "match": "contains"
          }
        },
        {
          "in": "Nf3 O-O",
          "param": "mode=san",
          "out": "O-O：王翼易位",
          "desc": "只核记谱字段，不把语法通过当合法落子证明。",
          "run": {
            "dir": "run",
            "params": {
              "mode": "san"
            },
            "match": "contains"
          }
        }
      ]
    },
    "en": {
      "what": "Parses FEN positions, UCI source/destination moves and SAN piece/capture/promotion markers. It is not a chess engine and does not validate legal moves, checks, king counts or game progression.",
      "principle": "From White’s view, files a..h run left to right and ranks 1..8 bottom to top. FEN uppercase pieces are White and lowercase Black; KQ are White castling rights, kq Black. Source-page coordinate/color typos are not repeated.",
      "usage": "`mode` is fen/uci/san, default fen. FEN reads the first line and requires six fields, nonnegative halfmove count and fullmove number starting at one. UCI uses e2e4 or e7e8q; SAN accepts international tokens such as Nf3, exd5 and O-O.\n\n```text\n8/8/8/8/8/8/8/8 w - - 0 1\n```",
      "tips": [
        "Full numbered PGN, annotations, zero-based 0-0 spelling and localized piece letters are unsupported. FEN output now says syntax-valid: a kingless empty board is not a legal position. Notation is explained with code, not artificial formulas.",
        "Sources and interface comparison: [notation-san-echecs](https://www.dcode.fr/notation-san-echecs)、[notation-echecs-uci](https://www.dcode.fr/notation-echecs-uci)、[notation-echecs-fen](https://www.dcode.fr/notation-echecs-fen)"
      ],
      "formulas": [],
      "aka": [
        "FEN",
        "Forsyth Edwards Notation",
        "UCI move notation",
        "Standard Algebraic Notation",
        "SAN parser",
        "国际象棋记谱",
        "FEN解析",
        "UCI坐标",
        "SAN记号",
        "象棋局面文本"
      ],
      "examples": [
        {
          "in": "8/8/8/8/8/8/8/8 w - - 0 1",
          "param": "mode=fen",
          "out": "未核局面合法性",
          "desc": "Syntactically valid field structure; not legal kingless chess position.",
          "run": {
            "dir": "run",
            "params": {
              "mode": "fen"
            },
            "match": "contains"
          }
        },
        {
          "in": "e2e4 e7e8q",
          "param": "mode=uci",
          "out": "2. e7 → e8 升变=Q",
          "desc": "UCI syntax source-destination-promotion.",
          "run": {
            "dir": "run",
            "params": {
              "mode": "uci"
            },
            "match": "contains"
          }
        },
        {
          "in": "Nf3 O-O",
          "param": "mode=san",
          "out": "O-O：王翼易位",
          "desc": "SAN tokens, no board legality inference.",
          "run": {
            "dir": "run",
            "params": {
              "mode": "san"
            },
            "match": "contains"
          }
        }
      ]
    }
  }
};
