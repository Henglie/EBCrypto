export default {
  "scoutStick": {
    "what": "童子军木棍码（Code Chinois，也称 Samurai）用相交横竖笔画表示字母。本工具的竖线、横线字符串是为了键入而采用的替代表示，不等同于原始图片形式。",
    "principle": "经典规则：A、E、I、O、U、Y 分别用 1–6 条横线表示；再用竖线数记录该元音之后的辅音位置，例如 C 为 1 横 2 竖，L 为 3 横 3 竖。Samurai 变体交换横竖的职责。\n\n网页图符和文本 token 是两个载体。`|||-` 是本工具表示 D 的可键入写法，原图是三根竖笔穿过一根横笔；不能把两者的外观混为一谈。选择 `vh` 或 `hv` 仅改变文本笔画顺序。\n\n配图使用 dCode 原始位图，保留原样和出处；原站 Samurai 图有不同书写字形，不能用旋转自绘字形冒充。",
    "usage": "编码：输入字母文本，选择变体（classic/samurai）与书写顺序（vh/hv），输出由 `|`、`-`、空格、`/` 组成的木棍串。\n\n解码：粘贴木棍串，选对同样的变体和顺序；每个用空格分开的 token 是一个字母，`/` 是原文空格。字母之间必须有空格，否则连在一起的 `|||-` 会被当成一个字形。\n\n排错：报「元音序号越界」通常是变体选反了；报「字形顺序」通常是 vh/hv 选反了；报「A 后只有 3 个辅音」说明竖线数超过了该元音后实际存在的辅音数（例如 A 后不可能有第 4 个辅音）。",
    "examples": [
      {
        "in": "DCODE",
        "param": "classic, order=vh",
        "out": "|||- ||- ---- |||- --",
        "desc": "dCode 经典示例 D C O D E；默认 vh，竖线在前",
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
        "desc": "同一段文字改用横线在前的 hv，语义完全相同",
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
        "desc": "Samurai 变体把横/竖角色对调",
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
        "desc": "边界：M=3 横 4 竖、N=3 横 5 竖，两者都属 I 组",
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
        "desc": "Y=6 横 0 竖、Z=6 横 1 竖；原文空格写成 /",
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
        "desc": "非字母透传、空格为 /；解码统一大写",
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
        "desc": "反向核对：3 横 5 竖解回 N，不是「O 后第 1 个辅音」",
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
        "caption": "经典写法：h 是横笔数，c 是前一个元音 v 之后的辅音位置；元音本身 c=0。"
      }
    ],
    "tips": [
      "字母之间以空格分隔，原文空格在文本 token 中为 `/`。",
      "M/N 属于 I 组：3 横配 4/5 竖；Y 为第六元音。",
      "原站有可点击图片输入、图片输出与两种文字输出；本工具文本兼容层没有识别任意上传手写图的能力。",
      "来源：[dCode 原站规则与原图](https://www.dcode.fr/code-chinois)，原图署名 dCode.fr，按页面声明 CC-BY 使用。"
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
      "童子军中国码"
    ]
  },
  "pigpen": {
    "what": "猪圈密码（Pigpen，又称共济会密码）用井字格和 X 形格的局部轮廓，加上点记号来替换字母。",
    "principle": "经典图形字母表由两张井字格和两组 X 形格组成，点记号区分对应格形，共 $9+9+4+4=26$ 个图符。兼容文本 `1A…1I`、`2A…2I`、`3A…3H` 固定指向原图槽位，不是几何名称。不同排列把字母分配到这些槽位；默认 `variant=0` 保留原调用。\n\n以下为 dCode 公布的九种“槽位→字母”排列。短横线表示该槽没有字母：\n```text\n0  ABCDEFGHIJKLMNOPQRSTUVWXYZ\n1  ABCDEFGHIJKLMNOPQRSTVUWXZY\n2  ABCDEFGHINOPQRSTUVJKLMWXYZ\n3  NOPQRSTUVWXYZABCDEFGHIJKLM\n4  IJKLMNOPQRSTUVWXYZABCDEFGH\n5  ACEGIKMOQBDFHJLNPRSUWYTVXZ\n6  ACEGIKMOQBDFHJLNPRSUYWTVZX\n7  ABCDEFGHILMNOPRSTV--------\n8  BDFHJLNPRACEGIKMOQT-V-S-U-\n```",
    "usage": "选择排列后点击原图输入密文，也可手工填写 `1A 1B 1C` 等槽位编号。切换排列时保留密文，只改变解出的字母；编码方向填写字母。排列 7、8 分别只定义 18、22 个字母；未定义字母和未分配槽位会明确报错。\n\n分段滑块对应 `variant=0…8`，草稿保留所选值。未识别 token 保留旧版原样回传规则，空白没有独立的图符 token。",
    "examples": [
      {
        "in": "ABC",
        "out": "1A 1B 1C",
        "desc": "经典默认表：固定图符槽位。",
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
        "desc": "排列 3：同样字母使用另一组原图。",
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
        "desc": "La Buse 排列：解码同样三个图符槽位。",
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
        "caption": "经典图形字母表的格位总数；不同于旧文本编号的三段分组。"
      }
    ],
    "tips": [
      "来源：[dCode 猪圈原图、字母表与九种排列](https://www.dcode.fr/pigpen-cipher)。",
      "原站将排列 7、8 分别归于 Agrippa 与 La Buse；这种命名不能证明整个猪圈体系的作者或确定发明年份。",
      "原站将排列 5 与 Sandi Kotak 联系起来。这里收录的是不同字母排列，不是九套经安全认证的加密方案。",
      "公开固定替换表不提供现代保密安全，换排列不能消除单表替换的分析弱点。"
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
    "what": "跳舞小人来自柯南·道尔的《跳舞的小人》：每个字母对应不同姿态的小人，原故事中的旗标表示词尾。",
    "principle": "这是图形单表替换。故事中只出现 18 个字母；F/J/K/Q/U/W/X/Z 的符号是后来的补全，P/V 在原作中也几乎同形。dCode 明确说明其页面采用网络常见补全版，来源不详。\n\n本工具保存兼容文本 `ELSIE*`，星号表示词尾；字母文本只是图符身份，不是原作的密码外观。现在的原图键盘包含带旗和不带旗的 dCode 图片，按该身份序列回填旧文本。`story` 档只限制为那 18 个字母，不能把网络补全版图片称为原作插画。",
    "usage": "选择字母范围后点击原图。不带旗小人继续当前词，带旗小人结束当前词；原 token 中词末附 `*`。当前还不支持原站“每个小人都带旗但保留空格”的独立档位。",
    "examples": [
      {
        "in": "AM HERE",
        "out": "AM* HERE*",
        "desc": "文本 token 仅记录图符身份和词尾旗标。",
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
        "tex": "\\text{token}(w) = w_1 w_2 \\cdots w_n{*}\\;(\\text{flag 档，} w_n\\text{ 为词尾字母})",
        "caption": "文本 token 形式：词尾字母缀旗标 *，词间以空格分隔"
      }
    ],
    "tips": [
      "[dCode 原站图表与旗标说明](https://www.dcode.fr/dancing-men-cipher)。",
      "补全字母和原作已出现字母必须分开说明，不能给缺失的原作字形编造出处。",
      "图符选择与文本序列转换在界面适配层完成，算法仍可离线独立调用。"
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
    "what": "双旗旗语（Flag Semaphore）以两臂的角度传递字母，并有数字/字母切换、间隔和纠错等控制信号。",
    "principle": "原站图表按接收者正面观察展示旗姿；发送者视角会左右反转，需要明确观察方向。双旗旗语与国际信号旗的彩色旗面编码不是同一套方法。\n\n本工具旧方向词表与标准旗姿存在差异，例如有些几何方向对只交换顺序却被分配不同字母，不能把 `Down+UpRight` 等旧 token 当作权威姿态教程。原图键盘按原站字母身份接到旧 token，仅作为兼容适配；标准方向词表纠正与旧数据迁移需单独完成。",
    "usage": "点击正面视角原图选择 A–Z，得到现有算法可消费的旧 token。当前算法只保留 A–Z，不支持数字模式、控制信号或背面视角；这些原站控件不能静默冒充已经支持。",
    "examples": [
      {
        "in": "ABC",
        "out": "Down+UpRight Down+Right Down+DownRight",
        "desc": "现有旧 token 兼容示例，不代表标准旗姿。",
        "run": {
          "dir": "encode",
          "params": {}
        }
      }
    ],
    "formulas": [],
    "tips": [
      "来源：[dCode Semaphore 原图与正反视角说明](https://www.dcode.fr/semaphore-flag)。",
      "请以原图识别姿态；历史文本方向词仍需修正，原图适配不代表标准文本表已通过。",
      "数字 1–0 需要数字信号与字母信号切换，当前 A–Z 算子尚未提供该状态机。"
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
