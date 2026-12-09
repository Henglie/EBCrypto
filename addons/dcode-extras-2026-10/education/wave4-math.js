// Official dCode cat-math education pack (141 operations, ZH + EN)
export default {
  "math-kaprekar": {
    "zh": {
      "what": "Kaprekar 例行程序（Kaprekar's routine）对 3 位或 4 位正整数反复执行「各位数字降序排列所成最大数减去升序排列所成最小数」的变换。只要各位数字不完全相同，3 位数必在至多 6 步内收敛到不动点 `495`，4 位数必在至多 7 步内收敛到 Kaprekar 常数 `6174`（OEIS A099009）。",
      "principle": "实现先用 `big()` 解析整数 `n`（优先读参数 `p.n`，回退主输入 `t`），校验其十进制表示长度为 3 位或 4 位且 `new Set(digits).size > 1`（排除 `111`、`2222` 等零差不动点）。每步将当前值左补零至定长 $d \\in \\{3,4\\}$，分别按升序和降序排列数字转成 `BigInt` 作差 $K(x) = x_{\\downarrow} - x_{\\uparrow}$。迭代以目标值 $495$ 或 $6174$ 为终止条件，设置安全步数上限 `6 * d`（即 18 或 24 步），输出总步数与完整收敛轨迹。",
      "usage": "填入参数 `n` 或直接在主输入框输入 3 位或 4 位正整数（不能各位完全相同）。\n\n```text\n输入: 3524\n输出: 3524 → 6174 共 3 步\n      3524 → 3087 → 8352 → 6174\n```",
      "formulas": [
        {
          "tex": "K_d(x) = \\operatorname{sort}_{\\downarrow}(x) - \\operatorname{sort}_{\\uparrow}(x), \\quad d \\in \\{3,4\\}",
          "caption": "d 位 Kaprekar 差值映射"
        },
        {
          "tex": "K_3(495) = 954 - 459 = 495, \\quad K_4(6174) = 7641 - 1467 = 6174",
          "caption": "3 位与 4 位 Kaprekar 常数不动点"
        }
      ],
      "tips": [
        "中间结果若不足 3 位或 4 位（例如 `1000` 得到 `0999`），排序前会自动用前导 `0` 补齐位数。",
        "各位数字完全相同的数（如 `1111`）会在第一步变为 `0`，因此代码显式拒绝该类输入。"
      ],
      "examples": [
        {
          "in": "3524",
          "param": "",
          "out": "3524 → 6174 共 3 步\n3524 → 3087 → 8352 → 6174",
          "desc": "4 位数经 3 步收敛到 6174",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "751",
          "param": "",
          "out": "751 → 495 共 2 步\n751 → 594 → 495",
          "desc": "3 位数收敛到 495",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Kaprekar 例行程序",
        "卡普雷卡尔常数",
        "6174 常数",
        "495 黑洞",
        "Kaprekar routine",
        "OEIS A099009",
        "数字黑洞迭代"
      ]
    },
    "en": {
      "what": "Kaprekar's routine repeatedly sorts the digits of a 3-digit or 4-digit positive integer in descending and ascending order and takes their difference. Provided the digits are not all identical, every 3-digit number reaches the fixed point `495` and every 4-digit number reaches Kaprekar's constant `6174` within at most 7 steps (OEIS A099009).",
      "principle": "The implementation parses integer `n` via `big()` from `p.n` or the main input, requiring 3 or 4 digits and at least two distinct digits (`new Set(digits).size > 1`). In each iteration, the current value is zero-padded to width $d \\in \\{3,4\\}$, sorted to form $x_{\\downarrow}$ and $x_{\\uparrow}$ as `BigInt`, and updated via $K(x) = x_{\\downarrow} - x_{\\uparrow}$ until hitting `495` or `6174` (with an internal guard of `6 * d` steps).",
      "usage": "Provide `n` in parameter `n` or the main input box as a 3- or 4-digit positive integer with at least two distinct digits.\n\n```text\nInput: 3524\nOutput: 3524 → 6174 共 3 步\n        3524 → 3087 → 8352 → 6174\n```",
      "formulas": [
        {
          "tex": "K_d(x) = \\operatorname{sort}_{\\downarrow}(x) - \\operatorname{sort}_{\\uparrow}(x), \\quad d \\in \\{3,4\\}",
          "caption": "Kaprekar digit-difference map for width d"
        },
        {
          "tex": "K_3(495) = 954 - 459 = 495, \\quad K_4(6174) = 7641 - 1467 = 6174",
          "caption": "Fixed points for 3-digit and 4-digit inputs"
        }
      ],
      "tips": [
        "Intermediate differences with fewer than d digits (such as `0999`) are left-padded with `0` before the next sort.",
        "Repdigits such as `1111` collapse to `0` and are explicitly rejected with an error."
      ],
      "examples": [
        {
          "in": "3524",
          "param": "",
          "out": "3524 → 6174 共 3 步\n3524 → 3087 → 8352 → 6174",
          "desc": "4-digit number reaching 6174 in 3 steps",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "751",
          "param": "",
          "out": "751 → 495 共 2 步\n751 → 594 → 495",
          "desc": "3-digit number converging to 495",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Kaprekar routine",
        "Kaprekar constant",
        "6174 problem",
        "495 fixed point",
        "Kaprekar iteration",
        "OEIS A099009",
        "digit sort difference"
      ]
    }
  },
  "math-armstrong": {
    "zh": {
      "what": "Armstrong 数（又称自恋数、水仙花数广义形式，OEIS A005188）是指一个 $L$ 位十进制非负整数，其各位数字的 $L$ 次幂之和恰好等于该数本身，例如 $153 = 1^3 + 5^3 + 3^3$。",
      "principle": "支持 `auto`、`check`、`list` 三种模式。单数判定模式使用 `BigInt` 精确计算 $\\sum_{i=1}^L d_i^L$ 并与原数比对，先按输出字符数 $L^2 + 8L + 50$ 与大数步数预算校验；区间列举模式解析 `a,b`（支持 `,`、`~`、`到` 分隔），要求端点不超过 `Number.MAX_SAFE_INTEGER`（$2^{53}-1$），逐数累加各数字 `k` 次幂，并受 `steps`（200M）与 `chars`（20M）物理预算保护。",
      "usage": "输入单个非负整数 `n` 做判定，或输入区间 `a,b` 列举区间内所有 Armstrong 数；`mode` 可选 `auto`（默认，自动识别单数或区间）、`check`（仅单数）、`list`（仅区间）。\n\n```text\n单数判定: 153 (mode=auto)\n区间列举: 100,10000 (mode=list)\n```",
      "formulas": [
        {
          "tex": "n = \\sum_{i=0}^{L-1} d_i^L, \\quad d_i \\in \\{0,1,\\dots,9\\}, \\quad L = \\lfloor \\log_{10} n \\rfloor + 1 \\; (n \\ge 1)",
          "caption": "L 位 Armstrong 数（自恋数）定义式"
        }
      ],
      "tips": [
        "十进制下最大的 Armstrong 数仅有 39 位（因为 $9^L \\cdot L < 10^{L-1}$ 在 $L \\ge 61$ 时恒成立），因此不存在无穷多个十进制自恋数。",
        "超大整数单数判定直接走 `BigInt`，不受 53 位精度限制；区间枚举受安全整数与预算约束。"
      ],
      "examples": [
        {
          "in": "153",
          "param": "mode=check",
          "out": "153 是 3 位 Armstrong 数（1^3 + 5^3 + 3^3 = 153）",
          "desc": "经典 3 位水仙花数判定",
          "run": {
            "dir": "run",
            "params": {
              "mode": "check"
            },
            "match": "exact"
          }
        },
        {
          "in": "100,1000",
          "param": "mode=list",
          "out": "[100,1000] 内 Armstrong 数（4 个）：153, 370, 371, 407",
          "desc": "枚举三位水仙花数",
          "run": {
            "dir": "run",
            "params": {
              "mode": "list"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Armstrong 数",
        "自恋数",
        "水仙花数",
        "超完全数字不变数",
        "Narcissistic number",
        "Pluperfect digital invariant",
        "OEIS A005188"
      ]
    },
    "en": {
      "what": "An Armstrong number (or narcissistic number / pluperfect digital invariant, OEIS A005188) is an $L$-digit non-negative base-10 integer equal to the sum of its digits each raised to the $L$-th power, such as $153 = 1^3 + 5^3 + 3^3$.",
      "principle": "Supports `auto`, `check`, and `list` modes. Single-number checking uses `BigInt` arithmetic to sum $d_i^L$ exactly, guarded by character ($L^2 + 8L + 50$) and `bigSteps` budgets. Range enumeration parses `a,b` up to `Number.MAX_SAFE_INTEGER` ($2^{53}-1$) and scans each integer with `steps` (200M) and `chars` (20M) budget guards.",
      "usage": "Enter a single non-negative integer `n` to test or an interval `a,b` to enumerate Armstrong numbers; set `mode` to `auto` (default), `check`, or `list`.\n\n```text\nSingle check: 153 (mode=check)\nRange list:   100,10000 (mode=list)\n```",
      "formulas": [
        {
          "tex": "n = \\sum_{i=0}^{L-1} d_i^L, \\quad d_i \\in \\{0,1,\\dots,9\\}, \\quad L = \\lfloor \\log_{10} n \\rfloor + 1 \\; (n \\ge 1)",
          "caption": "Definition of an L-digit base-10 Armstrong number"
        }
      ],
      "tips": [
        "Only 88 non-negative base-10 Armstrong numbers exist, the largest having 39 digits because $9^L \\cdot L < 10^{L-1}$ for all $L \\ge 61$.",
        "Single-number mode uses `BigInt` without 53-bit precision loss, while range listing requires safe integer bounds."
      ],
      "examples": [
        {
          "in": "153",
          "param": "mode=check",
          "out": "153 是 3 位 Armstrong 数（1^3 + 5^3 + 3^3 = 153）",
          "desc": "Verify 153 as a 3-digit Armstrong number",
          "run": {
            "dir": "run",
            "params": {
              "mode": "check"
            },
            "match": "exact"
          }
        },
        {
          "in": "100,1000",
          "param": "mode=list",
          "out": "[100,1000] 内 Armstrong 数（4 个）：153, 370, 371, 407",
          "desc": "List all 3-digit Armstrong numbers",
          "run": {
            "dir": "run",
            "params": {
              "mode": "list"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Armstrong number",
        "narcissistic number",
        "pluperfect digital invariant",
        "PPDI",
        "plus perfect number",
        "OEIS A005188",
        "digit power sum"
      ]
    }
  },
  "math-harshad": {
    "zh": {
      "what": "Harshad 数（又称 Niven 数，OEIS A005349）是指在给定进制（此处为十进制）下能被其各位数字之和整除的正整数，例如 $18 / (1 + 8) = 2$。",
      "principle": "单数判定模式读取任意长度十进制正整数 $n$（拒绝 $n=0$），用 `BigInt` 累加各位数字得到位和 $s(n)$，直接检验 `n % s === 0n` 并给出商 `n / s`，完全避开 IEEE 754 双精度整数溢出。区间列举模式解析 `a,b`（将起点截断到 $\\ge 1$，上限 $\\le 2^{53}-1$），逐个以 `BigInt` 判定并受 `steps` 与 `chars` 预算保护。",
      "usage": "输入正整数 `n` 判定是否为 Harshad 数，或输入区间 `a,b` 列举区间内的 Harshad 数；参数 `mode` 支持 `auto`（默认）、`check`、`list`。\n\n```text\n单数判定: 18\n大数校验: 18446744073709551617\n区间列举: 1,30 (mode=list)\n```",
      "formulas": [
        {
          "tex": "s(n) = \\sum_{i=0}^{k-1} d_i, \\quad s(n) \\mid n \\iff n \\bmod s(n) = 0 \\; (n \\in \\mathbb{Z}^+)",
          "caption": "十进制 Harshad（Niven）数整除条件"
        }
      ],
      "tips": [
        "对超过 $2^{53}$ 的大整数（如 64 位整数 $2^{64}+1$），JavaScript `Number` 会丢失末位精度而误判，本实现全程使用 `BigInt` 保证精确。",
        "1 到 10 的所有正整数都是 Harshad 数；11 是第一个非 Harshad 数（位和为 2）。"
      ],
      "examples": [
        {
          "in": "18",
          "param": "mode=check",
          "out": "18 是 Harshad 数（位和 9，18/9=2）",
          "desc": "18 可被位和 9 整除",
          "run": {
            "dir": "run",
            "params": {
              "mode": "check"
            },
            "match": "exact"
          }
        },
        {
          "in": "18446744073709551617",
          "param": "mode=check",
          "out": "18446744073709551617 不是 Harshad 数（位和 89，不整除）",
          "desc": "64 位以上大整数 BigInt 精确判定",
          "run": {
            "dir": "run",
            "params": {
              "mode": "check"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Harshad 数",
        "Niven 数",
        "尼文数",
        "哈沙德数",
        "Harshad number",
        "Niven number",
        "OEIS A005349"
      ]
    },
    "en": {
      "what": "A Harshad number (or Niven number, OEIS A005349) in base 10 is a positive integer divisible by the sum of its decimal digits, such as $18 / (1 + 8) = 2$.",
      "principle": "Single-number checking parses an arbitrarily large positive integer as `BigInt` (rejecting $0$), computes the digit sum $s(n)$ in `BigInt`, and tests `n % s === 0n` without IEEE 754 precision loss. Range listing parses `a,b` up to $2^{53}-1$, clamps the lower bound to $1$, and checks each value under `steps` and `chars` budget limits.",
      "usage": "Supply a positive integer `n` to test or an interval `a,b` to list Harshad numbers; `mode` selects `auto` (default), `check`, or `list`.\n\n```text\nSingle check: 18\nLarge BigInt: 18446744073709551617\nRange list:   1,30 (mode=list)\n```",
      "formulas": [
        {
          "tex": "s(n) = \\sum_{i=0}^{k-1} d_i, \\quad s(n) \\mid n \\iff n \\bmod s(n) = 0 \\; (n \\in \\mathbb{Z}^+)",
          "caption": "Divisibility criterion for base-10 Harshad (Niven) numbers"
        }
      ],
      "tips": [
        "Numbers above $2^{53}$ lose low-order digits in `Number`; `BigInt` avoids false positives such as $2^{64}+1$.",
        "All integers 1 through 10 are Harshad numbers; 11 (digit sum 2) is the smallest non-Harshad positive integer."
      ],
      "examples": [
        {
          "in": "18",
          "param": "mode=check",
          "out": "18 是 Harshad 数（位和 9，18/9=2）",
          "desc": "18 is divisible by its digit sum 9",
          "run": {
            "dir": "run",
            "params": {
              "mode": "check"
            },
            "match": "exact"
          }
        },
        {
          "in": "18446744073709551617",
          "param": "mode=check",
          "out": "18446744073709551617 不是 Harshad 数（位和 89，不整除）",
          "desc": "Exact BigInt check beyond 2^64",
          "run": {
            "dir": "run",
            "params": {
              "mode": "check"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Harshad number",
        "Niven number",
        "multidigital number",
        "digit sum divisibility",
        "OEIS A005349",
        "base-10 Niven",
        "Niven test"
      ]
    }
  },
  "math-carmichael": {
    "zh": {
      "what": "Carmichael 数（OEIS A002997）是指满足 Fermat 小定理逆命题的奇合数：对所有与 $n$ 互素的底数 $a$ 均有 $a^{n-1} \\equiv 1 \\pmod n$，从而会稳定骗过纯 Fermat 素性测试。最小的 Carmichael 数是 $561 = 3 \\times 11 \\times 17$。",
      "principle": "实现要求 $n \\ge 3$，先通过 `assertFactorSearch` 估算预算并用 12 基 Miller–Rabin（`isPrime`）排除素数，再调用 `factorizeBounded(n)`（5000 以下小素数试除 + 有界 Pollard rho 每轮 200,000 次迭代）取得完整质因数分解；若未能完全分解则报错。最后直接应用 Korselt 判据：检查是否无平方因子（所有素因子指数 $e = 1$）且对每个素因子 $p$ 均有 $(p-1) \\mid (n-1)$。",
      "usage": "在参数 `n` 或主输入框输入整数 $n \\ge 3$。\n\n```text\n输入: 561\n输出: 561 是 Carmichael 数（Korselt 判据：squarefree 且全部 p−1 整除 n−1；素因子 3, 11, 17）\n```",
      "formulas": [
        {
          "tex": "a^{n-1} \\equiv 1 \\pmod n \\quad \\forall a \\text{ with } \\gcd(a,n)=1, \\quad n \\text{ composite}",
          "caption": "Carmichael 数的 Fermat 伪素数定义"
        },
        {
          "tex": "n \\text{ squarefree} \\;\\land\\; \\forall p \\mid n,\\; (p-1) \\mid (n-1)",
          "caption": "Korselt 充要判据（1899）"
        }
      ],
      "tips": [
        "任意 Carmichael 数至少有 3 个不同的奇素因子，且必定是奇数无平方因子数。",
        "在 CTF RSA 题目中，若模数误选了 Carmichael 数或强伪素数，Fermat 测试会将其放行，但 Euler $\\varphi(n) \\ne n-1$ 会导致私钥计算错误。"
      ],
      "examples": [
        {
          "in": "561",
          "param": "",
          "out": "561 是 Carmichael 数（Korselt 判据：squarefree 且全部 p−1 整除 n−1；素因子 3, 11, 17）",
          "desc": "最小 Carmichael 数 561 = 3×11×17",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "1729",
          "param": "",
          "out": "1729 是 Carmichael 数（Korselt 判据：squarefree 且全部 p−1 整除 n−1；素因子 7, 13, 19）",
          "desc": "Hardy–Ramanujan 出租车数也是 Carmichael 数",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Carmichael 数",
        "卡迈克尔数",
        "绝对 Fermat 伪素数",
        "Korselt 判据",
        "Carmichael number",
        "absolute Fermat pseudoprime",
        "OEIS A002997"
      ]
    },
    "en": {
      "what": "A Carmichael number (OEIS A002997) is an odd composite integer $n$ satisfying $a^{n-1} \\equiv 1 \\pmod n$ for every integer $a$ coprime to $n$, fooling Fermat primality tests for all coprime bases. The smallest example is $561 = 3 \\times 11 \\times 17$.",
      "principle": "For $n \\ge 3$, the tool checks primality via 12-base Miller–Rabin (`isPrime`) to reject primes, then runs `factorizeBounded(n)` (trial division below 5000 plus bounded Pollard rho up to 200,000 iterations per seed) requiring complete factorization. It then evaluates Korselt's criterion: $n$ must be squarefree ($e = 1$ for every prime factor) and $(p-1) \\mid (n-1)$ for all primes $p \\mid n$.",
      "usage": "Enter an integer $n \\ge 3$ in parameter `n` or the main input field.\n\n```text\nInput: 561\nOutput: 561 是 Carmichael 数（Korselt 判据：squarefree 且全部 p−1 整除 n−1；素因子 3, 11, 17）\n```",
      "formulas": [
        {
          "tex": "a^{n-1} \\equiv 1 \\pmod n \\quad \\forall a \\text{ with } \\gcd(a,n)=1, \\quad n \\text{ composite}",
          "caption": "Carmichael number congruence definition"
        },
        {
          "tex": "n \\text{ squarefree} \\;\\land\\; \\forall p \\mid n,\\; (p-1) \\mid (n-1)",
          "caption": "Korselt's necessary and sufficient criterion"
        }
      ],
      "tips": [
        "Every Carmichael number is odd, squarefree, and has at least three distinct prime factors.",
        "Unlike Fermat tests, strong primality tests such as Miller–Rabin detect Carmichael numbers because they check non-trivial square roots of unity."
      ],
      "examples": [
        {
          "in": "561",
          "param": "",
          "out": "561 是 Carmichael 数（Korselt 判据：squarefree 且全部 p−1 整除 n−1；素因子 3, 11, 17）",
          "desc": "Smallest Carmichael number 561 = 3×11×17",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "1729",
          "param": "",
          "out": "1729 是 Carmichael 数（Korselt 判据：squarefree 且全部 p−1 整除 n−1；素因子 7, 13, 19）",
          "desc": "1729 = 7×13×19 satisfies Korselt's criterion",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Carmichael number",
        "absolute Fermat pseudoprime",
        "Korselt criterion",
        "Fermat liar",
        "OEIS A002997",
        "pseudoprime check"
      ]
    }
  },
  "math-lychrel": {
    "zh": {
      "what": "Lychrel 数是指在「逆序相加」（Reverse-and-Add）迭代 $x_{k+1} = x_k + \\operatorname{rev}(x_k)$ 下永远不会产生回文数的十进制自然数。`196` 是十进制最小且最著名的 Lychrel 候选数（目前尚未被数学证明）。",
      "principle": "读取非负整数 `n` 与迭代步数上限 `max`（缺省为 `500`），按位数增长量 `max(1, max) * (digits0 + max)` 校验 `steps` 预算。每步以 `BigInt` 计算十进制数字反转并相加，一旦字符串回文判定成立立即返回步数与回文结果；若达到 `max` 步仍未出现回文，则如实报告「在 `max` 步内未得到回文——Lychrel 候选」，绝不将其误断言为真 Lychrel 数。",
      "usage": "输入非负整数 `n`，可选参数 `max` 指定最大迭代步数（默认 `500`）。\n\n```text\n输入: 89, max=500   → 24 步得到回文 8813200023188\n输入: 196, max=100  → 100 步内未得到回文（Lychrel 候选）\n```",
      "formulas": [
        {
          "tex": "x_{k+1} = x_k + \\operatorname{rev}_{10}(x_k), \\quad x_0 = n",
          "caption": "十进制逆序相加（196 算法）递推式"
        }
      ],
      "tips": [
        "`89` 是小于 100 的数中步数最多的非 Lychrel 数，恰好在第 24 步到达 `8813200023188`；`10911` 需 55 步。",
        "十进制是否存在真正的 Lychrel 数仍是未解数学问题，因此超过上限未收敛时只能称「候选」。"
      ],
      "examples": [
        {
          "in": "89",
          "param": "max=500",
          "out": "89 经 24 步得到回文 8813200023188\n（上限 500 步内）",
          "desc": "89 经 24 步到达 13 位回文数",
          "run": {
            "dir": "run",
            "params": {
              "max": "500"
            },
            "match": "exact"
          }
        },
        {
          "in": "196",
          "param": "max=50",
          "out": "196 在 50 步内未得到回文（当前值 925153265399993573340628）——Lychrel 候选",
          "desc": "196 在 50 步内未出现回文",
          "run": {
            "dir": "run",
            "params": {
              "max": "50"
            },
            "match": "contains"
          }
        }
      ],
      "aka": [
        "Lychrel 数",
        "利克瑞尔数",
        "196 问题",
        "逆序相加回文",
        "Lychrel number",
        "196 algorithm",
        "reverse and add"
      ]
    },
    "en": {
      "what": "A Lychrel number is a base-10 natural number that never forms a palindrome under repeated reverse-and-add iterations $x_{k+1} = x_k + \\operatorname{rev}(x_k)$. `196` is the smallest candidate Lychrel number in base 10 (still unproven).",
      "principle": "Parses non-negative `BigInt` `n` and iteration limit `max` (default `500`), validating the `steps` budget against `max(1, max) * (digits0 + max)`. Each step reverses the decimal digits in `BigInt`, sums `cur + rev(cur)`, and checks palindromicity; if the limit is reached without a palindrome, it accurately reports a Lychrel candidate rather than claiming a proof.",
      "usage": "Provide non-negative integer `n` and optional step cap `max` (default `500`).\n\n```text\nInput: 89, max=500  -> reaches 8813200023188 in 24 steps\nInput: 196, max=100 -> Lychrel candidate after 100 steps\n```",
      "formulas": [
        {
          "tex": "x_{k+1} = x_k + \\operatorname{rev}_{10}(x_k), \\quad x_0 = n",
          "caption": "Reverse-and-add recurrence in base 10"
        }
      ],
      "tips": [
        "Among numbers below 100, `89` takes the most steps (24) to reach a palindrome (`8813200023188`).",
        "No base-10 number has been proven to be a true Lychrel number, so exceeding `max` only indicates a candidate."
      ],
      "examples": [
        {
          "in": "89",
          "param": "max=500",
          "out": "89 经 24 步得到回文 8813200023188\n（上限 500 步内）",
          "desc": "89 converges to a palindrome in 24 steps",
          "run": {
            "dir": "run",
            "params": {
              "max": "500"
            },
            "match": "exact"
          }
        },
        {
          "in": "196",
          "param": "max=50",
          "out": "196 在 50 步内未得到回文（当前值 925153265399993573340628）——Lychrel 候选",
          "desc": "196 remains non-palindromic after 50 steps",
          "run": {
            "dir": "run",
            "params": {
              "max": "50"
            },
            "match": "contains"
          }
        }
      ],
      "aka": [
        "Lychrel number",
        "196 problem",
        "196 algorithm",
        "reverse and add",
        "palindrome iteration",
        "Lychrel candidate",
        "OEIS A023108"
      ]
    }
  },
  "math-pascal": {
    "zh": {
      "what": "杨辉三角（Pascal's triangle，又称贾宪三角）按行排列二项式系数 $\\binom{i}{j}$，第 $i$ 行（$i=0,1,\\dots,N-1$）对应 $(a+b)^i$ 的展开系数，且每行元素之和恒等于 $2^i$。",
      "principle": "参数 `rows`（或主输入）指定正整数行数 $N$。实现先以 $\\lceil 0.5 N^2 (0.302 N + 1) \\rceil$ 估算输出字符数并检查 `chars`（20M）与 `bigSteps`（50M）预算，再对每行 $0 \\le i < N$ 调用基于 `BigInt` 的精确二项式函数 `binom(i, j)` 生成全部系数，并在末尾输出末行行和校验 $2^{N-1}$。",
      "usage": "输入正整数行数 `rows`（例如 `6`），输出 `n=0` 到 `n=rows-1` 的逐行制表符分隔结果及末行行和。\n\n```text\n输入: 5\n输出:\nn=0\t1\nn=1\t1 1\n...\n第 4 行行和 = 2^4 = 16\n```",
      "formulas": [
        {
          "tex": "\\binom{i}{j} = \\binom{i-1}{j-1} + \\binom{i-1}{j}, \\quad \\sum_{j=0}^{i} \\binom{i}{j} = 2^i",
          "caption": "Pascal 递推关系与行和恒等式"
        }
      ],
      "tips": [
        "二项式系数全部使用 `BigInt` 精确计算，即使生成上百行也不会像浮点数那样在 $n \\ge 56$ 后出现精度舍入。",
        "组合恒等式：第 $i$ 行的交错和为 $0$（$i \\ge 1$），浅对角线之和构成 Fibonacci 数列。"
      ],
      "examples": [
        {
          "in": "5",
          "param": "",
          "out": "n=0\t1\nn=1\t1 1\nn=2\t1 2 1\nn=3\t1 3 3 1\nn=4\t1 4 6 4 1\n第 4 行行和 = 2^4 = 16",
          "desc": "输出前 5 行（n=0..4）及第 4 行行和 16",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "杨辉三角",
        "帕斯卡三角",
        "贾宪三角",
        "二项式系数表",
        "Pascal triangle",
        "binomial triangle",
        "OEIS A007318"
      ]
    },
    "en": {
      "what": "Pascal's triangle arranges binomial coefficients $\\binom{i}{j}$ by row ($i = 0,1,\\dots,N-1$), giving the expansion coefficients of $(a+b)^i$, with the sum of entries in row $i$ equaling $2^i$.",
      "principle": "Reads positive integer `rows` ($N$), checks estimated output characters $\\lceil 0.5 N^2(0.302 N + 1) \\rceil$ against the `chars` (20M) and `bigSteps` (50M) budgets, computes each entry exactly with `BigInt` `binom(i, j)`, and appends the row-sum check $2^{N-1}$.",
      "usage": "Enter the positive row count `rows` (or put it in the main input box) to print rows `n=0` through `n=rows-1`.\n\n```text\nInput: 5\nOutput:\nn=0\t1\nn=1\t1 1\n...\n第 4 行行和 = 2^4 = 16\n```",
      "formulas": [
        {
          "tex": "\\binom{i}{j} = \\binom{i-1}{j-1} + \\binom{i-1}{j}, \\quad \\sum_{j=0}^{i} \\binom{i}{j} = 2^i",
          "caption": "Pascal recurrence and row-sum identity"
        }
      ],
      "tips": [
        "All entries use exact `BigInt` arithmetic, avoiding IEEE 754 rounding past row 55.",
        "Shallow diagonals of Pascal's triangle sum to the Fibonacci numbers."
      ],
      "examples": [
        {
          "in": "5",
          "param": "",
          "out": "n=0\t1\nn=1\t1 1\nn=2\t1 2 1\nn=3\t1 3 3 1\nn=4\t1 4 6 4 1\n第 4 行行和 = 2^4 = 16",
          "desc": "First 5 rows (n=0..4) with row-sum check 2^4 = 16",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Pascal's triangle",
        "binomial coefficients table",
        "Khayyam triangle",
        "Yang Hui triangle",
        "OEIS A007318",
        "Pascal rows"
      ]
    }
  },
  "math-pythagorean": {
    "zh": {
      "what": "本原勾股数（Primitive Pythagorean Triples）指满足 $a^2 + b^2 = c^2$ 且两两互素（$\\gcd(a,b,c)=1$）的正整数三元组 $(a,b,c)$，例如 $(3,4,5)$、$(5,12,13)$。",
      "principle": "基于 Euclid 参数化公式生成斜边 $c \\le \\text{limit}$ 的全部本原三元组：枚举满足 $m > n \\ge 1$、$m + n$ 为奇数且 $\\gcd(m,n)=1$ 的整数对，计算 $(m^2-n^2, 2mn, m^2+n^2)$。注意输出按 $(m,n)$ 的双层循环顺序给出，故 `m^2-n^2` 与 `2mn` 保持原式顺序（不一定强制 $a<b$）；受 `steps` 与 `chars` 物理预算保护，斜边上限需 $\\ge 5$。",
      "usage": "填入斜边上限 `limit`（整数 $\\ge 5$），列举所有斜边 $c \\le \\text{limit}$ 的本原勾股数。\n\n```text\n输入: 30\n输出:\n斜边 ≤ 30 的本原勾股数（5 组）：\n(3, 4, 5)\n(5, 12, 13)\n(15, 8, 17)\n(7, 24, 25)\n(21, 20, 29)\n```",
      "formulas": [
        {
          "tex": "a = m^2 - n^2, \\quad b = 2mn, \\quad c = m^2 + n^2, \\quad m > n \\ge 1,\\; \\gcd(m,n)=1,\\; m \\not\\equiv n \\pmod 2",
          "caption": "Euclid 本原勾股三元组参数公式"
        }
      ],
      "tips": [
        "每个本原勾股三元组的斜边 $c$ 必为 $4k+1$ 型整数，且直角边之一必为 4 的倍数、之一必为 3 的倍数、三边之积必为 60 的倍数。",
        "若需非本原勾股数（如 $(6,8,10)$），将生成的本原三元组乘以任意正整数 $k$ 即可。"
      ],
      "examples": [
        {
          "in": "30",
          "param": "",
          "out": "斜边 ≤ 30 的本原勾股数（5 组）：\n(3, 4, 5)\n(5, 12, 13)\n(15, 8, 17)\n(7, 24, 25)\n(21, 20, 29)",
          "desc": "列出斜边 ≤ 30 的全部 5 组本原勾股数",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "勾股数",
        "毕达哥拉斯三元组",
        "本原勾股数",
        "Pythagorean triple",
        "primitive Pythagorean",
        "Euclid formula",
        "勾三股四弦五"
      ]
    },
    "en": {
      "what": "Primitive Pythagorean triples are positive integer solutions $(a, b, c)$ to $a^2 + b^2 = c^2$ with $\\gcd(a, b, c) = 1$, such as $(3, 4, 5)$ and $(5, 12, 13)$.",
      "principle": "Uses Euclid's parameterization $(m^2-n^2, 2mn, m^2+n^2)$ over pairs $m > n \\ge 1$ with $\\gcd(m,n)=1$ and opposite parity ($m+n$ odd), pruning when $c = m^2+n^2 > \\text{limit}$. Triples are emitted in $(m,n)$ order under `steps` and `chars` budgets, requiring $\\text{limit} \\ge 5$.",
      "usage": "Enter an integer hypotenuse upper bound `limit` ($\\ge 5$) to list all primitive triples with $c \\le \\text{limit}$.\n\n```text\nInput: 30\nOutput: 5 primitive triples (3,4,5), (5,12,13), (15,8,17), (7,24,25), (21,20,29)\n```",
      "formulas": [
        {
          "tex": "a = m^2 - n^2, \\quad b = 2mn, \\quad c = m^2 + n^2, \\quad m > n \\ge 1,\\; \\gcd(m,n)=1,\\; m \\not\\equiv n \\pmod 2",
          "caption": "Euclid's parameterization for primitive Pythagorean triples"
        }
      ],
      "tips": [
        "Every primitive triple has hypotenuse $c \\equiv 1 \\pmod 4$ and product $abc$ divisible by $60$.",
        "Note that leg order follows $(m^2-n^2, 2mn)$, so $a$ can exceed $b$ (for example `(15, 8, 17)`)."
      ],
      "examples": [
        {
          "in": "30",
          "param": "",
          "out": "斜边 ≤ 30 的本原勾股数（5 组）：\n(3, 4, 5)\n(5, 12, 13)\n(15, 8, 17)\n(7, 24, 25)\n(21, 20, 29)",
          "desc": "All 5 primitive Pythagorean triples with hypotenuse <= 30",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Pythagorean triples",
        "primitive Pythagorean triples",
        "Euclid triple generator",
        "right triangle integer sides",
        "Pythagorean triplets",
        "3-4-5 triangle"
      ]
    }
  },
  "math-partitions": {
    "zh": {
      "what": "整数分拆数 $p(n)$（OEIS A000041）表示将正整数 $n$ 写成若干正整数之和（不计加数顺序）的方法总数，约定 $p(0) = 1$，例如 $p(5) = 7$，$p(100) = 190569292$。",
      "principle": "实现采用完全背包动态规划（`dp[j] += dp[j - k]`，`BigInt` 数组精确累加）计算 $p(n)$，时间复杂度 $O(n^2)$、空间复杂度 $O(n)$；计算前校验 `bigSteps` 预算 $n(n+1)/2 \\le 50\\text{M}$，输出前校验结果十进制位数满足 `chars` 预算。",
      "usage": "输入非负整数 `n`，计算精确的整数分拆数 $p(n)$。\n\n```text\n输入: 100\n输出: p(100) = 190569292\n```",
      "formulas": [
        {
          "tex": "\\sum_{n=0}^{\\infty} p(n)x^n = \\prod_{k=1}^{\\infty} \\frac{1}{1 - x^k}",
          "caption": "整数分拆数生成函数"
        },
        {
          "tex": "p(n) \\sim \\frac{1}{4n\\sqrt{3}} \\exp\\!\\left(\\pi \\sqrt{\\frac{2n}{3}}\\right) \\quad (n \\to \\infty)",
          "caption": "Hardy–Ramanujan 渐近公式"
        }
      ],
      "tips": [
        "由于 $O(n^2)$ 循环受 `bigSteps = 50,000,000` 预算限制，实际支持至 $n \\approx 9999$ 级别的精确计算。",
        "Ramanujan 同余性质：$p(5k+4) \\equiv 0 \\pmod 5$、$p(7k+5) \\equiv 0 \\pmod 7$、$p(11k+6) \\equiv 0 \\pmod{11}$。"
      ],
      "examples": [
        {
          "in": "5",
          "param": "",
          "out": "p(5) = 7",
          "desc": "p(5) = 7",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "100",
          "param": "",
          "out": "p(100) = 190569292",
          "desc": "p(100) = 190569292",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "整数分拆",
        "分拆函数",
        "integer partition",
        "partition function p(n)",
        "OEIS A000041",
        "Hardy-Ramanujan partition"
      ]
    },
    "en": {
      "what": "The integer partition function $p(n)$ (OEIS A000041) counts the number of ways to write a non-negative integer $n$ as an unordered sum of positive integers, with $p(0)=1$, $p(5)=7$, and $p(100)=190569292$.",
      "principle": "Computes $p(n)$ using $O(n^2)$-time, $O(n)$-space unbounded-knapsack dynamic programming (`dp[j] += dp[j - k]`) over `BigInt` values, guarded by the `bigSteps` budget $n(n+1)/2 \\le 50\\text{M}$ and `chars` budget on the resulting digit count.",
      "usage": "Enter a non-negative integer `n` in parameter `n` or the main input field.\n\n```text\nInput: 100\nOutput: p(100) = 190569292\n```",
      "formulas": [
        {
          "tex": "\\sum_{n=0}^{\\infty} p(n)x^n = \\prod_{k=1}^{\\infty} \\frac{1}{1 - x^k}",
          "caption": "Euler generating function for p(n)"
        },
        {
          "tex": "p(n) \\sim \\frac{1}{4n\\sqrt{3}} \\exp\\!\\left(\\pi \\sqrt{\\frac{2n}{3}}\\right) \\quad (n \\to \\infty)",
          "caption": "Hardy-Ramanujan asymptotic formula"
        }
      ],
      "tips": [
        "With `bigSteps` capped at 50M, the $O(n^2)$ DP handles values up to roughly $n \\approx 9999$.",
        "Ramanujan congruences hold for $p(5k+4) \\equiv 0 \\pmod 5$, $p(7k+5) \\equiv 0 \\pmod 7$, and $p(11k+6) \\equiv 0 \\pmod{11}$."
      ],
      "examples": [
        {
          "in": "5",
          "param": "",
          "out": "p(5) = 7",
          "desc": "Seven partitions of 5",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "100",
          "param": "",
          "out": "p(100) = 190569292",
          "desc": "Exact BigInt value p(100) = 190569292",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "integer partition",
        "partition function",
        "p(n)",
        "unordered sum partitions",
        "OEIS A000041",
        "Euler partition"
      ]
    }
  },
  "math-primorial": {
    "zh": {
      "what": "素数阶乘（Primorial，记作 $p_k\\#$，OEIS A002110）表示前 $k$ 个素数之积，即 $p_k\\# = \\prod_{i=1}^k p_i$，例如 $p_1\\#=2$，$p_4\\#=210$，$p_5\\#=2310$。",
      "principle": "先按 `items`（2M）预算校验 $k$，调用 `firstPrimes(k)` 通过埃氏筛生成前 $k$ 个素数；随后以 $\\sum \\log_{10} p_i$ 估算结果位数与所需内存，若超过 `chars`（20M）或 `factorialBudgetBytes()` 内存预算则显式拒绝。确认安全后使用 `productTreeBig` 分治乘法树计算精确 `BigInt` 乘积，同时报告第 $k$ 个素数和总位数。",
      "usage": "输入正整数 `k`，计算前 $k$ 个素数的精确乘积与第 $k$ 个素数。\n\n```text\n输入: 5\n输出: 前 5 个素数之积 = 2310\n      第 5 个素数 = 11（4 位）\n```",
      "formulas": [
        {
          "tex": "p_k\\# = \\prod_{i=1}^{k} p_i = 2 \\cdot 3 \\cdot 5 \\cdots p_k",
          "caption": "第 k 个素数阶乘（Primorial）定义"
        }
      ],
      "tips": [
        "注意区分两种记号：$n\\#$ 表示不超过 $n$ 的素数之积，而 $p_k\\#$（本工具口径，参数为 `k`）表示前 $k$ 个素数之积。",
        "在 RSA / 素数搜索题目中，$p_k\\# + 1$（Euclid 数）或 $p_k\\# \\pm 1$ 常用于构造无小素因子的测试数或轮式筛法基数。"
      ],
      "examples": [
        {
          "in": "5",
          "param": "",
          "out": "前 5 个素数之积 = 2310\n第 5 个素数 = 11（4 位）",
          "desc": "前 5 个素数之积 2×3×5×7×11 = 2310",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "10",
          "param": "",
          "out": "前 10 个素数之积 = 6469693230\n第 10 个素数 = 29（10 位）",
          "desc": "前 10 个素数之积",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "素数阶乘",
        "Primorial",
        "质数阶乘",
        "前 k 个素数积",
        "p#",
        "OEIS A002110",
        "product of first k primes"
      ]
    },
    "en": {
      "what": "The primorial $p_k\\#$ (OEIS A002110) is the product of the first $k$ prime numbers: $p_k\\# = \\prod_{i=1}^k p_i$, giving $2, 6, 30, 210, 2310, \\dots$",
      "principle": "Validates positive integer `k` against the `items` budget (2M), sieves the first $k$ primes via `firstPrimes(k)`, estimates decimal digits and memory from $\\sum \\log_{10} p_i$ against `chars` (20M) and `factorialBudgetBytes()`, and multiplies them using a balanced binary product tree (`productTreeBig`) in `BigInt`.",
      "usage": "Enter positive integer `k` to compute the product of the first $k$ primes and the $k$-th prime.\n\n```text\nInput: 5\nOutput: 前 5 个素数之积 = 2310\n        第 5 个素数 = 11（4 位）\n```",
      "formulas": [
        {
          "tex": "p_k\\# = \\prod_{i=1}^{k} p_i = 2 \\cdot 3 \\cdot 5 \\cdots p_k",
          "caption": "Primorial of the first k primes"
        }
      ],
      "tips": [
        "Here the input `k` counts how many primes are multiplied ($p_k\\#$), rather than an upper bound on the primes themselves.",
        "Balanced product-tree multiplication reduces big-integer multiplication overhead compared to sequential multiplication."
      ],
      "examples": [
        {
          "in": "5",
          "param": "",
          "out": "前 5 个素数之积 = 2310\n第 5 个素数 = 11（4 位）",
          "desc": "Product of the first 5 primes (2310)",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "10",
          "param": "",
          "out": "前 10 个素数之积 = 6469693230\n第 10 个素数 = 29（10 位）",
          "desc": "Product of the first 10 primes",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "primorial",
        "prime factorial",
        "product of first primes",
        "p_k#",
        "OEIS A002110",
        "Euclid primorial"
      ]
    }
  },
  "math-derangement": {
    "zh": {
      "what": "错排数（Derangement，又称次阶乘 Subfactorial，记作 $!n$ 或 $D_n$，OEIS A000166）表示 $n$ 个元素全排列中没有任何元素留在原位（无不动点）的排列数，例如 $!0=1$、$!1=0$、$!4=9$、$!5=44$。",
      "principle": "输入非负安全整数 $n$，先以 Stirling 公式估算十进制位数 $\\lceil \\log_{10}(n!/e) \\rceil + 1$，校核 `chars` 与 `bigSteps` 预算，然后用 `BigInt` 线性递推 $!i = (i-1)(!(i-1) + !(i-2))$ 从 $!0=1,!1=0$ 精确算到 $!n$。",
      "usage": "输入非负整数 `n`，计算精确错排数 $!n$。\n\n```text\n输入: 5\n输出: !5 = 44\n```",
      "formulas": [
        {
          "tex": "!n = (n-1)\\bigl(!(n-1) + !(n-2)\\bigr), \\quad !0 = 1,\\; !1 = 0",
          "caption": "错排数线性递推式"
        },
        {
          "tex": "!n = n! \\sum_{k=0}^{n} \\frac{(-1)^k}{k!} = \\left\\lfloor \\frac{n!}{e} + \\frac{1}{2} \\right\\rfloor \\; (n \\ge 1)",
          "caption": "容斥闭式与最接近整数公式"
        }
      ],
      "tips": [
        "当 $n \\to \\infty$ 时，随机排列恰好是错排的概率迅速收敛到 $1/e \\approx 36.7879\\%$。",
        "已知 $!n$ 的位数接近 $n!$ 的位数，超大 $n$ 会触发输出字符或大数步数预算保护。"
      ],
      "examples": [
        {
          "in": "5",
          "param": "",
          "out": "!5 = 44",
          "desc": "5 元错排数 !5 = 44",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "10",
          "param": "",
          "out": "!10 = 1334961",
          "desc": "!10 = 1334961",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "错排数",
        "次阶乘",
        "全错位排列",
        "Derangement",
        "Subfactorial",
        "Montmort number",
        "OEIS A000166"
      ]
    },
    "en": {
      "what": "The derangement number (or subfactorial $!n$, OEIS A000166) counts permutations of $n$ elements with no fixed points, such as $!0=1$, $!1=0$, $!4=9$, and $!5=44$.",
      "principle": "For a non-negative safe integer $n$, estimates digit length via $\\lceil \\log_{10}(n!/e) \\rceil + 1$ against `chars` and `bigSteps` budgets, then evaluates the exact `BigInt` recurrence $!i = (i-1)(!(i-1)+!(i-2))$ from $!0=1, !1=0$.",
      "usage": "Enter a non-negative integer `n` to obtain the exact subfactorial $!n$.\n\n```text\nInput: 5\nOutput: !5 = 44\n```",
      "formulas": [
        {
          "tex": "!n = (n-1)\\bigl(!(n-1) + !(n-2)\\bigr), \\quad !0 = 1,\\; !1 = 0",
          "caption": "Derangement recurrence relation"
        },
        {
          "tex": "!n = n! \\sum_{k=0}^{n} \\frac{(-1)^k}{k!} = \\left\\lfloor \\frac{n!}{e} + \\frac{1}{2} \\right\\rfloor \\; (n \\ge 1)",
          "caption": "Inclusion-exclusion sum and nearest-integer form"
        }
      ],
      "tips": [
        "The fraction of permutations that are derangements approaches $1/e \\approx 0.36788$ very rapidly as $n$ grows.",
        "Also known as Montmort numbers or the hat-check problem count."
      ],
      "examples": [
        {
          "in": "5",
          "param": "",
          "out": "!5 = 44",
          "desc": "Subfactorial !5 = 44",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "10",
          "param": "",
          "out": "!10 = 1334961",
          "desc": "Subfactorial !10 = 1334961",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "derangement",
        "subfactorial",
        "hat-check problem",
        "Montmort number",
        "fixed-point-free permutation",
        "OEIS A000166"
      ]
    }
  },
  "math-doublefactorial": {
    "zh": {
      "what": "双阶乘 $n!!$（Double factorial，OEIS A006882）表示从 $n$ 起每次减 2 的隔项连乘积：偶数 $2m!! = 2^m m!$，奇数 $(2m+1)!! = \\frac{(2m+1)!}{2^m m!}$，约定 $0!! = (-1)!! = 1$。",
      "principle": "接受整数 $n \\ge -1$。对 $n = 0$ 或 $-1$ 直接返回 $1$；否则先估算结果位数与乘法展开式字符长度并校验 `chars`/`bigSteps` 预算，再用分块分治阶乘 `factorialBigSync` 精确算出：偶数直接取 $2^m \\cdot m!$，奇数取 $n! / (2^m \\cdot m!)$，并列出完整的 `n×(n-2)×...` 展开过程。",
      "usage": "输入整数 `n`（$n \\ge -1$）。\n\n```text\n输入: 9\n输出: 9!! = 9×7×5×3×1 = 945\n```",
      "formulas": [
        {
          "tex": "(2m)!! = 2^m m!, \\quad (2m-1)!! = \\frac{(2m)!}{2^m m!}, \\quad 0!! = (-1)!! = 1",
          "caption": "偶双阶乘与奇双阶乘闭式表达"
        }
      ],
      "tips": [
        "注意 $(n!)!$（嵌套阶乘）与 $n!!$（隔项双阶乘）完全不同：$4!! = 4 \\times 2 = 8$，而 $(4!)! = 24!$。",
        "因为输出包含完整乘积项序列，非常大的 $n$ 会先受展开文本 `chars`（20M）预算限制。"
      ],
      "examples": [
        {
          "in": "9",
          "param": "",
          "out": "9!! = 9×7×5×3×1 = 945",
          "desc": "奇数双阶乘 9!! = 945",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "8",
          "param": "",
          "out": "8!! = 8×6×4×2 = 384",
          "desc": "偶数双阶乘 8!! = 384",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "双阶乘",
        "隔项阶乘",
        "semifactorial",
        "double factorial",
        "n!!",
        "odd factorial",
        "OEIS A006882"
      ]
    },
    "en": {
      "what": "The double factorial $n!!$ (semifactorial, OEIS A006882) is the product of integers from $n$ down to $1$ or $2$ stepping by $2$: $(2m)!! = 2^m m!$ and $(2m-1)!! = (2m)!/(2^m m!)$, with $0!! = (-1)!! = 1$.",
      "principle": "Accepts any `BigInt` $n \\ge -1$. Returns `1` for $0$ and `-1`; otherwise checks `chars` and `bigSteps` budgets for both the value and expanded factor string, and computes exact `BigInt` results via divide-and-conquer `factorialBigSync` using $2^m m!$ for even $n$ or $n!/(2^m m!)$ for odd $n$.",
      "usage": "Enter an integer $n \\ge -1$.\n\n```text\nInput: 9\nOutput: 9!! = 9×7×5×3×1 = 945\n```",
      "formulas": [
        {
          "tex": "(2m)!! = 2^m m!, \\quad (2m-1)!! = \\frac{(2m)!}{2^m m!}, \\quad 0!! = (-1)!! = 1",
          "caption": "Closed forms for even and odd double factorials"
        }
      ],
      "tips": [
        "$n!!$ is not $(n!)!$: for instance, $4!! = 4 \\times 2 = 8$, whereas $(4!)! = 24!$.",
        "Because the output prints every factor in the product, very large $n$ are bounded by the 20M `chars` output budget."
      ],
      "examples": [
        {
          "in": "9",
          "param": "",
          "out": "9!! = 9×7×5×3×1 = 945",
          "desc": "Odd double factorial 9!! = 945",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "8",
          "param": "",
          "out": "8!! = 8×6×4×2 = 384",
          "desc": "Even double factorial 8!! = 384",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "double factorial",
        "semifactorial",
        "n!!",
        "odd factorial",
        "even factorial",
        "OEIS A006882"
      ]
    }
  },
  "math-primecount": {
    "zh": {
      "what": "素数计数函数 $\\pi(x)$（Prime-counting function，OEIS A000720）表示不超过实数 $x$ 的素数总个数，例如 $\\pi(10)=4$、$\\pi(100)=25$、$\\pi(1000)=168$。",
      "principle": "输入安全整数 $x \\ge 2$。当 $x < 2\\times 10^6$ 时直接线性筛打表返回 `piTable[x]`；当 $x \\ge 2\\times 10^6$ 时只筛至 $\\lfloor \\sqrt{x} \\rfloor$ 并运行 Lehmer 公式：先构造 $a \\le 7$ 的周期查表加速 Legendre 部分筛函数 $\\phi(x, a)$，并用显式数组模拟栈替代递归以免调用栈溢出（配合 `memo` 记忆化与 `nodes` 预算检查），显著快于全区间埃氏筛。",
      "usage": "输入安全整数 `x`（$x \\ge 2$），返回 $\\pi(x)$ 精确值。\n\n```text\n输入: 1000\n输出: π(1000) = 168\n```",
      "formulas": [
        {
          "tex": "\\pi(x) = \\phi(x,a) + \\frac{(b+a-2)(b-a+1)}{2} - \\sum_{i=a+1}^{b} \\pi\\!\\left(\\frac{x}{p_i}\\right) - \\sum_{i=a+1}^{c} \\sum_{j=i}^{\\pi(\\sqrt{x/p_i})} \\left(\\pi\\!\\left(\\frac{x}{p_i p_j}\\right) - (j-1)\\right)",
          "caption": "Lehmer 素数计数公式（a=π(x^{1/4}), b=π(x^{1/2}), c=π(x^{1/3})）"
        }
      ],
      "tips": [
        "根据素数定理，$\\pi(x) \\sim x / \\ln x$；更精确的近似是对数积分 $\\operatorname{Li}(x)$。",
        "显式栈求值 `phi(X, A)` 消除了深递归栈溢出的风险，但极端大输入仍受 `nodes`（2M）与筛表预算限制。"
      ],
      "examples": [
        {
          "in": "1000",
          "param": "",
          "out": "π(1000) = 168",
          "desc": "1000 以内共有 168 个素数",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "100000",
          "param": "",
          "out": "π(100000) = 9592",
          "desc": "10^5 以内素数计数 π(100000) = 9592",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "素数计数",
        "质数计数函数",
        "π(x)",
        "Lehmer 算法",
        "prime counting function",
        "Legendre phi",
        "OEIS A000720"
      ]
    },
    "en": {
      "what": "The prime-counting function $\\pi(x)$ (OEIS A000720) gives the exact count of prime numbers less than or equal to $x$, such as $\\pi(10)=4$, $\\pi(100)=25$, and $\\pi(1000)=168$.",
      "principle": "For safe integers $x \\ge 2$, values below $2\\times 10^6$ are read directly from a precomputed sieve table; larger $x$ sieve only up to $\\lfloor \\sqrt{x} \\rfloor$ and evaluate Lehmer's formula. The partial sieve $\\phi(X, A)$ uses periodic wheel tables for $a \\le 7$ and an explicit post-order stack (avoiding recursion stack overflow) with memoization and `nodes` budget checks.",
      "usage": "Enter a safe integer $x \\ge 2$ in parameter `x` or the main input box.\n\n```text\nInput: 1000\nOutput: π(1000) = 168\n```",
      "formulas": [
        {
          "tex": "\\pi(x) = \\phi(x,a) + \\frac{(b+a-2)(b-a+1)}{2} - \\sum_{i=a+1}^{b} \\pi\\!\\left(\\frac{x}{p_i}\\right) - \\sum_{i=a+1}^{c} \\sum_{j=i}^{\\pi(\\sqrt{x/p_i})} \\left(\\pi\\!\\left(\\frac{x}{p_i p_j}\\right) - (j-1)\\right)",
          "caption": "Lehmer prime-counting identity with a=pi(x^{1/4}), b=pi(x^{1/2}), c=pi(x^{1/3})"
        }
      ],
      "tips": [
        "By the Prime Number Theorem, $\\pi(x)$ is asymptotically $x/\\ln x$ and closely approximated by $\\operatorname{Li}(x)$.",
        "Iterative stack evaluation prevents call-stack exhaustion while honoring the 2M `nodes` and sieve `items` limits."
      ],
      "examples": [
        {
          "in": "1000",
          "param": "",
          "out": "π(1000) = 168",
          "desc": "Exact count pi(1000) = 168",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "100000",
          "param": "",
          "out": "π(100000) = 9592",
          "desc": "Exact count pi(100000) = 9592",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "prime counting function",
        "pi(x)",
        "Lehmer prime count",
        "Legendre phi function",
        "OEIS A000720",
        "number of primes up to x"
      ]
    }
  },
  "math-vonmangoldt": {
    "zh": {
      "what": "von Mangoldt 函数 $\\Lambda(n)$ 是解析数论的核心算术函数：若 $n = p^k$（素数幂，$k \\ge 1$），则 $\\Lambda(n) = \\ln p$；否则 $\\Lambda(n) = 0$。它在第二 Chebyshev 函数 $\\psi(x) = \\sum_{n \\le x} \\Lambda(n)$ 中起核心作用。",
      "principle": "对输入整数 $n \\ge 2$，先经 `assertFactorSearch` 检查预算并调用 `factorizeBounded(n)` 进行质因数分解（要求完全分解）。若 `factors.size === 1`（即 $n$ 仅含单一素因子 $p$），通过 `lnBig(p)`（前 15 位尾数 + $10$ 的幂对数偏移）计算 $\\ln p$ 并保留 10 位小数；若存在多个素因子，返回 `0` 并展示质因数分解结果。",
      "usage": "输入整数 `n`（$n \\ge 2$）。\n\n```text\n输入: 8   → Λ(8) = ln(2) ≈ 0.6931471806\n输入: 6   → Λ(6) = 0（不是素数幂；分解 2^1 × 3^1）\n```",
      "formulas": [
        {
          "tex": "\\Lambda(n) = \\begin{cases} \\ln p, & n = p^k \\;(p\\text{ prime},\\; k \\ge 1) \\\\ 0, & \\text{otherwise} \\end{cases}",
          "caption": "von Mangoldt 函数分段定义"
        },
        {
          "tex": "\\sum_{d \\mid n} \\Lambda(d) = \\ln n",
          "caption": "对数与除数和恒等式"
        }
      ],
      "tips": [
        "虽然 $\\Lambda(n)$ 本身不是积性函数，但它在 Dirichlet 卷积意义下满足 $\\Lambda = \\mu * \\ln$。",
        "素数幂如 `8 = 2^3`、`27 = 3^3` 均非零，而像 `6 = 2×3` 或 `12 = 2^2×3` 的合数都取 `0`。"
      ],
      "examples": [
        {
          "in": "8",
          "param": "",
          "out": "Λ(8) = ln(2) ≈ 0.6931471806",
          "desc": "8 = 2^3，Λ(8) = ln(2)",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "6",
          "param": "",
          "out": "Λ(6) = 0（不是素数幂；分解 2^1 × 3^1）",
          "desc": "6 = 2×3 含两个素因子，Λ(6) = 0",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "von Mangoldt 函数",
        "冯·曼戈尔特函数",
        "Λ(n)",
        "Chebyshev psi",
        "von Mangoldt function",
        "Lambda(n)",
        "prime power logarithm"
      ]
    },
    "en": {
      "what": "The von Mangoldt function $\\Lambda(n)$ is a fundamental arithmetic function equal to $\\ln p$ when $n = p^k$ for a prime $p$ and integer $k \\ge 1$, and $0$ otherwise.",
      "principle": "For $n \\ge 2$, the op checks factorization budget and invokes `factorizeBounded(n)`, requiring complete factorization. If only one distinct prime factor $p$ is present, it computes $\\ln p$ via `lnBig(p)` (15-digit mantissa plus decade offset to avoid `Number(BigInt)` overflow) formatted to 10 decimal places; otherwise it outputs `0` with the prime factorization.",
      "usage": "Enter an integer $n \\ge 2$ in parameter `n` or the main input field.\n\n```text\nInput: 8  -> Λ(8) = ln(2) ≈ 0.6931471806\nInput: 6  -> Λ(6) = 0 (composite with distinct primes)\n```",
      "formulas": [
        {
          "tex": "\\Lambda(n) = \\begin{cases} \\ln p, & n = p^k \\;(p\\text{ prime},\\; k \\ge 1) \\\\ 0, & \\text{otherwise} \\end{cases}",
          "caption": "Definition of the von Mangoldt function"
        },
        {
          "tex": "\\sum_{d \\mid n} \\Lambda(d) = \\ln n",
          "caption": "Divisor-sum identity linking Lambda(n) to ln(n)"
        }
      ],
      "tips": [
        "Even though $\\Lambda(n)$ is not multiplicative, its divisor sum recovers $\\ln n$ via $\\Lambda = \\mu * \\ln$.",
        "Prime powers such as `8` and `27` give nonzero values, whereas `6` or `12` evaluate to `0`."
      ],
      "examples": [
        {
          "in": "8",
          "param": "",
          "out": "Λ(8) = ln(2) ≈ 0.6931471806",
          "desc": "8 = 2^3 gives ln(2)",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "6",
          "param": "",
          "out": "Λ(6) = 0（不是素数幂；分解 2^1 × 3^1）",
          "desc": "6 = 2*3 gives 0",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "von Mangoldt function",
        "Lambda(n)",
        "Chebyshev psi weight",
        "prime power log",
        "Dirichlet convolution log",
        "Mangoldt arithmetic function"
      ]
    }
  },
  "math-v2adic": {
    "zh": {
      "what": "2-adic 赋值 $v_2(n)$（2-adic valuation，又称标尺函数 ruler function，OEIS A007814）定义为非零整数 $n$ 的质因数分解中素因子 $2$ 的最高次幂，即满足 $2^k \\mid n$ 且 $2^{k+1} \\nmid n$ 的非负整数 $k$。",
      "principle": "解析任意非零 `BigInt`（拒绝 $n=0$，因 $v_2(0)=+\\infty$ 无有限定义），取绝对值 $|n|$ 后循环执行 `m % 2n === 0n` 整除 2 并计数 $k$，最终输出 $v_2(n) = k$ 及奇部（odd part）$m = |n|/2^k$；输入位数和迭代次数均受 `chars` 与 `bigSteps` 预算保护。",
      "usage": "输入非零整数 `n`（支持正数、负数及任意长 `BigInt`）。\n\n```text\n输入: 96\n输出: v₂(96) = 5\n      （奇部 = 3）\n```",
      "formulas": [
        {
          "tex": "v_2(n) = \\max\\{k \\in \\mathbb{Z}_{\\ge 0} : 2^k \\mid n\\}, \\quad |n| = 2^{v_2(n)} \\cdot m \\; (m \\text{ odd})",
          "caption": "2-adic 赋值与奇部唯一分解"
        }
      ],
      "tips": [
        "所有奇数的 $v_2(n) = 0$；对 2 的幂 $2^k$，有 $v_2(2^k) = k$。",
        "由 Legendre 公式可得 $v_2(n!) = \\sum_{i \\ge 1} \\lfloor n/2^i \\rfloor = n - s_2(n)$，其中 $s_2(n)$ 为 $n$ 的二进制 `1` 比特数。"
      ],
      "examples": [
        {
          "in": "96",
          "param": "",
          "out": "v₂(96) = 5\n（奇部 = 3）",
          "desc": "96 = 32 × 3，故 v2(96) = 5",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "-40",
          "param": "",
          "out": "v₂(-40) = 3\n（奇部 = 5）",
          "desc": "负数的 2-adic 赋值与绝对值相同",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "2-adic 赋值",
        "2进赋值",
        "标尺函数",
        "奇部",
        "2-adic valuation",
        "ruler function",
        "trailing zeros binary",
        "OEIS A007814"
      ]
    },
    "en": {
      "what": "The 2-adic valuation $v_2(n)$ (also called the ruler function, OEIS A007814) is the exponent of the highest power of $2$ dividing a nonzero integer $n$: $2^k \\mid n$ and $2^{k+1} \\nmid n$.",
      "principle": "Parses any nonzero `BigInt` (rejecting `0`, where $v_2(0)=\\infty$), takes $|n|$, and repeatedly divides by `2n` while counting steps under `chars` and `bigSteps` budgets, outputting both $v_2(n)$ and the odd part $|n|/2^{v_2(n)}$.",
      "usage": "Enter any nonzero integer `n` (positive, negative, or arbitrarily large `BigInt`).\n\n```text\nInput: 96\nOutput: v₂(96) = 5\n        （奇部 = 3）\n```",
      "formulas": [
        {
          "tex": "v_2(n) = \\max\\{k \\in \\mathbb{Z}_{\\ge 0} : 2^k \\mid n\\}, \\quad |n| = 2^{v_2(n)} \\cdot m \\; (m \\text{ odd})",
          "caption": "2-adic valuation and odd-part decomposition"
        }
      ],
      "tips": [
        "Every odd integer has $v_2(n) = 0$, while $v_2(n)$ equals the number of trailing zero bits in the binary expansion of $|n|$.",
        "Legendre's formula links factorial valuation to binary popcount: $v_2(n!) = n - s_2(n)$."
      ],
      "examples": [
        {
          "in": "96",
          "param": "",
          "out": "v₂(96) = 5\n（奇部 = 3）",
          "desc": "96 = 2^5 * 3 gives v2(96) = 5",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "-40",
          "param": "",
          "out": "v₂(-40) = 3\n（奇部 = 5）",
          "desc": "Negative integer valuation v2(-40) = 3",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "2-adic valuation",
        "2-adic order",
        "ruler function",
        "dyadic valuation",
        "trailing zero bits",
        "OEIS A007814"
      ]
    }
  },
  "math-knuth": {
    "zh": {
      "what": "Knuth 上箭头记号 $a \\uparrow^k b$ 由 Donald Knuth 于 1976 年提出，用于表示超运算层级：单箭头 $a \\uparrow b = a^b$（幂），双箭头 $a \\uparrow\\uparrow b$（迭代幂次 / Tetration 幂塔），三箭头 $a \\uparrow\\uparrow\\uparrow b$（Pentation）。",
      "principle": "支持 `a↑b`、`a↑↑b`、`a↑↑↑b`（也可用 `^`、`^^`、`^^^` 替代箭头），参数 `a, b` 为非负整数。递归按 $a \\uparrow^k b = a \\uparrow^{k-1} (a \\uparrow^k (b-1))$ 且 $a \\uparrow^k 0 = 1$ 展开；内部通过比特长度与保护上限 $2^{65536}$（约 19,729 位十进制数）实时截断超界计算，超出即捕获并返回明确的超限说明而非卡死或内存溢出。",
      "usage": "输入格式 `a↑b`、`a↑↑b`、`a↑↑↑b`（或用 `^`、`^^`、`^^^`）。\n\n```text\n输入: 2↑↑4   → 2↑↑4 = 65536\n输入: 3↑↑↑3  → 3↑↑↑3 超出计算上限（结果超过 2^65536...）\n```",
      "formulas": [
        {
          "tex": "a \\uparrow^1 b = a^b, \\quad a \\uparrow^k 0 = 1, \\quad a \\uparrow^k b = \\underbrace{a \\uparrow^{k-1} (a \\uparrow^{k-1} (\\cdots \\uparrow^{k-1} a))}_{b \\text{ copies of } a}",
          "caption": "Knuth 上箭头超运算递推定义"
        }
      ],
      "tips": [
        "$2 \\uparrow\\uparrow 4 = 2^{2^{2^2}} = 2^{16} = 65536$，而 $2 \\uparrow\\uparrow 5 = 2^{65536}$ 恰好达到保护边界；$3 \\uparrow\\uparrow 3 = 3^{27} = 7625597484987$，而 $3 \\uparrow\\uparrow 4 = 3^{3^{27}}$ 远超保护上限。",
        "超界时不会静默截断，而是显式提示超出 $2^{65536}$ 保护上限。"
      ],
      "examples": [
        {
          "in": "2↑↑4",
          "param": "",
          "out": "2↑↑4 = 65536",
          "desc": "双箭头幂塔 2↑↑4 = 65536",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "3^^3",
          "param": "",
          "out": "3↑↑3 = 7625597484987",
          "desc": "^ 记法计算 3↑↑3 = 3^27",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Knuth 上箭头",
        "高德纳箭号",
        "幂塔",
        "迭代幂次",
        "Knuth up-arrow",
        "tetration",
        "hyperoperation"
      ]
    },
    "en": {
      "what": "Knuth's up-arrow notation $a \\uparrow^k b$ (1976) denotes hyperoperations: a single arrow is exponentiation ($a^b$), double arrow is tetration (power towers), and triple arrow is pentation.",
      "principle": "Parses `a↑b`, `a↑↑b`, or `a↑↑↑b` (also accepting `^`, `^^`, `^^^` for arrows) with non-negative `BigInt` operands. Evaluates $a \\uparrow^k b$ recursively via $a \\uparrow^k 0 = 1$ and $a \\uparrow^k b = a \\uparrow^{k-1} (a \\uparrow^k (b-1))$. Enforces a strict computation guard of $2^{65536}$ (~19,729 decimal digits) using bit-length bounds and `bigSteps` checks, explicitly reporting out-of-bounds expressions instead of hanging.",
      "usage": "Enter an expression of the form `a↑b`, `a↑↑b`, or `a↑↑↑b` (`^` is accepted in place of `↑`).\n\n```text\nInput: 2↑↑4  -> 2↑↑4 = 65536\nInput: 3^^3  -> 3↑↑3 = 7625597484987\n```",
      "formulas": [
        {
          "tex": "a \\uparrow^1 b = a^b, \\quad a \\uparrow^k 0 = 1, \\quad a \\uparrow^k b = \\underbrace{a \\uparrow^{k-1} (a \\uparrow^{k-1} (\\cdots \\uparrow^{k-1} a))}_{b \\text{ copies of } a}",
          "caption": "Recursive definition of Knuth up-arrow hyperoperations"
        }
      ],
      "tips": [
        "$2 \\uparrow\\uparrow 4 = 2^{16} = 65536$, whereas $2 \\uparrow\\uparrow 5 = 2^{65536}$ sits at the bound and $3 \\uparrow\\uparrow 4 = 3^{3^{27}}$ vastly exceeds it.",
        "Expressions exceeding the $2^{65536}$ bound fail cleanly with an informative overflow message rather than truncating."
      ],
      "examples": [
        {
          "in": "2↑↑4",
          "param": "",
          "out": "2↑↑4 = 65536",
          "desc": "Tetration 2^^4 = 65536",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "3^^3",
          "param": "",
          "out": "3↑↑3 = 7625597484987",
          "desc": "Caret syntax 3^^3 = 3^27 = 7625597484987",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Knuth up-arrow notation",
        "tetration",
        "pentation",
        "power tower",
        "hyperoperation",
        "a^^b",
        "Conway arrow prelude"
      ]
    }
  },
  "math-lookandsay": {
    "zh": {
      "what": "外观数列（Look-and-Say sequence，又称 Conway 数列，OEIS A005150）从种子串（默认 `1`）出发，每一步将当前数字串按连续相同数字分组读出「个数 + 数字」构成下一项，例如 `1 → 11 → 21 → 1211 → 111221`。",
      "principle": "读取种子 `seed`（不以 `0` 开头的正整数串，默认 `1`）与非负步数 `steps`（默认 `10`）。每步用游程扫描统计连续相同字符长度 $c$ 并拼接 `${c}${digit}`。由于 Conway 常数 $\\lambda \\approx 1.303577$ 导致长度呈指数增长，代码在每步生成前按 `cur.length * 2.1` 及总输出长度实时检查 `chars`（20M）与 `steps`（200M）预算。",
      "usage": "设置种子 `seed`（默认 `1`）和步数 `steps`（默认 `10`），输出从 `a(0)` 到 `a(steps)` 的全部项。\n\n```text\nseed=1, steps=5:\na(0) = 1\na(1) = 11\na(2) = 21\na(3) = 1211\na(4) = 111221\na(5) = 312211\n```",
      "formulas": [
        {
          "tex": "\\lim_{n \\to \\infty} \\frac{L_{n+1}}{L_n} = \\lambda \\approx 1.303577269",
          "caption": "Conway 常数：相邻项长度增长率极限"
        }
      ],
      "tips": [
        "除了 `22` 会原地停留在 `22` 外，任何不含数字大于 3 的正整数种子最终都只会包含数字 `1`、`2`、`3`。",
        "第 70 项已有约 2 亿位，因此大步数会很快触及输出字符预算而被拒绝。"
      ],
      "examples": [
        {
          "in": "1",
          "param": "seed=1 steps=5",
          "out": "a(0) = 1\na(1) = 11\na(2) = 21\na(3) = 1211\na(4) = 111221\na(5) = 312211",
          "desc": "经典种子 1 的前 6 项（a(0)..a(5)）",
          "run": {
            "dir": "run",
            "params": {
              "seed": "1",
              "steps": "5"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "外观数列",
        "Conway 数列",
        "读出数列",
        "Look-and-Say sequence",
        "Conway sequence",
        "Morris number sequence",
        "OEIS A005150"
      ]
    },
    "en": {
      "what": "The Look-and-Say sequence (Conway sequence, OEIS A005150) starts from a seed string (default `1`) and generates each next term by run-length reading groups of identical digits: `1, 11, 21, 1211, 111221, ...`.",
      "principle": "Takes positive digit string `seed` (no leading zero, default `1`) and non-negative integer `steps` (default `10`). Each step run-length encodes adjacent equal digits into `count + digit`. Because term lengths grow asymptotically by Conway's constant $\\lambda \\approx 1.303577$, `chars` (20M) and `steps` (200M) budgets are checked before and after each iteration.",
      "usage": "Set `seed` (default `1`) and `steps` (default `10`) to output `a(0)` through `a(steps)`.\n\n```text\nseed=1, steps=5 -> a(0)=1 ... a(5)=312211\n```",
      "formulas": [
        {
          "tex": "\\lim_{n \\to \\infty} \\frac{L_{n+1}}{L_n} = \\lambda \\approx 1.303577269",
          "caption": "Conway's constant: asymptotic length ratio"
        }
      ],
      "tips": [
        "Every sequence seeded with digits 1-3 (except `22`, which is fixed) never produces a digit larger than 3 (Cosmological Theorem).",
        "Because length grows ~30.36% per step, large `steps` quickly hit the 20M `chars` limit."
      ],
      "examples": [
        {
          "in": "1",
          "param": "seed=1 steps=5",
          "out": "a(0) = 1\na(1) = 11\na(2) = 21\na(3) = 1211\na(4) = 111221\na(5) = 312211",
          "desc": "Terms a(0) through a(5) from seed 1",
          "run": {
            "dir": "run",
            "params": {
              "seed": "1",
              "steps": "5"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Look-and-Say",
        "Conway sequence",
        "Morris sequence",
        "audioactive sequence",
        "OEIS A005150",
        "run-length sequence"
      ]
    }
  },
  "math-digitsum": {
    "zh": {
      "what": "各位数字和（Digit sum）$s(n)$ 与数字根（Digital root，OEIS A010888）$\\operatorname{dr}(n)$：先求非负整数十进制各位之和，再反复对位和折叠求和直至得到单个十进制数字（$0..9$）。",
      "principle": "实现先用 `big()` 解析非负整数 $n$（支持任意大数），校验 `chars` 和 `steps` 预算，然后直接累加各位数字计算一次位和，再调用 `digitalRoot(n)` 递归折叠至 `< 10n`。数学上正整数的数字根也等价于模 $9$ 的最小正剩余（若 $9 \\mid n$ 且 $n > 0$ 则为 $9$）。",
      "usage": "输入非负整数 `n`，同时返回各位数字和与一位数字根。\n\n```text\n输入: 9875\n输出: 位和(9875) = 29\n      数字根(9875) = 2\n```",
      "formulas": [
        {
          "tex": "s(n) = \\sum_{i=0}^{k-1} d_i, \\quad \\operatorname{dr}(n) = \\begin{cases} 0, & n = 0 \\\\ 1 + ((n - 1) \\bmod 9), & n > 0 \\end{cases}",
          "caption": "各位数字和与数字根模 9 闭式"
        }
      ],
      "tips": [
        "数字根可用于手工加乘验算（弃九法 / casting out nines）：$\\operatorname{dr}(a \\cdot b) = \\operatorname{dr}(\\operatorname{dr}(a)\\cdot\\operatorname{dr}(b))$。",
        "由于使用 `BigInt` 逐字符累加，可精确处理数千位大整数的位和与数字根。"
      ],
      "examples": [
        {
          "in": "9875",
          "param": "",
          "out": "位和(9875) = 29\n数字根(9875) = 2",
          "desc": "9+8+7+5=29，再折叠 2+9=11 → 2",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "0",
          "param": "",
          "out": "位和(0) = 0\n数字根(0) = 0",
          "desc": "0 的位和与数字根均为 0",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "位和",
        "数字根",
        "弃九法",
        "数根",
        "digit sum",
        "digital root",
        "casting out nines",
        "OEIS A010888"
      ]
    },
    "en": {
      "what": "Digit sum $s(n)$ and digital root $\\operatorname{dr}(n)$ (OEIS A010888): sums the base-10 digits of a non-negative integer and repeatedly folds the sum until a single digit ($0..9$) remains.",
      "principle": "Parses any non-negative `BigInt` `n`, checks `chars` and `steps` budgets, computes the first-level digit sum directly over characters, and recursively folds via `digitalRoot(n)` until `< 10n`. Mathematically $\\operatorname{dr}(n) = 1 + ((n-1) \\bmod 9)$ for $n > 0$.",
      "usage": "Enter a non-negative integer `n` to compute both its digit sum and single-digit root.\n\n```text\nInput: 9875\nOutput: 位和(9875) = 29\n        数字根(9875) = 2\n```",
      "formulas": [
        {
          "tex": "s(n) = \\sum_{i=0}^{k-1} d_i, \\quad \\operatorname{dr}(n) = \\begin{cases} 0, & n = 0 \\\\ 1 + ((n - 1) \\bmod 9), & n > 0 \\end{cases}",
          "caption": "Digit sum and modulo-9 closed form for digital root"
        }
      ],
      "tips": [
        "The digital root underlies casting out nines: $\\operatorname{dr}(ab) = \\operatorname{dr}(\\operatorname{dr}(a)\\operatorname{dr}(b))$.",
        "Character-wise `BigInt` folding supports arbitrarily large integers without floating-point overflow."
      ],
      "examples": [
        {
          "in": "9875",
          "param": "",
          "out": "位和(9875) = 29\n数字根(9875) = 2",
          "desc": "9875 -> digit sum 29 -> digital root 2",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "0",
          "param": "",
          "out": "位和(0) = 0\n数字根(0) = 0",
          "desc": "Zero has digit sum and digital root 0",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "digit sum",
        "digital root",
        "repeated digital sum",
        "casting out nines",
        "modulo 9 root",
        "OEIS A010888"
      ]
    }
  },
  "math-primenear": {
    "zh": {
      "what": "邻近素数查询给定整数 $n \\ge 3$ 两侧最接近的素数：小于 $n$ 的最大素数 `prev_prime(n)`、大于 $n$ 的最小素数 `next_prime(n)`，以及与 $n$ 距离最小者（等距时取较小素数）。",
      "principle": "读取 `BigInt` $n \\ge 3$（因为 $n \\le 2$ 时不存在严格小于 $n$ 的素数，直接报错）。分别从 $n-1$ 向下与从 $n+1$ 向上逐一用 12 基 Miller–Rabin（`isPrime`）探测素数，搜索步数受 `nodes`（2M）预算限制；比较 $n - p_{\\text{prev}} \\le p_{\\text{next}} - n$ 确定最近素数。",
      "usage": "输入整数 `n`（$n \\ge 3$，支持 `BigInt`）。\n\n```text\n输入: 1000\n输出:\nprev_prime(1000) = 997\nnext_prime(1000) = 1009\n最近素数 = 997\n```",
      "formulas": [
        {
          "tex": "p_{\\text{prev}}(n) = \\max\\{p \\in \\mathbb{P} : p < n\\}, \\quad p_{\\text{next}}(n) = \\min\\{p \\in \\mathbb{P} : p > n\\}",
          "caption": "前驱素数与后继素数定义"
        }
      ],
      "tips": [
        "若 $n$ 与前后素数等距（例如 $n=6$，两侧分别为 $5$ 和 $7$），代码按 `<=` 约定返回较小的 `5`。",
        "由素数定理，平均素数间隔约为 $\\ln n$，即使百位大整数通常也只需探测数十至数百次。"
      ],
      "examples": [
        {
          "in": "1000",
          "param": "",
          "out": "prev_prime(1000) = 997\nnext_prime(1000) = 1009\n最近素数 = 997",
          "desc": "1000 邻近素数 997 与 1009",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "6",
          "param": "",
          "out": "prev_prime(6) = 5\nnext_prime(6) = 7\n最近素数 = 5",
          "desc": "等距情况（5 与 7）默认取较小的 5",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "邻近素数",
        "前一个素数",
        "下一个素数",
        "最近素数",
        "previous prime",
        "next prime",
        "nearest prime"
      ]
    },
    "en": {
      "what": "Adjacent primes lookup finds the largest prime strictly below $n$ (`prev_prime`), the smallest prime strictly above $n$ (`next_prime`), and whichever is closest to $n$ (ties go to `prev_prime`).",
      "principle": "Requires `BigInt` $n \\ge 3$ (since no prime exists below $2$). Scans downward from $n-1$ and upward from $n+1$ using deterministic 12-base Miller–Rabin (`isPrime`) with `nodes` (2M) budget guards, then picks `prev` when $n - \\text{prev} \\le \\text{next} - n$.",
      "usage": "Enter an integer $n \\ge 3$ in `n` or the main input box.\n\n```text\nInput: 1000\nOutput:\nprev_prime(1000) = 997\nnext_prime(1000) = 1009\n最近素数 = 997\n```",
      "formulas": [
        {
          "tex": "p_{\\text{prev}}(n) = \\max\\{p \\in \\mathbb{P} : p < n\\}, \\quad p_{\\text{next}}(n) = \\min\\{p \\in \\mathbb{P} : p > n\\}",
          "caption": "Strict predecessor and successor primes around n"
        }
      ],
      "tips": [
        "On ties (such as $n=6$ between $5$ and $7$), the smaller prime `prev` is reported as nearest.",
        "Average prime gap near $n$ is $\\approx \\ln n$, so even multi-hundred-bit inputs usually finish quickly."
      ],
      "examples": [
        {
          "in": "1000",
          "param": "",
          "out": "prev_prime(1000) = 997\nnext_prime(1000) = 1009\n最近素数 = 997",
          "desc": "Primes flanking 1000 are 997 and 1009",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "6",
          "param": "",
          "out": "prev_prime(6) = 5\nnext_prime(6) = 7\n最近素数 = 5",
          "desc": "Tie-break between 5 and 7 chooses 5",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "nearest prime",
        "previous prime",
        "next prime",
        "adjacent primes",
        "closest prime",
        "prime neighbors"
      ]
    }
  },
  "math-bell": {
    "zh": {
      "what": "Bell 数 $B(n)$（OEIS A000110）表示将 $n$ 个不同元素的集合划分为任意个非空子集的总方案数，前几项为 $B(0)=1, B(1)=1, B(2)=2, B(3)=5, B(4)=15, B(5)=52$。",
      "principle": "实现采用经典的 **Bell 三角（Aitken 数组）**递推：$B(0)=1$，第 $i$ 行首元素取上一行末元素，随后 `next[j] = next[j-1] + row[j-1]`，全部使用 `BigInt` 精确累加，并在计算前依据渐近位数估算 `chars`（20M）及 $O(n^2)$ `bigSteps`（50M）预算。",
      "usage": "输入非负安全整数 `n`，输出精确的 Bell 数 $B(n)$。\n\n```text\n输入: 5\n输出: B(5) = 52\n```",
      "formulas": [
        {
          "tex": "B_{n+1} = \\sum_{k=0}^{n} \\binom{n}{k} B_k, \\quad B_0 = 1",
          "caption": "Bell 数二项卷积递推"
        },
        {
          "tex": "B_n = \\sum_{k=0}^{n} S(n,k), \\quad \\sum_{n=0}^{\\infty} \\frac{B_n}{n!} x^n = e^{e^x - 1}",
          "caption": "与第二类 Stirling 数及指数生成函数关系"
        }
      ],
      "tips": [
        "Bell 数等于对应第二类 Stirling 数之和：$B(n) = \\sum_{k=0}^n S(n,k)$。",
        "在数字逻辑或组合密码分析中，$B(n)$ 也等于 $n$ 元集合上全部等价关系的数目（以及带韵律诗行押韵模式数）。"
      ],
      "examples": [
        {
          "in": "5",
          "param": "",
          "out": "B(5) = 52",
          "desc": "B(5) = 52",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "15",
          "param": "",
          "out": "B(15) = 1382958545",
          "desc": "B(15) = 1382958545",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Bell 数",
        "贝尔数",
        "集合划分方案数",
        "Bell 三角",
        "Bell number",
        "Aitken array",
        "OEIS A000110"
      ]
    },
    "en": {
      "what": "The Bell number $B(n)$ (OEIS A000110) counts the total number of partitions of a set of $n$ labeled elements into non-empty subsets: $1, 1, 2, 5, 15, 52, \\dots$",
      "principle": "Uses the `BigInt` Bell triangle (Aitken's array) recurrence: each row starts with the last element of the previous row and fills `next[j] = next[j-1] + row[j-1]`, taking $O(n^2)$ operations guarded by asymptotic digit `chars` and `bigSteps` budgets.",
      "usage": "Enter a non-negative integer `n` to compute $B(n)$ exactly.\n\n```text\nInput: 5\nOutput: B(5) = 52\n```",
      "formulas": [
        {
          "tex": "B_{n+1} = \\sum_{k=0}^{n} \\binom{n}{k} B_k, \\quad B_0 = 1",
          "caption": "Binomial recurrence for Bell numbers"
        },
        {
          "tex": "B_n = \\sum_{k=0}^{n} S(n,k), \\quad \\sum_{n=0}^{\\infty} \\frac{B_n}{n!} x^n = e^{e^x - 1}",
          "caption": "Sum of Stirling numbers of the second kind and EGF"
        }
      ],
      "tips": [
        "$B(n)$ equals the number of equivalence relations on an $n$-element set.",
        "Dobinski's formula also expresses $B(n) = \\frac{1}{e} \\sum_{k=0}^{\\infty} \\frac{k^n}{k!}$."
      ],
      "examples": [
        {
          "in": "5",
          "param": "",
          "out": "B(5) = 52",
          "desc": "B(5) = 52 partitions of a 5-element set",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "15",
          "param": "",
          "out": "B(15) = 1382958545",
          "desc": "B(15) = 1382958545",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Bell number",
        "Bell triangle",
        "Aitken array",
        "set partitions count",
        "exponential numbers",
        "OEIS A000110"
      ]
    }
  },
  "math-binom": {
    "zh": {
      "what": "二项式系数（组合数）$\\binom{n}{k} = C(n,k)$ 表示从 $n$ 个不同元素中无序选出 $k$ 个的方案数；当 $k < 0$ 或 $k > n$ 或 $n < 0$ 时按组合约定返回 $0$。",
      "principle": "解析格式 `n,k`（支持中英文逗号），利用对称性令 $k' = \\min(k, n-k)$，先以对数估算十进制位数 `kNum * log10Big(n) - log10Factorial(kNum) + 1` 校验 `bigSteps` 与 `chars` 预算，再调用 `binom(n, k)` 以 `BigInt` 逐项乘除 `(r * (n - i)) / (i + 1n)` 精确求值（每步必整除）。",
      "usage": "在参数 `nk` 或主输入框输入 `n,k`（逗号分隔两个整数）。\n\n```text\n输入: 52,5\n输出: C(52,5) = 2598960\n```",
      "formulas": [
        {
          "tex": "\\binom{n}{k} = \\frac{n!}{k!(n-k)!} = \\prod_{i=0}^{k-1} \\frac{n - i}{i + 1} \\quad (0 \\le k \\le n)",
          "caption": "组合数阶乘与连乘计算式"
        }
      ],
      "tips": [
        "由于利用了对称性 $C(n,k) = C(n, n-k)$，即使 $n$ 很大但 $k$（或 $n-k$）很小（如 `1000000,3`）也能瞬时精确返回。",
        "逐项先乘后除保证了每一步除法都恰好整除，不会出现中间分数或浮点舍入误差。"
      ],
      "examples": [
        {
          "in": "52,5",
          "param": "",
          "out": "C(52,5) = 2598960",
          "desc": "52 张扑克选 5 张的组合数",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "100,50",
          "param": "",
          "out": "C(100,50) = 100891344545564193334812497256",
          "desc": "BigInt 精确计算 C(100,50)",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "组合数",
        "二项式系数",
        "C(n,k)",
        "nCr",
        "binomial coefficient",
        "combinations count",
        "choose function"
      ]
    },
    "en": {
      "what": "The binomial coefficient $\\binom{n}{k} = C(n,k)$ counts the ways to choose an unordered subset of $k$ elements from $n$ distinct elements, returning `0` when $n<0$, $k<0$, or $k>n$.",
      "principle": "Parses comma-separated `n,k`, exploits symmetry $k' = \\min(k, n-k)$, checks `bigSteps` and `chars` budgets using Stirling digit estimates, and evaluates `binom(n, k)` exactly in `BigInt` via the iterative product `(r * (n - i)) / (i + 1n)`.",
      "usage": "Enter `n,k` in parameter `nk` or the main input field.\n\n```text\nInput: 52,5\nOutput: C(52,5) = 2598960\n```",
      "formulas": [
        {
          "tex": "\\binom{n}{k} = \\frac{n!}{k!(n-k)!} = \\prod_{i=0}^{k-1} \\frac{n - i}{i + 1} \\quad (0 \\le k \\le n)",
          "caption": "Iterative exact formula for binomial coefficients"
        }
      ],
      "tips": [
        "Symmetry $C(n,k)=C(n,n-k)$ allows huge $n$ with small $k$ or small $n-k$ to compute instantly.",
        "Multiplying by $(n-i)$ before dividing by $(i+1)$ guarantees exact integer division at every step."
      ],
      "examples": [
        {
          "in": "52,5",
          "param": "",
          "out": "C(52,5) = 2598960",
          "desc": "Number of 5-card poker hands C(52,5)",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "100,50",
          "param": "",
          "out": "C(100,50) = 100891344545564193334812497256",
          "desc": "Exact BigInt central binomial C(100,50)",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "binomial coefficient",
        "n choose k",
        "nCr",
        "C(n,k)",
        "combination count",
        "Pascal entry"
      ]
    }
  },
  "math-factorial": {
    "zh": {
      "what": "阶乘 $n!$（Factorial，OEIS A000142）定义为所有不超过 $n$ 的正整数之积，约定 $0! = 1$；用于排列计数、级数展开系数与组合恒等式。",
      "principle": "本实现为异步大数分块分治乘法（`factorialBigAsync`，每块 65,536 项做平衡二叉树乘积 `rangeProduct` 并让出事件循环避免卡死）。展开前先由 `assertFactorialBudget` 依据 Stirling 近似与当前内存预算（及 V8 单字符串 5 亿字符硬限）校核是否可展开，超限明确报错；当结果位数超过 $10^6$ 位时输出首尾各 2000 位并附完整文本下载文件。",
      "usage": "输入非负整数 `n`（在参数 `n` 或主输入框）。若只需估算超大 $n!$ 的位数和内存，请先使用 `阶乘位数与规模估算`。\n\n```text\n输入: 10\n输出: 10! = 3628800\n      （7 位）\n```",
      "formulas": [
        {
          "tex": "n! = \\prod_{k=1}^{n} k, \\quad 0! = 1",
          "caption": "阶乘定义"
        },
        {
          "tex": "\\ln(n!) \\approx n\\ln n - n + \\frac{1}{2}\\ln(2\\pi n) + \\frac{1}{12n}",
          "caption": "用于位数与内存估算的 Stirling 级数"
        }
      ],
      "tips": [
        "分治乘积把树深降到 $O(\\log n)$，使数十万位阶乘在浏览器中也能在数秒内精确算出。",
        "若展开被预算拒绝，不会截断或返回近似值，可改用 `math-factorialscale` 查看精确位数与前 12 位有效数字。"
      ],
      "examples": [
        {
          "in": "10",
          "param": "",
          "out": "10! = 3628800\n（7 位）",
          "desc": "10! = 3628800（7 位）",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "0",
          "param": "",
          "out": "0! = 1\n（1 位）",
          "desc": "空积约定 0! = 1",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "阶乘",
        "大数阶乘",
        "分治阶乘",
        "n!",
        "factorial",
        "BigInt factorial",
        "OEIS A000142"
      ]
    },
    "en": {
      "what": "The factorial $n!$ (OEIS A000142) is the product of all positive integers up to $n$, with $0! = 1$.",
      "principle": "Runs asynchronously via block-wise divide-and-conquer `BigInt` multiplication (`factorialBigAsync` with block size 65,536 and binary-splitting `rangeProduct`). Before expanding, `assertFactorialBudget` estimates digit count via Stirling's approximation and checks both available heap budget and V8's ~500M-character string ceiling, rejecting infeasible sizes cleanly; results over 1M digits show the first/last 2,000 digits alongside a downloadable `.txt` file.",
      "usage": "Enter a non-negative integer `n` in parameter `n` or the main input field.\n\n```text\nInput: 10\nOutput: 10! = 3628800\n        （7 位）\n```",
      "formulas": [
        {
          "tex": "n! = \\prod_{k=1}^{n} k, \\quad 0! = 1",
          "caption": "Factorial definition"
        },
        {
          "tex": "\\ln(n!) \\approx n\\ln n - n + \\frac{1}{2}\\ln(2\\pi n) + \\frac{1}{12n}",
          "caption": "Stirling series used for digit and memory estimation"
        }
      ],
      "tips": [
        "Binary-splitting multiplication drastically speeds up large `BigInt` factorials compared to linear multiplication.",
        "For enormous $n$ rejected by the memory gate, use `math-factorialscale` to inspect digit counts and leading digits instantaneously."
      ],
      "examples": [
        {
          "in": "10",
          "param": "",
          "out": "10! = 3628800\n（7 位）",
          "desc": "10! = 3628800 (7 digits)",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "0",
          "param": "",
          "out": "0! = 1\n（1 位）",
          "desc": "Empty product convention 0! = 1",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "factorial",
        "n!",
        "BigInt factorial",
        "binary splitting factorial",
        "OEIS A000142",
        "large factorial"
      ]
    }
  },
  "math-factorialscale": {
    "zh": {
      "what": "阶乘位数与规模估算工具在不实际展开 $n!$ 的前提下，瞬间计算任意安全非负整数 $n$（$n \\le 2^{53}-1$）的 $n!$ 十进制位数、二进制位数、文本体积、展开估算内存及前 12 位有效数字。",
      "principle": "直接调用 `log10Factorial(n)`（对 $n < 10$ 精确算对数，对 $n \\ge 10$ 使用带 $1/(12n) - 1/(360n^3) + 1/(1260n^5)$ 修正项的 Stirling 级数）求得 $\\log_{10}(n!)$：整数部分 $+1$ 即十进制位数，$\\lceil \\log_{10}(n!)/\\log_{10} 2 \\rceil$ 即二进制位数，小数部分 $10^{\\{\\log_{10}(n!)\\}+11}$ 给出前 12 位有效数字近似，并对照 V8 5 亿字符上限与 `factorialBudgetBytes()` 给出能否展开的结论。",
      "usage": "输入非负安全整数 `n`（如 `3999999990`），无需等待展开即可查看规模报告。\n\n```text\n输入: 100000\n输出:\nn = 100000\nn! 十进制位数：456,574\n...\n```",
      "formulas": [
        {
          "tex": "\\log_{10}(n!) \\approx \\frac{1}{\\ln 10}\\!\\left(\\left(n+\\frac{1}{2}\\right)\\ln n - n + \\frac{1}{2}\\ln(2\\pi) + \\frac{1}{12n} - \\frac{1}{360n^3} + \\frac{1}{1260n^5}\\right)",
          "caption": "高精度 Stirling 对数级数展开"
        }
      ],
      "tips": [
        "在准备展开上万乃至百万级阶乘前，先用本工具确认内存预算与文本大小，可避免浏览器内存触顶。",
        "由于不分配大整数数组，本工具时间复杂度恒为 $O(1)$，对 $n \\approx 4\\times 10^9$ 也能秒级响应。"
      ],
      "examples": [
        {
          "in": "100000",
          "param": "",
          "out": "n = 100000\nn! 十进制位数：456,574\nn! 二进制位数：1,516,705\n十进制文本约：445.9 KiB\n展开估算内存：9.4 MiB（当前预算 512.0 MiB）\n结论：在当前内存预算内，可展开\n前 12 位有效数字（近似）：282422940747",
          "desc": "100000! 的位数与前 12 位有效数字估算",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "3999999990",
          "param": "",
          "out": "n = 3999999990\nn! 十进制位数：36,671,061,947\nn! 二进制位数：121,818,630,951\n十进制文本约：34.15 GiB\n展开估算内存：109.30 GiB（当前预算 512.0 MiB）\n结论：超过 V8 单字符串上限，不能一次展开\n前 12 位有效数字（近似）：755726346362",
          "desc": "评估百亿位级阶乘是否超出 V8 单字符串上限",
          "run": {
            "dir": "run",
            "params": {},
            "match": "contains"
          }
        }
      ],
      "aka": [
        "阶乘位数估算",
        "阶乘规模",
        "Stirling 近似",
        "大阶乘前导数字",
        "factorial digits",
        "Stirling approximation",
        "factorial scale"
      ]
    },
    "en": {
      "what": "Factorial Scale Estimator computes the decimal digit count, bit length, estimated memory footprint, expandability verdict, and leading 12 significant digits of $n!$ in $O(1)$ time without expanding $n!$.",
      "principle": "Evaluates `log10Factorial(n)` using exact logs for $n<10$ and Stirling's series with $1/(12n) - 1/(360n^3) + 1/(1260n^5)$ correction terms for $n \\ge 10$ across all safe integers $0 \\le n \\le 2^{53}-1$. The fractional part of $\\log_{10}(n!)$ yields the leading 12 digits, while the integer part determines decimal digits, bits, and whether expansion fits within `factorialBudgetBytes()` and V8's 500M-char limit.",
      "usage": "Enter any non-negative safe integer `n` to inspect the scale of $n!$ immediately.\n\n```text\nInput: 100000\nOutput: 456,574 decimal digits, bit length, memory estimate, and leading 12 digits\n```",
      "formulas": [
        {
          "tex": "\\log_{10}(n!) \\approx \\frac{1}{\\ln 10}\\!\\left(\\left(n+\\frac{1}{2}\\right)\\ln n - n + \\frac{1}{2}\\ln(2\\pi) + \\frac{1}{12n} - \\frac{1}{360n^3} + \\frac{1}{1260n^5}\\right)",
          "caption": "High-accuracy Stirling log-factorial expansion"
        }
      ],
      "tips": [
        "Run this $O(1)$ check before expanding large factorials to verify memory and string-length feasibility.",
        "The leading-digit estimate is approximate because Stirling truncation error grows with the fractional boundary."
      ],
      "examples": [
        {
          "in": "100000",
          "param": "",
          "out": "n = 100000\nn! 十进制位数：456,574\nn! 二进制位数：1,516,705\n十进制文本约：445.9 KiB\n展开估算内存：9.4 MiB（当前预算 512.0 MiB）\n结论：在当前内存预算内，可展开\n前 12 位有效数字（近似）：282422940747",
          "desc": "Scale report for 100000!",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "3999999990",
          "param": "",
          "out": "n = 3999999990\nn! 十进制位数：36,671,061,947\nn! 二进制位数：121,818,630,951\n十进制文本约：34.15 GiB\n展开估算内存：109.30 GiB（当前预算 512.0 MiB）\n结论：超过 V8 单字符串上限，不能一次展开\n前 12 位有效数字（近似）：755726346362",
          "desc": "Instant O(1) scale estimate for ~4e9!",
          "run": {
            "dir": "run",
            "params": {},
            "match": "contains"
          }
        }
      ],
      "aka": [
        "factorial digit count",
        "factorial scale",
        "Stirling approximation",
        "log10(n!)",
        "leading digits of factorial",
        "factorial size estimator"
      ]
    }
  },
  "math-rpn": {
    "zh": {
      "what": "逆波兰表示法（Reverse Polish Notation, RPN，又称后缀表达式）将运算符写在操作数之后（如 `3 4 + 2 *` 表示 `(3 + 4) * 2 = 14`），无需括号即可无歧义表达任意优先级。",
      "principle": "按空白符切分记号后使用操作数栈求值：整数直接入栈为 `BigInt`，遇到 `+ - * / % ^` 则弹出右操作数 `b` 与左操作数 `a` 并统一转化为约分有理数 `{ n, d }`（基于 `BigInt` 分子分母与 `gcdB` 约分）进行精确运算。其中 `%` 仅允许整数操作数，`^` 仅允许非负整数指数（带 `chars`/`bigSteps` 幂预算），最终结果若为非整数有理数还会附带 24 位十进制展开；栈长度不为 1 则报错。",
      "usage": "输入空格分隔的 RPN 后缀表达式，支持整数（含负整数）及 `+` `-` `*` `/` `%` `^`。\n\n```text\n输入: 3 4 + 2 *\n输出: 3 4 + 2 * = 14\n```",
      "formulas": [
        {
          "tex": "a\\; b\\; \\mathrm{op} \\iff (a \\;\\mathrm{op}\\; b), \\quad \\frac{p}{q} \\in \\mathbb{Q} \\; (\\gcd(|p|,q)=1)",
          "caption": "RPN 栈式归约与精确有理数表示"
        }
      ],
      "tips": [
        "除法 `/` 保留精确分数（例如 `1 3 / 1 6 / +` 得 `1/2`），不会像普通计算器那样产生 `0.333333...` 舍入误差。",
        "二元非交换运算 `a b -` 与 `a b /` 按栈序计算 $a - b$ 和 $a / b$，注意操作数顺序。"
      ],
      "examples": [
        {
          "in": "3 4 + 2 *",
          "param": "",
          "out": "3 4 + 2 * = 14",
          "desc": "基本后缀表达式 (3 + 4) * 2 = 14",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "1 3 / 1 6 / +",
          "param": "",
          "out": "1 3 / 1 6 / + = 0.5",
          "desc": "精确分数累加 1/3 + 1/6 = 1/2",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "逆波兰表示法",
        "后缀表达式",
        "RPN 计算器",
        "栈式求值",
        "Reverse Polish Notation",
        "postfix expression",
        "stack evaluator"
      ]
    },
    "en": {
      "what": "Reverse Polish Notation (RPN / postfix notation) places operators after their operands (e.g., `3 4 + 2 *` for `(3 + 4) * 2 = 14`), eliminating parentheses and precedence ambiguity.",
      "principle": "Splits tokens by whitespace and evaluates with a stack of `BigInt` integers promoted to exact reduced rationals `{ n, d }` on `+ - * / ^`. Modulo `%` requires integer operands and `^` requires non-negative integer exponents with `chars`/`bigSteps` budget guards; rational results also show an exact or 24-digit decimal expansion.",
      "usage": "Enter whitespace-separated integer tokens and operators `+ - * / % ^`.\n\n```text\nInput: 3 4 + 2 *\nOutput: 3 4 + 2 * = 14\n```",
      "formulas": [
        {
          "tex": "a\\; b\\; \\mathrm{op} \\iff (a \\;\\mathrm{op}\\; b), \\quad \\frac{p}{q} \\in \\mathbb{Q} \\; (\\gcd(|p|,q)=1)",
          "caption": "Postfix stack reduction with exact BigInt rationals"
        }
      ],
      "tips": [
        "Division `/` stays exact as a reduced fraction (so `1 3 / 1 6 / +` yields `0.5`, with no floating-point drift).",
        "Non-commutative operators `a b -` and `a b /` compute `a - b` and `a / b`, not the reverse."
      ],
      "examples": [
        {
          "in": "3 4 + 2 *",
          "param": "",
          "out": "3 4 + 2 * = 14",
          "desc": "Evaluate (3 + 4) * 2 = 14",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "1 3 / 1 6 / +",
          "param": "",
          "out": "1 3 / 1 6 / + = 0.5",
          "desc": "Exact rational sum 1/3 + 1/6 = 0.5",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Reverse Polish Notation",
        "RPN",
        "postfix calculator",
        "stack arithmetic",
        "Lukasiewicz postfix",
        "rational RPN"
      ]
    }
  },
  "math-basefactorial": {
    "zh": {
      "what": "阶乘进制（Factorial number system / Factoradic）是一种变基记数系统，用基 $1!, 2!, 3!, \\dots$ 表示非负整数：右起第 $i$ 位（1 起）的位权为 $i!$ 且数字满足 $0 \\le d_i \\le i$，例如 $463 = 3\\cdot 5! + 4\\cdot 4! + 1\\cdot 3! + 0\\cdot 2! + 1\\cdot 1! = [3,4,1,0,1]_!$。",
      "principle": "若输入纯十进制数字串，则以 `BigInt` 依次除以 `2n, 3n, 4n, ...` 取余数构造由高位到低位（跳过恒为 0 的 `0!` 位）的系数列表并附逐项阶乘展开校验；若输入 `[3,4,1,0,1]` 或逗号/空格分隔的数字列表，则从高位权 $k!$ 起逐位验证 $0 \\le d_i \\le \\text{pos}$ 并累乘求和还原十进制 `BigInt`。",
      "usage": "输入十进制非负整数自动转为阶乘进制，或输入逗号/空格分隔的阶乘进制位（可带方括号或 `!`）还原为十进制。\n\n```text\n十进制→阶乘进制: 463\n阶乘进制→十进制: 3,4,1,0,1\n```",
      "formulas": [
        {
          "tex": "N = \\sum_{i=1}^{k} d_i \\cdot i!, \\quad 0 \\le d_i \\le i",
          "caption": "阶乘进制唯一展开定理（省略恒为 0 的 0! 位）"
        }
      ],
      "tips": [
        "阶乘进制与排列的 Lehmer 码（Cantor 展开）一一对应，可直接用于对 $n!$ 个排列进行字典序编解码。",
        "注意这里采用紧凑记法（不含末位 `0!` 位），所以 `1` 表示为 `[1]` 而非 `[1,0]`。"
      ],
      "examples": [
        {
          "in": "463",
          "param": "",
          "out": "463 = [3,4,1,0,1]_阶乘进制\n校验：3×5! + 4×4! + 1×3! + 0×2! + 1×1! = 463",
          "desc": "463 转阶乘进制 [3,4,1,0,1]",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "3,4,1,0,1",
          "param": "",
          "out": "[3,4,1,0,1]_阶乘进制 = 463",
          "desc": "阶乘进制位还原十进制 463",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "阶乘进制",
        "Factoradic",
        "Factorial number system",
        "Lehmer code digits",
        "变基表示",
        "OEIS A007623"
      ]
    },
    "en": {
      "what": "The factorial number system (factoradic, OEIS A007623) is a mixed-radix representation using weights $1!, 2!, 3!, \\dots$ where digit $d_i$ at position $i$ from the right satisfies $0 \\le d_i \\le i$; for instance, $463 = 3\\cdot 5! + 4\\cdot 4! + 1\\cdot 3! + 0\\cdot 2! + 1\\cdot 1!$.",
      "principle": "Pure decimal digits trigger `BigInt` conversion by successive division by `2n, 3n, ...` (omitting the always-zero $0!$ place) with an explicit expansion check. Comma/space-separated digit lists (optionally wrapped in brackets or trailing `!`) validate $0 \\le d_i \\le i$ at every position and reconstruct the `BigInt` value.",
      "usage": "Enter a non-negative decimal integer to encode, or comma/space-separated factoradic digits to decode.\n\n```text\nDecimal to factoradic: 463\nFactoradic to decimal: 3,4,1,0,1\n```",
      "formulas": [
        {
          "tex": "N = \\sum_{i=1}^{k} d_i \\cdot i!, \\quad 0 \\le d_i \\le i",
          "caption": "Unique factoradic representation (1!-based places)"
        }
      ],
      "tips": [
        "Factoradic digits correspond directly to Lehmer codes for indexing permutations in lexicographic order.",
        "The trailing $0!$ digit (always 0) is omitted, so `1` encodes as `[1]`."
      ],
      "examples": [
        {
          "in": "463",
          "param": "",
          "out": "463 = [3,4,1,0,1]_阶乘进制\n校验：3×5! + 4×4! + 1×3! + 0×2! + 1×1! = 463",
          "desc": "Convert 463 to factoradic [3,4,1,0,1]",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "3,4,1,0,1",
          "param": "",
          "out": "[3,4,1,0,1]_阶乘进制 = 463",
          "desc": "Decode factoradic digits back to 463",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "factorial number system",
        "factoradic",
        "mixed-radix factorial",
        "Lehmer code",
        "OEIS A007623",
        "factorial base"
      ]
    }
  },
  "math-negabase": {
    "zh": {
      "what": "负进制（Negative base，又称 negabinary / negadecimal 等，基 $b \\in \\{-2, -3, \\dots, -10\\}$）无需正负号即可统一表示所有正负整数，例如 $6 = 11010_{(-2)}$、$-15 = 195_{(-10)}$。",
      "principle": "参数 `base` 传入 $2..10$（或 $-2..-10$，代码统一取绝对值再乘 `-1n` 得负基 `base`）。`dir=to` 时以 `BigInt` 反复求 `r = x % base; x /= base`，若余数 `r < 0n` 则调整 `r -= base; x += 1n` 以保证每位数字均落在 $0 \\le d < |b|$；`dir=from` 时自右向左按负基幂次展开，还支持带 `¯` 前缀的负数字位记法（仅基 $\\le -3$）。",
      "usage": "设置参数 `base`（`2`..`10` 表示负基 `-2`..`-10`）与 `dir`（`to` 十进制→负进制 / `from` 负进制→十进制），输入数值 `v`。\n\n```text\n十进制→负二进制: v=6, base=2, dir=to      → 11010\n负十进制→十进制: v=195, base=10, dir=from → -15\n```",
      "formulas": [
        {
          "tex": "N = \\sum_{i=0}^{k-1} d_i (-B)^i, \\quad 0 \\le d_i < B,\\; B \\in \\{2,3,\\dots,10\\}",
          "caption": "负基展开表示（无需独立负号）"
        }
      ],
      "tips": [
        "因为基数为负，任何非零负整数都只需非负数字位 $0..B-1$ 即可表示（如 $-1_{(-2)} = 11$，$-2_{(-2)} = 10$）。",
        "若用 `d2-baseconv`，还支持更宽负基范围（$-2..-36$）；本工具专注 $-2..-10$ 与 `¯` 负数字位兼容。"
      ],
      "examples": [
        {
          "in": "6",
          "param": "base=2 dir=to",
          "out": "6 = 11010_(基 -2)",
          "desc": "6 在负二进制下为 11010",
          "run": {
            "dir": "run",
            "params": {
              "base": "2",
              "dir": "to"
            },
            "match": "exact"
          }
        },
        {
          "in": "11010",
          "param": "base=2 dir=from",
          "out": "11010_(基 -2) = 6",
          "desc": "负二进制 11010 还原为 6",
          "run": {
            "dir": "run",
            "params": {
              "base": "2",
              "dir": "from"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "负进制",
        "负二进制",
        "负十进制",
        "negabinary",
        "negadecimal",
        "negative base",
        "base -2"
      ]
    },
    "en": {
      "what": "Negative-base positional systems (negabinary, negadecimal, etc., with base $-B$ for $B \\in \\{2,\\dots,10\\}$) represent both positive and negative integers without a leading minus sign, e.g., $6 = 11010_{(-2)}$.",
      "principle": "Takes `base` ($2..10$, interpreted as $-2..-10$) and `dir` (`to` or `from`). In `to` mode, `BigInt` division adjusts negative remainders (`if r < 0: r -= base, x += 1`) so every digit satisfies $0 \\le d < B$. In `from` mode, digits (including `¯`-prefixed negative digits for $|\\text{base}| \\ge 3$) are evaluated against powers of `-B`.",
      "usage": "Set `base` (`2`..`10` representing `-2`..`-10`) and `dir` (`to` or `from`), and provide input `v`.\n\n```text\nTo negabinary:   v=6, base=2, dir=to      -> 11010\nFrom negabinary: v=11010, base=2, dir=from -> 6\n```",
      "formulas": [
        {
          "tex": "N = \\sum_{i=0}^{k-1} d_i (-B)^i, \\quad 0 \\le d_i < B,\\; B \\in \\{2,3,\\dots,10\\}",
          "caption": "Negative-base positional expansion"
        }
      ],
      "tips": [
        "Every integer (positive or negative) has a unique representation using digits $0..B-1$ with no sign bit.",
        "For negative bases beyond `-10` (down to `-36`), use `d2-baseconv`."
      ],
      "examples": [
        {
          "in": "6",
          "param": "base=2 dir=to",
          "out": "6 = 11010_(基 -2)",
          "desc": "Convert 6 to base -2 (11010)",
          "run": {
            "dir": "run",
            "params": {
              "base": "2",
              "dir": "to"
            },
            "match": "exact"
          }
        },
        {
          "in": "11010",
          "param": "base=2 dir=from",
          "out": "11010_(基 -2) = 6",
          "desc": "Decode base -2 string 11010 back to 6",
          "run": {
            "dir": "run",
            "params": {
              "base": "2",
              "dir": "from"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "negative base",
        "negabinary",
        "negadecimal",
        "base -2",
        "base -10",
        "signed-digit negative radix"
      ]
    }
  },
  "math-fraction": {
    "zh": {
      "what": "精确分数四则运算工具对两个有理分数 $a/b$ 与 $c/d$ 执行 `+`、`-`、`*`（或 `×`）、`:`（或 `÷`、`/`），返回约分后的最简分数、精确有限小数或 24 位近似小数。",
      "principle": "正则匹配双分数算式 `a/b <op> c/d`（支持负分子或负分母，拒绝零分母及零除数），将分子分母转为 `BigInt` 交叉通分或乘除，再用欧几里得算法 `gcdB` 化为最简分数（分母恒正）。若最简分母非 `1`，调用 `decimalOfFraction` 检查分母去尽因子 $2,5$ 后是否为 $1$：仅含 $2,5$ 时给出精确有限小数，否则给出 24 位有效数字小数并明确标注「近似」。",
      "usage": "输入格式 `a/b <op> c/d`，其中操作符支持 `+`、`-`、`*`、`×`、`:`、`÷`（注意用 `:` 或 `÷` 表示分数间除法）。\n\n```text\n输入: 1/6 + 1/4\n输出: 1/6 + 1/4 = 5/12（≈ 0.416666666666666666666666…，精确分数 5/12；循环/超长小数按 24 位显示）\n```",
      "formulas": [
        {
          "tex": "\\frac{a}{b} \\pm \\frac{c}{d} = \\frac{ad \\pm bc}{bd}, \\quad \\frac{a}{b} \\cdot \\frac{c}{d} = \\frac{ac}{bd}, \\quad \\frac{a/b}{c/d} = \\frac{ad}{bc}",
          "caption": "有理数四则运算法则（结果再除以 gcd 化最简）"
        }
      ],
      "tips": [
        "两分数相除请用 `:` 或 `÷`（如 `2/3 : 4/5`），不要写成 `2/3 / 4/5`。",
        "只有最简分母仅含素因子 $2$ 和 $5$ 时十进制展开才是有限精确的，其余情形都会保留精确分数并用 `≈` 标记小数截断。"
      ],
      "examples": [
        {
          "in": "1/6 + 1/4",
          "param": "",
          "out": "1/6 + 1/4 = 5/12（≈ 0.416666666666666666666666…，精确分数 5/12；循环/超长小数按 24 位显示）",
          "desc": "异分母分数相加化简为 5/12",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "3/8 * 2/5",
          "param": "",
          "out": "3/8 * 2/5 = 3/20（= 0.15）",
          "desc": "分数乘法得精确有限小数 0.15",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "分数计算",
        "分数约分",
        "最简分数",
        "有理数四则",
        "fraction arithmetic",
        "rational reduction",
        "exact fraction calculator"
      ]
    },
    "en": {
      "what": "Exact Fraction Arithmetic computes `+`, `-`, `*` (`×`), and `:` (`÷`) on two fractions `a/b` and `c/d`, reducing the result to lowest terms and reporting either an exact terminating decimal or a 24-digit decimal approximation.",
      "principle": "Parses `a/b <op> c/d` into `BigInt` numerators and positive denominators (rejecting zero denominators or division by zero), evaluates exact cross-multiplied arithmetic, reduces via `gcdB`, and checks `d` for prime factors other than $2$ and $5$ in `decimalOfFraction` to distinguish exact terminating decimals from 24-digit truncated decimals.",
      "usage": "Enter `a/b <op> c/d` using `+`, `-`, `*`, `×`, `:`, or `÷`.\n\n```text\nInput: 1/6 + 1/4\nOutput: 1/6 + 1/4 = 5/12 (with 24-digit decimal approximation)\n```",
      "formulas": [
        {
          "tex": "\\frac{a}{b} \\pm \\frac{c}{d} = \\frac{ad \\pm bc}{bd}, \\quad \\frac{a}{b} \\cdot \\frac{c}{d} = \\frac{ac}{bd}, \\quad \\frac{a/b}{c/d} = \\frac{ad}{bc}",
          "caption": "Exact rational operations reduced by GCD"
        }
      ],
      "tips": [
        "Use `:` or `÷` between two fractions for division (e.g., `2/3 : 4/5`), rather than a third `/`.",
        "Decimals are exact iff the reduced denominator has the form $2^u 5^v$."
      ],
      "examples": [
        {
          "in": "1/6 + 1/4",
          "param": "",
          "out": "1/6 + 1/4 = 5/12（≈ 0.416666666666666666666666…，精确分数 5/12；循环/超长小数按 24 位显示）",
          "desc": "Exact sum 5/12 with decimal preview",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "3/8 * 2/5",
          "param": "",
          "out": "3/8 * 2/5 = 3/20（= 0.15）",
          "desc": "Terminating decimal product 3/20 = 0.15",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "fraction calculator",
        "fraction reduction",
        "exact rational arithmetic",
        "lowest terms",
        "terminating decimal check",
        "rational fraction ops"
      ]
    }
  },
  "math-stats": {
    "zh": {
      "what": "描述统计（Descriptive Statistics）一次性给出数值样本的集中趋势与离散度摘要：样本量、总和、算术平均、中位数、总体/样本方差与标准差、四分位数 $Q_1/Q_2/Q_3$ 与四分位距 $\\mathrm{IQR}$、几何平均、调和平均及极差。",
      "principle": "将空白/逗号/分号分隔的有限实数解析为样本数组（全部为安全整数时用 `BigInt` 精确求总和，否则使用 Kahan 补偿求和防止大数吞小数误差），用 Welford 在线算法精确计算总体方差 `m2 / n` 与样本方差 `m2 / (n - 1)`，用线性插值分位数计算 $Q_1, Q_2, Q_3$；当存在非正数时几何平均与调和平均标为无定义。",
      "usage": "在参数 `nums` 或主输入框输入以空格、逗号或分号分隔的数字列表。\n\n```text\n输入: 2 4 4 4 5 5 7 9\n输出: n=8，总和=40，算术平均=5，中位数=4.5，总体标准差=2...\n```",
      "formulas": [
        {
          "tex": "\\bar{x} = \\frac{1}{n}\\sum_{i=1}^{n} x_i, \\quad s^2 = \\frac{1}{n-1}\\sum_{i=1}^{n}(x_i - \\bar{x})^2, \\quad \\sigma^2 = \\frac{1}{n}\\sum_{i=1}^{n}(x_i - \\bar{x})^2",
          "caption": "样本均值、样本方差与总体方差"
        },
        {
          "tex": "G = \\left(\\prod_{i=1}^{n} x_i\\right)^{1/n}, \\quad H = \\frac{n}{\\sum_{i=1}^{n} x_i^{-1}} \\quad (x_i > 0)",
          "caption": "几何平均与调和平均"
        }
      ],
      "tips": [
        "Welford 单遍方差算法比经典的 $\\overline{x^2} - \\bar{x}^2$ 更具数值稳定性，能避免大偏移量下的灾难性抵消。",
        "若只需某一项或加权平均、众数、任意分位数，可使用功能更细分的 `d2-stats`。"
      ],
      "examples": [
        {
          "in": "2 4 4 4 5 5 7 9",
          "param": "",
          "out": "n = 8，总和 = 40\n算术平均 = 5\n中位数 = 4.5\n方差（总体）= 4，标准差（总体）= 2\n方差（样本）= 4.5714285714，标准差（样本）= 2.1380899353\nQ1 = 4，Q2 = 4.5，Q3 = 5.5，IQR = 1.5\n几何平均 = 4.603215596\n调和平均 = 4.2017507295\n最小 = 2，最大 = 9，极差 = 7",
          "desc": "经典方差与标准差示例数据",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "描述统计",
        "方差标准差",
        "四分位数",
        "几何调和平均",
        "descriptive statistics",
        "Welford variance",
        "summary stats"
      ]
    },
    "en": {
      "what": "Descriptive Statistics computes a one-shot summary for a numeric sample: count, sum, arithmetic mean, median, population and sample variance/standard deviation, quartiles $Q_1/Q_2/Q_3$, IQR, geometric mean, harmonic mean, and min/max/range.",
      "principle": "Parses whitespace/comma/semicolon-separated finite numbers, sums safe integers in `BigInt` (or uses Kahan compensated summation for floats), computes population and sample variance via Welford's numerically stable single-pass algorithm, and uses linear interpolation for quartiles. Geometric and harmonic means require all values $> 0$.",
      "usage": "Enter numbers separated by spaces, commas, or semicolons in `nums` or the main input.\n\n```text\nInput: 2 4 4 4 5 5 7 9\nOutput: n=8, sum=40, mean=5, median=4.5, pop stddev=2, ...\n```",
      "formulas": [
        {
          "tex": "\\bar{x} = \\frac{1}{n}\\sum_{i=1}^{n} x_i, \\quad s^2 = \\frac{1}{n-1}\\sum_{i=1}^{n}(x_i - \\bar{x})^2, \\quad \\sigma^2 = \\frac{1}{n}\\sum_{i=1}^{n}(x_i - \\bar{x})^2",
          "caption": "Arithmetic mean, sample variance, and population variance"
        },
        {
          "tex": "G = \\left(\\prod_{i=1}^{n} x_i\\right)^{1/n}, \\quad H = \\frac{n}{\\sum_{i=1}^{n} x_i^{-1}} \\quad (x_i > 0)",
          "caption": "Geometric and harmonic means"
        }
      ],
      "tips": [
        "Welford's online algorithm avoids catastrophic cancellation on datasets with large means and small variance.",
        "For weighted mean, mode, or arbitrary $q$-quantiles, use `d2-stats`."
      ],
      "examples": [
        {
          "in": "2 4 4 4 5 5 7 9",
          "param": "",
          "out": "n = 8，总和 = 40\n算术平均 = 5\n中位数 = 4.5\n方差（总体）= 4，标准差（总体）= 2\n方差（样本）= 4.5714285714，标准差（样本）= 2.1380899353\nQ1 = 4，Q2 = 4.5，Q3 = 5.5，IQR = 1.5\n几何平均 = 4.603215596\n调和平均 = 4.2017507295\n最小 = 2，最大 = 9，极差 = 7",
          "desc": "Standard summary statistics example",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "descriptive statistics",
        "summary statistics",
        "mean median variance",
        "Welford standard deviation",
        "quartiles IQR",
        "geometric harmonic mean"
      ]
    }
  },
  "math-benford": {
    "zh": {
      "what": "Benford 首位数律（Benford's law，又称第一数字定律）指出：在许多跨越多个数量级的真实自然与社会统计数据中，首位非零数字 $d \\in \\{1,\\dots,9\\}$ 并非均匀分布，而是服从对数分布 $P(d) = \\log_{10}(1 + 1/d)$（如数字 `1` 约占 $30.10\\%$，而 `9` 仅占 $4.58\\%$）。",
      "principle": "至少需要 5 个有效数字（正则匹配 `-?\\d+(\\.\\d+)?`），剥离前导负号、零与小数点提取首位非零数字 $1..9$，统计实测频率并与 Benford 理论期望对比；最后计算自由度为 $8$ 的皮尔逊卡方检验统计量 $\\chi^2 = \\sum_{d=1}^9 (O_d - E_d)^2 / E_d$（$\\chi^2 > 15.5$ 对应 $p < 0.05$ 显著偏离）。",
      "usage": "输入至少 5 个数字（用空格、逗号、分号或换行分隔），对比实测首位分布与 Benford 理论值。\n\n```text\n输入: 1 2 4 8 16 32 64 128 256 512 1024 2048\n输出: 首位 1..9 的实际占比、Benford 期望及 χ² 检验值\n```",
      "formulas": [
        {
          "tex": "P(d) = \\log_{10}\\!\\left(1 + \\frac{1}{d}\\right), \\quad d \\in \\{1,2,\\dots,9\\}",
          "caption": "Benford 第一数字分布律"
        },
        {
          "tex": "\\chi^2 = \\sum_{d=1}^{9} \\frac{(O_d - N\\,P(d))^2}{N\\,P(d)} \\quad (\\mathrm{df} = 8)",
          "caption": "拟合优度 Pearson 卡方检验"
        }
      ],
      "tips": [
        "在取证审计或数据真伪分析中，人为捏造的随机数往往趋向均匀分布，从而在 $\\chi^2$ 检验下暴露异常；指数增长序列（如 $2^k$、Fibonacci 数）天然服从 Benford 律。",
        "至少应提供数十至上百个跨量级样本，$\\chi^2$ 检验才具备统计检验力（本工具最少接受 5 项做演示）。"
      ],
      "examples": [
        {
          "in": "1 2 4 8 16 32 64 128 256 512 1024 2048 4096 8192 16384 32768",
          "param": "",
          "out": "样本 16 个\n首位\t实际占比\tBenford 期望\n1\t31.25%\t30.10%\n2\t18.75%\t17.61%\n3\t12.50%\t12.49%\n4\t12.50%\t9.69%\n5\t6.25%\t7.92%\n6\t6.25%\t6.69%\n7\t0.00%\t5.80%\n8\t12.50%\t5.12%\n9\t0.00%\t4.58%\nχ²（8 自由度）= 3.576（>15.5 时 p<0.05，显著偏离）",
          "desc": "2 的幂序列天然贴近 Benford 分布",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Benford 首位数律",
        "本福特定律",
        "第一数字定律",
        "首数字分布",
        "Benford's law",
        "first-digit law",
        "Newcomb-Benford law"
      ]
    },
    "en": {
      "what": "Benford's law (the first-digit law) states that in many real-world multi-scale datasets, the leading nonzero digit $d \\in \\{1,\\dots,9\\}$ appears with probability $P(d) = \\log_{10}(1 + 1/d)$, making `1` appear ~30.10% of the time and `9` only ~4.58%.",
      "principle": "Requires at least 5 numeric entries, strips signs, leading zeros, and decimal points to extract each leading digit $1..9$, tabulates observed vs. expected percentages, and computes the 8-degree-of-freedom Pearson chi-square statistic $\\chi^2 = \\sum_{d=1}^9 (O_d - E_d)^2 / E_d$ (flagging $\\chi^2 > 15.5$ as $p < 0.05$ deviation).",
      "usage": "Provide at least 5 numbers separated by spaces, commas, semicolons, or newlines.\n\n```text\nInput: 1 2 4 8 16 32 64 128 256 512 1024 2048\nOutput: leading-digit table (1..9) and chi-square goodness-of-fit\n```",
      "formulas": [
        {
          "tex": "P(d) = \\log_{10}\\!\\left(1 + \\frac{1}{d}\\right), \\quad d \\in \\{1,2,\\dots,9\\}",
          "caption": "Benford leading-digit probability"
        },
        {
          "tex": "\\chi^2 = \\sum_{d=1}^{9} \\frac{(O_d - N\\,P(d))^2}{N\\,P(d)} \\quad (\\mathrm{df} = 8)",
          "caption": "Pearson chi-square goodness-of-fit statistic"
        }
      ],
      "tips": [
        "Exponential sequences such as powers of 2 and Fibonacci numbers follow Benford's law closely, whereas fabricated uniform digits trigger large $\\chi^2$ values.",
        "For meaningful statistical power in anomaly detection, provide at least several dozen multi-decade samples."
      ],
      "examples": [
        {
          "in": "1 2 4 8 16 32 64 128 256 512 1024 2048 4096 8192 16384 32768",
          "param": "",
          "out": "样本 16 个\n首位\t实际占比\tBenford 期望\n1\t31.25%\t30.10%\n2\t18.75%\t17.61%\n3\t12.50%\t12.49%\n4\t12.50%\t9.69%\n5\t6.25%\t7.92%\n6\t6.25%\t6.69%\n7\t0.00%\t5.80%\n8\t12.50%\t5.12%\n9\t0.00%\t4.58%\nχ²（8 自由度）= 3.576（>15.5 时 p<0.05，显著偏离）",
          "desc": "Powers of 2 closely match Benford expectations",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Benford's law",
        "first-digit law",
        "Newcomb-Benford law",
        "leading digit frequency",
        "chi-square digit test",
        "forensic digit analysis"
      ]
    }
  },
  "math-sydney": {
    "zh": {
      "what": "Syracuse 问题（即 Collatz 猜想 / $3n+1$ 问题 / 冰雹序列）对正整数 $n$ 反复执行「偶数除以 2、奇数乘 3 加 1」，本工具输出收敛至 $1$ 的总飞行时间（步数）、轨迹峰值（高度）及前 60 项轨迹摘要。",
      "principle": "读取正整数 `BigInt` $n \\in [1, 10^{15}]$（Collatz 搜索保护域），以精确 `BigInt` 迭代 $T(x) = x/2$（偶）或 $3x+1$（奇）直至 $x=1$，实时追踪峰值 `peak`、步数 `steps` 并保留前 60 项轨迹用于展示；迭代受 `steps`（200M）周期性预算校验保护。",
      "usage": "输入正整数 `n`（$1 \\le n \\le 10^{15}$）。\n\n```text\n输入: 27\n输出: 27：经 111 步到 1，峰值 9232\n      轨迹前 60 项：27 → 82 → 41 → ...\n```",
      "formulas": [
        {
          "tex": "f(x) = \\begin{cases} x / 2, & x \\equiv 0 \\pmod 2 \\\\ 3x + 1, & x \\equiv 1 \\pmod 2 \\end{cases}",
          "caption": "Syracuse / Collatz 迭代函数"
        }
      ],
      "tips": [
        "经典小整数 `27` 具有惊人的长飞行时间：共 111 步才回到 1，最高峰攀升至 `9232`。",
        "若需完整长轨迹而非前 60 项摘要，可使用主工具箱的 Collatz 算子。"
      ],
      "examples": [
        {
          "in": "27",
          "param": "",
          "out": "27：经 111 步到 1，峰值 9232\n轨迹前 60 项：27 → 82 → 41 → 124 → 62 → 31 → 94 → 47 → 142 → 71 → 214 → 107 → 322 → 161 → 484 → 242 → 121 → 364 → 182 → 91 → 274 → 137 → 412 → 206 → 103 → 310 → 155 → 466 → 233 → 700 → 350 → 175 → 526 → 263 → 790 → 395 → 1186 → 593 → 1780 → 890 → 445 → 1336 → 668 → 334 → 167 → 502 → 251 → 754 → 377 → 1132 → 566 → 283 → 850 → 425 → 1276 → 638 → 319 → 958 → 479 → 1438 …",
          "desc": "27 经 111 步到达 1，最高峰 9232",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "7",
          "param": "",
          "out": "7：经 16 步到 1，峰值 52\n轨迹前 17 项：7 → 22 → 11 → 34 → 17 → 52 → 26 → 13 → 40 → 20 → 10 → 5 → 16 → 8 → 4 → 2 → 1",
          "desc": "7 的完整 16 步轨迹",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Syracuse 轨迹",
        "冰雹序列",
        "3n+1 问题",
        "Collatz 高度",
        "Collatz conjecture",
        "hailstone sequence",
        "Syracuse height"
      ]
    },
    "en": {
      "what": "The Syracuse (Collatz / $3n+1$) height and trajectory tool iterates $x \\mapsto x/2$ for even $x$ and $x \\mapsto 3x+1$ for odd $x$ until reaching $1$, reporting total stopping time, maximum altitude (peak), and the first 60 terms.",
      "principle": "Accepts `BigInt` $n \\in [1, 10^{15}]$ and runs exact `BigInt` Collatz steps until `x === 1n`, recording step count, maximum value `peak`, and up to 60 trajectory entries under periodic `steps` budget checks.",
      "usage": "Enter a positive integer `n` ($1 \\le n \\le 10^{15}$).\n\n```text\nInput: 27\nOutput: 111 steps to 1, peak 9232, plus first 60 trajectory values\n```",
      "formulas": [
        {
          "tex": "f(x) = \\begin{cases} x / 2, & x \\equiv 0 \\pmod 2 \\\\ 3x + 1, & x \\equiv 1 \\pmod 2 \\end{cases}",
          "caption": "Collatz / Syracuse map"
        }
      ],
      "tips": [
        "$n = 27$ famously climbs all the way to `9232` and takes `111` steps to reach `1`.",
        "Only the first 60 terms are printed to keep long trajectories readable."
      ],
      "examples": [
        {
          "in": "27",
          "param": "",
          "out": "27：经 111 步到 1，峰值 9232\n轨迹前 60 项：27 → 82 → 41 → 124 → 62 → 31 → 94 → 47 → 142 → 71 → 214 → 107 → 322 → 161 → 484 → 242 → 121 → 364 → 182 → 91 → 274 → 137 → 412 → 206 → 103 → 310 → 155 → 466 → 233 → 700 → 350 → 175 → 526 → 263 → 790 → 395 → 1186 → 593 → 1780 → 890 → 445 → 1336 → 668 → 334 → 167 → 502 → 251 → 754 → 377 → 1132 → 566 → 283 → 850 → 425 → 1276 → 638 → 319 → 958 → 479 → 1438 …",
          "desc": "27 takes 111 steps with peak 9232",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "7",
          "param": "",
          "out": "7：经 16 步到 1，峰值 52\n轨迹前 17 项：7 → 22 → 11 → 34 → 17 → 52 → 26 → 13 → 40 → 20 → 10 → 5 → 16 → 8 → 4 → 2 → 1",
          "desc": "Full 16-step trajectory for n = 7",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Syracuse trajectory",
        "Collatz height",
        "3n+1 problem",
        "hailstone numbers",
        "stopping time",
        "Ulam conjecture"
      ]
    }
  },
  "math-wordvalue": {
    "zh": {
      "what": "单词数值（Word Value / 字母数占 / 字母求和）按历史字母数值映射表将单词或铭文中的每个字母换算为数值并求和，支持毕达哥拉斯（Pythagorean）、迦勒底（Chaldean）、希伯来 Gematria 与希腊 Isopséphie 四种体系。",
      "principle": "统一转大写后按所选体系映射求和：1. `pyth` 按 A..I=1..9、J..R=1..9、S..Z=1..9 模 9 循环赋值；2. `chald` 采用传统迦勒底 1–8 赋值（不含 9）；3. `heb` 对希伯来字母 `א–ת`（含词尾形 `ךםןףץ`）赋 1..400；4. `greek` 对希腊字母（含双伽玛 `Ϝ=6`、Koppa `Ϙ=90`、Sampi `Ϡ=900`）赋 1..900；`all` 同时输出四种体系。",
      "usage": "在主输入框输入待求值单词或文本，参数 `mode` 选择 `pyth`（默认）、`chald`、`heb`、`greek` 或 `all`。\n\n```text\n输入: DCODE, mode=all\n输出: 毕达哥拉斯：4+3+6+4+5 = 22\n      迦勒底：4+3+7+4+5 = 23\n      ...\n```",
      "formulas": [
        {
          "tex": "V(w) = \\sum_{i=1}^{|w|} \\nu(w_i), \\quad \\nu_{\\text{pyth}}(c) = 1 + ((c - \\text{'A'}) \\bmod 9)",
          "caption": "字母数值加和与毕达哥拉斯模 9 映射"
        }
      ],
      "tips": [
        "希伯来 `heb` 与希腊 `greek` 体系直接匹配希伯来/希腊原生字母码位，输入拉丁字母时提示「无希伯来/希腊字母」。",
        "注意区分：本工具使用传统迦勒底 1–8 体系与模 9 毕达哥拉斯表，不等同于 A=1..Z=26 的简单 A1Z26 求和。"
      ],
      "examples": [
        {
          "in": "DCODE",
          "param": "mode=pyth",
          "out": "毕达哥拉斯：4+3+6+4+5 = 22",
          "desc": "毕达哥拉斯字母数值求和",
          "run": {
            "dir": "run",
            "params": {
              "mode": "pyth"
            },
            "match": "exact"
          }
        },
        {
          "in": "DCODE",
          "param": "mode=chald",
          "out": "迦勒底：4+3+7+4+5 = 23",
          "desc": "迦勒底 1..8 体系求和",
          "run": {
            "dir": "run",
            "params": {
              "mode": "chald"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "单词数值",
        "毕达哥拉斯字母值",
        "迦勒底数值",
        "希伯来 Gematria",
        "希腊 Isopsephy",
        "word value",
        "gematria"
      ]
    },
    "en": {
      "what": "Word Value sums the numerical values assigned to letters under four historical numerological/alphanumeric systems: Pythagorean ($1..9$ cyclic), Chaldean ($1..8$), Hebrew Gematria ($1..400$), and Greek Isopsephy ($1..900$).",
      "principle": "Uppercases the input string and sums mapped code-point values according to `mode`: `pyth` assigns $1..9$ cyclically across `A..Z`; `chald` uses the traditional 1-8 Chaldean lookup; `heb` maps Hebrew letters including final forms (`ךםןףץ`); `greek` maps Greek numerals including Digamma (`Ϝ=6`), Koppa (`Ϙ=90`), and Sampi (`Ϡ=900`); `all` reports all four.",
      "usage": "Enter text in the main input box and choose `mode` (`pyth`, `chald`, `heb`, `greek`, or `all`).\n\n```text\nInput: DCODE (mode=pyth)\nOutput: 毕达哥拉斯：4+3+6+4+5 = 22\n```",
      "formulas": [
        {
          "tex": "V(w) = \\sum_{i=1}^{|w|} \\nu(w_i), \\quad \\nu_{\\text{pyth}}(c) = 1 + ((c - \\text{'A'}) \\bmod 9)",
          "caption": "Letter-value sum and Pythagorean mod-9 assignment"
        }
      ],
      "tips": [
        "`heb` and `greek` require native Hebrew (`א-ת`) or Greek (`Α-Ω`) characters rather than Latin transliterations.",
        "Pythagorean (`A=1..I=9, J=1..`) differs from A1Z26 (`A=1..Z=26`)."
      ],
      "examples": [
        {
          "in": "DCODE",
          "param": "mode=pyth",
          "out": "毕达哥拉斯：4+3+6+4+5 = 22",
          "desc": "Pythagorean sum of DCODE",
          "run": {
            "dir": "run",
            "params": {
              "mode": "pyth"
            },
            "match": "exact"
          }
        },
        {
          "in": "DCODE",
          "param": "mode=chald",
          "out": "迦勒底：4+3+7+4+5 = 23",
          "desc": "Chaldean sum of DCODE",
          "run": {
            "dir": "run",
            "params": {
              "mode": "chald"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "word value",
        "Pythagorean numerology",
        "Chaldean numerology",
        "Hebrew gematria",
        "Greek isopsephy",
        "letter sum"
      ]
    }
  },
  "math-happy": {
    "zh": {
      "what": "快乐数（Happy number，OEIS A007770）是指在十进制下反复将各位数字的平方相加，最终能收敛到 `1` 的正整数；若陷入包含 `4` 的 8 元循环（$4 \\to 16 \\to 37 \\to 58 \\to 89 \\to 145 \\to 42 \\to 20 \\to 4$）则称为不快乐数（悲伤数）。",
      "principle": "支持 `auto`（自动区分单数或 `a,b` 区间）、`check`、`list` 三种模式。单数判定以 `BigInt` 计算数位平方和并用 `Set` 记录已出现状态检测循环（设 10,000 步收敛保护）；区间模式要求 `1 <= a <= b`，受 `items`（2M 跨度）、`bigSteps`、`steps` 与 `chars` 预算约束，逐个输出区间内全部快乐数。",
      "usage": "输入正整数 `n` 查看收敛/成环轨迹，或输入区间 `a,b` 列举区间内的快乐数；`mode` 可选 `auto`、`check`、`list`。\n\n```text\n单数判定: 19     → 19 → 82 → 68 → 100 → 1（4 步到达 1）\n区间列举: 1,50   → 1, 7, 10, 13, 19, 23, 28, 31, 32, 44, 49\n```",
      "formulas": [
        {
          "tex": "S_2(n) = \\sum_{i=0}^{k-1} d_i^2, \\quad \\exists t \\ge 0:\\; S_2^{(t)}(n) = 1",
          "caption": "十进制快乐数定义（数位平方和迭代到达 1）"
        }
      ],
      "tips": [
        "任何大于 243 的三位数经过一次数位平方和都会严格减小（$9^2 \\times 3 = 243$），因此所有正整数必然在有限步内进入 `1` 或 `4→16→...→20` 唯一非平凡环。",
        "由于使用 `BigInt` 解析单数输入，即便数百位的整数也能在几步内直接判别。"
      ],
      "examples": [
        {
          "in": "19",
          "param": "mode=check",
          "out": "19 是快乐数（4 步到达 1）\n19 → 82 → 68 → 100 → 1",
          "desc": "19 经 4 步到达 1",
          "run": {
            "dir": "run",
            "params": {
              "mode": "check"
            },
            "match": "exact"
          }
        },
        {
          "in": "1,50",
          "param": "mode=list",
          "out": "1..50 内快乐数（11 个）：\n1, 7, 10, 13, 19, 23, 28, 31, 32, 44, 49",
          "desc": "1..50 内的快乐数列表",
          "run": {
            "dir": "run",
            "params": {
              "mode": "list"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "快乐数",
        "开心数",
        "数位平方和迭代",
        "Happy number",
        "sad number",
        "OEIS A007770"
      ]
    },
    "en": {
      "what": "A happy number (OEIS A007770) is a positive integer that eventually reaches `1` when repeatedly replaced by the sum of the squares of its base-10 digits; unhappy numbers enter the cycle `4 -> 16 -> 37 -> 58 -> 89 -> 145 -> 42 -> 20 -> 4`.",
      "principle": "Supports `auto`, `check`, and `list` modes. Single-number checking uses `BigInt` digit-square sums and a `Set` of visited states (with a 10,000-step safety bound) to detect `1` or a cycle. Interval listing requires `1 <= a <= b` and respects `items` (2M span), `bigSteps`, `steps`, and `chars` budgets.",
      "usage": "Enter a positive integer `n` or an interval `a,b`; choose `mode` (`auto`, `check`, or `list`).\n\n```text\nCheck: 19    -> 19 → 82 → 68 → 100 → 1\nList:  1,50  -> 1, 7, 10, 13, 19, 23, 28, 31, 32, 44, 49\n```",
      "formulas": [
        {
          "tex": "S_2(n) = \\sum_{i=0}^{k-1} d_i^2, \\quad \\exists t \\ge 0:\\; S_2^{(t)}(n) = 1",
          "caption": "Digit-square-sum convergence criterion for happy numbers"
        }
      ],
      "tips": [
        "Because $9^2 \\cdot d < 10^{d-1}$ for all $d \\ge 4$, every positive integer quickly drops below 244 and hits either `1` or the 8-cycle containing `4`.",
        "Single-number checks operate in `BigInt`, handling multi-hundred-digit inputs cleanly."
      ],
      "examples": [
        {
          "in": "19",
          "param": "mode=check",
          "out": "19 是快乐数（4 步到达 1）\n19 → 82 → 68 → 100 → 1",
          "desc": "19 reaches 1 in 4 steps",
          "run": {
            "dir": "run",
            "params": {
              "mode": "check"
            },
            "match": "exact"
          }
        },
        {
          "in": "1,50",
          "param": "mode=list",
          "out": "1..50 内快乐数（11 个）：\n1, 7, 10, 13, 19, 23, 28, 31, 32, 44, 49",
          "desc": "Happy numbers in 1..50",
          "run": {
            "dir": "run",
            "params": {
              "mode": "list"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "happy number",
        "unhappy number",
        "digit square sum",
        "OEIS A007770",
        "1-happy",
        "sad number cycle"
      ]
    }
  },
  "math-aliquot": {
    "zh": {
      "what": "真因子和（Aliquot sum）$s(n)$（OEIS A001065）定义为正整数 $n$ 除自身外所有正因子之和（即 $\\sigma_1(n) - n$）。按 $s(n)$ 与 $n$ 的大小关系可将正整数分为完全数（$s(n)=n$，如 `6, 28, 496`）、过剩数（$s(n)>n$）和不足数（$s(n)<n$）。",
      "principle": "解析正整数 `BigInt` $n \\ge 1$，先按数字字长估算 `bigSteps` 预算并动态分配 Pollard rho 迭代上限 `rhoIters`（小整数最高 200,000 次），调用 `factorizeBounded(n, rhoIters)` 取得完整质因数分解 $\\prod p_i^{e_i}$；若未能完全分解则明确报错。随后利用积性公式 $\\sigma_1(n) = \\prod (1 + p_i + \\dots + p_i^{e_i})$ 计算 $s(n) = \\sigma_1(n) - n$ 并分类。",
      "usage": "输入正整数 `n`（支持 `BigInt`）。\n\n```text\n输入: 28\n输出:\n真因子和 s(28) = 28\n判定：28 是完全数（s(n) = n）\n```",
      "formulas": [
        {
          "tex": "s(n) = \\sigma_1(n) - n = \\prod_{i=1}^{r} \\frac{p_i^{e_i+1} - 1}{p_i - 1} - n",
          "caption": "基于质因数分解的真因子和（Aliquot sum）公式"
        }
      ],
      "tips": [
        "所有素数的真因子和均为 $s(p) = 1$（当 $p \\ge 2$ 时必为不足数）；最小奇过剩数是 `945`。",
        "偶完全数均满足 Euclid–Euler 定理：$2^{p-1}(2^p - 1)$，其中 $2^p - 1$ 为 Mersenne 素数。"
      ],
      "examples": [
        {
          "in": "28",
          "param": "",
          "out": "真因子和 s(28) = 28\n判定：28 是完全数（s(n) = n）",
          "desc": "28 为完全数（s(28)=28）",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "12",
          "param": "",
          "out": "真因子和 s(12) = 16\n判定：12 是过剩数（s(n) > n）",
          "desc": "12 为最小过剩数（s(12)=16>12）",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "真因子和",
        "完全数判定",
        "过剩数",
        "不足数",
        "aliquot sum",
        "perfect number",
        "abundant deficient",
        "OEIS A001065"
      ]
    },
    "en": {
      "what": "The aliquot sum $s(n)$ (OEIS A001065) is the sum of all proper divisors of a positive integer $n$, i.e., $\\sigma_1(n) - n$. Comparing $s(n)$ to $n$ classifies integers as perfect ($s(n)=n$, e.g., `6, 28, 496`), abundant ($s(n)>n$), or deficient ($s(n)<n$).",
      "principle": "Parses `BigInt` $n \\ge 1$, scales `rhoIters` (up to 200,000) within the `bigSteps` budget, and requires a complete factorization from `factorizeBounded(n, rhoIters)`. Computes $\\sigma_1(n) = \\prod (1 + p_i + \\dots + p_i^{e_i})$ in `BigInt`, subtracts $n$, and classifies $n$.",
      "usage": "Enter a positive integer `n` (supports `BigInt`).\n\n```text\nInput: 28\nOutput: s(28) = 28 -> perfect number\n```",
      "formulas": [
        {
          "tex": "s(n) = \\sigma_1(n) - n = \\prod_{i=1}^{r} \\frac{p_i^{e_i+1} - 1}{p_i - 1} - n",
          "caption": "Multiplicative formula for the aliquot sum s(n)"
        }
      ],
      "tips": [
        "Every prime $p$ has $s(p) = 1$ and is deficient; the smallest odd abundant number is `945`.",
        "Every even perfect number has the Euclid–Euler form $2^{p-1}(2^p - 1)$ with $2^p - 1$ prime."
      ],
      "examples": [
        {
          "in": "28",
          "param": "",
          "out": "真因子和 s(28) = 28\n判定：28 是完全数（s(n) = n）",
          "desc": "28 is perfect (s(28) = 28)",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "12",
          "param": "",
          "out": "真因子和 s(12) = 16\n判定：12 是过剩数（s(n) > n）",
          "desc": "12 is abundant (s(12) = 16 > 12)",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "aliquot sum",
        "proper divisor sum",
        "perfect number",
        "abundant number",
        "deficient number",
        "OEIS A001065"
      ]
    }
  },
  "math-amicable": {
    "zh": {
      "what": "亲和数对（Amicable numbers / pairs，OEIS A259180）是指两个不同的正整数 $(a, b)$（$a < b$），其中每一个数都恰好等于另一个数的真因子之和，即 $s(a) = b$ 且 $s(b) = a$，最小一对是 $(220, 284)$。",
      "principle": "读取安全整数上限 `limit`（$\\ge 4$），先验证 `items`（$\\le 2\\text{M}$）和调和级数复杂度 `steps`（$O(N \\log N)$）预算。分配 `Float64Array(limit + 1)` 用倍数筛从 $d=1$ 到 $\\lfloor \\text{limit}/2 \\rfloor$ 累加每个倍数 $m$ 的真因子和 `sum[m] += d`，再线性扫描验证 `b = sum[a] > a && b <= limit && sum[b] === a` 输出全部对。",
      "usage": "输入上限整数 `limit`（$\\ge 4$），枚举不大于 `limit` 的所有亲和数对。\n\n```text\n输入: 1300\n输出:\n≤ 1300 的亲和数对（2 对）：\n(220, 284)\n(1184, 1210)\n```",
      "formulas": [
        {
          "tex": "s(a) = b \\;\\land\\; s(b) = a \\quad (a < b), \\qquad s(n) = \\sum_{\\substack{d \\mid n \\\\ d < n}} d",
          "caption": "亲和数对互为真因子和定义"
        }
      ],
      "tips": [
        "前 5 对亲和数为 `(220, 284)`、`(1184, 1210)`、`(2620, 2924)`、`(5020, 5564)` 和 `(6232, 6368)`。",
        "筛表仅枚举到 `limit`，因此若 `a <= limit` 但伴侣 `b > limit`（如上限取 `250` 时 `284 > 250`），该对不会计入结果。"
      ],
      "examples": [
        {
          "in": "1300",
          "param": "",
          "out": "≤ 1300 的亲和数对（2 对）：\n(220, 284)\n(1184, 1210)",
          "desc": "1300 以内的两对亲和数 (220,284) 与 (1184,1210)",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "亲和数对",
        "相亲数",
        "amicable numbers",
        "amicable pairs",
        "Thabit ibn Qurra pairs",
        "OEIS A259180"
      ]
    },
    "en": {
      "what": "Amicable pairs (OEIS A259180) are pairs of distinct positive integers $(a, b)$ with $a < b$ such that each equals the aliquot sum of the other: $s(a) = b$ and $s(b) = a$, starting with $(220, 284)$.",
      "principle": "Requires a safe integer `limit >= 4`, checks `items` ($\\le 2\\text{M}$) and $O(N \\log N)$ `steps` budgets, builds a `Float64Array(limit + 1)` divisor-sum sieve by adding each proper divisor $d$ to its multiples $2d, 3d, \\dots$, and scans for pairs satisfying `b = sum[a] > a && b <= limit && sum[b] === a`.",
      "usage": "Enter an upper bound `limit` ($\\ge 4$) to list all amicable pairs with both members $\\le \\text{limit}$.\n\n```text\nInput: 1300\nOutput:\n(220, 284)\n(1184, 1210)\n```",
      "formulas": [
        {
          "tex": "s(a) = b \\;\\land\\; s(b) = a \\quad (a < b), \\qquad s(n) = \\sum_{\\substack{d \\mid n \\\\ d < n}} d",
          "caption": "Mutual aliquot-sum condition for amicable pairs"
        }
      ],
      "tips": [
        "Both $a$ and $b$ must be $\\le \\text{limit}$ to appear; e.g., `limit=250` excludes `(220, 284)`.",
        "The first five amicable pairs are `(220,284)`, `(1184,1210)`, `(2620,2924)`, `(5020,5564)`, and `(6232,6368)`."
      ],
      "examples": [
        {
          "in": "1300",
          "param": "",
          "out": "≤ 1300 的亲和数对（2 对）：\n(220, 284)\n(1184, 1210)",
          "desc": "Amicable pairs <= 1300: (220, 284) and (1184, 1210)",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "amicable numbers",
        "amicable pairs",
        "friendly pair",
        "aliquot 2-cycle",
        "OEIS A259180",
        "sociable pair"
      ]
    }
  },
  "math-catalan": {
    "zh": {
      "what": "Catalan 数 $C_n$（OEIS A000108）是组合数学最经典的计数序列之一，依次为 $1, 1, 2, 5, 14, 42, 132, \\dots$（$C_{10} = 16796$），计数合法括号序列数、$n+1$ 叶满二叉树形态数、凸 $(n+2)$ 边形三角剖分数等。",
      "principle": "严格校验输入为非负十进制整数（拒绝小数、符号与非安全整数），先用 `log10Factorial` 估算位数并校核 `chars`（20M）与 $O(n^2)$ `bigSteps`（50M）预算，随后用 `BigInt` 线性递推 `c = c * 2n * BigInt(2 * i + 1) / BigInt(i + 2)` 从 $C_0 = 1$ 精确算至 $C_n$ 并附十进制位数。",
      "usage": "输入非负整数 `n`，计算精确 Catalan 数 $C(n)$。\n\n```text\n输入: 10\n输出: C(10) = 16796（5 位）\n```",
      "formulas": [
        {
          "tex": "C_n = \\frac{1}{n+1}\\binom{2n}{n} = \\frac{(2n)!}{(n+1)!\\,n!}, \\qquad C_{n+1} = \\frac{2(2n+1)}{n+2} C_n",
          "caption": "Catalan 数闭式与相邻递推公式"
        }
      ],
      "tips": [
        "渐近上 $C_n \\sim \\frac{4^n}{n^{3/2}\\sqrt{\\pi}}$，每增加 1 大约乘以 4。",
        "不要与二项式系数 `C(n,k)` 混淆：此处单参数 `n` 计算的是第 $n$ 个 Catalan 数。"
      ],
      "examples": [
        {
          "in": "10",
          "param": "",
          "out": "C(10) = 16796（5 位）",
          "desc": "C(10) = 16796（5 位）",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "0",
          "param": "",
          "out": "C(0) = 1（1 位）",
          "desc": "边界情况 C(0) = 1",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Catalan 数",
        "卡特兰数",
        "括号匹配数",
        "三角剖分数",
        "Catalan number",
        "Dyck path count",
        "OEIS A000108"
      ]
    },
    "en": {
      "what": "The Catalan numbers $C_n$ (OEIS A000108)—$1, 1, 2, 5, 14, 42, \\dots$ ($C_{10}=16796$)—count balanced $n$-pair parenthesis strings, full binary trees with $n+1$ leaves, Dyck paths, and polygon triangulations.",
      "principle": "Validates a non-negative integer `n`, checks estimated digits against `chars` and `bigSteps` budgets, and computes $C_n$ exactly in `BigInt` using the recurrence `c = c * 2n * BigInt(2 * i + 1) / BigInt(i + 2)` from $C_0 = 1$.",
      "usage": "Enter a non-negative integer `n` to compute $C(n)$.\n\n```text\nInput: 10\nOutput: C(10) = 16796（5 位）\n```",
      "formulas": [
        {
          "tex": "C_n = \\frac{1}{n+1}\\binom{2n}{n} = \\frac{(2n)!}{(n+1)!\\,n!}, \\qquad C_{n+1} = \\frac{2(2n+1)}{n+2} C_n",
          "caption": "Closed form and recurrence for Catalan numbers"
        }
      ],
      "tips": [
        "Asymptotically $C_n \\sim 4^n / (n^{3/2}\\sqrt{\\pi})$, adding roughly 0.602 decimal digits per step.",
        "Unlike `C(n,k)` (binomial coefficient), `math-catalan` takes a single index `n`."
      ],
      "examples": [
        {
          "in": "10",
          "param": "",
          "out": "C(10) = 16796（5 位）",
          "desc": "10th Catalan number C(10) = 16796",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "0",
          "param": "",
          "out": "C(0) = 1（1 位）",
          "desc": "Base case C(0) = 1",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Catalan number",
        "Dyck words count",
        "balanced parentheses count",
        "Segner numbers",
        "OEIS A000108",
        "polygon triangulations"
      ]
    }
  },
  "math-stirling2": {
    "zh": {
      "what": "第二类 Stirling 数 $S(n, k)$（或 $\\genfrac\\{\\}{0pt}{}{n}{k}$，OEIS A008277）表示将 $n$ 个可区分元素划分为 $k$ 个非空无序子集的方案数，例如 $S(4,2)=7$、$S(5,3)=25$、$S(10,5)=42525$。",
      "principle": "解析安全整数 `n,k`（需满足 $0 \\le k \\le n$）。特判 $k=0$（$n=0$ 时为 $1$，否则为 $0$）以及 $k=1$ 或 $k=n$（返回 $1$）；一般情形按位数估算校核 `chars` 与 `bigSteps` 预算，并使用滚动一维 `BigInt` 数组执行递推 $S(i, j) = S(i-1, j-1) + j \\cdot S(i-1, j)$。",
      "usage": "在参数 `nk` 或主输入框输入 `n,k`（支持逗号或空格分隔）。\n\n```text\n输入: 10,5\n输出: S(10,5) = 42525\n```",
      "formulas": [
        {
          "tex": "\\genfrac\\{\\}{0pt}{}{n}{k} = \\genfrac\\{\\}{0pt}{}{n-1}{k-1} + k\\genfrac\\{\\}{0pt}{}{n-1}{k}, \\quad \\genfrac\\{\\}{0pt}{}{0}{0} = 1",
          "caption": "第二类 Stirling 数递推关系"
        },
        {
          "tex": "S(n,k) = \\frac{1}{k!} \\sum_{j=0}^{k} (-1)^{k-j}\\binom{k}{j} j^n",
          "caption": "容斥显式求和公式"
        }
      ],
      "tips": [
        "$k!\\,S(n,k)$ 等于从 $n$ 元集合到 $k$ 元集合的满射函数总数；对 $k$ 求和则给出 Bell 数 $B_n = \\sum_{k=0}^n S(n,k)$。",
        "请勿与第一类 Stirling 数（排列的轮换数，参见 `e2-stirling1`）混淆。"
      ],
      "examples": [
        {
          "in": "10,5",
          "param": "",
          "out": "S(10,5) = 42525",
          "desc": "S(10,5) = 42525",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "0,0",
          "param": "",
          "out": "S(0,0) = 1",
          "desc": "空集划分为 0 个非空子集 S(0,0) = 1",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "第二类 Stirling 数",
        "第二类斯特林数",
        "集合子集划分",
        "Stirling numbers of the second kind",
        "Stirling subset number",
        "OEIS A008277"
      ]
    },
    "en": {
      "what": "Stirling numbers of the second kind $S(n, k)$ or $\\genfrac\\{\\}{0pt}{}{n}{k}$ (OEIS A008277) count the ways to partition an $n$-element set into $k$ non-empty unlabeled subsets, such as $S(4,2)=7$ and $S(10,5)=42525$.",
      "principle": "Parses safe integers `0 <= k <= n`, handles boundary cases ($k=0$, $k=1$, $k=n$), checks `chars` and `bigSteps` budgets, and runs a space-optimized `BigInt` 1D DP updating `dp[j] = dp[j - 1] + BigInt(j) * dp[j]` in reverse order.",
      "usage": "Enter `n,k` (comma- or space-separated) in parameter `nk` or the main input box.\n\n```text\nInput: 10,5\nOutput: S(10,5) = 42525\n```",
      "formulas": [
        {
          "tex": "\\genfrac\\{\\}{0pt}{}{n}{k} = \\genfrac\\{\\}{0pt}{}{n-1}{k-1} + k\\genfrac\\{\\}{0pt}{}{n-1}{k}, \\quad \\genfrac\\{\\}{0pt}{}{0}{0} = 1",
          "caption": "Recurrence for Stirling numbers of the second kind"
        },
        {
          "tex": "S(n,k) = \\frac{1}{k!} \\sum_{j=0}^{k} (-1)^{k-j}\\binom{k}{j} j^n",
          "caption": "Inclusion-exclusion explicit formula"
        }
      ],
      "tips": [
        "There are $k!\\,S(n,k)$ surjective functions from an $n$-element set onto a $k$-element set, and $\\sum_{k=0}^n S(n,k) = B_n$.",
        "Use `e2-stirling1` for Stirling numbers of the first kind (cycle counts)."
      ],
      "examples": [
        {
          "in": "10,5",
          "param": "",
          "out": "S(10,5) = 42525",
          "desc": "S(10,5) = 42525",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "0,0",
          "param": "",
          "out": "S(0,0) = 1",
          "desc": "Boundary identity S(0,0) = 1",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Stirling numbers of the second kind",
        "Stirling subset numbers",
        "set partition into k blocks",
        "S(n,k)",
        "OEIS A008277",
        "surjection count"
      ]
    }
  },
  "math-lucas": {
    "zh": {
      "what": "Lucas 数列 $L(n)$（OEIS A000032）是与 Fibonacci 数列同递推规律但初值不同的整数序列：$L(0) = 2, L(1) = 1, L(n) = L(n-1) + L(n-2)$，前几项为 $2, 1, 3, 4, 7, 11, 18, 29, 47, 76, 123, \\dots$。",
      "principle": "校验输入为非负十进制安全整数 $n$，按黄金比例增长率估算位数 $\\lceil 0.209 n \\rceil + 64$ 与 `bigSteps` 预算，然后使用 `BigInt` 线性递推 `a = b; b = a + b` 精确求得 $L(n)$。",
      "usage": "输入非负安全整数 `n`。\n\n```text\n输入: 10\n输出: L(10) = 123\n```",
      "formulas": [
        {
          "tex": "L_n = L_{n-1} + L_{n-2} \\; (n \\ge 2), \\quad L_0 = 2,\\; L_1 = 1",
          "caption": "Lucas 数列定义递推式"
        },
        {
          "tex": "L_n = \\varphi^n + (1-\\varphi)^n = F_{n-1} + F_{n+1}, \\quad \\varphi = \\frac{1+\\sqrt{5}}{2}",
          "caption": "Binet 闭式与 Fibonacci 关系"
        }
      ],
      "tips": [
        "因 $|1-\\varphi|^n < 0.5$（$n \\ge 2$），$L(n)$ 恰好等于 $\\varphi^n$ 最接近的整数；此外 $L(n) = 2F_{n+1} - F_n$。",
        "本算子按线性时间迭代受 `bigSteps` 保护；若需超大索引（利用快速倍增对数阶求值），可配合 `d2-series` 的 `lucas` 模式。"
      ],
      "examples": [
        {
          "in": "10",
          "param": "",
          "out": "L(10) = 123",
          "desc": "L(10) = 123",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "0",
          "param": "",
          "out": "L(0) = 2",
          "desc": "初值 L(0) = 2",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Lucas 数",
        "卢卡斯数列",
        "Lucas sequence",
        "Lucas numbers",
        "Binet companion",
        "OEIS A000032"
      ]
    },
    "en": {
      "what": "The Lucas numbers $L(n)$ (OEIS A000032) follow the Fibonacci recurrence $L(n) = L(n-1) + L(n-2)$ with initial values $L(0)=2$ and $L(1)=1$, yielding $2, 1, 3, 4, 7, 11, 18, 29, 47, 76, 123, \\dots$",
      "principle": "Accepts a non-negative integer `n`, checks output length $\\lceil n \\log_{10} \\varphi \\rceil + 64$ and `bigSteps` budgets, and computes $L(n)$ exactly in `BigInt` via iterative addition.",
      "usage": "Enter a non-negative integer `n` in `n` or the main input field.\n\n```text\nInput: 10\nOutput: L(10) = 123\n```",
      "formulas": [
        {
          "tex": "L_n = L_{n-1} + L_{n-2} \\; (n \\ge 2), \\quad L_0 = 2,\\; L_1 = 1",
          "caption": "Lucas recurrence relation"
        },
        {
          "tex": "L_n = \\varphi^n + (1-\\varphi)^n = F_{n-1} + F_{n+1}, \\quad \\varphi = \\frac{1+\\sqrt{5}}{2}",
          "caption": "Binet form and Fibonacci identity"
        }
      ],
      "tips": [
        "For $n \\ge 2$, $L_n$ is the nearest integer to $\\varphi^n$, and $L_n = F_{n-1} + F_{n+1}$.",
        "For $O(\\log n)$ fast-doubling on huge indices, see `d2-series` (`mode=lucas`)."
      ],
      "examples": [
        {
          "in": "10",
          "param": "",
          "out": "L(10) = 123",
          "desc": "L(10) = 123",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "0",
          "param": "",
          "out": "L(0) = 2",
          "desc": "Base case L(0) = 2",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Lucas numbers",
        "Lucas sequence",
        "L(n)",
        "Fibonacci companion sequence",
        "OEIS A000032",
        "Binet power sum"
      ]
    }
  },
  "math-josephus": {
    "zh": {
      "what": "约瑟夫问题（Josephus problem）：$n$ 个人按 $1..n$ 编号围成一圈，从 $1$ 号起每次顺时针数到第 $k$ 人出列淘汰，问最后唯一的幸存者编号 $J(n,k)$。例如 $J(7,3) = 4$、$J(41,3) = 31$。",
      "principle": "解析格式 `n,k`（要求 $n \\ge 1$ 为安全整数，$k \\ge 1$ 可为超大整数），检查 `steps` 预算后运行标准 0 起始递推 `r = (r + k % i) % i`（$i = 2..n$），若 $k$ 超过 `MAX_SAFE_INTEGER` 则自动切换 `BigInt` 取模路径；最后同时输出 1 起编号 `r + 1` 与 0 起编号 `r`。",
      "usage": "在参数 `nk` 或主输入框输入 `n,k`（人数 $n$ 与步长 $k$）。\n\n```text\n输入: 41,3\n输出: J(41,3) = 31（1 起；0 起为 30）\n```",
      "formulas": [
        {
          "tex": "J_0(1, k) = 0, \\quad J_0(i, k) = \\bigl(J_0(i-1, k) + k\\bigr) \\bmod i, \\quad J_1(n,k) = J_0(n,k) + 1",
          "caption": "Josephus 问题 O(n) 递推公式（0 起与 1 起编号）"
        }
      ],
      "tips": [
        "当步长 $k=2$ 时存在著名的二进制左循环移位闭式：$J_1(n,2) = 2(n - 2^{\\lfloor \\log_2 n \\rfloor}) + 1$。",
        "因为每次淘汰一人仅取决于模当前人数 $i$ 的偏移量，即便 $k$ 为大整数也可以先模 $i$ 再递增。"
      ],
      "examples": [
        {
          "in": "41,3",
          "param": "",
          "out": "J(41,3) = 31（1 起；0 起为 30）",
          "desc": "经典 41 人每数 3 人淘汰幸存者为 31 号",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "7,3",
          "param": "",
          "out": "J(7,3) = 4（1 起；0 起为 3）",
          "desc": "J(7,3) = 4",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "约瑟夫问题",
        "约瑟夫环",
        "Josephus problem",
        "Josephus permutation",
        "counting-out game",
        "survivor index"
      ]
    },
    "en": {
      "what": "The Josephus problem asks for the last survivor when $n$ people numbered $1..n$ stand in a circle and every $k$-th person is eliminated until one remains, e.g., $J(7,3)=4$ and $J(41,3)=31$.",
      "principle": "Parses `n,k` (with safe integer $n \\ge 1$ and arbitrary positive integer $k$), checks `steps` (and `bigSteps` if $k > 2^{53}-1$), and iterates the standard 0-indexed recurrence `r = (r + (k % i)) % i` for $i=2..n$, reporting both 1-based (`r + 1`) and 0-based (`r`) indices.",
      "usage": "Enter `n,k` in parameter `nk` or the main input box.\n\n```text\nInput: 41,3\nOutput: J(41,3) = 31（1 起；0 起为 30）\n```",
      "formulas": [
        {
          "tex": "J_0(1, k) = 0, \\quad J_0(i, k) = \\bigl(J_0(i-1, k) + k\\bigr) \\bmod i, \\quad J_1(n,k) = J_0(n,k) + 1",
          "caption": "O(n) recurrence for 0-based and 1-based Josephus indices"
        }
      ],
      "tips": [
        "For $k=2$, $J_1(n,2)$ simply rotates the most significant `1` bit of $n$ to the least significant position.",
        "Large step sizes $k$ beyond $2^{53}-1$ are handled automatically via `BigInt` modulo arithmetic."
      ],
      "examples": [
        {
          "in": "41,3",
          "param": "",
          "out": "J(41,3) = 31（1 起；0 起为 30）",
          "desc": "Historical 41-person Josephus problem J(41,3) = 31",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "7,3",
          "param": "",
          "out": "J(7,3) = 4（1 起；0 起为 3）",
          "desc": "Small circle J(7,3) = 4",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Josephus problem",
        "Josephus ring",
        "counting-out game",
        "Roman roulette",
        "J(n,k)",
        "survivor position"
      ]
    }
  },
  "math-egyptian": {
    "zh": {
      "what": "埃及分数（Egyptian fraction）将正真分数 $a/b$（$0 < a < b$）表示为若干互不相同的单位分数（分子为 1 的正分数）之和，例如 $\\frac{4}{13} = \\frac{1}{4} + \\frac{1}{18} + \\frac{1}{468}$。",
      "principle": "实现采用 **Fibonacci–Sylvester 贪心算法**：在当前余数 $a/b$ 下取满足 $1/q \\le a/b$ 的最大单位分数，即分母 $q = \\lceil b/a \\rceil = \\lfloor (b + a - 1)/a \\rfloor$，随后更新 $a/b \\leftarrow (a q - b)/(b q)$ 并用 `gcdBig` 约分，全程使用 `BigInt`。由于贪心每步分母可能接近平方级增长，实时校核 `bigSteps`、`items` 与 `chars` 预算。",
      "usage": "输入正真分数 `a/b`（满足 $0 < a < b$）。\n\n```text\n输入: 4/13\n输出: 4/13 = 1/4 + 1/18 + 1/468（3 项）\n```",
      "formulas": [
        {
          "tex": "q = \\left\\lceil \\frac{b}{a} \\right\\rceil, \\quad \\frac{a}{b} = \\frac{1}{q} + \\frac{a q - b}{b q}, \\quad 0 \\le a q - b < a",
          "caption": "Fibonacci–Sylvester 贪心单步分解"
        }
      ],
      "tips": [
        "因每次更新后分子严格减小（$a' < a$），贪心法必在至多 $a$ 步内终止。",
        "贪心展开未必得到项数最少或最大分母最小的解（如 $4/13$ 贪心 3 项，实际上 $5/121$ 等分数的贪心分母会迅速膨胀，遇预算超限会显式报错）。"
      ],
      "examples": [
        {
          "in": "4/13",
          "param": "",
          "out": "4/13 = 1/4 + 1/18 + 1/468（3 项）",
          "desc": "4/13 贪心分解为 1/4 + 1/18 + 1/468",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "5/7",
          "param": "",
          "out": "5/7 = 1/2 + 1/5 + 1/70（3 项）",
          "desc": "5/7 分解为 1/2 + 1/5 + 1/70",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "埃及分数",
        "单位分数分解",
        "贪心分拆分数",
        "Egyptian fraction",
        "Sylvester greedy algorithm",
        "unit fraction sum"
      ]
    },
    "en": {
      "what": "An Egyptian fraction expresses a proper positive fraction $a/b$ ($0 < a < b$) as a finite sum of distinct unit fractions $1/q_1 + 1/q_2 + \\dots$, such as $4/13 = 1/4 + 1/18 + 1/468$.",
      "principle": "Implements the Fibonacci–Sylvester greedy algorithm in `BigInt`: at each step, chooses $q = \\lceil b/a \\rceil = (b + a - 1) / a$, subtracts $1/q$, reduces $(aq - b)/(bq)$ via `gcdBig`, and enforces `bigSteps`, `items`, and `chars` budgets to guard against doubly-exponential denominator growth.",
      "usage": "Enter a proper positive fraction `a/b` ($0 < a < b$) in `v` or the main input.\n\n```text\nInput: 4/13\nOutput: 4/13 = 1/4 + 1/18 + 1/468（3 项）\n```",
      "formulas": [
        {
          "tex": "q = \\left\\lceil \\frac{b}{a} \\right\\rceil, \\quad \\frac{a}{b} = \\frac{1}{q} + \\frac{a q - b}{b q}, \\quad 0 \\le a q - b < a",
          "caption": "Fibonacci–Sylvester greedy step"
        }
      ],
      "tips": [
        "Since the numerator strictly decreases at every step, the algorithm always terminates in at most $a$ terms.",
        "Greedy expansions are not always minimal in length or maximum denominator; extreme denominators hit the `bigSteps` / `chars` guards and fail cleanly."
      ],
      "examples": [
        {
          "in": "4/13",
          "param": "",
          "out": "4/13 = 1/4 + 1/18 + 1/468（3 项）",
          "desc": "Greedy decomposition 4/13 = 1/4 + 1/18 + 1/468",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "5/7",
          "param": "",
          "out": "5/7 = 1/2 + 1/5 + 1/70（3 项）",
          "desc": "5/7 = 1/2 + 1/5 + 1/70",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Egyptian fraction",
        "unit fraction sum",
        "Fibonacci-Sylvester greedy",
        "Rhind papyrus fraction",
        "greedy unit fractions",
        "unit fraction decomposition"
      ]
    }
  },
  "math-goldbach": {
    "zh": {
      "what": "Goldbach 猜想（哥德巴赫猜想）断言每个大于 $2$ 的偶数都能写成两个素数之和。本工具枚举偶数 $n \\ge 4$ 的全部无序素数对分拆 $n = p + q$（$p \\le q$），如 $100$ 共有 $6$ 组分拆。",
      "principle": "要求输入为 $\\ge 4$ 的安全偶数。先按 `items` 与 `steps` 预算建立至 $n$ 的 `Uint8Array` 埃拉托斯特尼筛表，再从 $a=2$ 遍历至 $\\lfloor n/2 \\rfloor$ 检查 `!sieve[a] && !sieve[n - a]`，收集全部无序素数对并受输出 `items` 与 `chars` 预算保护。",
      "usage": "输入不小于 4 的偶数 `n`。\n\n```text\n输入: 100\n输出: 100 的 Goldbach 分拆（6 组）：\n      3 + 97, 11 + 89, 17 + 83, 29 + 71, 41 + 59, 47 + 53\n```",
      "formulas": [
        {
          "tex": "n = p + q, \\quad p \\le q,\\; p,q \\in \\mathbb{P}, \\quad 2 \\mid n,\\; n \\ge 4",
          "caption": "强 Goldbach 猜想无序素数分解"
        }
      ],
      "tips": [
        "当 $n$ 增大时分拆组数 $G(n)$ 近似呈上升趋势（著名的 Goldbach 彗星图像），其中 $6$ 的倍数通常拥有显著更多的分拆。",
        "由于需要建立长度 $n+1$ 的素数筛表，最大支持到当前 `items`（2M）预算范围内。"
      ],
      "examples": [
        {
          "in": "100",
          "param": "",
          "out": "100 的 Goldbach 分拆（6 组）：\n3 + 97\n11 + 89\n17 + 83\n29 + 71\n41 + 59\n47 + 53",
          "desc": "100 共有 6 组 Goldbach 素数对",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "28",
          "param": "",
          "out": "28 的 Goldbach 分拆（2 组）：\n5 + 23\n11 + 17",
          "desc": "28 = 5+23 = 11+17",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Goldbach 分拆",
        "哥德巴赫猜想",
        "偶数素数对",
        "Goldbach partition",
        "Goldbach comet",
        "OEIS A002375"
      ]
    },
    "en": {
      "what": "Goldbach's strong conjecture states that every even integer $n \\ge 4$ is the sum of two primes. This tool enumerates all unordered prime pairs $p + q = n$ ($p \\le q$), e.g., 6 pairs for $n=100$.",
      "principle": "Accepts a safe even integer $n \\ge 4$, builds an Eratosthenes sieve (`Uint8Array(n + 1)`) within `items` and `steps` budgets, and scans $a \\in [2, n/2]$ for prime pairs $(a, n-a)$ under `items` and `chars` output limits.",
      "usage": "Enter an even integer `n` ($n \\ge 4$).\n\n```text\nInput: 100\nOutput: 6 Goldbach pairs (3+97, 11+89, 17+83, 29+71, 41+59, 47+53)\n```",
      "formulas": [
        {
          "tex": "n = p + q, \\quad p \\le q,\\; p,q \\in \\mathbb{P}, \\quad 2 \\mid n,\\; n \\ge 4",
          "caption": "Unordered Goldbach prime-pair decomposition"
        }
      ],
      "tips": [
        "Even multiples of $6$ typically yield roughly twice as many Goldbach pairs as nearby even numbers not divisible by $3$.",
        "The sieve allocation caps $n$ at the 2M `items` physical budget."
      ],
      "examples": [
        {
          "in": "100",
          "param": "",
          "out": "100 的 Goldbach 分拆（6 组）：\n3 + 97\n11 + 89\n17 + 83\n29 + 71\n41 + 59\n47 + 53",
          "desc": "All 6 prime pairs summing to 100",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "28",
          "param": "",
          "out": "28 的 Goldbach 分拆（2 组）：\n5 + 23\n11 + 17",
          "desc": "28 = 5+23 = 11+17",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Goldbach partition",
        "Goldbach conjecture",
        "Goldbach comet",
        "sum of two primes",
        "OEIS A002375",
        "prime pairs"
      ]
    }
  },
  "math-twinprimes": {
    "zh": {
      "what": "孪生素数（Twin primes，OEIS A001359 / A006512）是指相差恰好为 $2$ 的一对素数 $(p, p+2)$，例如 $(3,5), (5,7), (11,13), (17,19), (29,31), (41,43)$。",
      "principle": "读取安全整数上限 `limit >= 5`，校验 `items` 与 `steps` 预算并构造 `Uint8Array(limit + 1)` 埃氏筛表；之后以步长 $2$ 从奇数 $q = 3$ 枚举至 $q + 2 \\le \\text{limit}$，输出所有满足 `!sieve[q] && !sieve[q + 2]` 的素数对及总数。",
      "usage": "输入整数上限 `limit`（$\\ge 5$），列举所有两个成员均不超过 `limit` 的孪生素数对。\n\n```text\n输入: 50\n输出: ≤ 50 的孪生素数对（6 对）：\n      (3, 5), (5, 7), (11, 13), (17, 19), (29, 31), (41, 43)\n```",
      "formulas": [
        {
          "tex": "(p,\\; p+2) \\in \\mathbb{P}^2, \\quad p \\ge 5 \\implies p \\equiv -1 \\pmod 6",
          "caption": "孪生素数定义及 6k±1 同余结构"
        }
      ],
      "tips": [
        "除 $(3,5)$ 外，所有孪生素数对均形如 $(6k-1, 6k+1)$，因此两者中间夹着的整数必为 6 的倍数。",
        "孪生素数的倒数之和收敛于 Brun 常数 $B_2 \\approx 1.90216058$。"
      ],
      "examples": [
        {
          "in": "50",
          "param": "",
          "out": "≤ 50 的孪生素数对（6 对）：\n(3, 5), (5, 7), (11, 13), (17, 19), (29, 31), (41, 43)",
          "desc": "50 以内的 6 对孪生素数",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "孪生素数",
        "孪生质数",
        "twin primes",
        "twin prime pairs",
        "Brun constant primes",
        "OEIS A001359"
      ]
    },
    "en": {
      "what": "Twin primes (OEIS A001359 / A006512) are pairs of primes $(p, p+2)$ differing by $2$, beginning with $(3,5), (5,7), (11,13), (17,19), (29,31), (41,43)$.",
      "principle": "Requires a safe integer `limit >= 5`, builds an Eratosthenes sieve `Uint8Array(limit + 1)` under `items` and `steps` budgets, and scans odd $q \\ge 3$ with $q + 2 \\le \\text{limit}$ to output all prime pairs `(q, q + 2)`.",
      "usage": "Enter an upper bound `limit` ($\\ge 5$) to list all twin prime pairs up to `limit`.\n\n```text\nInput: 50\nOutput: 6 pairs: (3, 5), (5, 7), (11, 13), (17, 19), (29, 31), (41, 43)\n```",
      "formulas": [
        {
          "tex": "(p,\\; p+2) \\in \\mathbb{P}^2, \\quad p \\ge 5 \\implies p \\equiv -1 \\pmod 6",
          "caption": "Twin prime condition and 6k +/- 1 congruence"
        }
      ],
      "tips": [
        "Every twin prime pair except $(3,5)$ takes the form $(6k-1, 6k+1)$.",
        "Unlike all primes, the sum of reciprocals of twin primes converges to Brun's constant $B_2 \\approx 1.90216$."
      ],
      "examples": [
        {
          "in": "50",
          "param": "",
          "out": "≤ 50 的孪生素数对（6 对）：\n(3, 5), (5, 7), (11, 13), (17, 19), (29, 31), (41, 43)",
          "desc": "All 6 twin prime pairs <= 50",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "twin primes",
        "twin prime pairs",
        "prime gap 2",
        "6k +/- 1 primes",
        "Brun's constant",
        "OEIS A001359"
      ]
    }
  },
  "math-persistence": {
    "zh": {
      "what": "数位持久性（Persistence of a number）衡量将非负整数反复替换为各位之和（加法持久性）或各位之积（乘法持久性）直至变为一位数（$0..9$）所需的步数。例如 `39` 的乘法持久性为 3（`39 → 27 → 14 → 4`），而 `277777788888899` 是已知最小的 11 步乘法持久性数（OEIS A003001）。",
      "principle": "解析非负 `BigInt` `n`，校验 `chars` 与 `bigSteps` 预算，分别沿一条链迭代折叠各位求和与各位求积直至 `< 10n` 并输出完整链条。为防异常，乘法持久性设有 100 步安全护栏（十进制迄今在 $10^{233}$ 内已知最大仅 11 步）。",
      "usage": "输入非负整数 `n`（支持任意长 `BigInt`），同时计算加法持久性与乘法持久性轨迹。\n\n```text\n输入: 39\n输出:\n加法持久性 = 2（39 → 12 → 3）\n乘法持久性 = 3（39 → 27 → 14 → 4）\n```",
      "formulas": [
        {
          "tex": "P_+(n):\\; n \\mapsto \\sum d_i, \\qquad P_\\times(n):\\; n \\mapsto \\prod d_i \\quad (\\text{until } n < 10)",
          "caption": "加法持久性与乘法持久性数位折叠算子"
        }
      ],
      "tips": [
        "任何包含数字 `0` 的多位数，其乘法持久性必在 1 步后直接归零；包含 `5` 与偶数字的数也会在 1 步后以 `0` 结尾从而 2 步内终止。",
        "已知各步数的最小乘法持久性数：`10(1), 25(2), 39(3), 77(4), 679(5), ..., 277777788888899(11)`。"
      ],
      "examples": [
        {
          "in": "39",
          "param": "",
          "out": "加法持久性 = 2（39 → 12 → 3）\n乘法持久性 = 3（39 → 27 → 14 → 4）",
          "desc": "39 的加法持久性为 2，乘法持久性为 3",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "277777788888899",
          "param": "",
          "out": "加法持久性 = 2（277777788888899 → 110 → 2）\n乘法持久性 = 11（277777788888899 → 4996238671872 → 438939648 → 4478976 → 338688 → 27648 → 2688 → 768 → 336 → 54 → 20 → 0）",
          "desc": "已知最小 11 步乘法持久性数",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "数位持久性",
        "乘法持久性",
        "加法持久性",
        "multiplicative persistence",
        "additive persistence",
        "OEIS A003001"
      ]
    },
    "en": {
      "what": "Digital persistence counts how many iterations of summing digits (additive persistence) or multiplying digits (multiplicative persistence) are needed to reduce a non-negative integer to a single digit ($0..9$). For example, `39` has multiplicative persistence `3` (`39 -> 27 -> 14 -> 4`), and `277777788888899` reaches `11` (OEIS A003001).",
      "principle": "Parses a non-negative `BigInt` `n`, checks `chars` and `bigSteps` budgets, and runs both digit-sum and digit-product chains until `< 10n` (with a 100-step safety guard on multiplication). Returns exact step counts and intermediate trajectories.",
      "usage": "Enter a non-negative integer `n` in `n` or the main input.\n\n```text\nInput: 39\nOutput: additive = 2 (39 -> 12 -> 3), multiplicative = 3 (39 -> 27 -> 14 -> 4)\n```",
      "formulas": [
        {
          "tex": "P_+(n):\\; n \\mapsto \\sum d_i, \\qquad P_\\times(n):\\; n \\mapsto \\prod d_i \\quad (\\text{until } n < 10)",
          "caption": "Additive and multiplicative digit-folding maps"
        }
      ],
      "tips": [
        "Any number containing `0` collapses in 1 step under multiplication; any number containing both `5` and an even digit reaches a trailing `0` after 1 step.",
        "`277777788888899` is the smallest known number with multiplicative persistence 11."
      ],
      "examples": [
        {
          "in": "39",
          "param": "",
          "out": "加法持久性 = 2（39 → 12 → 3）\n乘法持久性 = 3（39 → 27 → 14 → 4）",
          "desc": "Additive persistence 2 and multiplicative persistence 3",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "277777788888899",
          "param": "",
          "out": "加法持久性 = 2（277777788888899 → 110 → 2）\n乘法持久性 = 11（277777788888899 → 4996238671872 → 438939648 → 4478976 → 338688 → 27648 → 2688 → 768 → 336 → 54 → 20 → 0）",
          "desc": "Smallest known 11-step multiplicative persistence",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "multiplicative persistence",
        "additive persistence",
        "digital persistence",
        "digit product steps",
        "OEIS A003001",
        "Sloane persistence"
      ]
    }
  },
  "math-pell": {
    "zh": {
      "what": "Pell 方程（佩尔方程）$x^2 - D y^2 = 1$（$D \\ge 2$ 非完全平方正整数）是二元二次丢番图方程；它总存在无穷多组正整数解，且最小正整数解 $(x_1, y_1)$ 必出现在 $\\sqrt{D}$ 的周期连分数渐近分数中。",
      "principle": "先校验 $D \\ge 2$ 且非完全平方数（通过 `BigInt` 牛顿法 `isqrtBig(D)` 判定），然后用精确整数迭代计算 $\\sqrt{D} = [a_0; \\overline{a_1, \\dots, a_m}]$ 的纯整数连分数周期（直至 $a_k = 2a_0$），受 `bigSteps` 与 `items` 预算保护；再最多展开 4 轮周期的渐近分数 $(p_k, q_k)$ 并以 `BigInt` 精确检验 $p_k^2 - D q_k^2 = 1$，例如 $D=61$ 给出的基本解高达 $x=1766319049, y=226153980$。",
      "usage": "输入正整数 `D`（$D \\ge 2$ 且非完全平方数），求最小正整数解 $(x, y)$。\n\n```text\n输入: 61\n输出:\nx = 1766319049\ny = 226153980\n校验：1766319049² − 61×226153980² = 1\n```",
      "formulas": [
        {
          "tex": "x^2 - D y^2 = 1, \\quad x_k + y_k\\sqrt{D} = (x_1 + y_1\\sqrt{D})^k \\; (k \\ge 1)",
          "caption": "Pell 方程基本解与全部正整数解生成式"
        },
        {
          "tex": "\\sqrt{D} = [a_0; \\overline{a_1, a_2, \\dots, a_m}], \\quad a_m = 2a_0",
          "caption": "二次无理数周期连分数展开"
        }
      ],
      "tips": [
        "某些小参数 $D$（如 `61`、`109`、`991`）的基本解极大，因此必须采用 `BigInt` 而不是 `Number` 求解。",
        "在 CTF 密码学（如二次域攻击或 Wiener/连分数类分析）中，Pell 方程与 $\\sqrt{D}$ 连分数展开密切相关。"
      ],
      "examples": [
        {
          "in": "2",
          "param": "",
          "out": "x = 3\ny = 2\n校验：3² − 2×2² = 1",
          "desc": "D=2 最小解 (3, 2)",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "61",
          "param": "",
          "out": "x = 1766319049\ny = 226153980\n校验：1766319049² − 61×226153980² = 1",
          "desc": "D=61 经典大基本解",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Pell 方程",
        "佩尔方程",
        "丢番图方程",
        "连分数基本解",
        "Pell equation",
        "Brahmagupta-Pell",
        "continued fraction convergents"
      ]
    },
    "en": {
      "what": "Pell's equation $x^2 - D y^2 = 1$ (for non-square integer $D \\ge 2$) is a quadratic Diophantine equation whose minimal positive integer solution $(x_1, y_1)$ always appears among the continued-fraction convergents of $\\sqrt{D}$.",
      "principle": "Checks $D \\ge 2$ and non-squareness via `BigInt` `isqrtBig(D)`. Computes the exact integer continued-fraction period of $\\sqrt{D} = [a_0; \\overline{a_1,\\dots,a_m}]$ up to $a_m = 2a_0$ under `bigSteps` and `items` budgets, then iterates convergents $(p_k, q_k)$ over up to 4 period rounds until $p_k^2 - D q_k^2 = 1$.",
      "usage": "Enter a non-square integer $D \\ge 2$ in parameter `d` or the main input.\n\n```text\nInput: 61\nOutput: x = 1766319049, y = 226153980\n```",
      "formulas": [
        {
          "tex": "x^2 - D y^2 = 1, \\quad x_k + y_k\\sqrt{D} = (x_1 + y_1\\sqrt{D})^k \\; (k \\ge 1)",
          "caption": "Fundamental and generated positive solutions of Pell's equation"
        },
        {
          "tex": "\\sqrt{D} = [a_0; \\overline{a_1, a_2, \\dots, a_m}], \\quad a_m = 2a_0",
          "caption": "Periodic continued fraction of sqrt(D)"
        }
      ],
      "tips": [
        "Even small $D$ values such as `61` or `109` produce massive fundamental solutions, requiring `BigInt` arithmetic.",
        "All remaining positive solutions satisfy $x_k + y_k\\sqrt{D} = (x_1 + y_1\\sqrt{D})^k$."
      ],
      "examples": [
        {
          "in": "2",
          "param": "",
          "out": "x = 3\ny = 2\n校验：3² − 2×2² = 1",
          "desc": "Minimal solution (3, 2) for D = 2",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "61",
          "param": "",
          "out": "x = 1766319049\ny = 226153980\n校验：1766319049² − 61×226153980² = 1",
          "desc": "Large fundamental solution for D = 61",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Pell equation",
        "Pell-Fermat equation",
        "Diophantine x^2 - Dy^2 = 1",
        "continued fraction sqrt(D)",
        "fundamental solution",
        "Chakravala"
      ]
    }
  },
  "math-farey": {
    "zh": {
      "what": "Farey 数列 $F(n)$ 是 $[0, 1]$ 区间内所有分母不超过正整数 $n$ 的最简分数按严格递增顺序排列而成的序列，例如 $F(5) = 0/1, 1/5, 1/4, 1/3, 2/5, 1/2, 3/5, 2/3, 3/4, 4/5, 1/1$（共 11 项）。",
      "principle": "先以 Euler $\\varphi$ 筛表精确统计总项数 $|F(n)| = 1 + \\sum_{k=1}^n \\varphi(k)$ 并以此预检 `items`、`steps` 与 `chars` 预算；随后利用 Farey 邻项递推关系直接顺序生成：$a=0, b=1, c=1, d=n$，每步取 $k = \\lfloor (n+b)/d \\rfloor$ 并更新 $(a', b') = (c, d),\\; (c', d') = (kc - a, kd - b)$，天然保证既约且严格升序，末尾核对生成项数与理论计数完全一致。",
      "usage": "输入正整数阶数 `n`（$n \\ge 1$）。\n\n```text\n输入: 5\n输出: F(5) 共 11 项：\n      0/1, 1/5, 1/4, 1/3, 2/5, 1/2, 3/5, 2/3, 3/4, 4/5, 1/1\n```",
      "formulas": [
        {
          "tex": "|F(n)| = 1 + \\sum_{k=1}^{n} \\varphi(k), \\qquad \\frac{a}{b} < \\frac{a+c}{b+d} < \\frac{c}{d}, \\quad bc - ad = 1",
          "caption": "Farey 数列长度、中位分数（Mediant）与邻项行列式性质"
        }
      ],
      "tips": [
        "任意相邻两项 $a/b < c/d$ 必满足 $bc - ad = 1$，且中间新插入项必为中位分数 $(a+c)/(b+d)$（Stern–Brocot 树结构）。",
        "序列长度增长率为 $O(n^2)$（约 $\\frac{3}{\\pi^2} n^2$），大 $n$ 会因输出项数触及 `items`（2M）或 `chars`（20M）预算。"
      ],
      "examples": [
        {
          "in": "5",
          "param": "",
          "out": "F(5) 共 11 项：\n0/1, 1/5, 1/4, 1/3, 2/5, 1/2, 3/5, 2/3, 3/4, 4/5, 1/1",
          "desc": "5 阶 Farey 数列全部 11 项",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Farey 数列",
        "法里序列",
        "最简分数序列",
        "中位分数",
        "Farey sequence",
        "mediant fractions",
        "Stern-Brocot"
      ]
    },
    "en": {
      "what": "The Farey sequence $F(n)$ lists all reduced fractions $a/b \\in [0, 1]$ with $1 \\le b \\le n$ in strictly increasing order, e.g., $F(5) = 0/1, 1/5, 1/4, 1/3, 2/5, 1/2, 3/5, 2/3, 3/4, 4/5, 1/1$.",
      "principle": "Computes the exact length $|F(n)| = 1 + \\sum_{k=1}^n \\varphi(k)$ via a totient sieve to pre-check `items`, `steps`, and `chars` budgets, then generates terms in $O(|F(n)|)$ time using the consecutive-neighbor recurrence $k = \\lfloor (n+b)/d \\rfloor$, $(c', d') = (kc-a, kd-b)$ and verifies the generated count matches $|F(n)|$.",
      "usage": "Enter positive integer order `n` ($n \\ge 1$).\n\n```text\nInput: 5\nOutput: F(5) 共 11 项：\n        0/1, 1/5, 1/4, 1/3, 2/5, 1/2, 3/5, 2/3, 3/4, 4/5, 1/1\n```",
      "formulas": [
        {
          "tex": "|F(n)| = 1 + \\sum_{k=1}^{n} \\varphi(k), \\qquad \\frac{a}{b} < \\frac{a+c}{b+d} < \\frac{c}{d}, \\quad bc - ad = 1",
          "caption": "Cardinality, mediant property, and unimodular determinant of Farey neighbors"
        }
      ],
      "tips": [
        "Every consecutive pair $a/b < c/d$ satisfies $bc - ad = 1$.",
        "Because $|F(n)| \\approx \\frac{3}{\\pi^2} n^2$, orders above ~2,500 exceed the 2M `items` or 20M `chars` budget."
      ],
      "examples": [
        {
          "in": "5",
          "param": "",
          "out": "F(5) 共 11 项：\n0/1, 1/5, 1/4, 1/3, 2/5, 1/2, 3/5, 2/3, 3/4, 4/5, 1/1",
          "desc": "Complete 11-term Farey sequence F(5)",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Farey sequence",
        "Farey series",
        "reduced fractions in [0,1]",
        "mediant sequence",
        "Ford circles",
        "Euler totient sum"
      ]
    }
  },
  "math-thuemorse": {
    "zh": {
      "what": "Thue–Morse 序列（OEIS A010060）是经典的无立方重复二元自动序列：第 $i$ 项 $t(i)$（0 起）等于 $i$ 的二进制表示中 `1` 的个数模 $2$，前 16 位为 `0110100110010110`，也可由 `0` 起不断将前缀按位取反拼接得到。",
      "principle": "支持 `auto`、`generate`、`verify` 三种模式。利用递推 `bits[i] = bits[i >> 1] ^ (i & 1)` 在 $O(n)$ 时间内构造 `Uint8Array`（受 `chars` 与 `steps` 预算保护）：生成模式下分 8192 块拼接前 `n` 位；校验模式下逐位比对提供的 0/1 串是否为 Thue–Morse 前缀并报告所有不符下标。",
      "usage": "生成模式在 `n` 或主输入框填位数（如 `16`）；校验模式将 `mode` 设为 `verify` 或填写 `check` 参数（0/1 串）。\n\n```text\n生成: n=16, mode=generate  → 0110100110010110\n校验: check=01101001, mode=verify → 是 Thue–Morse 前缀\n```",
      "formulas": [
        {
          "tex": "t(i) = s_2(i) \\bmod 2, \\quad t(2i) = t(i), \\quad t(2i+1) = 1 - t(i), \\quad t(0) = 0",
          "caption": "Thue–Morse 序列二进制奇偶校验定义与替换递推"
        }
      ],
      "tips": [
        "Thue–Morse 序列是无重迭（overlap-free）序列，因而不含任何 `xxx` 形态的三连重复子串。",
        "在公平轮转博弈（如 ABBAABBA 轮换选人）与分形曲线（如 Koch 曲线增量编码）中经常出现该序列。"
      ],
      "examples": [
        {
          "in": "16",
          "param": "mode=generate",
          "out": "前 16 位 Thue–Morse：0110100110010110\n校验式：t(i) = popcount(i) mod 2",
          "desc": "生成前 16 位 Thue–Morse 序列",
          "run": {
            "dir": "run",
            "params": {
              "mode": "generate"
            },
            "match": "exact"
          }
        },
        {
          "in": "0110100110010110",
          "param": "mode=verify",
          "out": "是 Thue–Morse 前缀（16 位全部符合）",
          "desc": "校验合法 16 位前缀",
          "run": {
            "dir": "run",
            "params": {
              "mode": "verify"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Thue–Morse 序列",
        "图厄-摩尔斯序列",
        "Prouhet-Thue-Morse",
        "无重迭二进制串",
        "Thue-Morse sequence",
        "popcount parity",
        "OEIS A010060"
      ]
    },
    "en": {
      "what": "The Thue–Morse sequence (OEIS A010060) is the binary sequence whose $i$-th bit (0-indexed) is the parity of the binary popcount of $i$: `0110100110010110...`, equivalently generated by repeatedly appending bitwise complements.",
      "principle": "Supports `auto`, `generate`, and `verify` modes. Uses the $O(n)$ DP `bits[i] = bits[i >> 1] ^ (i & 1)` in a `Uint8Array` under `chars` and `steps` budgets; `generate` outputs the first `n` bits in 8192-char chunks, while `verify` checks a `0`/`1` string prefix and reports mismatched positions.",
      "usage": "Provide bit count `n` to generate, or set `mode=verify` (or fill `check`) with a `0`/`1` string to verify a prefix.\n\n```text\nGenerate: n=16, mode=generate  -> 0110100110010110\nVerify:   01101001, mode=verify -> valid prefix\n```",
      "formulas": [
        {
          "tex": "t(i) = s_2(i) \\bmod 2, \\quad t(2i) = t(i), \\quad t(2i+1) = 1 - t(i), \\quad t(0) = 0",
          "caption": "Popcount-parity and self-similar recurrence for Thue-Morse"
        }
      ],
      "tips": [
        "The sequence is cube-free and overlap-free (no substring of the form `axaxa` appears).",
        "Useful in fair-division alternation (`ABBA`) and fractal turtle-graphics constructions."
      ],
      "examples": [
        {
          "in": "16",
          "param": "mode=generate",
          "out": "前 16 位 Thue–Morse：0110100110010110\n校验式：t(i) = popcount(i) mod 2",
          "desc": "First 16 bits of Thue-Morse",
          "run": {
            "dir": "run",
            "params": {
              "mode": "generate"
            },
            "match": "exact"
          }
        },
        {
          "in": "0110100110010110",
          "param": "mode=verify",
          "out": "是 Thue–Morse 前缀（16 位全部符合）",
          "desc": "Verify a 16-bit prefix",
          "run": {
            "dir": "run",
            "params": {
              "mode": "verify"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Thue-Morse sequence",
        "Prouhet-Thue-Morse",
        "binary popcount parity",
        "overlap-free sequence",
        "fair-share sequence",
        "OEIS A010060"
      ]
    }
  },
  "math-matrix": {
    "zh": {
      "what": "有理数精确矩阵运算提供无浮点舍入误差的矩阵行列式（Determinant）、秩（Rank）与逆矩阵（Inverse）计算，所有矩阵元素与中间消元结果均保持为约分 `BigInt` 分数。",
      "principle": "解析每行一项（支持换行或分号分隔行，空格或逗号分隔元素；元素支持整数、分数 `a/b` 与有限十进制小数），矩阵维数硬上限为 `12×12` 并执行元素位数与立方步数预算校验。内部以 `BigInt` 分子/分母有理数做部分主元高斯/Gauss–Jordan 消元：`det` 累乘主元与行交换符号；`rank` 统计非零主元数；`inverse` 对增广矩阵 $[A \\mid I]$ 消元并在出现全零主元列时显式判定奇异不可逆。",
      "usage": "在 `m` 或主输入框填写矩阵（每行一行，元素空格或逗号分隔），选择运算 `mode`：`det`、`rank` 或 `inverse`。\n\n```text\n输入:\n1 2\n3 4\nmode=det     → 行列式 = -2\nmode=inverse → -2 1 / 3/2 -1/2\n```",
      "formulas": [
        {
          "tex": "\\det(A) = (-1)^s \\prod_{i=1}^{n} u_{ii}, \\qquad A A^{-1} = I_n \\iff \\operatorname{rank}(A) = n",
          "caption": "高斯消元行列式与可逆矩阵充要条件"
        }
      ],
      "tips": [
        "因为全程使用 `BigInt` 分数消元，不存在浮点精度导致的「近似奇异」误判，极小或接近病态的有理矩阵也能精确求逆。",
        "若需超过 12×12 维或其它运算（如 LU、RREF、零空间、特征多项式等），可使用 `d2-matrix`。"
      ],
      "examples": [
        {
          "in": "1 2\n3 4",
          "param": "mode=det",
          "out": "矩阵 2×2\n行列式 = -2",
          "desc": "2×2 矩阵行列式 = -2",
          "run": {
            "dir": "run",
            "params": {
              "mode": "det"
            },
            "match": "exact"
          }
        },
        {
          "in": "1 2\n3 4",
          "param": "mode=inverse",
          "out": "逆矩阵：\n-2 1\n3/2 -1/2",
          "desc": "精确分数逆矩阵",
          "run": {
            "dir": "run",
            "params": {
              "mode": "inverse"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "有理数矩阵",
        "精确行列式",
        "精确逆矩阵",
        "矩阵求秩",
        "exact rational matrix",
        "Gauss-Jordan inverse",
        "matrix determinant rank"
      ]
    },
    "en": {
      "what": "Exact Rational Matrix computes matrix determinant, rank, and inverse using `BigInt` fractions with zero floating-point rounding error.",
      "principle": "Parses rows (newlines or `;`) of integers, `a/b` fractions, or terminating decimals up to `12×12` under `chars`, `items`, and `bigSteps` budgets. Performs exact rational Gaussian / Gauss–Jordan elimination: `det` multiplies pivots with swap signs, `rank` counts non-zero pivot rows, and `inverse` reduces $[A \\mid I]$ while rejecting singular matrices explicitly.",
      "usage": "Enter the matrix row by row (elements separated by spaces or commas) and select `mode` (`det`, `rank`, or `inverse`).\n\n```text\nInput:\n1 2\n3 4\nmode=inverse -> -2 1 / 3/2 -1/2\n```",
      "formulas": [
        {
          "tex": "\\det(A) = (-1)^s \\prod_{i=1}^{n} u_{ii}, \\qquad A A^{-1} = I_n \\iff \\operatorname{rank}(A) = n",
          "caption": "Exact Gaussian determinant and invertibility condition"
        }
      ],
      "tips": [
        "Exact rational pivots avoid false singularity or precision drift on ill-conditioned integer/fraction matrices.",
        "Matrices larger than `12×12` are rejected cleanly; see `d2-matrix` for additional operations like LU, RREF, and nullspace."
      ],
      "examples": [
        {
          "in": "1 2\n3 4",
          "param": "mode=det",
          "out": "矩阵 2×2\n行列式 = -2",
          "desc": "Exact determinant -2",
          "run": {
            "dir": "run",
            "params": {
              "mode": "det"
            },
            "match": "exact"
          }
        },
        {
          "in": "1 2\n3 4",
          "param": "mode=inverse",
          "out": "逆矩阵：\n-2 1\n3/2 -1/2",
          "desc": "Exact rational inverse matrix",
          "run": {
            "dir": "run",
            "params": {
              "mode": "inverse"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "rational matrix",
        "exact determinant",
        "exact matrix inverse",
        "matrix rank",
        "Gauss-Jordan rational",
        "fraction linear algebra"
      ]
    }
  },
  "math-tonelli": {
    "zh": {
      "what": "Tonelli–Shanks 算法用于在奇素数模 $p$ 下求解二次同余方程 $x^2 \\equiv a \\pmod p$ 的两个平方根，是 Rabin 密码体制解密、椭圆曲线点还原及二次筛法的基础核心子程序。",
      "principle": "解析 `a,p`（支持任意 `BigInt`）后，校验 $p$ 为素数（12 基 Miller–Rabin；特判 $p=2$ 及 $a \\equiv 0$）。先用 Euler 准则判断 $a^{(p-1)/2} \\equiv 1 \\pmod p$，若为 $-1$ 则按 Legendre 符号 $\\left(\\frac{a}{p}\\right)=-1$ 报告无解。随后分解 $p - 1 = q \\cdot 2^s$（$q$ 为奇数），寻找最小二次非剩余 $z$，并通过逐轮降阶修正因子 $c, t, r$ 收敛到根 $r$ 与 $p - r$。",
      "usage": "在参数 `ap` 或主输入框输入 `a,p`（逗号或空格分隔）。\n\n```text\n输入: 10,13\n输出:\nx² ≡ 10 (mod 13) 的根：6 或 7\n校验：6² mod 13 = 10\n```",
      "formulas": [
        {
          "tex": "x^2 \\equiv a \\pmod p, \\qquad \\left(\\frac{a}{p}\\right) \\equiv a^{\\frac{p-1}{2}} \\equiv 1 \\pmod p",
          "caption": "模素数平方根存在性（Euler 准则）"
        },
        {
          "tex": "p - 1 = q \\cdot 2^s \\; (2 \\nmid q), \\quad x \\equiv \\pm a^{\\frac{q+1}{2}} \\pmod p \\;\\; (\\text{when } s = 1\\text{ i.e. } p \\equiv 3 \\pmod 4)",
          "caption": "指数分解与 p ≡ 3 (mod 4) 特例公式"
        }
      ],
      "tips": [
        "在 CTF RSA/Rabin 或 ECC 题目中：已知曲线横坐标 $x$ 求纵坐标 $y = \\sqrt{x^3+ax+b} \\bmod p$ 时，就需要使用 Tonelli–Shanks。",
        "若模数为合数 $n = pq$，本算子会要求素数 $p$；合数模平方根需分别对各素因子求解再用中国剩余定理（CRT）组合。"
      ],
      "examples": [
        {
          "in": "10,13",
          "param": "",
          "out": "x² ≡ 10 (mod 13) 的根：6 或 7\n校验：7² mod 13 = 10",
          "desc": "10 mod 13 的两个平方根 6 与 7",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "3,7",
          "param": "",
          "out": "x² ≡ 3 (mod 7) 无解（Legendre 符号 = −1）",
          "desc": "二次非剩余报告无解",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Tonelli–Shanks 算法",
        "模平方根",
        "二次剩余求根",
        "modular square root",
        "quadratic residue root",
        "Rabin square root"
      ]
    },
    "en": {
      "what": "The Tonelli–Shanks algorithm solves the modular quadratic congruence $x^2 \\equiv a \\pmod p$ for an odd prime $p$, returning both square roots when $a$ is a quadratic residue modulo $p$.",
      "principle": "Parses `a,p` as `BigInt`, validates primality of $p$ (handling $p=2$ and $a \\equiv 0$ separately), and applies Euler's criterion $a^{(p-1)/2} \\bmod p$ to detect non-residues immediately. Writes $p - 1 = q \\cdot 2^s$ ($q$ odd), finds the least quadratic non-residue $z$, and iteratively halves the order of $t$ until $t=1$, returning $r$ and $p-r$ with verification.",
      "usage": "Enter `a,p` (comma- or space-separated) in parameter `ap` or the main input field.\n\n```text\nInput: 10,13\nOutput: roots 6 or 7 (check: 6^2 mod 13 = 10)\n```",
      "formulas": [
        {
          "tex": "x^2 \\equiv a \\pmod p, \\qquad \\left(\\frac{a}{p}\\right) \\equiv a^{\\frac{p-1}{2}} \\equiv 1 \\pmod p",
          "caption": "Euler's criterion for quadratic residues modulo prime p"
        },
        {
          "tex": "p - 1 = q \\cdot 2^s \\; (2 \\nmid q), \\quad x \\equiv \\pm a^{\\frac{q+1}{2}} \\pmod p \\;\\; (p \\equiv 3 \\pmod 4)",
          "caption": "Exponent splitting and p = 3 (mod 4) special case"
        }
      ],
      "tips": [
        "Essential in CTF ECC and Rabin cryptosystem challenges for recovering $y$ from $x$ modulo a prime.",
        "Requires prime $p$; for composite moduli $n = pq$, solve modulo $p$ and $q$ separately and combine via CRT."
      ],
      "examples": [
        {
          "in": "10,13",
          "param": "",
          "out": "x² ≡ 10 (mod 13) 的根：6 或 7\n校验：7² mod 13 = 10",
          "desc": "Square roots of 10 mod 13 are 6 and 7",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "3,7",
          "param": "",
          "out": "x² ≡ 3 (mod 7) 无解（Legendre 符号 = −1）",
          "desc": "Non-residue 3 mod 7 has no root",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Tonelli-Shanks algorithm",
        "modular square root",
        "sqrt mod p",
        "quadratic residue solver",
        "Shanks-Tonelli",
        "Euler criterion"
      ]
    }
  },
  "d2-bignum": {
    "zh": {
      "what": "大整数精确运算工具利用 JavaScript 原生 `BigInt` 对任意长度整数执行加法、减法、乘法、整数商余（含 20 位精确小数展开）、欧几里得除法、非负余数取模、快速模幂/大数幂以及最大公约数/最小公倍数计算。",
      "principle": "解析大整数 `a` 与 `b`（`pow` 时 `b` 为非负指数）并校验 `chars`（20M）与 `bigSteps`（50M）预算。`pow` 采用二进制平方求幂并估算结果位数 `floor(e * log10(|a|)) + 1`；`mod` 返回规范化非负最小剩余 `((a % m) + m) % m`（不同于 JS 原生 `%` 对负数的负余数）；`div` 除输出 `BigInt` 商 `q` 与余数 `r` 外还按 `10^20` 定标输出 20 位小数。",
      "usage": "选择运算 `mode`：`add`、`sub`、`mul`、`div`、`euclid`、`mod`、`pow`、`gcd`，并在参数 `a`、`b`（或主输入框与 `b`）输入整数。\n\n```text\n乘法: a=12345678901234567890, b=98765432109876543210, mode=mul\n取模: a=-7, b=5, mode=mod → -7 mod 5 = 3\n```",
      "formulas": [
        {
          "tex": "a = b q + r, \\qquad a \\bmod b = ((a \\bmod b) + b) \\bmod b \\in [0, b-1]",
          "caption": "欧几里得除法恒等式与非负规范化取模"
        },
        {
          "tex": "\\operatorname{lcm}(a, b) = \\frac{|a \\cdot b|}{\\gcd(a, b)}",
          "caption": "由 Euclidean GCD 计算最小公倍数"
        }
      ],
      "tips": [
        "注意区分 `div`/`euclid` 与 `mod`：当 $a < 0$ 时，`euclid` 采用 JS 截断商（如 `-7 / 5` 得商 `-1` 余 `-2`），而 `mod` 返回数论非负余数 `3`。",
        "`pow` 在幂结果位数超过 20M 字符预算时会直接拒绝展开，防止内存溢出。"
      ],
      "examples": [
        {
          "in": "12345678901234567890",
          "param": "mode=mul b=98765432109876543210",
          "out": "12345678901234567890 × 98765432109876543210 = 1219326311370217952237463801111263526900",
          "desc": "20 位大整数精确乘法",
          "run": {
            "dir": "run",
            "params": {
              "mode": "mul",
              "b": "98765432109876543210"
            },
            "match": "exact"
          }
        },
        {
          "in": "-7",
          "param": "mode=mod b=5",
          "out": "-7 mod 5 = 3",
          "desc": "负数规范化正模余数 -7 mod 5 = 3",
          "run": {
            "dir": "run",
            "params": {
              "mode": "mod",
              "b": "5"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "大整数计算",
        "BigInt 四则运算",
        "大数幂与取模",
        "arbitrary precision integer",
        "BigInt calculator",
        "Euclidean division gcd lcm"
      ]
    },
    "en": {
      "what": "Arbitrary-Precision Integer Arithmetic uses `BigInt` for exact addition, subtraction, multiplication, division (quotient, remainder, and 20-digit decimal preview), Euclidean division, non-negative modulo, exponentiation, and `gcd`/`lcm`.",
      "principle": "Parses `BigInt` operands `a` and `b` within `chars` (20M) and `bigSteps` (50M) budgets. `pow` runs binary exponentiation after estimating output digits `floor(e * log10(|a|)) + 1`; `mod` computes the canonical non-negative residue `((a % b) + b) % b` (`b > 0`); `div` also computes a 20-decimal-place scaled quotient.",
      "usage": "Select `mode` (`add`, `sub`, `mul`, `div`, `euclid`, `mod`, `pow`, `gcd`) and supply `a` and `b`.\n\n```text\nMultiply: a=12345678901234567890, b=98765432109876543210, mode=mul\nModulo:   a=-7, b=5, mode=mod -> -7 mod 5 = 3\n```",
      "formulas": [
        {
          "tex": "a = b q + r, \\qquad a \\bmod b = ((a \\bmod b) + b) \\bmod b \\in [0, b-1]",
          "caption": "Euclidean identity and canonical non-negative residue"
        },
        {
          "tex": "\\operatorname{lcm}(a, b) = \\frac{|a \\cdot b|}{\\gcd(a, b)}",
          "caption": "Least common multiple from Euclidean GCD"
        }
      ],
      "tips": [
        "For negative `a`, `euclid`/`div` follow JS truncating division (`-7 = 5*(-1) + (-2)`), while `mod` returns the non-negative residue `3`.",
        "`pow` validates estimated digit count against the 20M character budget before squaring."
      ],
      "examples": [
        {
          "in": "12345678901234567890",
          "param": "mode=mul b=98765432109876543210",
          "out": "12345678901234567890 × 98765432109876543210 = 1219326311370217952237463801111263526900",
          "desc": "Exact 20-digit BigInt multiplication",
          "run": {
            "dir": "run",
            "params": {
              "mode": "mul",
              "b": "98765432109876543210"
            },
            "match": "exact"
          }
        },
        {
          "in": "-7",
          "param": "mode=mod b=5",
          "out": "-7 mod 5 = 3",
          "desc": "Canonical positive remainder -7 mod 5 = 3",
          "run": {
            "dir": "run",
            "params": {
              "mode": "mod",
              "b": "5"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "BigInt calculator",
        "arbitrary precision arithmetic",
        "big integer modulo",
        "Euclidean division",
        "big GCD LCM",
        "unbounded integer ops"
      ]
    }
  },
  "d2-baseconv": {
    "zh": {
      "what": "任意进制转换支持正进制 `2..62`（含 Base26 纯字母、Base37 含下划线、Bitcoin Base58 字母表）、负进制 `-2..-36` 以及任意位宽的二进制补码（Two's Complement）编码，全部基于 `BigInt` 精确计算。",
      "principle": "对正进制 `2..62`：`base=58` 采用去除了 `0OIl` 的 Bitcoin Base58 字母表，`base=26` 采用 `A..Z`，`base=37` 采用 `0-9A-Z_`，其余采用 `0-9A-Za-z`；负进制 `-2..-36` 使用 `0-9A-Z` 并调整负余数使每位非负；`complement` 模式按位宽 `width` 计算 $(x \\bmod 2^{\\text{width}})$ 并左补零输出定宽二进制比特串。",
      "usage": "选择 `mode`：`to`（十进制→目标进制）、`from`（目标进制→十进制）或 `complement`（二进制补码）；填入数值 `value`、进制 `base`（负数为负进制）及可选位宽 `width`。\n\n```text\nBase58 编码: value=255, base=58, mode=to  → 5Q\n负二进制:    value=-15, base=-2, mode=to → 110001\n8 位补码:    value=-5, width=8, mode=complement → 11111011\n```",
      "formulas": [
        {
          "tex": "N = \\sum_{i=0}^{k-1} d_i b^i \\; (2 \\le |b| \\le 62), \\qquad C_w(x) = x \\bmod 2^w",
          "caption": "正/负基位置展开与 w 位二进制补码映射"
        }
      ],
      "tips": [
        "在 CTF 中注意 `Base58`（此为纯大整数基数转换 `123..z`）与按字节逐块编码的 Bitcoin Base58Check（保留前导零字节 `1`）之间的差异。",
        "负进制反向解析（`mode=from` 且 `base < 0`）不接受前置负号，直接输入数字字符即可还原正负整数。"
      ],
      "examples": [
        {
          "in": "255",
          "param": "mode=to base=58",
          "out": "十进制 255 → Base 58：\n5Q",
          "desc": "255 转 Base58 整数表示",
          "run": {
            "dir": "run",
            "params": {
              "mode": "to",
              "base": "58"
            },
            "match": "exact"
          }
        },
        {
          "in": "-5",
          "param": "mode=complement width=8",
          "out": "8 位补码：11111011\n无符号值 = 251",
          "desc": "-5 的 8 位二进制补码 11111011",
          "run": {
            "dir": "run",
            "params": {
              "mode": "complement",
              "width": "8"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "任意进制转换",
        "Base62 转换",
        "Base58 整数",
        "负进制",
        "二进制补码",
        "base converter",
        "two's complement"
      ]
    },
    "en": {
      "what": "Arbitrary Base & Complement Converter converts `BigInt` integers between decimal and bases `2..62` (including uppercase Base26, Base37 with `_`, and Bitcoin-alphabet Base58), negative bases `-2..-36`, and fixed-width two's complement binary.",
      "principle": "Uses `123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz` for `base=58`, `A..Z` for `base=26`, `0-9A-Z_` for `base=37`, and `0-9A-Za-z` otherwise (`2..62`). Negative bases `-2..-36` adjust negative remainders to positive `0-9A-Z` digits; `complement` computes `mod(x, 2^width)` padded to `width` bits.",
      "usage": "Set `mode` (`to`, `from`, or `complement`), `value`, `base` (negative for negative bases), and `width` (for `complement`).\n\n```text\nBase58:     value=255, base=58, mode=to  -> 5Q\nComplement: value=-5, width=8, mode=complement -> 11111011\n```",
      "formulas": [
        {
          "tex": "N = \\sum_{i=0}^{k-1} d_i b^i \\; (2 \\le |b| \\le 62), \\qquad C_w(x) = x \\bmod 2^w",
          "caption": "Positional expansion in positive/negative bases and w-bit two's complement"
        }
      ],
      "tips": [
        "Base58 here performs pure `BigInt` radix conversion rather than byte-oriented Base58Check (no leading-zero byte `1` prefixing).",
        "Base `> 36` (except 37) is case-sensitive because lowercase letters represent digits `36..61`."
      ],
      "examples": [
        {
          "in": "255",
          "param": "mode=to base=58",
          "out": "十进制 255 → Base 58：\n5Q",
          "desc": "Convert 255 to Base58 integer",
          "run": {
            "dir": "run",
            "params": {
              "mode": "to",
              "base": "58"
            },
            "match": "exact"
          }
        },
        {
          "in": "-5",
          "param": "mode=complement width=8",
          "out": "8 位补码：11111011\n无符号值 = 251",
          "desc": "8-bit two's complement of -5",
          "run": {
            "dir": "run",
            "params": {
              "mode": "complement",
              "width": "8"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "base converter",
        "Base62",
        "Base58 integer",
        "negative radix",
        "two's complement",
        "arbitrary radix BigInt"
      ]
    }
  },
  "d2-zeckendorf": {
    "zh": {
      "what": "Zeckendorf 表示（斐波那契编码，OEIS A014417）依据 Zeckendorf 定理将任意正整数唯一表示为若干互不相邻的 Fibonacci 数（$F_2=1, F_3=2, F_4=3, F_5=5, \\dots$）之和，编码成不含连续 `1` 的二进制位串。",
      "principle": "编码模式读取正整数 `BigInt` $n \\ge 1$，构造直至不超过 $n$ 的 Fibonacci 序列 `[1, 2, 3, 5, 8, ...]` 并从高到低贪心选取；解码模式检验 `0/1` 位串是否含禁止出现的 `11` 子串，并从低位（$F_2=1$）到高位按位权累加还原 `BigInt`。",
      "usage": "选择 `mode`：`encode`（正整数→Zeckendorf 位串）或 `decode`（无连续 1 的位串→正整数）。\n\n```text\n编码: 100 (mode=encode)    → 1000010100 (89 + 8 + 3)\n解码: 1000010100 (mode=decode) → 100\n```",
      "formulas": [
        {
          "tex": "n = \\sum_{i=2}^{k} b_i F_i, \\quad b_i \\in \\{0, 1\\}, \\quad b_i b_{i+1} = 0",
          "caption": "Zeckendorf 唯一分解定理（不含连续 1 的 Fibonacci 进制）"
        }
      ],
      "tips": [
        "因最高位恒为 `1`，CTF 中常用的前缀无歧义 Fibonacci 编码会在 Zeckendorf 串反转后额外追加一个终结符 `1`（形成 `...11` 帧边界），本工具输出的是纯正序 Zeckendorf 串（无尾随 `1`）。",
        "需要编码负整数或 `0` 时，可使用基于负下标的 `e2-negafib`。"
      ],
      "examples": [
        {
          "in": "100",
          "param": "mode=encode",
          "out": "100 的 Zeckendorf 表示：\n1000010100\n（从最高 Fibonacci 位到 1，禁止连续 1）",
          "desc": "100 = 89 + 8 + 3 的 Zeckendorf 编码",
          "run": {
            "dir": "run",
            "params": {
              "mode": "encode"
            },
            "match": "exact"
          }
        },
        {
          "in": "1000010100",
          "param": "mode=decode",
          "out": "Zeckendorf「1000010100」= 100",
          "desc": "Zeckendorf 位串解码回 100",
          "run": {
            "dir": "run",
            "params": {
              "mode": "decode"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Zeckendorf 表示",
        "斐波那契编码",
        "无连续1位串",
        "Zeckendorf representation",
        "Fibonacci coding",
        "OEIS A014417"
      ]
    },
    "en": {
      "what": "Zeckendorf / Fibonacci Representation (OEIS A014417) expresses every positive integer uniquely as a sum of non-consecutive Fibonacci numbers ($F_2=1, F_3=2, F_4=3, F_5=5, \\dots$), yielding a `0`/`1` string free of adjacent `1`s.",
      "principle": "In `encode` mode, generates `BigInt` Fibonacci terms up to `n >= 1` and greedily subtracts from largest to smallest. In `decode` mode, rejects any string containing `11` and sums the corresponding Fibonacci weights from right (`1`) to left.",
      "usage": "Set `mode` to `encode` (positive integer -> bitstring) or `decode` (`0`/`1` string without `11` -> integer).\n\n```text\nEncode: 100 (mode=encode)        -> 1000010100\nDecode: 1000010100 (mode=decode) -> 100\n```",
      "formulas": [
        {
          "tex": "n = \\sum_{i=2}^{k} b_i F_i, \\quad b_i \\in \\{0, 1\\}, \\quad b_i b_{i+1} = 0",
          "caption": "Zeckendorf's theorem (non-adjacent Fibonacci binary expansion)"
        }
      ],
      "tips": [
        "This op outputs the canonical big-endian Zeckendorf bitstring (no trailing `1` prefix-code delimiter).",
        "To encode zero or negative integers, use `e2-negafib`."
      ],
      "examples": [
        {
          "in": "100",
          "param": "mode=encode",
          "out": "100 的 Zeckendorf 表示：\n1000010100\n（从最高 Fibonacci 位到 1，禁止连续 1）",
          "desc": "Zeckendorf encoding of 100 (89 + 8 + 3)",
          "run": {
            "dir": "run",
            "params": {
              "mode": "encode"
            },
            "match": "exact"
          }
        },
        {
          "in": "1000010100",
          "param": "mode=decode",
          "out": "Zeckendorf「1000010100」= 100",
          "desc": "Decode Zeckendorf string back to 100",
          "run": {
            "dir": "run",
            "params": {
              "mode": "decode"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Zeckendorf representation",
        "Fibonacci base",
        "non-consecutive Fibonacci sum",
        "OEIS A014417",
        "Fibonacci coding",
        "Zeckendorf decomposition"
      ]
    }
  },
  "d2-complex": {
    "zh": {
      "what": "复数运算与极坐标工具支持复数 $z = a + bi$ 的四则运算（加、减、乘、除）、非负整数次幂、模长 $|z|$、辐角 $\\arg(z)$（弧度与度）、共轭 $\\bar{z}$ 以及极坐标/指数形式 $r\\cdot e^{i\\theta}$ 转换。",
      "principle": "将 `a+bi` 形式的复数解析为双精度浮点对 `(re, im)`；`pow` 使用二进制快速幂（以对数幅度判断防止超越 $10^{308}$ double 上限）；`argument` 与 `polar` 调用 `Math.atan2(im, re)` 精确返回 $(-\\pi, \\pi]$ 主值辐角与对应角度，模长用 `Math.hypot` 避免中间平方溢出。",
      "usage": "选择 `mode`：`add`、`sub`、`mul`、`div`、`pow`、`module`、`argument`、`conjugate`、`polar`；在 `z1`（或主输入框）和 `z2` 填入复数，幂次填在 `n`。\n\n```text\n极坐标: z1=3+4i, mode=polar   → r = 5, θ = 0.927295 rad = 53.1301°\n复数乘: z1=3+4i, z2=1-i, mode=mul → 7+i\n```",
      "formulas": [
        {
          "tex": "z = a + bi = r(\\cos\\theta + i\\sin\\theta) = r\\,e^{i\\theta}, \\quad r = \\sqrt{a^2+b^2}, \\quad \\theta = \\operatorname{atan2}(b, a)",
          "caption": "复数代数形式与极坐标/欧拉指数形式互换"
        }
      ],
      "tips": [
        "写法支持 `3+4i`、`1-i`、`-5i`、`7` 等，不支持将虚部写在前面如 `i*3`。",
        "`pow` 指数需为非负整数且结果数量级不可超出 IEEE 754 double 上限 $10^{308}$。"
      ],
      "examples": [
        {
          "in": "3+4i",
          "param": "mode=polar",
          "out": "极坐标：r = 5\nθ = 0.927295218002 rad = 53.1301023542°\n指数形式：5·e^(0.927295218i)",
          "desc": "3+4i 的模长 5 与极坐标/指数形式",
          "run": {
            "dir": "run",
            "params": {
              "mode": "polar"
            },
            "match": "exact"
          }
        },
        {
          "in": "3+4i",
          "param": "mode=mul z2=1-i",
          "out": "3 + 4i × 1 - 1i = 7 + 1i",
          "desc": "(3+4i)(1-i) = 7+i",
          "run": {
            "dir": "run",
            "params": {
              "mode": "mul",
              "z2": "1-i"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "复数运算",
        "复数极坐标",
        "模与辐角",
        "欧拉指数形式",
        "complex arithmetic",
        "polar form",
        "De Moivre power"
      ]
    },
    "en": {
      "what": "Complex Arithmetic & Polar Form parses `a+bi` numbers and computes `add`, `sub`, `mul`, `div`, integer `pow`, modulus (`module`), principal `argument` (radians and degrees), `conjugate`, and `polar` / exponential form $r\\,e^{i\\theta}$.",
      "principle": "Parses real and imaginary parts as IEEE 754 doubles, uses `Math.hypot` for overflow-safe modulus, `Math.atan2(im, re)` for principal argument in $(-\\pi, \\pi]$, and binary exponentiation for `pow` (guarding against magnitudes exceeding $10^{308}$).",
      "usage": "Pick `mode` (`add`, `sub`, `mul`, `div`, `pow`, `module`, `argument`, `conjugate`, `polar`), provide `z1` (or main input), `z2`, and exponent `n`.\n\n```text\nPolar: z1=3+4i, mode=polar        -> r=5, θ=53.1301°, 5·e^(0.927295i)\nMul:   z1=3+4i, z2=1-i, mode=mul  -> 7+i\n```",
      "formulas": [
        {
          "tex": "z = a + bi = r(\\cos\\theta + i\\sin\\theta) = r\\,e^{i\\theta}, \\quad r = \\sqrt{a^2+b^2}, \\quad \\theta = \\operatorname{atan2}(b, a)",
          "caption": "Cartesian, polar, and Euler exponential representations"
        }
      ],
      "tips": [
        "Principal argument $\\theta$ is returned in $(-\\pi, \\pi]$ radians and $(-180^\\circ, 180^\\circ]$.",
        "`pow` supports non-negative integer exponents within IEEE 754 finite range."
      ],
      "examples": [
        {
          "in": "3+4i",
          "param": "mode=polar",
          "out": "极坐标：r = 5\nθ = 0.927295218002 rad = 53.1301023542°\n指数形式：5·e^(0.927295218i)",
          "desc": "Polar and Euler exponential form of 3+4i",
          "run": {
            "dir": "run",
            "params": {
              "mode": "polar"
            },
            "match": "exact"
          }
        },
        {
          "in": "3+4i",
          "param": "mode=mul z2=1-i",
          "out": "3 + 4i × 1 - 1i = 7 + 1i",
          "desc": "Complex product (3+4i)(1-i) = 7+i",
          "run": {
            "dir": "run",
            "params": {
              "mode": "mul",
              "z2": "1-i"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "complex numbers",
        "polar coordinates",
        "complex argument",
        "Euler exponential form",
        "complex conjugate",
        "Argand plane arithmetic"
      ]
    }
  },
  "d2-factor-tools": {
    "zh": {
      "what": "因子、倍数与数论分解工具箱集成 8 项经典运算：全部正因子枚举（`divisors`）、倍数表（`multiples`）、费马平方差分解（`fermat`）、两因子拆分（`two-factors`）、互素缩系枚举（`coprime`）、固定尾数筛选（`endings`）、回文数枚举（`palindromes`）及 Lagrange 四平方和拆解（`sumsquares`）。",
      "principle": "`fermat` 对奇合数从 $a = \\lceil\\sqrt{n}\\rceil$ 递增探测 $a^2 - n$ 是否为完全平方 $b^2$（若 $p \\approx q$ 极快分解，CTF RSA 经典近素数攻击核心），迭代上限随位数从 `bigSteps` 预算动态缩放；`divisors` 先用 `factorizeBounded` 分解再展开因子组合；`sumsquares` 按 Lagrange 四平方和定理搜索 $k=1..4$ 个平方数之和（受 `nodes` 2M 保护）。",
      "usage": "选择 `mode`：`divisors`、`multiples`、`fermat`、`two-factors`、`coprime`、`endings`、`palindromes`、`sumsquares`，按模式填 `n`、`limit` 或 `digits`。\n\n```text\n费马分解: n=5959, mode=fermat    → 5959 = (80 + 21) × (80 - 21) = 101 × 59\n四平方和: n=31, mode=sumsquares  → 31 = 5² + 2² + 1² + 1²（4 个平方数）\n```",
      "formulas": [
        {
          "tex": "n = a^2 - b^2 = (a+b)(a-b), \\qquad \\forall n \\in \\mathbb{Z}_{\\ge 0},\\; n = x_1^2 + x_2^2 + x_3^2 + x_4^2",
          "caption": "Fermat 平方差分解与 Lagrange 四平方和定理"
        }
      ],
      "tips": [
        "RSA 题目中若两素因子 $|p - q|$ 较小，$a \\approx (p+q)/2$ 极接近 $\\sqrt{N}$，`fermat` 模式可瞬间攻破。",
        "`sumsquares` 会从 $k=1$ 递增尝试到 $k=4$，从而优先给出最少平方数个数的分解。"
      ],
      "examples": [
        {
          "in": "5959",
          "param": "mode=fermat",
          "out": "5959 = (80 + 21) × (80 - 21) = 101 × 59",
          "desc": "Fermat 平方差分解 5959 = 101 × 59",
          "run": {
            "dir": "run",
            "params": {
              "mode": "fermat"
            },
            "match": "exact"
          }
        },
        {
          "in": "31",
          "param": "mode=sumsquares",
          "out": "31 = 2² + 3² + 3² + 3²（4 个平方数）",
          "desc": "31 分解为最少个数的平方和",
          "run": {
            "dir": "run",
            "params": {
              "mode": "sumsquares"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "费马分解",
        "因子枚举",
        "四平方和",
        "互素表",
        "Fermat factorization",
        "divisors multiples",
        "Lagrange four-square"
      ]
    },
    "en": {
      "what": "Factors, Multiples & Number Tools bundles eight bounded number-theoretic operations: `divisors`, `multiples`, `fermat` difference-of-squares factorization, `two-factors`, `coprime` reduced residue list, `endings` suffix filter, `palindromes`, and `sumsquares` (Lagrange's four-square decomposition).",
      "principle": "`fermat` searches $a \\ge \\lceil\\sqrt{n}\\rceil$ for a square $a^2 - n = b^2$ using `BigInt` `isqrtB` with an iteration cap scaled to `bigSteps`; `divisors` and `two-factors` use `factorizeBounded`; `sumsquares` searches $k=1..4$ with memoized backtracking under `nodes` (2M).",
      "usage": "Choose `mode` and supply `n`, `limit`, and/or `digits`.\n\n```text\nFermat:      n=5959, mode=fermat    -> 5959 = (80 + 21) × (80 - 21) = 101 × 59\nSum squares: n=31, mode=sumsquares  -> 31 = 5^2 + 2^2 + 1^2 + 1^2\n```",
      "formulas": [
        {
          "tex": "n = a^2 - b^2 = (a+b)(a-b), \\qquad \\forall n \\in \\mathbb{Z}_{\\ge 0},\\; n = x_1^2 + x_2^2 + x_3^2 + x_4^2",
          "caption": "Fermat factorization and Lagrange's four-square theorem"
        }
      ],
      "tips": [
        "`fermat` breaks RSA moduli instantaneously when $|p - q|$ is small relative to $N^{1/4}$.",
        "`sumsquares` tries $k=1,2,3,4$ in order, guaranteeing a decomposition with the minimum number of squares."
      ],
      "examples": [
        {
          "in": "5959",
          "param": "mode=fermat",
          "out": "5959 = (80 + 21) × (80 - 21) = 101 × 59",
          "desc": "Fermat factorization 5959 = 101 * 59",
          "run": {
            "dir": "run",
            "params": {
              "mode": "fermat"
            },
            "match": "exact"
          }
        },
        {
          "in": "31",
          "param": "mode=sumsquares",
          "out": "31 = 2² + 3² + 3² + 3²（4 个平方数）",
          "desc": "Minimal sum-of-squares representation of 31",
          "run": {
            "dir": "run",
            "params": {
              "mode": "sumsquares"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Fermat factorization",
        "divisor enumeration",
        "Lagrange four squares",
        "coprime list",
        "palindromic numbers",
        "divisor sum factorization"
      ]
    }
  },
  "d2-modular": {
    "zh": {
      "what": "模算术综合套件基于纯 `BigInt` 实现六大密码学与数论基础操作：Bézout 恒等式（扩展欧几里得 `bezout`）、模逆元（`inverse`）、中国剩余定理方程组（`crt`）、一般线性同余方程（`congruence`）、Baby-Step Giant-Step 离散对数（`dlog`）与 Diffie–Hellman 密钥交换（`dh`）。",
      "principle": "全部参数均走 `BigInt`。`bezout` 用迭代扩展欧几里得求 $ax+by=\\gcd(a,b)$；`crt` 采用通用最小公倍数合并（不要求模数严格两两互素，但每对合并中 $M/m_i$ 需对 $m_i$ 可逆）；`congruence` 解 $ax \\equiv b \\pmod m$ 先判定 $\\gcd(a,m) \\mid b$ 再枚举全部 $g$ 个模 $m$ 根；`dlog` 实现大步小步（BSGS）求 $g^x \\equiv h \\pmod p$，步长 $m = \\lceil\\sqrt{p}\\rceil$ 受 `items` 2M 预算限制（约支持 $p \\lesssim 4\\times 10^{12}$）。",
      "usage": "选择 `mode`：`bezout`、`inverse`、`crt`、`congruence`、`dlog`、`dh`，对应填写 `a`、`b`、`m`、`sys`（CRT 如 `2,3;3,5;2,7`）或 `c`。\n\n```text\nBézout: a=240, b=46, mode=bezout    → gcd=2, 240×(-9) + 46×(47) = 2\nCRT:    sys=2,3;3,5;2,7, mode=crt   → x ≡ 23 (mod 105)\nBSGS:   a=2, b=9, m=11, mode=dlog   → x = 6 (2^6 ≡ 9 mod 11)\n```",
      "formulas": [
        {
          "tex": "a x + b y = \\gcd(a, b), \\qquad x \\equiv a_i \\pmod{m_i} \\implies x \\equiv \\sum_i a_i M_i (M_i^{-1} \\bmod m_i) \\pmod{M}",
          "caption": "Bézout 恒等式与 CRT 构造公式"
        },
        {
          "tex": "g^{i m - j} \\equiv h \\pmod p \\iff g^{i m} \\equiv h \\cdot g^{j} \\pmod p, \\quad m = \\lceil \\sqrt{p} \\rceil",
          "caption": "BSGS 离散对数碰撞原理"
        }
      ],
      "tips": [
        "在 CTF RSA/ECC 题目中，共模攻击需要用 `bezout` 求 $e_1 s + e_2 t = 1$；Hastad 低指数广播攻击需要用 `crt` 恢复 $m^e$；小阶群离散对数可用 `dlog` 求解。",
        "`crt` 模式若给出非互素且矛盾的同余式，会在求逆一步报错；一般同余组如遇无解可先做质因子模拆解。"
      ],
      "examples": [
        {
          "in": "240",
          "param": "mode=bezout b=46",
          "out": "gcd(240,46) = 2\nBézout：240×(-9) + 46×(47) = 2\n校验：2",
          "desc": "扩展欧几里得求 Bézout 系数",
          "run": {
            "dir": "run",
            "params": {
              "mode": "bezout",
              "b": "46"
            },
            "match": "exact"
          }
        },
        {
          "in": "2,3;3,5;2,7",
          "param": "mode=crt",
          "out": "同余方程组解：x ≡ 23 (mod 105)\n通解：x = 23 + 105k",
          "desc": "孙子定理经典物不知数同余组解 x ≡ 23 (mod 105)",
          "run": {
            "dir": "run",
            "params": {
              "mode": "crt"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "扩展欧几里得",
        "模逆元",
        "中国剩余定理",
        "BSGS 离散对数",
        "线性同余方程",
        "Bezout CRT discrete log"
      ]
    },
    "en": {
      "what": "Modular Arithmetic Suite provides six `BigInt` cryptographic and number-theory primitives: extended Euclidean `bezout`, modular `inverse`, Chinese Remainder Theorem (`crt`), linear `congruence` $ax \\equiv b \\pmod m$, Baby-Step Giant-Step `dlog`, and Diffie–Hellman (`dh`) key exchange.",
      "principle": "`bezout` finds $ax+by=g$; `inverse` requires $\\gcd(a,m)=1$; `crt` combines congruences using $M = \\operatorname{lcm}(m_i)$; `congruence` verifies $\\gcd(a,m)\\mid b$ and lists all $g$ solutions modulo $m$; `dlog` implements $O(\\sqrt{p})$ BSGS constrained by the 2M `items` budget ($p \\lesssim 4\\times 10^{12}$).",
      "usage": "Pick `mode` (`bezout`, `inverse`, `crt`, `congruence`, `dlog`, `dh`) and provide `a`, `b`, `m`, `sys`, or `c`.\n\n```text\nBezout: a=240, b=46, mode=bezout  -> gcd=2, 240*(-9) + 46*(47) = 2\nCRT:    sys=2,3;3,5;2,7, mode=crt -> x ≡ 23 (mod 105)\nBSGS:   a=2, b=9, m=11, mode=dlog -> x = 6\n```",
      "formulas": [
        {
          "tex": "a x + b y = \\gcd(a, b), \\qquad x \\equiv a_i \\pmod{m_i} \\implies x \\equiv \\sum_i a_i M_i (M_i^{-1} \\bmod m_i) \\pmod{M}",
          "caption": "Bezout identity and CRT reconstruction"
        },
        {
          "tex": "g^{i m - j} \\equiv h \\pmod p \\iff g^{i m} \\equiv h \\cdot g^{j} \\pmod p, \\quad m = \\lceil \\sqrt{p} \\rceil",
          "caption": "Baby-Step Giant-Step discrete logarithm collision"
        }
      ],
      "tips": [
        "Core building blocks for RSA common-modulus attacks (`bezout`), Hastad broadcast (`crt`), and small-order discrete logs (`dlog`).",
        "All `BigInt` operations preserve exact precision beyond 53 bits."
      ],
      "examples": [
        {
          "in": "240",
          "param": "mode=bezout b=46",
          "out": "gcd(240,46) = 2\nBézout：240×(-9) + 46×(47) = 2\n校验：2",
          "desc": "Extended Euclidean identity for (240, 46)",
          "run": {
            "dir": "run",
            "params": {
              "mode": "bezout",
              "b": "46"
            },
            "match": "exact"
          }
        },
        {
          "in": "2,3;3,5;2,7",
          "param": "mode=crt",
          "out": "同余方程组解：x ≡ 23 (mod 105)\n通解：x = 23 + 105k",
          "desc": "Sunzi CRT system solving to x = 23 mod 105",
          "run": {
            "dir": "run",
            "params": {
              "mode": "crt"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "modular arithmetic",
        "extended Euclidean",
        "Chinese Remainder Theorem",
        "BSGS discrete log",
        "modular inverse",
        "CRT Bezout solver"
      ]
    }
  },
  "d2-quadratic": {
    "zh": {
      "what": "一元二次方程求解器对有理系数二次方程 $a x^2 + b x + c = 0$（$a \\ne 0$）计算精确有理数判别式 $\\Delta = b^2 - 4ac$、实根或共轭复根、配方法标准顶点式 $a(x-h)^2 + k$ 与抛物线顶点坐标 $(h, k)$。",
      "principle": "支持整数、分数 `p/q` 与小数形式的有理系数输入。判别式 $\\Delta$、顶点坐标 $(h, k) = (-b/(2a),\\; c - b^2/(4a))$ 全程以 `BigInt` 分数精确计算；当 $\\Delta > 0$ 时调用 `ratSqrt` 检验有理完全平方，若为完全平方则输出精确分数根，否则输出 12 位浮点近似根；当 $\\Delta < 0$ 时输出共轭复根。",
      "usage": "填入参数 `a`、`b`、`c`（$a \\ne 0$，支持分数如 `1/2` 或小数）。\n\n```text\n参数: a=1, b=-3, c=2\n输出: 判别式 Δ=1，实根 x₁=1，x₂=2，标准形 1(x - 1.5)² - 0.25，顶点 (1.5, -0.25)\n```",
      "formulas": [
        {
          "tex": "x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}, \\qquad a x^2 + b x + c = a\\!\\left(x + \\frac{b}{2a}\\right)^2 + \\left(c - \\frac{b^2}{4a}\\right)",
          "caption": "二次求根公式与配方法顶点式"
        }
      ],
      "tips": [
        "因为参数单独从 `a`, `b`, `c` 读取（不从主文本框解析），请直接在参数栏填写系数。",
        "有理根（即 $\\Delta$ 为有理数平方）会用精确分数如 `1/3` 展示而无任何浮点误差。"
      ],
      "examples": [
        {
          "in": "",
          "param": "a=1 b=-3 c=2",
          "out": "方程：x^2 - 3x + 2 = 0\n判别式 Δ = b²−4ac = 1\n两个实根：x₁ = 1，x₂ = 2（有理数精确）\n标准形：1(x - 1.5)² - 0.25\n顶点：(1.5, -0.25)",
          "desc": "有理实根 x^2 - 3x + 2 = 0 → x1=1, x2=2",
          "run": {
            "dir": "run",
            "params": {
              "a": "1",
              "b": "-3",
              "c": "2"
            },
            "match": "exact"
          }
        },
        {
          "in": "",
          "param": "a=1 b=2 c=5",
          "out": "方程：x^2 + 2x + 5 = 0\n判别式 Δ = b²−4ac = -16\n两个共轭复根：x = -1 ± 2i（虚部近似）\n标准形：1(x + 1)² + 4\n顶点：(-1, 4)",
          "desc": "负判别式共轭复根 -1 ± 2i",
          "run": {
            "dir": "run",
            "params": {
              "a": "1",
              "b": "2",
              "c": "5"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "二次方程求解",
        "判别式求根",
        "配方法顶点式",
        "quadratic equation",
        "completing the square",
        "discriminant vertex"
      ]
    },
    "en": {
      "what": "Quadratic Equation Solver takes rational coefficients $a, b, c$ ($a \\ne 0$) for $ax^2 + bx + c = 0$ and computes the exact rational discriminant $\\Delta = b^2 - 4ac$, exact rational or approximate real/complex roots, canonical vertex form $a(x-h)^2 + k$, and vertex $(h, k)$.",
      "principle": "Parses `a`, `b`, `c` as exact `BigInt` fractions (integers, `p/q`, or decimals). Tests whether $\\Delta$ is a rational square via `ratSqrt` to produce exact fractional roots whenever possible, falling back to 12-digit floats for irrational or complex roots.",
      "usage": "Set parameters `a`, `b`, and `c` ($a \\ne 0$).\n\n```text\nParams: a=1, b=-3, c=2\nOutput: Δ = 1, roots x1=1, x2=2, vertex (1.5, -0.25)\n```",
      "formulas": [
        {
          "tex": "x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}, \\qquad a x^2 + b x + c = a\\!\\left(x + \\frac{b}{2a}\\right)^2 + \\left(c - \\frac{b^2}{4a}\\right)",
          "caption": "Quadratic formula and completing-the-square canonical form"
        }
      ],
      "tips": [
        "Coefficients are read from `a`, `b`, `c` parameters rather than the main text box.",
        "Rational roots ($\\sqrt{\\Delta} \\in \\mathbb{Q}$) are emitted as exact reduced fractions."
      ],
      "examples": [
        {
          "in": "",
          "param": "a=1 b=-3 c=2",
          "out": "方程：x^2 - 3x + 2 = 0\n判别式 Δ = b²−4ac = 1\n两个实根：x₁ = 1，x₂ = 2（有理数精确）\n标准形：1(x - 1.5)² - 0.25\n顶点：(1.5, -0.25)",
          "desc": "Exact rational roots 1 and 2 for x^2 - 3x + 2 = 0",
          "run": {
            "dir": "run",
            "params": {
              "a": "1",
              "b": "-3",
              "c": "2"
            },
            "match": "exact"
          }
        },
        {
          "in": "",
          "param": "a=1 b=2 c=5",
          "out": "方程：x^2 + 2x + 5 = 0\n判别式 Δ = b²−4ac = -16\n两个共轭复根：x = -1 ± 2i（虚部近似）\n标准形：1(x + 1)² + 4\n顶点：(-1, 4)",
          "desc": "Complex conjugate roots -1 +/- 2i",
          "run": {
            "dir": "run",
            "params": {
              "a": "1",
              "b": "2",
              "c": "5"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "quadratic formula",
        "completing the square",
        "discriminant",
        "parabola vertex form",
        "complex quadratic roots",
        "rational quadratic solver"
      ]
    }
  },
  "d2-fraction-periodic": {
    "zh": {
      "what": "分数与循环小数互转工具利用 `BigInt` 在最简分数 $p/q$（含带分数）与无限循环小数（如 `0.(142857)`、`0.1(6)`）之间进行无损精确双向转换，并输出循环节长度。",
      "principle": "`fraction` 模式用 `BigInt` 欧几里得长除法并用 `Map` 记录每次出现的余数：一旦某余数重复出现，即精确截出非循环部分与括号包裹的循环节（受 `items` 与 `chars` 预算约束，避免极大分母的周期 $q-1$ 耗尽内存）。`decimal` 模式把形如 `I.N(R)` 的小数按 $a(10^r-1)+b$ 除以 $10^k(10^r-1)$ 再用 `gcdB` 化为最简分数。",
      "usage": "选择 `mode`：`fraction`（输入 `a/b` 展开为最简分数与循环小数）或 `decimal`（输入 `0.1(6)` 类循环小数还原为分数）。\n\n```text\n分数→小数: 1/7 (mode=fraction)   → 0.(142857)（循环节长度 6）\n小数→分数: 0.1(6) (mode=decimal) → 1/6\n```",
      "formulas": [
        {
          "tex": "I.\\underbrace{n_1\\dots n_k}_{A}\\overline{\\underbrace{r_1\\dots r_m}_{B}} = \\frac{(I\\cdot 10^k + A)(10^m - 1) + B}{10^k (10^m - 1)}",
          "caption": "混循环小数精确还原为有理分数通式"
        }
      ],
      "tips": [
        "最简分数 $p/q$ 的循环节长度 $\\ell$ 必整除 Euler 函数 $\\varphi(q')$（其中 $q'$ 为 $q$ 消去因子 $2,5$ 后的部分），即 $10^\\ell \\equiv 1 \\pmod{q'}$ 的最小阶。",
        "例如 `1/7` 的循环节是 `142857`（6 位），`1/97` 则有长达 96 位的全周期循环节。"
      ],
      "examples": [
        {
          "in": "1/7",
          "param": "mode=fraction",
          "out": "1/7 = 1/7\n十进制：0.(142857)\n循环节长度 = 6",
          "desc": "1/7 展开为 0.(142857) 循环节长度 6",
          "run": {
            "dir": "run",
            "params": {
              "mode": "fraction"
            },
            "match": "exact"
          }
        },
        {
          "in": "0.1(6)",
          "param": "mode=decimal",
          "out": "0.1(6) = 1/6\n小数形式：0.1(6)",
          "desc": "混循环小数 0.1(6) 精确还原为 1/6",
          "run": {
            "dir": "run",
            "params": {
              "mode": "decimal"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "分数转循环小数",
        "循环小数化分数",
        "循环节长度",
        "repeating decimal",
        "recurring decimal to fraction",
        "full reptend"
      ]
    },
    "en": {
      "what": "Fraction ↔ Repeating Decimal performs exact `BigInt` conversions between reduced fractions (plus mixed numbers) and repeating decimal notation such as `0.(142857)` or `0.1(6)`, reporting the exact repetend length.",
      "principle": "In `fraction` mode, `fractionToDecimal` performs `BigInt` long division tracking seen remainders in a `Map` to pinpoint the cycle start (bounded by `items` and `chars`). In `decimal` mode, `parsePeriodicDecimal` converts `I.N(R)` via $(A(10^r-1)+B)/(10^k(10^r-1))$ and reduces by GCD.",
      "usage": "Set `mode` to `fraction` (input `a/b`) or `decimal` (input e.g. `0.1(6)`).\n\n```text\nfraction: 1/7    -> 0.(142857), period 6\ndecimal:  0.1(6) -> 1/6\n```",
      "formulas": [
        {
          "tex": "I.\\underbrace{n_1\\dots n_k}_{A}\\overline{\\underbrace{r_1\\dots r_m}_{B}} = \\frac{(I\\cdot 10^k + A)(10^m - 1) + B}{10^k (10^m - 1)}",
          "caption": "Exact fraction formula for mixed repeating decimals"
        }
      ],
      "tips": [
        "The period length equals the multiplicative order of $10$ modulo the part of the reduced denominator coprime to $10$.",
        "Enclose the repeating block in parentheses, e.g., `0.(3)` or `1.2(34)`."
      ],
      "examples": [
        {
          "in": "1/7",
          "param": "mode=fraction",
          "out": "1/7 = 1/7\n十进制：0.(142857)\n循环节长度 = 6",
          "desc": "1/7 as repeating decimal 0.(142857)",
          "run": {
            "dir": "run",
            "params": {
              "mode": "fraction"
            },
            "match": "exact"
          }
        },
        {
          "in": "0.1(6)",
          "param": "mode=decimal",
          "out": "0.1(6) = 1/6\n小数形式：0.1(6)",
          "desc": "Convert 0.1(6) to exact fraction 1/6",
          "run": {
            "dir": "run",
            "params": {
              "mode": "decimal"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "repeating decimal",
        "recurring decimal",
        "fraction to decimal",
        "repetend length",
        "mixed number",
        "decimal to fraction"
      ]
    }
  },
  "d2-listcalc": {
    "zh": {
      "what": "整数列表计算器提供四项基于 `BigInt` 的经典列表与组合求解功能：全量求和 `sum`（$\\Sigma$）、全量连乘积 `product`（$\\Pi$）、子集和判定与全解枚举 `subsetsum`、以及硬币找零的最少枚数与总方案数 `coinchange`。",
      "principle": "`sum` 与 `product` 用 `BigInt` 精确计算并按输出位数校核预算；`subsetsum` 用显式栈 DFS 枚举全部满足 $\\sum_{i\\in S} a_i = T$ 的子集（受 `nodes` 2M、`items` 2M 与 `chars` 20M 保护，支持负整数）；`coinchange` 通过完全背包 DP 同时计算最少硬币枚数、一组具体找零组合以及 `BigInt` 组合方案数（无序硬币组合计数）。",
      "usage": "选择 `mode`：`sum`、`product`、`subsetsum`（需填 `nums` 和 `target`）或 `coinchange`（需填 `coins` 和 `amount`）。\n\n```text\n连乘:   nums=1 2 3 4 5, mode=product → ∏ = 120\n子集和: nums=3 5 7 2, target=9, mode=subsetsum → {7, 2}\n找零:   coins=1,2,5, amount=11, mode=coinchange → 最少 3 枚 (5+5+1)，11 种方案\n```",
      "formulas": [
        {
          "tex": "\\sum_{i \\in S} a_i = T, \\qquad \\text{ways}[x] = \\sum_{c \\in C} \\text{ways}_c[x - c]",
          "caption": "子集和约束与完全背包硬币找零方案递推"
        }
      ],
      "tips": [
        "在硬币找零 `coinchange` 中，外层遍历硬币面值、内层遍历金额，因此统计的是**无序组合数**（如 `1+2` 与 `2+1` 算同一方案），与面值顺序无关。",
        "如果子集和问题在背包密码（Merkle–Hellman）中元素较多，由于指数级搜索受 `nodes=2M` 限制，大规模超递增背包外的高密度背包建议改用 LLL 格归约。"
      ],
      "examples": [
        {
          "in": "3 5 7 2",
          "param": "mode=subsetsum target=9",
          "out": "目标和 9 的子集（1 个）：\n{7, 2}",
          "desc": "和为 9 的全部子集",
          "run": {
            "dir": "run",
            "params": {
              "mode": "subsetsum",
              "target": "9"
            },
            "match": "exact"
          }
        },
        {
          "in": "11",
          "param": "mode=coinchange coins=1,2,5",
          "out": "金额 11，硬币 {1, 2, 5}\n最少硬币数 = 3\n一种组合 = 5 + 5 + 1\n方案数 = 11",
          "desc": "用 1,2,5 凑出 11 的最少硬币与方案数",
          "run": {
            "dir": "run",
            "params": {
              "mode": "coinchange",
              "coins": "1,2,5"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "列表求和乘积",
        "子集和问题",
        "硬币找零 DP",
        "subset sum",
        "coin change DP",
        "list sum product"
      ]
    },
    "en": {
      "what": "List Arithmetic, Subset Sum & Coin Change runs four `BigInt`-backed operations: total sum (`sum`), total product (`product`), exact subset-sum enumeration (`subsetsum`), and minimum-coin / total-ways coin change (`coinchange`).",
      "principle": "`sum` and `product` compute exact `BigInt` reductions; `subsetsum` uses an iterative DFS stack under `nodes`, `items`, and `chars` budgets (supporting negative numbers); `coinchange` runs unbounded knapsack DP to report the minimum coin count, one greedy/DP reconstruction, and exact `BigInt` count of unordered coin combinations.",
      "usage": "Pick `mode` (`sum`, `product`, `subsetsum`, `coinchange`) and fill `nums`/`target` or `coins`/`amount`.\n\n```text\nSubset sum: nums=3 5 7 2, target=9, mode=subsetsum   -> {7, 2}\nCoin change: coins=1,2,5, amount=11, mode=coinchange -> min 3 (5+5+1), 11 ways\n```",
      "formulas": [
        {
          "tex": "\\sum_{i \\in S} a_i = T, \\qquad \\text{ways}[x] = \\sum_{c \\in C} \\text{ways}_c[x - c]",
          "caption": "Subset-sum constraint and unordered coin-change DP"
        }
      ],
      "tips": [
        "Iterating coins in the outer loop counts **unordered** coin combinations (order of coins does not matter).",
        "Minimum coin count uses exact DP rather than greedy largest-coin-first, so non-canonical coin sets like `{1, 3, 4}` for `6` correctly yield `2` (`3+3`)."
      ],
      "examples": [
        {
          "in": "3 5 7 2",
          "param": "mode=subsetsum target=9",
          "out": "目标和 9 的子集（1 个）：\n{7, 2}",
          "desc": "All subsets summing to 9",
          "run": {
            "dir": "run",
            "params": {
              "mode": "subsetsum",
              "target": "9"
            },
            "match": "exact"
          }
        },
        {
          "in": "11",
          "param": "mode=coinchange coins=1,2,5",
          "out": "金额 11，硬币 {1, 2, 5}\n最少硬币数 = 3\n一种组合 = 5 + 5 + 1\n方案数 = 11",
          "desc": "Min coins and number of ways for amount 11",
          "run": {
            "dir": "run",
            "params": {
              "mode": "coinchange",
              "coins": "1,2,5"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "subset sum",
        "coin change DP",
        "list sum product",
        "knapsack coin combinations",
        "BigInt list reduction",
        "numeric list reducer"
      ]
    }
  },
  "d2-magic-square": {
    "zh": {
      "what": "幻方生成与校验器构造任意 $n \\ge 3$ 阶标准正常幻方（将 $1..n^2$ 填入 $n \\times n$ 方阵，使每行、每列与两条主副对角线之和均相等且等于幻和 $M_n = \\frac{n(n^2+1)}{2}$），并现场自动逐行逐列逐对角线校验。",
      "principle": "依据阶数 $n \\bmod 4$ 自动切换三类经典构造算法：1. 奇数阶（$n$ 为奇）使用 De la Loubère（Siamese）向右上斜走步法；2. 双偶数阶（$4k$ 阶）使用主/副 $4\\times 4$ 分块对角线互补法（$n^2+1-a_{ij}$）；3. 单偶数阶（$4k+2$ 阶）使用 Strachey 四象限填充加左 $k$ 列与右 $k-1$ 列及中心交换法。输出方阵并严格复核所有行、列、对角线和。",
      "usage": "输入整数阶数 `n`（$n \\ge 3$，受 $n^2 \\le 2\\text{M}$ `items` 及 `chars` 预算限制）。\n\n```text\n输入: 3\n输出:\n3 阶幻方（幻和 15）：\n8 1 6\n3 5 7\n4 9 2\n校验：全部行列对角线通过\n```",
      "formulas": [
        {
          "tex": "M_n = \\frac{n(n^2 + 1)}{2}, \\qquad n \\ge 3",
          "caption": "n 阶正常幻方的幻和公式"
        }
      ],
      "tips": [
        "1 阶幻方是平凡单格 `[1]`；数学上不存在 2 阶正常幻方（故输入要求 $n \\ge 3$）。",
        "所有 3 种分支（$2k+1$、$4k$、$4k+2$）覆盖了全部 $n \\ge 3$ 的正整数阶数。"
      ],
      "examples": [
        {
          "in": "3",
          "param": "",
          "out": "3 阶幻方（幻和 15）：\n8 1 6\n3 5 7\n4 9 2\n校验：全部行列对角线通过",
          "desc": "3 阶洛书幻方（幻和 15）",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "4",
          "param": "",
          "out": "4 阶幻方（幻和 34）：\n16  2  3 13\n 5 11 10  8\n 9  7  6 12\n 4 14 15  1\n校验：全部行列对角线通过",
          "desc": "4 阶双偶幻方（幻和 34）",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "幻方生成",
        "洛书九宫",
        "Siamese 法",
        "Strachey 幻方",
        "magic square",
        "magic constant",
        "Lo Shu square"
      ]
    },
    "en": {
      "what": "Magic Square Generator & Verifier constructs a normal $n \\times n$ magic square containing $1..n^2$ for any integer $n \\ge 3$ such that every row, column, and both main diagonals sum to $M_n = \\frac{n(n^2+1)}{2}$, and verifies every line sum.",
      "principle": "Branches on $n \\bmod 4$: odd $n$ uses De la Loubère's Siamese diagonal method; doubly-even $4k$ uses $4\\times 4$ diagonal complementation ($n^2+1-a_{ij}$); singly-even $4k+2$ uses Strachey's quadrant method with left/right column swaps. Checks all $2n+2$ sums before returning.",
      "usage": "Enter integer order `n` ($n \\ge 3$).\n\n```text\nInput: 3\nOutput: 3x3 Lo Shu square (magic constant 15), all sums verified\n```",
      "formulas": [
        {
          "tex": "M_n = \\frac{n(n^2 + 1)}{2}, \\qquad n \\ge 3",
          "caption": "Magic constant for an n x n normal magic square"
        }
      ],
      "tips": [
        "No normal magic square exists for $n = 2$.",
        "Together, the odd, $4k$, and $4k+2$ constructions cover every integer order $n \\ge 3$."
      ],
      "examples": [
        {
          "in": "3",
          "param": "",
          "out": "3 阶幻方（幻和 15）：\n8 1 6\n3 5 7\n4 9 2\n校验：全部行列对角线通过",
          "desc": "3x3 Lo Shu magic square (sum 15)",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "4",
          "param": "",
          "out": "4 阶幻方（幻和 34）：\n16  2  3 13\n 5 11 10  8\n 9  7  6 12\n 4 14 15  1\n校验：全部行列对角线通过",
          "desc": "4x4 doubly-even magic square (sum 34)",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "magic square",
        "Lo Shu square",
        "Siamese method",
        "Strachey method",
        "magic constant",
        "normal magic square"
      ]
    }
  },
  "d2-cryptarithm": {
    "zh": {
      "what": "字母算术求解器（Cryptarithm / Alphametic，如经典的 `SEND + MORE = MONEY`）求解加法字母替换算式：每个不同英文字母对应 `0..9` 中的唯一不同十进制数字，且多位数首字母不能为 `0`。",
      "principle": "匹配支持两个及以上加数的加法算式 `A+B+...=R`（最多 10 个不同字母，大小写统一转大写）。从个位（第 `0` 列）到高位逐列进行带进位（`carry`）的约束回溯搜索：一列中仅为其尚未赋值的少量字母尝试 `0..9` 未使用数字并强制首字母非零，若该列个位不匹配结果字母或进位不归零则立即剪枝，搜索受 `nodes`（2M）预算约束。",
      "usage": "在参数 `eq` 或主输入框输入加法字母等式（支持多个 `+` 加数）。\n\n```text\n输入: SEND+MORE=MONEY\n输出:\n解：\nS=9  E=5  N=6  D=7  M=1  O=0  R=8  Y=2\n9567 + 1085 = 10652\n校验：10652 = 10652\n```",
      "formulas": [
        {
          "tex": "\\sum_{i=1}^{m} \\mathrm{val}(W_i) = \\mathrm{val}(R), \\quad \\sigma:\\mathcal{L} \\hookrightarrow \\{0,\\dots,9\\}, \\quad \\sigma(\\text{lead}) \\ne 0",
          "caption": "双射数字分配与首位非零约束的竖式字母等式"
        }
      ],
      "tips": [
        "按列从右向左（低位到高位）逐列赋值并立即用模 10 校验，相比盲目枚举 $10!$ 种排列快几个数量级。",
        "目前仅支持加法字母算式（`+` 与 `=`）；减法可移项改写为加法（如 `A-B=C` 写成 `B+C=A`）。"
      ],
      "examples": [
        {
          "in": "SEND+MORE=MONEY",
          "param": "",
          "out": "解：\nS=9  E=5  N=6  D=7  M=1  O=0  R=8  Y=2\n9567 + 1085 = 10652\n校验：10652 = 10652",
          "desc": "经典 Dudeney 字母算术 SEND + MORE = MONEY",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "字母算术",
        "虫食算",
        "Cryptarithm",
        "Alphametic solver",
        "SEND+MORE=MONEY",
        "verbal arithmetic"
      ]
    },
    "en": {
      "what": "Cryptarithm / Alphametic Solver solves addition word-arithmetic puzzles (such as `SEND+MORE=MONEY`) by assigning distinct digits `0..9` to up to 10 distinct letters with no leading zeros.",
      "principle": "Parses `A+B+...=R` (case-insensitive, $\\le 10$ unique letters) and runs column-wise right-to-left backtracking with carry propagation under the 2M `nodes` budget, pruning immediately whenever a column sum modulo $10$ mismatches or a leading letter is assigned `0`.",
      "usage": "Enter an addition equation `WORD+WORD=RESULT` in `eq` or the main input.\n\n```text\nInput: SEND+MORE=MONEY\nOutput: 9567 + 1085 = 10652\n```",
      "formulas": [
        {
          "tex": "\\sum_{i=1}^{m} \\mathrm{val}(W_i) = \\mathrm{val}(R), \\quad \\sigma:\\mathcal{L} \\hookrightarrow \\{0,\\dots,9\\}, \\quad \\sigma(\\text{lead}) \\ne 0",
          "caption": "Injective letter-to-digit map with nonzero leading digits"
        }
      ],
      "tips": [
        "Column-by-column search with carry propagation solves 8-10 letter puzzles in milliseconds rather than checking $10!$ permutations.",
        "Rewrite subtraction puzzles `A - B = C` as `B + C = A`."
      ],
      "examples": [
        {
          "in": "SEND+MORE=MONEY",
          "param": "",
          "out": "解：\nS=9  E=5  N=6  D=7  M=1  O=0  R=8  Y=2\n9567 + 1085 = 10652\n校验：10652 = 10652",
          "desc": "Classic SEND + MORE = MONEY puzzle",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "cryptarithm",
        "alphametic",
        "verbal arithmetic",
        "SEND+MORE=MONEY",
        "word addition puzzle",
        "digit substitution cipher"
      ]
    }
  },
  "d2-holecalc": {
    "zh": {
      "what": "填空算式求解器（Hole Calculation）填补算式中唯一缺失的未知量：既可在 `operator` 模式下求解 `a ? b = c` 缺失的四则运算符（`+ - × ÷`），也可在 `number` 模式下求解带单个 `?` 占位符的等式中缺失的数字或整数。",
      "principle": "`operator` 模式匹配 `a ? b = c`（支持正负整数），依次检验 `+`, `-`, `*` 与整除 `/` 是否成立；`number` 模式要求等式恰含一个 `?`：若 `?` 紧邻数字（处于多位数某一位），则仅在 `0..9` 内枚举单个数字；若 `?` 独立占位为整项操作数，则按表达式长度从 `steps`（200M）预算算出对称搜索半径 `[-radius, radius]` 并用 `evalExpr` 校验左右相等（$|L-R| < 10^{-9}$）。",
      "usage": "选 `mode`：`operator`（如 `12?4=3`）或 `number`（如 `2+?=5`、`1?+5=19`），算式填入 `eq` 或主输入框。\n\n```text\n缺运算符: 12?4=3   (mode=operator) → ÷\n缺数位:   1?+5=19  (mode=number)   → ? = 4 (14+5 = 19)\n```",
      "formulas": [
        {
          "tex": "a \\circ b = c \\; (\\circ \\in \\{+,-,*,\\div\\}), \\qquad |L(x) - R(x)| < 10^{-9}",
          "caption": "缺失运算符判定与带孔等式数值搜索"
        }
      ],
      "tips": [
        "在 `number` 模式下，`?` 紧挨数字（如 `1?`）只会枚举 `0..9`；若独立存在（如 `2+?+3=9`），则会扩展搜索正负整数。",
        "目前每次只支持一个 `?` 空位。"
      ],
      "examples": [
        {
          "in": "12?4=3",
          "param": "mode=operator",
          "out": "12?4=3 的运算符：÷",
          "desc": "推断缺失运算符 ÷",
          "run": {
            "dir": "run",
            "params": {
              "mode": "operator"
            },
            "match": "exact"
          }
        },
        {
          "in": "1?+5=19",
          "param": "mode=number",
          "out": "1?+5=19 → ? = 4（14+5 = 19）",
          "desc": "推断多位数中缺失数字 ?=4",
          "run": {
            "dir": "run",
            "params": {
              "mode": "number"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "填空算式",
        "填运算符号",
        "填缺失数字",
        "missing operator",
        "fill-in equation",
        "calculs a trous"
      ]
    },
    "en": {
      "what": "Fill-in Equation Solver (`Hole Calculation`) solves equations with one `?` placeholder, either finding the missing arithmetic operator in `a ? b = c` (`operator`) or finding the missing digit or integer in an equation (`number`).",
      "principle": "`operator` tests `+`, `-`, `*`, and exact integer `/` on `BigInt` operands. `number` checks `0..9` when `?` is adjacent to a digit (a missing digit slot), or searches a symmetric integer range `[-radius, radius]` scaled to `steps` (200M) using `evalExpr` until $|L-R| < 10^{-9}$.",
      "usage": "Set `mode` to `operator` or `number` and enter the equation in `eq` or main input.\n\n```text\nOperator: 12?4=3   (mode=operator) -> ÷\nNumber:   1?+5=19  (mode=number)   -> ? = 4\n```",
      "formulas": [
        {
          "tex": "a \\circ b = c \\; (\\circ \\in \\{+,-,*,\\div\\}), \\qquad |L(x) - R(x)| < 10^{-9}",
          "caption": "Operator testing and bounded missing-value equation check"
        }
      ],
      "tips": [
        "Only a single `?` placeholder is allowed per equation.",
        "`number` mode supports both single-digit slots (`1?+5=19`) and standalone integer terms (`2+?=5`)."
      ],
      "examples": [
        {
          "in": "12?4=3",
          "param": "mode=operator",
          "out": "12?4=3 的运算符：÷",
          "desc": "Identify missing operator ÷ in 12?4=3",
          "run": {
            "dir": "run",
            "params": {
              "mode": "operator"
            },
            "match": "exact"
          }
        },
        {
          "in": "1?+5=19",
          "param": "mode=number",
          "out": "1?+5=19 → ? = 4（14+5 = 19）",
          "desc": "Find missing digit 4 in 1?+5=19",
          "run": {
            "dir": "run",
            "params": {
              "mode": "number"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "missing operator",
        "fill-in equation",
        "calculs a trous",
        "missing digit solver",
        "equation hole",
        "unknown arithmetic placeholder"
      ]
    }
  },
  "d2-numfmt": {
    "zh": {
      "what": "数值格式与基础数性工具集成十项常用数学基础转换与判定：四舍五入（`round`）、科学计数法（`scientific`）、10 的幂（`powers10`）、区间与不等式互转（`interval`）、步长夹逼（`encadrement`）、符号（`sign`）、奇偶（`parity`）、数位索引（`digitrank`）、数集归属（`set`）及地图比例尺换算（`scale`）。",
      "principle": "`powers10` 与 `parity` 走精确 `BigInt`（`10^n` 仅受 20M `chars` 预算限制）；`interval` 双向匹配 `[a,b]/(a,b)` 与 `a<=x<=b` 不等式；`encadrement` 按步长求 $\\lfloor x/s \\rfloor s \\le x \\le \\lceil x/s \\rceil s$；`scale` 将 `1:M` 与图上厘米换算为实地千米。",
      "usage": "选择 `mode` 并填入 `value`（以及对应辅助参数 `digits`/`step`/`number`/`rank`/`distance`）。\n\n```text\n科学计数: value=0.000456, mode=scientific → 4.56 × 10^-4\n区间互转: value=[2,5), mode=interval      → 2 ≤ x < 5\n比例尺:   value=1:25000, distance=4, mode=scale → 实际 1 km\n```",
      "formulas": [
        {
          "tex": "x = m \\times 10^e \\; (1 \\le |m| < 10), \\qquad D_{\\text{km}} = \\frac{d_{\\text{cm}} \\cdot M}{10^5}",
          "caption": "标准化科学计数法与 1:M 地图比例尺换算"
        }
      ],
      "tips": [
        "输入非负/负整数进行大数奇偶判定（`parity`）或 10 的幂展开（`powers10`）时，完全支持超长 `BigInt`。",
        "`round` 使用 JS `Number.prototype.toFixed`，小数位数限制在 `0..15`。"
      ],
      "examples": [
        {
          "in": "0.000456",
          "param": "mode=scientific",
          "out": "0.000456 = 4.56 × 10^-4",
          "desc": "科学计数法标准化表示",
          "run": {
            "dir": "run",
            "params": {
              "mode": "scientific"
            },
            "match": "exact"
          }
        },
        {
          "in": "[2,5)",
          "param": "mode=interval",
          "out": "区间 [2,5) ⇔ 2 ≤ x < 5",
          "desc": "半开半闭区间转双端不等式",
          "run": {
            "dir": "run",
            "params": {
              "mode": "interval"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "科学计数法",
        "区间与不等式",
        "十的幂",
        "比例尺换算",
        "scientific notation",
        "interval inequality",
        "map scale"
      ]
    },
    "en": {
      "what": "Number Format & Classification Suite offers ten numeric utilities: `round`, `scientific` notation, `powers10` (in `BigInt`), `interval` ↔ inequality conversion, step `encadrement`, `sign`, BigInt `parity`, `digitrank`, `set` membership, and map `scale` (`1:M`).",
      "principle": "`powers10` and `parity` use exact `BigInt`; `interval` translates between `[a,b]`/`(a,b)` and inequalities; `encadrement` brackets $x$ by multiples of `step`; `scale` converts map centimeters at `1:M` to ground kilometers.",
      "usage": "Choose `mode` and fill `value` (plus `digits`, `step`, `number`/`rank`, or `distance` as needed).\n\n```text\nScientific: value=0.000456, mode=scientific -> 4.56 × 10^-4\nInterval:   value=[2,5), mode=interval      -> 2 ≤ x < 5\n```",
      "formulas": [
        {
          "tex": "x = m \\times 10^e \\; (1 \\le |m| < 10), \\qquad D_{\\text{km}} = \\frac{d_{\\text{cm}} \\cdot M}{10^5}",
          "caption": "Normalized scientific notation and 1:M map scale conversion"
        }
      ],
      "tips": [
        "`powers10` and `parity` handle arbitrarily large `BigInt` values up to the 20M character budget.",
        "`round` clamps decimal places to `0..15`."
      ],
      "examples": [
        {
          "in": "0.000456",
          "param": "mode=scientific",
          "out": "0.000456 = 4.56 × 10^-4",
          "desc": "Convert 0.000456 to scientific notation",
          "run": {
            "dir": "run",
            "params": {
              "mode": "scientific"
            },
            "match": "exact"
          }
        },
        {
          "in": "[2,5)",
          "param": "mode=interval",
          "out": "区间 [2,5) ⇔ 2 ≤ x < 5",
          "desc": "Convert interval [2,5) to inequality",
          "run": {
            "dir": "run",
            "params": {
              "mode": "interval"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "scientific notation",
        "rounding",
        "powers of 10",
        "interval notation",
        "encadrement",
        "map scale"
      ]
    }
  },
  "d2-constants": {
    "zh": {
      "what": "数学常数高精度小数展开与检索器基于纯 `BigInt` 定点大数算术计算 $\\pi$、$e$、$\\tau = 2\\pi$ 与黄金比例 $\\varphi = \\frac{1+\\sqrt{5}}{2}$ 的任意指定位数小数展开，并支持在 $\\pi$ 展开数字串中检索特定子串（`search`）。",
      "principle": "所有常数均附带 10–20 位保护位防舍入误差：`pi` 与 `tau` 采用 Machin 类反正切公式 $\\pi = 16\\arctan(1/5) - 4\\arctan(1/239)$；`e` 累加泰勒倒数阶乘级数 $\\sum 1/k!$；`phi` 对 $5 \\times 10^{2(n+10)}$ 求整数平方根 `isqrtB` 计算 $(1+\\sqrt{5})/2$。工作量受 `chars` 与 `bigSteps` 物理预算约束，绝不静默截断。",
      "usage": "选择 `mode`：`pi`、`e`、`tau`、`phi` 或 `search`；设定位数 `digits`（默认 `50`），`search` 时在 `query` 或主输入框填入要检索的数字串。\n\n```text\n展开 π: mode=pi, digits=20     → 3.14159265358979323846\n检索 π: mode=search, query=926535 → 首次出现在小数点后第 5 位\n```",
      "formulas": [
        {
          "tex": "\\frac{\\pi}{4} = 4\\arctan\\!\\left(\\frac{1}{5}\\right) - \\arctan\\!\\left(\\frac{1}{239}\\right), \\quad e = \\sum_{k=0}^{\\infty} \\frac{1}{k!}, \\quad \\varphi = \\frac{1+\\sqrt{5}}{2}",
          "caption": "Machin 公式、Euler 阶乘级数与黄金比例精确计算式"
        }
      ],
      "tips": [
        "在 `search` 模式下默认至少在 $\\pi$ 的前 5000 位（若 `digits > 5000` 则取 `digits` 位）中搜索，位置索引从 `0`（即首位整数 `3` 计为 0、小数首位 `1` 计为 1）算起。",
        "由于采用 BigInt 保护位截断（非四舍五入），末位与真实十进制舍入值至多差 1。"
      ],
      "examples": [
        {
          "in": "",
          "param": "mode=pi digits=20",
          "out": "π = 3.14159265358979323846\n（20 位小数）",
          "desc": "Machin 公式生成 π 的 20 位小数",
          "run": {
            "dir": "run",
            "params": {
              "mode": "pi",
              "digits": "20"
            },
            "match": "exact"
          }
        },
        {
          "in": "926535",
          "param": "mode=search digits=5000",
          "out": "π 中「926535」首次出现在小数点后第 5 位（0 起）\n上下文：314159265358979323846",
          "desc": "在 π 前 5000 位中检索子串 926535",
          "run": {
            "dir": "run",
            "params": {
              "mode": "search",
              "digits": "5000"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "圆周率小数位",
        "Machin 公式",
        "自然常数 e",
        "黄金比例 φ",
        "pi digits",
        "search digits of pi",
        "tau phi constants"
      ]
    },
    "en": {
      "what": "High-Precision Constants & Digit Search computes arbitrary decimal digits of $\\pi$, $e$, $\\tau = 2\\pi$, and the golden ratio $\\varphi = (1+\\sqrt{5})/2$ using `BigInt` fixed-point arithmetic, and searches for digit substrings inside $\\pi$ (`search`).",
      "principle": "All computations include 10-20 guard digits: `pi` and `tau` evaluate Machin's formula $16\\arctan(1/5) - 4\\arctan(1/239)$; `e` sums $\\sum 1/k!$; `phi` computes $(1+\\sqrt{5})/2$ via `BigInt` `isqrtB(5 * 10^(2(n+10)))`. Guarded by `chars` and `bigSteps` budgets.",
      "usage": "Select `mode` (`pi`, `e`, `tau`, `phi`, or `search`), set `digits` (default `50`), and provide `query` when searching $\\pi$.\n\n```text\nPi:     mode=pi, digits=20           -> 3.14159265358979323846\nSearch: mode=search, query=926535    -> index 5 in pi\n```",
      "formulas": [
        {
          "tex": "\\frac{\\pi}{4} = 4\\arctan\\!\\left(\\frac{1}{5}\\right) - \\arctan\\!\\left(\\frac{1}{239}\\right), \\quad e = \\sum_{k=0}^{\\infty} \\frac{1}{k!}, \\quad \\varphi = \\frac{1+\\sqrt{5}}{2}",
          "caption": "Machin formula, exponential series, and golden ratio"
        }
      ],
      "tips": [
        "`search` scans at least 5,000 digits (or `digits` if larger) and reports 0-based index (where integer `3` is index `0`).",
        "Digits are truncated after guard-digit elimination rather than rounded."
      ],
      "examples": [
        {
          "in": "",
          "param": "mode=pi digits=20",
          "out": "π = 3.14159265358979323846\n（20 位小数）",
          "desc": "First 20 decimal places of pi via Machin",
          "run": {
            "dir": "run",
            "params": {
              "mode": "pi",
              "digits": "20"
            },
            "match": "exact"
          }
        },
        {
          "in": "926535",
          "param": "mode=search digits=5000",
          "out": "π 中「926535」首次出现在小数点后第 5 位（0 起）\n上下文：314159265358979323846",
          "desc": "Locate substring 926535 in first 5000 digits of pi",
          "run": {
            "dir": "run",
            "params": {
              "mode": "search",
              "digits": "5000"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "digits of pi",
        "Machin formula",
        "Euler number e",
        "golden ratio phi",
        "tau constant",
        "pi digit search"
      ]
    }
  },
  "d2-solver24": {
    "zh": {
      "what": "24 点 / Krypto / Mathador 算术表达式搜索器使用 `+ − × ÷` 与括号将任意个数的给定数字组合，求解能精确得到目标数值（默认 `24`）的算式。",
      "principle": "将输入数字列表转为候选式数组，递归每次任选两项 `(a, b)` 尝试 6 种基本二元运算（$a+b, a-b, b-a, a\\times b$ 及非零除法的 $a/b, b/a$）合成为新项缩减问题规模，直至剩下一项且 $|v - \\text{target}| < 10^{-9}$ 返回首个命中表达式并用 `evalExpr` 复核；搜索受 `nodes`（2M）预算限制。",
      "usage": "在 `nums` 或主输入框输入数字列表（空格/逗号分隔），参数 `target` 指定目标值（默认 `24`）。\n\n```text\n输入: 3 3 8 8, target=24\n输出: 3, 3, 8, 8 → 24\n      (8 ÷ (3 - (8 ÷ 3))) = 24\n```",
      "formulas": [
        {
          "tex": "E(a,b) \\in \\{a+b,\\; a-b,\\; b-a,\\; a\\cdot b,\\; a/b,\\; b/a\\}, \\qquad |\\mathrm{val}(T) - \\text{target}| < 10^{-9}",
          "caption": "成对归约算子集合与目标逼近判定"
        }
      ],
      "tips": [
        "经典难题 `3 3 8 8`、`1 5 5 5`、`4 4 10 10` 等依赖分数中间结果的题目均能正确搜出。",
        "修改 `target` 即可直接当作 Krypto 或任意目标数计算器使用；输入超过 7 个数字时搜索树会触发 `nodes` 预算保护。"
      ],
      "examples": [
        {
          "in": "3 3 8 8",
          "param": "target=24",
          "out": "3, 3, 8, 8 → 24\n(8 ÷ (3 - (8 ÷ 3))) = 24",
          "desc": "分数构造经典 24 点难题 8/(3-8/3)=24",
          "run": {
            "dir": "run",
            "params": {
              "target": "24"
            },
            "match": "exact"
          }
        },
        {
          "in": "4 1 8 7",
          "param": "target=24",
          "out": "4, 1, 8, 7 → 24\n(8 × (7 - (4 × 1))) = 24",
          "desc": "4, 1, 8, 7 求解 24 点",
          "run": {
            "dir": "run",
            "params": {
              "target": "24"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "24 点求解器",
        "Krypto 求解",
        "Mathador 算术",
        "24 game solver",
        "countdown numbers",
        "target arithmetic solver"
      ]
    },
    "en": {
      "what": "24 Game / Krypto / Mathador Solver finds a parenthesized arithmetic expression using `+`, `-`, `*`, and `/` that combines a given list of numbers to reach a target value (default `24`).",
      "principle": "Recursively pairs any two remaining sub-expressions $(a, b)$ with all valid operations ($a+b, a-b, b-a, a\\cdot b, a/b, b/a$) under the 2M `nodes` budget until one expression remains within $10^{-9}$ of `target`, then verifies the result with `evalExpr`.",
      "usage": "Enter space- or comma-separated numbers in `nums` or main input, and set `target` (default `24`).\n\n```text\nInput: 3 3 8 8, target=24\nOutput: (8 ÷ (3 - (8 ÷ 3))) = 24\n```",
      "formulas": [
        {
          "tex": "E(a,b) \\in \\{a+b,\\; a-b,\\; b-a,\\; a\\cdot b,\\; a/b,\\; b/a\\}, \\qquad |\\mathrm{val}(T) - \\text{target}| < 10^{-9}",
          "caption": "Pairwise reduction operations and target match tolerance"
        }
      ],
      "tips": [
        "Supports intermediate rational values needed for puzzles like `3 3 8 8` and `1 5 5 5`.",
        "Change `target` to solve general Krypto or Countdown number rounds."
      ],
      "examples": [
        {
          "in": "3 3 8 8",
          "param": "target=24",
          "out": "3, 3, 8, 8 → 24\n(8 ÷ (3 - (8 ÷ 3))) = 24",
          "desc": "Classic fraction-intermediate puzzle 8/(3 - 8/3) = 24",
          "run": {
            "dir": "run",
            "params": {
              "target": "24"
            },
            "match": "exact"
          }
        },
        {
          "in": "4 1 8 7",
          "param": "target=24",
          "out": "4, 1, 8, 7 → 24\n(8 × (7 - (4 × 1))) = 24",
          "desc": "Solve 24 from 4, 1, 8, 7",
          "run": {
            "dir": "run",
            "params": {
              "target": "24"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "24 game solver",
        "Krypto solver",
        "Mathador solver",
        "arithmetic puzzle solver",
        "countdown numbers game",
        "four-operation target solver"
      ]
    }
  },
  "d2-primes": {
    "zh": {
      "what": "素数综合工具集提供八项核心素数运算：大数素性判定（`test`）、有界质因数分解（`factor`）、上限内素数表（`list`）、素数计数（`count`）、第 $n$ 个素数（`nth`）以及后继/前驱/最近邻素数（`next`, `prev`, `nearest`）。",
      "principle": "`test` 与 `next/prev/nearest` 使用支持任意 `BigInt` 的 12 基确定性 Miller–Rabin（`isPrime`，在 $3.3\\times 10^{24}$ 内无伪素数）；`factor` 先小素数试除再用有界 Pollard rho；`list`/`count`/`nth` 建立 `Uint8Array` 埃氏筛表（受 2M `items` 与 20M `chars` 预算约束，避免内存溢出）。",
      "usage": "选择 `mode`：`test`、`factor`、`list`、`count`、`nth`、`next`、`prev`、`nearest`，在 `value` 或主输入框输入 `n` 或上限。\n\n```text\n素性判定: value=1000000007, mode=test → 是素数（30 bit）\n质因数分解: value=360, mode=factor     → 360 = 2^3 × 3^2 × 5\n第 n 个素数: value=100, mode=nth       → 第 100 个素数 = 541\n```",
      "formulas": [
        {
          "tex": "n = \\prod_{i=1}^{r} p_i^{e_i}, \\qquad p_n \\sim n \\ln n \\; (n \\to \\infty)",
          "caption": "算术基本定理质因数分解与第 n 个素数渐近估计"
        }
      ],
      "tips": [
        "相比 `math-primecount`（采用 Lehmer 算法支持更高上界），`d2-primes` 的 `count` 模式直接建全筛表统计，因此上限受 `items=2M` 限制。",
        "前 12 个素数底数的确定性 Miller–Rabin 对所有 64 位乃至 $3.3\\times 10^{24}$ 以下整数均可 100% 确定判定。"
      ],
      "examples": [
        {
          "in": "1000000007",
          "param": "mode=test",
          "out": "1000000007 是素数\n位长：30 bit",
          "desc": "BigInt Miller-Rabin 素性判定",
          "run": {
            "dir": "run",
            "params": {
              "mode": "test"
            },
            "match": "exact"
          }
        },
        {
          "in": "360",
          "param": "mode=factor",
          "out": "360 = 2^3 × 3^2 × 5",
          "desc": "360 的质因数标准分解",
          "run": {
            "dir": "run",
            "params": {
              "mode": "factor"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "素性测试",
        "质因数分解",
        "素数表",
        "第 n 个素数",
        "primality test",
        "prime factorization",
        "nth prime"
      ]
    },
    "en": {
      "what": "Prime Toolkit combines eight prime-number operations: `test` (Miller–Rabin primality), `factor` (trial division + Pollard rho), `list` and `count` up to a bound, `nth` prime, and `next`/`prev`/`nearest` prime.",
      "principle": "`test`, `next`, `prev`, and `nearest` use 12-base Miller–Rabin (`isPrime`) on arbitrary `BigInt` values; `factor` uses `factorizeBounded`; `list`, `count`, and `nth` run an Eratosthenes sieve constrained by `items` (2M) and `chars` (20M) budgets.",
      "usage": "Pick `mode` (`test`, `factor`, `list`, `count`, `nth`, `next`, `prev`, `nearest`) and enter `value`.\n\n```text\nTest:   value=1000000007, mode=test -> prime (30 bit)\nFactor: value=360, mode=factor      -> 360 = 2^3 × 3^2 × 5\n```",
      "formulas": [
        {
          "tex": "n = \\prod_{i=1}^{r} p_i^{e_i}, \\qquad p_n \\sim n \\ln n \\; (n \\to \\infty)",
          "caption": "Fundamental theorem of arithmetic and nth-prime asymptotic"
        }
      ],
      "tips": [
        "12-base Miller–Rabin is deterministic for all integers below $3.317 \\times 10^{24}$.",
        "For $\\pi(x)$ beyond $2\\times 10^6$, use `math-primecount` (Lehmer's formula)."
      ],
      "examples": [
        {
          "in": "1000000007",
          "param": "mode=test",
          "out": "1000000007 是素数\n位长：30 bit",
          "desc": "Primality check for 1000000007",
          "run": {
            "dir": "run",
            "params": {
              "mode": "test"
            },
            "match": "exact"
          }
        },
        {
          "in": "360",
          "param": "mode=factor",
          "out": "360 = 2^3 × 3^2 × 5",
          "desc": "Prime factorization of 360",
          "run": {
            "dir": "run",
            "params": {
              "mode": "factor"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "primality test",
        "prime factorization",
        "sieve of Eratosthenes",
        "nth prime",
        "next previous prime",
        "Miller-Rabin Pollard rho"
      ]
    }
  },
  "d2-numbertheory": {
    "zh": {
      "what": "数论算术函数套件一次性提供九种重要数论函数与关系判定：Euler 总计函数 $\\varphi(n)$、Möbius 函数 $\\mu(n)$、Carmichael 函数 $\\lambda(n)$、因子个数 $\\tau(n)$、因子 $k$ 次幂和 $\\sigma_k(n)$、不同素因子个数 $\\omega(n)$、无平方因子核 $\\operatorname{rad}(n)$、互素判定 `coprime` 及真因子和 `aliquot`。",
      "principle": "除 `coprime` 直接调用 `gcdB(n, m)` 外，其余函数先通过 `factorizeBounded(n)` 取得完全质因数分解 $n = \\prod p_i^{e_i}$（若大合数无法完全分解则拒绝给出不完整结果），再按积性函数或通用定义精确求值：如 $\\lambda(2^e) = 2^{e-2}$ ($e \\ge 3$)、其余取 $\\operatorname{lcm}(\\varphi(p_i^{e_i}))$。",
      "usage": "选择 `mode`：`phi`、`mobius`、`tau`、`sigma`（配幂次 `k`）、`omega`、`rad`、`lambda`、`coprime`（配 `m`）或 `aliquot`，填入正整数 `n`。\n\n```text\nEuler φ:     n=36, mode=phi     → φ(36) = 12\nCarmichael λ: n=24, mode=lambda → λ(24) = 2\n因子幂和 σ_2: n=12, k=2, mode=sigma → σ_2(12) = 210\n```",
      "formulas": [
        {
          "tex": "\\varphi(n) = n\\prod_{p \\mid n}\\!\\left(1 - \\frac{1}{p}\\right), \\quad \\sigma_k(n) = \\sum_{d \\mid n} d^k, \\quad \\operatorname{rad}(n) = \\prod_{p \\mid n} p",
          "caption": "Euler φ、除数 k 次幂和 σ_k 与整数根基 rad(n)"
        },
        {
          "tex": "\\lambda(n) = \\operatorname{lcm}_i\\bigl(\\lambda(p_i^{e_i})\\bigr), \\quad \\mu(n) = \\begin{cases} (-1)^{\\omega(n)}, & n\\text{ squarefree} \\\\ 0, & \\text{otherwise} \\end{cases}",
          "caption": "Carmichael 约化指数函数 λ(n) 与 Möbius 函数 μ(n)"
        }
      ],
      "tips": [
        "在 RSA 分析中，$\\lambda(N) = \\operatorname{lcm}(p-1, q-1)$ 给出的最小通用解密指数 $d \\equiv e^{-1} \\pmod{\\lambda(N)}$ 往往严格小于用 $\\varphi(N)$ 求出的私钥。",
        "`omega(n)` 统计的是**互不相同**素因子的个数（如 $\\omega(12)=2$），不同于计重数的 $\\Omega(12)=3$。"
      ],
      "examples": [
        {
          "in": "36",
          "param": "mode=phi",
          "out": "φ(36) = 12",
          "desc": "Euler 总计函数 φ(36) = 12",
          "run": {
            "dir": "run",
            "params": {
              "mode": "phi"
            },
            "match": "exact"
          }
        },
        {
          "in": "24",
          "param": "mode=lambda",
          "out": "λ(24) = 2",
          "desc": "Carmichael 函数 λ(24) = 2",
          "run": {
            "dir": "run",
            "params": {
              "mode": "lambda"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Euler totient",
        "Mobius mu",
        "Carmichael lambda",
        "divisor sigma tau",
        "radical of integer",
        "number theory functions"
      ]
    },
    "en": {
      "what": "Arithmetic & Number-Theory Functions computes Euler's totient $\\varphi(n)$, Möbius $\\mu(n)$, Carmichael's $\\lambda(n)$, divisor count $\\tau(n)$, divisor power sum $\\sigma_k(n)$, distinct prime factor count $\\omega(n)$, radical $\\operatorname{rad}(n)$, coprimality, and aliquot sum $s(n)$.",
      "principle": "Requires complete `BigInt` factorization via `factorizeBounded(n)` (except `coprime`, which evaluates `gcdB(n, m)` directly). Applies multiplicative formulas including $\\lambda(2^e) = 2^{e-2}$ for $e \\ge 3$ and $\\lambda(n) = \\operatorname{lcm}(\\lambda(p_i^{e_i}))$.",
      "usage": "Pick `mode` (`phi`, `mobius`, `tau`, `sigma`, `omega`, `rad`, `lambda`, `coprime`, `aliquot`) and set `n` (plus `k` for `sigma` or `m` for `coprime`).\n\n```text\nTotient:    n=36, mode=phi    -> φ(36) = 12\nCarmichael: n=24, mode=lambda -> λ(24) = 2\n```",
      "formulas": [
        {
          "tex": "\\varphi(n) = n\\prod_{p \\mid n}\\!\\left(1 - \\frac{1}{p}\\right), \\quad \\sigma_k(n) = \\sum_{d \\mid n} d^k, \\quad \\operatorname{rad}(n) = \\prod_{p \\mid n} p",
          "caption": "Euler totient, divisor power sum, and radical"
        },
        {
          "tex": "\\lambda(n) = \\operatorname{lcm}_i\\bigl(\\lambda(p_i^{e_i})\\bigr), \\quad \\mu(n) = \\begin{cases} (-1)^{\\omega(n)}, & n\\text{ squarefree} \\\\ 0, & \\text{otherwise} \\end{cases}",
          "caption": "Carmichael lambda and Mobius functions"
        }
      ],
      "tips": [
        "RSA private exponents $d \\equiv e^{-1} \\pmod{\\lambda(N)}$ are valid and often smaller than $e^{-1} \\bmod \\varphi(N)$.",
        "$\\omega(n)$ counts distinct prime factors without multiplicity (e.g., $\\omega(12) = 2$)."
      ],
      "examples": [
        {
          "in": "36",
          "param": "mode=phi",
          "out": "φ(36) = 12",
          "desc": "Euler totient phi(36) = 12",
          "run": {
            "dir": "run",
            "params": {
              "mode": "phi"
            },
            "match": "exact"
          }
        },
        {
          "in": "24",
          "param": "mode=lambda",
          "out": "λ(24) = 2",
          "desc": "Carmichael function lambda(24) = 2",
          "run": {
            "dir": "run",
            "params": {
              "mode": "lambda"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Euler totient",
        "Mobius function",
        "Carmichael lambda",
        "divisor sum sigma",
        "radical of integer",
        "arithmetic functions"
      ]
    }
  },
  "d2-permutations": {
    "zh": {
      "what": "排列工具集覆盖全排列列举（`list`）、排列数 $A(n,k) = {}_n P_k$（`count` / `arrangements`）、可重复排列数 $n^k$ 与序列枚举（`arrangements-rep` / `withrep`）、互异元素排列的字典序 1 起始秩与反秩（`rank` / `unrank`）以及全错排列举（`derangements`）。",
      "principle": "计数模式使用 `BigInt` 精确计算；列表生成模式（`list`, `withrep`, `derangements`）受 `nodes`（2M）、`items`（2M）与 `chars`（20M）物理预算保护；`rank` 与 `unrank` 要求字符集元素互不相同，采用 Lehmer 阶乘进制映射将排列双射到 $1..n!$ 字典序编号（`BigInt`）。",
      "usage": "选择 `mode` 并填写 `items`、`n`、`k` 或 `value`。\n\n```text\n排列数:   n=5, k=3, mode=count          → A(5,3) = 60\n字典序秩: value=CAB, mode=rank          → 排列 CAB 的字典序秩 = 5\n反秩:     items=ABC, value=5, mode=unrank → 第 5 个排列 = CAB\n```",
      "formulas": [
        {
          "tex": "A(n, k) = \\frac{n!}{(n-k)!}, \\qquad \\mathrm{rank}(\\pi) = 1 + \\sum_{i=0}^{n-1} c_i (n - 1 - i)!",
          "caption": "排列数公式与基于 Lehmer 码的 1 起字典序秩"
        }
      ],
      "tips": [
        "请注意 `rank` 和 `unrank` 的序号从 **1** 开始（即升序排列如 `ABC` 秩为 `1`），而 `math-cantor` 的秩从 `0` 开始。",
        "`list` 与 `derangements` 枚举全集呈 $n!$ 爆炸增长，实际枚举上限约为 $n \\le 9$（$10! = 3.6\\text{M} > 2\\text{M}$）。"
      ],
      "examples": [
        {
          "in": "",
          "param": "mode=count n=5 k=3",
          "out": "A(5,3) = 60",
          "desc": "排列数 A(5,3) = 60",
          "run": {
            "dir": "run",
            "params": {
              "mode": "count",
              "n": "5",
              "k": "3"
            },
            "match": "exact"
          }
        },
        {
          "in": "CAB",
          "param": "mode=rank",
          "out": "排列 CAB 的字典序秩 = 5",
          "desc": "排列 CAB 的 1 起字典序秩 = 5",
          "run": {
            "dir": "run",
            "params": {
              "mode": "rank"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "排列组合",
        "全排列列举",
        "字典序秩与反秩",
        "排列数 nPr",
        "permutations",
        "lexicographic rank unrank"
      ]
    },
    "en": {
      "what": "Permutation Toolkit computes $A(n,k) = {}_n P_k$ (`count`/`arrangements`), k-tuples with repetition ($n^k$, `arrangements-rep`/`withrep`), full permutations (`list`), derangements (`derangements`), and 1-based `BigInt` lexicographic `rank`/`unrank` for distinct-character strings.",
      "principle": "Counting modes operate in exact `BigInt`; enumeration modes guard against $n!$ blowup via `nodes` (2M), `items` (2M), and `chars` (20M) budgets; `rank`/`unrank` require unique characters and map via 1-based Lehmer factoradic indices.",
      "usage": "Pick `mode` and fill `items`, `n`, `k`, or `value`.\n\n```text\nCount:  n=5, k=3, mode=count            -> A(5,3) = 60\nRank:   value=CAB, mode=rank            -> rank 5\nUnrank: items=ABC, value=5, mode=unrank -> CAB\n```",
      "formulas": [
        {
          "tex": "A(n, k) = \\frac{n!}{(n-k)!}, \\qquad \\mathrm{rank}(\\pi) = 1 + \\sum_{i=0}^{n-1} c_i (n - 1 - i)!",
          "caption": "Arrangements count and 1-based lexicographic Lehmer rank"
        }
      ],
      "tips": [
        "`rank`/`unrank` here are **1-based** (`ABC` has rank `1`), whereas `math-cantor` is 0-based.",
        "Full enumeration (`list`, `derangements`) fits within the 2M `items` budget up to $n = 9$."
      ],
      "examples": [
        {
          "in": "",
          "param": "mode=count n=5 k=3",
          "out": "A(5,3) = 60",
          "desc": "Permutation count A(5,3) = 60",
          "run": {
            "dir": "run",
            "params": {
              "mode": "count",
              "n": "5",
              "k": "3"
            },
            "match": "exact"
          }
        },
        {
          "in": "CAB",
          "param": "mode=rank",
          "out": "排列 CAB 的字典序秩 = 5",
          "desc": "1-based lexicographic rank of CAB",
          "run": {
            "dir": "run",
            "params": {
              "mode": "rank"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "permutations",
        "nPr",
        "arrangements",
        "lexicographic rank",
        "derangement list",
        "tuples with repetition"
      ]
    }
  },
  "d2-combinations": {
    "zh": {
      "what": "组合、重复组合、笛卡尔积与整数分拆工具提供：组合数 $C(n,k)$（`count`）、$k$-子集列举（`list`）、允许重复组合列举（`withrep`）、组合的 1 起字典序秩与反秩（`rank` / `unrank`）、两串字符笛卡尔积（`cartesian`）以及整数分拆方案列举（`partitions`）。",
      "principle": "计数使用 `BigInt` 精确 `binom(n,k)`；`rank`/`unrank` 采用组合数系统（Combinatorial number system / Macaulay 展开）在 $\\{1..n\\}$ 的递增 $k$-子集与 $1..\\binom{n}{k}$ 之间双射；`withrep` 按非降下标生成全部 $\\binom{n+k-1}{k}$ 项；`partitions` 预估 Hardy–Ramanujan 分拆数并回溯列出所有非增正整数分拆和式，全部受 `items`/`steps`/`chars` 预算约束。",
      "usage": "选择 `mode`：`count`、`list`、`withrep`、`rank`、`unrank`、`cartesian`、`partitions`，填写对应 `items`/`n`/`k`/`value`/`a`/`b`。\n\n```text\n组合列表: items=ABCD, k=2, mode=list   → AB AC AD BC BD CD\n反秩:     n=5, k=3, value=4, mode=unrank → 第 4 个组合 = {1,3,4}\n整数分拆: n=4, mode=partitions         → 4 / 3+1 / 2+2 / 2+1+1 / 1+1+1+1\n```",
      "formulas": [
        {
          "tex": "\\binom{n}{k}, \\qquad \\left(\\!\\binom{n}{k}\\!\\right) = \\binom{n+k-1}{k}, \\qquad \\mathrm{rank}(c_1 < \\dots < c_k) = 1 + \\sum_{i=1}^{k} \\sum_{x=c_{i-1}+1}^{c_i - 1} \\binom{n-x}{k-i}",
          "caption": "普通组合、重复组合计数与字典序组合秩公式"
        }
      ],
      "tips": [
        "`rank`/`unrank` 均针对 $1..n$ 的严格递增编号子集且序号从 **1** 起（如 `{1,2}` 秩为 1），多于 9 的数字请用逗号或空格分隔。",
        "若只需要大整数分拆个数而不展开方案列表，可使用支持至 $n\\approx 9999$ 的 `math-partitions`。"
      ],
      "examples": [
        {
          "in": "ABCD",
          "param": "mode=list k=2",
          "out": "ABCD 选 2（6 个）：\nAB AC AD BC BD CD",
          "desc": "4 选 2 的全部 6 个组合",
          "run": {
            "dir": "run",
            "params": {
              "mode": "list",
              "k": "2"
            },
            "match": "exact"
          }
        },
        {
          "in": "4",
          "param": "mode=partitions",
          "out": "4 的整数分拆（5 个）：\n4\n3+1\n2+2\n2+1+1\n1+1+1+1",
          "desc": "列出整数 4 的全部 5 种分拆",
          "run": {
            "dir": "run",
            "params": {
              "mode": "partitions"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "组合枚举",
        "重复组合",
        "组合字典序秩",
        "笛卡尔积",
        "整数分拆列表",
        "combinations unrank",
        "Cartesian product"
      ]
    },
    "en": {
      "what": "Combinations, Cartesian Product & Partitions provides `count` ($C(n,k)$), `list` ($k$-subsets), `withrep` ($\\binom{n+k-1}{k}$ multisets), 1-based lexicographic combination `rank`/`unrank`, string `cartesian` product, and integer `partitions` enumeration.",
      "principle": "Uses `BigInt` `binom` for counts, combinatorial number system shifts for `rank`/`unrank` over 1-based strictly increasing $k$-subsets of `1..n`, non-decreasing index generation for `withrep`, and recursive non-increasing decomposition for `partitions` (pre-checked with Hardy–Ramanujan estimates against `items`, `steps`, and `chars`).",
      "usage": "Pick `mode` (`count`, `list`, `withrep`, `rank`, `unrank`, `cartesian`, `partitions`) and fill `items`, `n`, `k`, `value`, `a`, `b`.\n\n```text\nList:       items=ABCD, k=2, mode=list -> AB AC AD BC BD CD\nPartitions: n=4, mode=partitions       -> 5 partitions of 4\n```",
      "formulas": [
        {
          "tex": "\\binom{n}{k}, \\qquad \\left(\\!\\binom{n}{k}\\!\\right) = \\binom{n+k-1}{k}, \\qquad \\mathrm{rank}(c_1 < \\dots < c_k) = 1 + \\sum_{i=1}^{k} \\sum_{x=c_{i-1}+1}^{c_i - 1} \\binom{n-x}{k-i}",
          "caption": "Combinations, multiset combinations, and 1-based lexicographic rank"
        }
      ],
      "tips": [
        "For `n > 9` in `rank`, separate selected indices with spaces or commas (e.g., `1, 5, 10`).",
        "To count $p(n)$ without listing every partition, use `math-partitions`."
      ],
      "examples": [
        {
          "in": "ABCD",
          "param": "mode=list k=2",
          "out": "ABCD 选 2（6 个）：\nAB AC AD BC BD CD",
          "desc": "All 6 2-combinations of ABCD",
          "run": {
            "dir": "run",
            "params": {
              "mode": "list",
              "k": "2"
            },
            "match": "exact"
          }
        },
        {
          "in": "4",
          "param": "mode=partitions",
          "out": "4 的整数分拆（5 个）：\n4\n3+1\n2+2\n2+1+1\n1+1+1+1",
          "desc": "All 5 integer partitions of 4",
          "run": {
            "dir": "run",
            "params": {
              "mode": "partitions"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "combinations",
        "multiset combinations",
        "combinatorial rank unrank",
        "Cartesian product",
        "integer partitions list",
        "nCr k-subset enumerator"
      ]
    }
  },
  "d2-probability": {
    "zh": {
      "what": "概率分布与计算套件集成五类常用概率模型：条件概率 $P(A \\mid B)$（`conditional`）、无放回抽签超几何分布（`draw`）、独立重复试验二项分布（`binomial`）、生日悖论冲突概率（`birthday`）及离散随机变量期望与方差（`expectation`）。",
      "principle": "针对大参数下的组合溢出风险做了专门数值加固：`draw`（超几何分布）先检验可行域 $[\\max(0,n-(N-K)), \\min(n,K)]$，对 $n \\le 10000$ 且位数 $\\le 4000$ 分支直接用 `BigInt` 组合数比值缩放到 128 位精度，超大规模退化为 Kahan 补偿 $\\log_{10}$ 下降阶乘比求值并标注 `< 1e-308` 下溢；`binomial` 在 $\\log_{10}$ 域计算 `log10Choose + x*log10(p) + (n-x)*log10(1-p)` 并打印至多前 21 项分布表；`birthday` 计算 $1 - \\prod_{i=0}^{n-1}(D-i)/D$。",
      "usage": "选择 `mode`：`conditional`、`draw`、`binomial`、`birthday` 或 `expectation`，填对应参数。\n\n```text\n超几何: mode=draw, n=49, k=6, draws=6, hits=6 → 1/13983816 ≈ 7.151123842e-8\n生日:   mode=birthday, n=23, days=365        → 0.5072972343\n```",
      "formulas": [
        {
          "tex": "P(X=k) = \\frac{\\binom{K}{k}\\binom{N-K}{n-k}}{\\binom{N}{n}}, \\qquad P_{\\text{bin}}(X=k) = \\binom{n}{k} p^k (1-p)^{n-k}",
          "caption": "超几何分布与二项分布概率质量函数"
        },
        {
          "tex": "P_{\\text{collision}}(n, D) = 1 - \\prod_{i=0}^{n-1} \\left(1 - \\frac{i}{D}\\right), \\qquad E[X] = \\sum x_i p_i",
          "caption": "生日碰撞概率与离散随机变量期望"
        }
      ],
      "tips": [
        "注意超几何参数命名：`n` 为总体大小 $N$，`k` 为成功个体数 $K$，`draws` 为抽取样本数，`hits` 为抽中成功数。",
        "在 CTF/密码学估算哈希碰撞（如 64 位截断哈希）时，`birthday` 公式可迅速评估 $n \\approx \\sqrt{D}$ 附近的冲突风险（注意 `steps` 预算限 $n \\le 200\\text{M}$）。"
      ],
      "examples": [
        {
          "in": "",
          "param": "mode=draw n=49 k=6 draws=6 hits=6",
          "out": "超几何概率 P(X=6) = C(6,6)C(43,0)/C(49,6) = 7.151123842e-8",
          "desc": "49 选 6 乐透头奖超几何概率",
          "run": {
            "dir": "run",
            "params": {
              "mode": "draw",
              "n": "49",
              "k": "6",
              "draws": "6",
              "hits": "6"
            },
            "match": "exact"
          }
        },
        {
          "in": "",
          "param": "mode=birthday n=23 days=365",
          "out": "23 人至少两人生日相同的概率 = 0.5072972343（365 天）",
          "desc": "23 人生日相同概率 > 50%",
          "run": {
            "dir": "run",
            "params": {
              "mode": "birthday",
              "n": "23",
              "days": "365"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "条件概率",
        "超几何分布",
        "二项分布",
        "生日悖论",
        "离散期望方差",
        "hypergeometric binomial",
        "birthday paradox"
      ]
    },
    "en": {
      "what": "Probability Calculator covers five discrete probability models: conditional probability $P(A \\mid B)$ (`conditional`), hypergeometric drawing (`draw`), `binomial` PMF table, `birthday` collision probability, and discrete `expectation`/variance/stddev.",
      "principle": "`draw` checks the feasible support $[\\max(0,n-(N-K)), \\min(n,K)]$, computes exact `BigInt` binomial ratios (128-bit scaled) when small enough or Kahan-compensated $\\log_{10}$ falling ratios for larger $N$, and flags underflow `< 1e-308`. `binomial` evaluates log-space probabilities and lists $x=0..\\min(n,20)$.",
      "usage": "Select `mode` (`conditional`, `draw`, `binomial`, `birthday`, `expectation`) and fill the model's parameters.\n\n```text\nHypergeometric: mode=draw, n=49, k=6, draws=6, hits=6 -> 7.151123842e-8\nBirthday:       mode=birthday, n=23, days=365        -> 0.5072972343\n```",
      "formulas": [
        {
          "tex": "P(X=k) = \\frac{\\binom{K}{k}\\binom{N-K}{n-k}}{\\binom{N}{n}}, \\qquad P_{\\text{bin}}(X=k) = \\binom{n}{k} p^k (1-p)^{n-k}",
          "caption": "Hypergeometric and binomial PMFs"
        },
        {
          "tex": "P_{\\text{collision}}(n, D) = 1 - \\prod_{i=0}^{n-1} \\left(1 - \\frac{i}{D}\\right), \\qquad E[X] = \\sum x_i p_i",
          "caption": "Birthday collision probability and discrete expectation"
        }
      ],
      "tips": [
        "In `draw` mode, `n` is population size $N$, `k` is population successes $K$, `draws` is sample size, and `hits` is observed successes.",
        "`expectation` requires non-negative probabilities summing to $1$ within $10^{-9}$."
      ],
      "examples": [
        {
          "in": "",
          "param": "mode=draw n=49 k=6 draws=6 hits=6",
          "out": "超几何概率 P(X=6) = C(6,6)C(43,0)/C(49,6) = 7.151123842e-8",
          "desc": "6/49 lottery jackpot hypergeometric probability",
          "run": {
            "dir": "run",
            "params": {
              "mode": "draw",
              "n": "49",
              "k": "6",
              "draws": "6",
              "hits": "6"
            },
            "match": "exact"
          }
        },
        {
          "in": "",
          "param": "mode=birthday n=23 days=365",
          "out": "23 人至少两人生日相同的概率 = 0.5072972343（365 天）",
          "desc": "Classic 23-person birthday paradox (> 50%)",
          "run": {
            "dir": "run",
            "params": {
              "mode": "birthday",
              "n": "23",
              "days": "365"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "conditional probability",
        "hypergeometric distribution",
        "binomial distribution",
        "birthday problem",
        "discrete expectation",
        "Bayes probability calculator"
      ]
    }
  },
  "d2-schedule": {
    "zh": {
      "what": "赛程编排综合工具支持四种赛事组织方式：圆桌法单循环赛（`roundrobin`，自动处理奇数轮空）、固定偶数人员两两搭档配对汇总（`pairs`）、跨组全局 Americano 轮转赛（`americano`，需 4 的倍数人数，轮数为 $n-1$ 轮）以及单败淘汰签表（`bracket`）。",
      "principle": "切分空白/逗号/分号分隔的选手名单（$\\ge 2$ 人），受 $n^2$ `items` 与 `chars` 预算限制。`roundrobin` 固定第 0 人轮转生成全部 $n-1$ 轮无重复对阵；`pairs` 要求偶数并依次配成 $n/2$ 支队并给出总循环场次；`americano` 按轮次移位配对 `(rot[i]+rot[i+3] vs rot[i+1]+rot[i+2])`；`bracket` 补齐 `BYE` 至 $2^{\\lceil\\log_2 n\\rceil}$ 展开逐轮淘汰树。",
      "usage": "选择 `mode`：`roundrobin`、`pairs`、`americano` 或 `bracket`，并在 `players` 或主输入框填入选手列表。\n\n```text\n循环赛:     players=A B C D, mode=roundrobin → 3 轮共 6 场\nAmericano:  players=A B C D, mode=americano  → 3 轮跨组双打对阵\n淘汰树:     players=A B C, mode=bracket      → 4 签位含 1 个 BYE\n```",
      "formulas": [
        {
          "tex": "M_{\\text{RR}} = \\binom{n}{2} = \\frac{n(n-1)}{2}, \\qquad M_{\\text{KO}} = n - 1 \\; (\\text{real matches})",
          "caption": "单循环与单败淘汰总实际场次"
        }
      ],
      "tips": [
        "注意区分本工具的 `americano`（支持任意 $4k$ 人做 $4k-1$ 轮轮转）与 `d4-americano`（每 4 人独立成组打 3 轮），以及 `e4-pairs`（生成固定搭档循环赛具体每轮对阵）。",
        "所有模式受限于 $n^2 \\le 2\\text{M}$ 的场地项数预算，最大可编排上千名选手。"
      ],
      "examples": [
        {
          "in": "A B C D",
          "param": "mode=roundrobin",
          "out": "循环赛 4 人，共 3 轮 6 场：\n第 1 轮：A vs D；B vs C\n第 2 轮：A vs C；D vs B\n第 3 轮：A vs B；C vs D",
          "desc": "4 人单循环赛程",
          "run": {
            "dir": "run",
            "params": {
              "mode": "roundrobin"
            },
            "match": "exact"
          }
        },
        {
          "in": "A B C",
          "param": "mode=bracket",
          "out": "单败淘汰（4 签位）：\n第 1 轮：A vs B；C vs BYE\n第 2 轮：A/B 胜者 vs C",
          "desc": "3 人单败淘汰赛（含 1 个 BYE 轮空）",
          "run": {
            "dir": "run",
            "params": {
              "mode": "bracket"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "赛程生成",
        "循环赛程",
        "单败淘汰签表",
        "Americano 轮转",
        "tournament schedule",
        "round-robin bracket"
      ]
    },
    "en": {
      "what": "Tournament Schedule Generator supports four scheduling modes: circle-method single `roundrobin` (with automatic `BYE`), even-player sequential `pairs` summary, global $n-1$-round `americano` doubles rotation (multiples of 4), and single-elimination `bracket`.",
      "principle": "Splits player names ($\\ge 2$) within $n^2$ `items` and `chars` budgets. `roundrobin` fixes slot `0` and rotates `1..n-1`; `pairs` pairs adjacent names; `americano` rotates `[0, ...rotatedRest]` over $4k-1$ rounds; `bracket` pads to $2^{\\lceil\\log_2 n\\rceil}$ with `BYE` placeholders.",
      "usage": "Select `mode` (`roundrobin`, `pairs`, `americano`, `bracket`) and enter `players`.\n\n```text\nRound-robin: players=A B C D, mode=roundrobin -> 3 rounds, 6 matches\nBracket:     players=A B C, mode=bracket        -> 4-slot bracket with 1 BYE\n```",
      "formulas": [
        {
          "tex": "M_{\\text{RR}} = \\binom{n}{2} = \\frac{n(n-1)}{2}, \\qquad M_{\\text{KO}} = n - 1 \\; (\\text{real matches})",
          "caption": "Match counts for round-robin vs. single-elimination"
        }
      ],
      "tips": [
        "For full round-by-round schedules of fixed `A/B` doubles teams, use `e4-pairs`.",
        "Here `americano` mixes players across $4k-1$ rounds, whereas `d4-americano` runs independent 4-player pods of 3 rounds."
      ],
      "examples": [
        {
          "in": "A B C D",
          "param": "mode=roundrobin",
          "out": "循环赛 4 人，共 3 轮 6 场：\n第 1 轮：A vs D；B vs C\n第 2 轮：A vs C；D vs B\n第 3 轮：A vs B；C vs D",
          "desc": "4-player round-robin schedule",
          "run": {
            "dir": "run",
            "params": {
              "mode": "roundrobin"
            },
            "match": "exact"
          }
        },
        {
          "in": "A B C",
          "param": "mode=bracket",
          "out": "单败淘汰（4 签位）：\n第 1 轮：A vs B；C vs BYE\n第 2 轮：A/B 胜者 vs C",
          "desc": "3-player knockout bracket with BYE",
          "run": {
            "dir": "run",
            "params": {
              "mode": "bracket"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "tournament scheduler",
        "round-robin generator",
        "elimination bracket",
        "Americano doubles",
        "fixture generator",
        "match pairing scheduler"
      ]
    }
  },
  "d2-random": {
    "zh": {
      "what": "可控随机数与抽签工具既支持留空 `seed` 时调用密码学安全随机源（CSPRNG），也支持指定整数种子 `seed` 时切换为可复现的 32 位线性同余生成器（LCG），用于生成整数序列（`numbers`）、有放回抽签（`pick`）与无放回不重复抽签（`draw`）。",
      "principle": "数量 `count` 受 `items`（2M）与 `chars`（20M）预算约束，整数区间 `[min, max]` 跨度上限 $2^{31}$。当提供 `seed` 时取其低 32 位（`seed & 0xffffffffn`）作为初始状态，每步执行 Numerical Recipes 参数 LCG：`state = (1664525 * state + 1013904223) >>> 0`；未提供 `seed` 时调用基于拒绝采样的 `randInt(n)`。",
      "usage": "选择 `mode`：`numbers`（区间的随机整数）、`pick`（从 `items` 有放回抽样）或 `draw`（从 `items` 无放回抽样）；可选填写 `seed` 以锁定可复现序列。\n\n```text\n可复现整数: mode=numbers, count=5, min=1, max=49, seed=12345 → 44, 15, 29, 24, 34\n可复现抽签: mode=draw, count=3, items=A B C D E, seed=12345\n```",
      "formulas": [
        {
          "tex": "X_{k+1} = (1664525\\, X_k + 1013904223) \\bmod 2^{32}, \\qquad r_k = X_{k+1} \\bmod n",
          "caption": "给定 seed 时使用的 32 位 LCG 可复现状态转移"
        }
      ],
      "tips": [
        "指定 `seed` 仅适用于需要确定性复现（如模拟、测试或教学演示）的场景；密码学密钥生成或安全抽签请务必将 `seed` 留空以启用 CSPRNG。",
        "`seed` 只取 `BigInt` 低 32 位，因此如 `0` 与 `2^32` 会产生相同序列。"
      ],
      "examples": [
        {
          "in": "",
          "param": "mode=numbers count=5 min=1 max=49 seed=12345",
          "out": "5 个 [1,49] 随机整数：\n13, 26, 30, 18, 16\n（seed=12345，取低 32 位 uint32，可复现）",
          "desc": "给定种子 12345 生成可复现的 5 个随机整数",
          "run": {
            "dir": "run",
            "params": {
              "mode": "numbers",
              "count": "5",
              "min": "1",
              "max": "49",
              "seed": "12345"
            },
            "match": "exact"
          }
        },
        {
          "in": "",
          "param": "mode=draw count=3 items=A B C D E seed=12345",
          "out": "3 个不重复抽签：\nD, E, C",
          "desc": "给定种子无放回抽取 3 个不重复候选项",
          "run": {
            "dir": "run",
            "params": {
              "mode": "draw",
              "count": "3",
              "items": "A B C D E",
              "seed": "12345"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "可复现随机数",
        "LCG 随机序列",
        "有放回抽签",
        "无放回抽样",
        "seeded PRNG",
        "LCG random numbers",
        "lottery draw"
      ]
    },
    "en": {
      "what": "Random Numbers & Draw generates random integers in `[min, max]` (`numbers`), sampling with replacement (`pick`), or sampling without replacement (`draw`), using either the unified CSPRNG (blank `seed`) or a reproducible 32-bit LCG (when `seed` is given).",
      "principle": "Enforces `items` (2M) and `chars` (20M) budgets and range span $\\le 2^{31}$. With `seed`, initializes `uint32` from `seed & 0xffffffffn` and advances `state = (1664525 * state + 1013904223) >>> 0`; without `seed`, uses rejection-sampled `randInt`.",
      "usage": "Pick `mode` (`numbers`, `pick`, `draw`), configure `count`, `min`/`max` or `items`, and optionally supply `seed` for reproducibility.\n\n```text\nSeeded integers: mode=numbers, count=5, min=1, max=49, seed=12345\nSeeded draw:     mode=draw, count=3, items=A B C D E, seed=12345\n```",
      "formulas": [
        {
          "tex": "X_{k+1} = (1664525\\, X_k + 1013904223) \\bmod 2^{32}, \\qquad r_k = X_{k+1} \\bmod n",
          "caption": "Reproducible 32-bit LCG used when seed is provided"
        }
      ],
      "tips": [
        "Leave `seed` empty for CSPRNG output; supply `seed` only for deterministic simulations or test vectors.",
        "`seed` masks to the low 32 bits (`uint32`), so `seed` and `seed + 2^32` produce identical sequences."
      ],
      "examples": [
        {
          "in": "",
          "param": "mode=numbers count=5 min=1 max=49 seed=12345",
          "out": "5 个 [1,49] 随机整数：\n13, 26, 30, 18, 16\n（seed=12345，取低 32 位 uint32，可复现）",
          "desc": "Deterministic 5 random integers in [1,49] with seed 12345",
          "run": {
            "dir": "run",
            "params": {
              "mode": "numbers",
              "count": "5",
              "min": "1",
              "max": "49",
              "seed": "12345"
            },
            "match": "exact"
          }
        },
        {
          "in": "",
          "param": "mode=draw count=3 items=A B C D E seed=12345",
          "out": "3 个不重复抽签：\nD, E, C",
          "desc": "Deterministic 3-item draw without replacement",
          "run": {
            "dir": "run",
            "params": {
              "mode": "draw",
              "count": "3",
              "items": "A B C D E",
              "seed": "12345"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "seeded random generator",
        "LCG PRNG",
        "random integer sample",
        "draw without replacement",
        "pick with replacement",
        "reproducible PRNG"
      ]
    }
  },
  "d2-matrix": {
    "zh": {
      "what": "有理数精确矩阵全能工具箱在精确分数域 $\\mathbb{Q}$ 上提供 26 种线性代数运算，覆盖加减乘除、数乘、快速矩阵幂、转置、迹、行列式、逆矩阵、秩、伴随/余子式/子式矩阵、零空间基、简化行阶梯形（RREF）、带主元置换 LU 分解、Gram–Schmidt 标准正交化、向量范数/点积/叉积、Kronecker 张量积、直和、积和式（Permanent）、特征多项式与基变换过渡矩阵。",
      "principle": "输入支持整数、分数 `a/b` 与小数（每行一项，最大 `12×12`）。除 `gramschmidt` 和 `norm` 使用双精度浮点计算平方根外，其余 24 项运算全程基于 `BigInt` 精确有理数消元与代数运算，无任何舍入误差；`permanent` 按行回溯/Ryser 计算、`charpoly` 构造特征多项式系数、`lu` 现场验证 $P A = L U$。",
      "usage": "在 `m`（或主输入框）与可选 `m2` 填写矩阵，选择对应 `mode`，按需填写标量 `scalar` 或幂次 `power`。\n\n```text\n矩阵幂:     m=1 1\\n0 1, mode=power, power=5 → 1 5\\n0 1\nRREF 消元:  m=1 2 3\\n2 4 6, mode=echelon → 秩 = 1，1 2 3\\n0 0 0\n特征多项式: m=1 2\\n3 4, mode=charpoly    → x^2 - 5x - 2\n```",
      "formulas": [
        {
          "tex": "P A = L U, \\qquad \\chi_A(x) = \\det(x I - A), \\qquad \\operatorname{perm}(A) = \\sum_{\\sigma \\in S_n} \\prod_{i=1}^{n} A_{i,\\sigma(i)}",
          "caption": "部分主元 LU 分解、特征多项式与矩阵积和式"
        }
      ],
      "tips": [
        "除 `gramschmidt`（需要归一化平方根）与 `norm`（$L_2$ 欧氏范数）返回近似小数外，其余包括 `nullspace`、`inverse`、`charpoly` 在内均为**零误差精确有理数**。",
        "`div` 模式计算 $A B^{-1}$（右乘 $B$ 的逆）；`passage` 模式计算过渡矩阵 $B^{-1} A$。"
      ],
      "examples": [
        {
          "in": "1 1\n0 1",
          "param": "mode=power power=5",
          "out": "1 5\n0 1",
          "desc": "精确计算 Jordan 块矩阵 5 次幂",
          "run": {
            "dir": "run",
            "params": {
              "mode": "power",
              "power": "5"
            },
            "match": "exact"
          }
        },
        {
          "in": "1 2\n3 4",
          "param": "mode=charpoly",
          "out": "特征多项式：x^2 - 5x - 2",
          "desc": "2×2 矩阵特征多项式 x^2 - 5x - 2",
          "run": {
            "dir": "run",
            "params": {
              "mode": "charpoly"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "矩阵计算器",
        "精确矩阵代数",
        "RREF 零空间",
        "LU 分解",
        "Kronecker 积",
        "积和式",
        "matrix algebra RREF LU"
      ]
    },
    "en": {
      "what": "Exact Rational Matrix Algebra provides 26 linear-algebra operations over $\\mathbb{Q}$ (`<= 12×12`): `add/sub/mul/div`, `scalar`, `power`, `transpose`, `trace`, `det`, `inverse`, `rank`, `adjugate`, `cofactors`, `minors`, `nullspace`, `echelon` (RREF), `lu` ($PA=LU$), `gramschmidt`, `norm`, `dot/cross`, `kronecker`/`tensor`, `directsum`, `permanent`, `charpoly`, and `passage` ($B^{-1}A$).",
      "principle": "All modes except `gramschmidt` and `norm` (which take square roots in IEEE 754 float) run exclusively in exact `BigInt` fractions via Gaussian/Gauss–Jordan elimination, binary matrix exponentiation, and permutation/cofactor expansion (`permanent`, `charpoly`).",
      "usage": "Enter matrix `m` (and optional `m2`), choose `mode`, and set `scalar` or `power` as needed.\n\n```text\nPower:    m=1 1\\n0 1, mode=power, power=5 -> [[1,5],[0,1]]\nCharpoly: m=1 2\\n3 4, mode=charpoly        -> x^2 - 5x - 2\n```",
      "formulas": [
        {
          "tex": "P A = L U, \\qquad \\chi_A(x) = \\det(x I - A), \\qquad \\operatorname{perm}(A) = \\sum_{\\sigma \\in S_n} \\prod_{i=1}^{n} A_{i,\\sigma(i)}",
          "caption": "Pivoted LU decomposition, characteristic polynomial, and permanent"
        }
      ],
      "tips": [
        "Matrices are capped at `12×12`; rational inputs support integers, `p/q`, and terminating decimals.",
        "`div` computes $A B^{-1}$ and `passage` computes $B^{-1} A$."
      ],
      "examples": [
        {
          "in": "1 1\n0 1",
          "param": "mode=power power=5",
          "out": "1 5\n0 1",
          "desc": "Exact 5th power of shear matrix",
          "run": {
            "dir": "run",
            "params": {
              "mode": "power",
              "power": "5"
            },
            "match": "exact"
          }
        },
        {
          "in": "1 2\n3 4",
          "param": "mode=charpoly",
          "out": "特征多项式：x^2 - 5x - 2",
          "desc": "Exact characteristic polynomial x^2 - 5x - 2",
          "run": {
            "dir": "run",
            "params": {
              "mode": "charpoly"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "matrix calculator",
        "exact RREF nullspace",
        "LU decomposition",
        "matrix permanent",
        "characteristic polynomial",
        "Kronecker product"
      ]
    }
  },
  "d2-eigen": {
    "zh": {
      "what": "矩阵特征值与特征向量求解器对方阵 $A$ 计算精确特征多项式 $\\chi_A(\\lambda)$，并用数值求根得出全部实/复特征值（`values`）、实特征值对应的特征向量基（`vectors` / `espaces`）、谱半径 $\\rho(A) = \\max |\\lambda_i|$（`spectral`）以及在实特征值互异可对角化时构造 $P^{-1} A P = D$（`diagonalize`）。",
      "principle": "先用精确有理算术算出特征多项式 $\\chi_A(x)$，随后调用 **Durand–Kerner（Weierstrass）** 多项式并行复根迭代法求解全部复根（最多按矩阵阶数 $n$ 迭代，$n^4$ 级 `bigSteps` 预算保护）。对虚部 $|\\operatorname{Im}(\\lambda)| < 10^{-8}$ 的实特征值建立数值矩阵 $A - \\lambda I$ 做高斯消元提取零空间自由变量对应的特征向量；当仅能取到 $n$ 个互异实特征值时输出对角化矩阵 $P$ 与 $D$。",
      "usage": "在 `m` 或主输入框输入方阵（每行一行，空格或逗号分隔），选择 `mode`：`values`、`vectors`、`espaces`、`spectral` 或 `diagonalize`。\n\n```text\n输入:\n2 1\n1 2\nmode=values      → 特征多项式：x^2 - 4x + 3，特征值：1, 3\nmode=diagonalize → P = [[-1, 1], [1, 1]], D = [[1, 0], [0, 3]]\n```",
      "formulas": [
        {
          "tex": "A \\mathbf{v} = \\lambda \\mathbf{v} \\iff (A - \\lambda I)\\mathbf{v} = \\mathbf{0}, \\qquad \\rho(A) = \\max_i |\\lambda_i|, \\qquad P^{-1} A P = D",
          "caption": "特征方程、谱半径与特征对角化条件"
        }
      ],
      "tips": [
        "`diagonalize` 仅在方阵具有 $n$ 个**互异实特征值**时给出实对角化 $P$ 和 $D$；存在重根或共轭复特征值时会如实提示不可实对角化（复三角化请用 `e2-trigonal`）。",
        "高重数特征根在特征多项式求根中对数值扰动非常敏感（Wilkinson 病态现象），对称矩阵若只需正交特征基推荐同时使用 `e2-schur`（Jacobi 方法）。"
      ],
      "examples": [
        {
          "in": "2 1\n1 2",
          "param": "mode=values",
          "out": "特征多项式：x^2 - 4x + 3\n特征值：1, 3",
          "desc": "特征多项式与特征值 1, 3",
          "run": {
            "dir": "run",
            "params": {
              "mode": "values"
            },
            "match": "exact"
          }
        },
        {
          "in": "2 1\n1 2",
          "param": "mode=spectral",
          "out": "特征值：1, 3\n谱半径 ρ(A) = 3",
          "desc": "谱半径 ρ(A) = 3",
          "run": {
            "dir": "run",
            "params": {
              "mode": "spectral"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "特征值特征向量",
        "谱半径",
        "矩阵对角化",
        "eigenvalues eigenvectors",
        "spectral radius",
        "Durand-Kerner diagonalization"
      ]
    },
    "en": {
      "what": "Eigenvalues, Eigenvectors & Diagonalization computes the exact rational characteristic polynomial $\\chi_A(x)$, finds all real/complex eigenvalues via Durand–Kerner root-finding (`values`), computes nullspace eigenvectors for real eigenvalues (`vectors`/`espaces`), calculates spectral radius $\\rho(A)$ (`spectral`), and constructs $P, D$ for $P^{-1}AP=D$ when real eigenvalues are distinct (`diagonalize`).",
      "principle": "Evaluates the exact `BigInt` characteristic polynomial `matCharpoly(m)` first, applies the Durand–Kerner simultaneous complex root solver, and extracts real nullspace eigenvectors of $A - \\lambda I$ for roots with $|\\operatorname{Im}(\\lambda)| < 10^{-8}$.",
      "usage": "Enter a square matrix in `m` or the main input and select `mode` (`values`, `vectors`, `espaces`, `spectral`, or `diagonalize`).\n\n```text\nInput:\n2 1\n1 2\nmode=values   -> x^2 - 4x + 3, eigenvalues 1, 3\nmode=spectral -> ρ(A) = 3\n```",
      "formulas": [
        {
          "tex": "A \\mathbf{v} = \\lambda \\mathbf{v} \\iff (A - \\lambda I)\\mathbf{v} = \\mathbf{0}, \\qquad \\rho(A) = \\max_i |\\lambda_i|, \\qquad P^{-1} A P = D",
          "caption": "Eigenvalue equation, spectral radius, and similarity diagonalization"
        }
      ],
      "tips": [
        "`diagonalize` requires $n$ distinct real eigenvalues; for repeated roots or complex eigenvalues, inspect `e2-schur` or `e2-trigonal`.",
        "High-multiplicity roots of characteristic polynomials are numerically ill-conditioned; for symmetric matrices, `e2-schur` uses Jacobi rotations directly on $A$."
      ],
      "examples": [
        {
          "in": "2 1\n1 2",
          "param": "mode=values",
          "out": "特征多项式：x^2 - 4x + 3\n特征值：1, 3",
          "desc": "Characteristic polynomial and eigenvalues 1, 3",
          "run": {
            "dir": "run",
            "params": {
              "mode": "values"
            },
            "match": "exact"
          }
        },
        {
          "in": "2 1\n1 2",
          "param": "mode=spectral",
          "out": "特征值：1, 3\n谱半径 ρ(A) = 3",
          "desc": "Spectral radius rho(A) = 3",
          "run": {
            "dir": "run",
            "params": {
              "mode": "spectral"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "eigenvalues",
        "eigenvectors",
        "spectral radius",
        "matrix diagonalization",
        "Durand-Kerner",
        "characteristic polynomial"
      ]
    }
  },
  "d2-poly": {
    "zh": {
      "what": "有理系数一元多项式全能计算器支持 19 种代数与微积分运算：点求值（`eval`）、次数与首项（`degree`）、1~3 阶导数（`derivative`/`derivative2`/`derivative3`）、精确不定积分（`integral`）、加减乘（`add`/`sub`/`mul`）、带余除法（`div`）、多项式最大公因式（`gcd`）、求根（`roots`）、有理因式分解（`factor`）、二次判别式（`discriminant`）、配方法标准形（`canonical`/`complete-square`）、点 $x=a$ 处 Taylor 展开（`taylor`）及化简展开（`simplify`/`expand`）。",
      "principle": "把变量 `x`/`X` 的多项式表达式解析为精确 `BigInt` 有理系数数组。其中除 `roots` 对三次及以上或非完全平方判别式二次多项式使用 Durand–Kerner 数值求根外，包括 `div`、`gcd`（Euclidean + 首一化）、`factor`（有理根试除拆分一次有理因子）、`integral` 与 `taylor` 均在 $\\mathbb{Q}[x]$ 上精确计算。",
      "usage": "选择 `mode`，在 `expr`（或主输入框）填入多项式，必要时填 `expr2` 与求值/展开点 `x`。\n\n```text\n带余除法: expr=x^3-1, expr2=x-1, mode=div     → 商 x^2 + x + 1，余式 0\n因式分解: expr=x^2-5x+6, mode=factor          → (x - 2)(x - 3)\n多项式GCD: expr=x^2-1, expr2=x^2-2x+1, mode=gcd → x - 1\n```",
      "formulas": [
        {
          "tex": "P(x) = Q(x)\\,D(x) + R(x) \\; (\\deg R < \\deg D), \\qquad P(x) = \\sum_{k=0}^{n} \\frac{P^{(k)}(a)}{k!}(x-a)^k",
          "caption": "多项式欧几里得带余除法与 x=a 处精确 Taylor 展开"
        }
      ],
      "tips": [
        "本算子的多项式解析器支持简写乘号（如 `3x^2`）和括号（在部分分支通过 `parsePoly` 与 `parsePolyExpr`），但若输入复杂嵌套括号算式建议配合 `d2-equation` 确认。",
        "`factor` 模式通过有理根定理逐一提取有理一次因子，不能拆分为有理一次因子的高次不可约部分会保留为原商式。"
      ],
      "examples": [
        {
          "in": "x^3-1",
          "param": "mode=div expr2=x-1",
          "out": "商：x^2 + x + 1\n余式：0\n校验：P = Q·D + R",
          "desc": "多项式除法 (x^3 - 1) ÷ (x - 1)",
          "run": {
            "dir": "run",
            "params": {
              "mode": "div",
              "expr2": "x-1"
            },
            "match": "exact"
          }
        },
        {
          "in": "x^2-5x+6",
          "param": "mode=factor",
          "out": "因式分解：(x - 3)*(x - 2)",
          "desc": "有理因式分解 x^2 - 5x + 6",
          "run": {
            "dir": "run",
            "params": {
              "mode": "factor"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "多项式运算",
        "多项式除法",
        "多项式 GCD",
        "有理因式分解",
        "polynomial calculator",
        "polynomial GCD division",
        "Horner evaluation"
      ]
    },
    "en": {
      "what": "Rational Polynomial Algebra supports 19 symbolic and numeric operations on univariate polynomials in `x` over $\\mathbb{Q}$: `eval`, `degree`, `derivative` (1st-3rd), `integral`, `add`/`sub`/`mul`, Euclidean `div`, monic `gcd`, `roots`, rational `factor`, quadratic `discriminant`/`canonical`/`complete-square`, shifted `taylor` at `x=a`, and `simplify`/`expand`.",
      "principle": "Represents polynomials as exact `BigInt` fraction coefficient arrays in $\\mathbb{Q}[x]$. All algebraic operations (`div`, `gcd`, `integral`, `taylor`, `factor` via rational root theorem) are exact; `roots` gives exact fractions when a quadratic discriminant is a rational square and falls back to numeric root-finding otherwise.",
      "usage": "Choose `mode` and enter `expr` (plus `expr2` for binary ops or `x` for evaluation/Taylor center).\n\n```text\nDiv:    expr=x^3-1, expr2=x-1, mode=div -> quotient x^2 + x + 1, rem 0\nFactor: expr=x^2-5x+6, mode=factor      -> (x - 2)(x - 3)\n```",
      "formulas": [
        {
          "tex": "P(x) = Q(x)\\,D(x) + R(x) \\; (\\deg R < \\deg D), \\qquad P(x) = \\sum_{k=0}^{n} \\frac{P^{(k)}(a)}{k!}(x-a)^k",
          "caption": "Euclidean polynomial division and shifted Taylor expansion at x = a"
        }
      ],
      "tips": [
        "`gcd` returns the unique monic greatest common divisor over $\\mathbb{Q}[x]$.",
        "`factor` extracts all rational linear factors via the Rational Root Theorem and leaves irreducible higher-degree factors intact."
      ],
      "examples": [
        {
          "in": "x^3-1",
          "param": "mode=div expr2=x-1",
          "out": "商：x^2 + x + 1\n余式：0\n校验：P = Q·D + R",
          "desc": "Exact polynomial division (x^3-1)/(x-1)",
          "run": {
            "dir": "run",
            "params": {
              "mode": "div",
              "expr2": "x-1"
            },
            "match": "exact"
          }
        },
        {
          "in": "x^2-5x+6",
          "param": "mode=factor",
          "out": "因式分解：(x - 3)*(x - 2)",
          "desc": "Factor x^2 - 5x + 6 into (x-2)(x-3)",
          "run": {
            "dir": "run",
            "params": {
              "mode": "factor"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "polynomial calculator",
        "polynomial GCD",
        "Euclidean polynomial division",
        "rational polynomial factoring",
        "polynomial derivative integral",
        "univariate Q[x] algebra"
      ]
    }
  },
  "d2-equation": {
    "zh": {
      "what": "方程、不等式与恒等式求解器支持多项式方程求根（一次、二次精确有理根/复根、高次数值实根）、多项式不等式解集区间、两边多项式恒等式判定以及 $[0, 2\\pi]$ 内的三角方程数值求根。",
      "principle": "解析多项式或三角表达式并按 `mode` 分支：`equation` 先做两边多项式作差并展开括号，零次判定恒等或无解，一次用精确有理数除法，二次用 `BigInt` 有理判别式 $b^2-4ac$ 输出精确有理根或浮点近似/复根，$\\ge 3$ 次用数值求根并受 `bigSteps` 约束；`inequality` 扫描根划分实轴区间并测试中点符号；`equality` 检查差多项式是否恒为零；`trig` 在 $[0, 2\\pi]$ 上按 4000 等分扫描变号并二分精化。",
      "usage": "选择 `mode`：`equation`、`inequality`、`equality` 或 `trig`，并在 `eq`（或主输入框）输入方程/不等式。\n\n```text\n二次方程: mode=equation,   eq=x^2-3x+2=0\n不等式:   mode=inequality, eq=x^2-4<0\n三角方程: mode=trig,       eq=sin(x)=0.5\n```",
      "formulas": [
        {
          "tex": "a x^2 + b x + c = 0 \\implies x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}",
          "caption": "二次方程求根公式与判别式分叉"
        },
        {
          "tex": "P(x) - Q(x) \\equiv 0 \\iff \\deg(P-Q)=0 \\land c_0=0",
          "caption": "多项式恒等式判定条件"
        }
      ],
      "tips": [
        "二次方程在判别式为完全平方有理数时使用有理数 `BigInt` 精确分数输出，避免浮点误差。",
        "三角方程 `trig` 仅扫描基础周期 $[0, 2\\pi]$（4000 网格点），若要一般解需加上 $2k\\pi$。"
      ],
      "examples": [
        {
          "in": "x^2-3x+2=0",
          "param": "mode=equation",
          "out": "判别式 1\n实根：x₁ = 1，x₂ = 2（有理数精确）",
          "desc": "二次方程精确有理实根求解",
          "run": {
            "dir": "run",
            "params": {
              "mode": "equation"
            },
            "match": "exact"
          }
        },
        {
          "in": "x^2-4<0",
          "param": "mode=inequality",
          "out": "不等式 x^2-4<0\n解集：(-2, 2)\n边界：-2, 2",
          "desc": "一元二次不等式解集区间",
          "run": {
            "dir": "run",
            "params": {
              "mode": "inequality"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "方程求解",
        "不等式求解",
        "恒等式验证",
        "三角方程",
        "polynomial equation solver",
        "inequality interval"
      ]
    },
    "en": {
      "what": "Equation, Inequality & Identity Solver solves polynomial equations (exact rational/complex quadratics, numeric higher-degree roots), polynomial inequalities into intervals, polynomial identity verification, and trigonometric equations on $[0, 2\\pi]$.",
      "principle": "Subracts RHS from LHS after parenthesized polynomial expansion: degree 0 detects identity vs inconsistency; degree 1 returns exact rational `BigInt` ratio; degree 2 uses exact `BigInt` discriminant $b^2-4ac$ for rational roots or float approximations/complex conjugate pairs; degree $\\ge 3$ runs numeric polynomial root-finding under `bigSteps`. `inequality` partitions $\\mathbb{R}$ at sorted real roots; `trig` scans 4000 subintervals across $[0, 2\\pi]$.",
      "usage": "Set `mode` (`equation`, `inequality`, `equality`, `trig`) and pass the expression in `eq` (or main input).\n\n```text\nQuadratic:  mode=equation,   eq=x^2-3x+2=0\nInequality: mode=inequality, eq=x^2-4<0\nTrig root:  mode=trig,       eq=sin(x)=0.5\n```",
      "formulas": [
        {
          "tex": "a x^2 + b x + c = 0 \\implies x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}",
          "caption": "Quadratic formula and exact rational discriminant branch"
        },
        {
          "tex": "P(x) - Q(x) \\equiv 0 \\iff \\deg(P-Q)=0 \\land c_0=0",
          "caption": "Polynomial identity test"
        }
      ],
      "tips": [
        "Degree-1 and square-discriminant degree-2 roots are computed exactly using `BigInt` rationals without rounding.",
        "`trig` scans $[0, 2\\pi]$ at 4000 grid points; add $2k\\pi$ for full periodic solutions."
      ],
      "examples": [
        {
          "in": "x^2-3x+2=0",
          "param": "mode=equation",
          "out": "判别式 1\n实根：x₁ = 1，x₂ = 2（有理数精确）",
          "desc": "Exact rational roots of quadratic equation",
          "run": {
            "dir": "run",
            "params": {
              "mode": "equation"
            },
            "match": "exact"
          }
        },
        {
          "in": "x^2-4<0",
          "param": "mode=inequality",
          "out": "不等式 x^2-4<0\n解集：(-2, 2)\n边界：-2, 2",
          "desc": "Solve quadratic inequality into interval",
          "run": {
            "dir": "run",
            "params": {
              "mode": "inequality"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "equation solver",
        "polynomial inequality",
        "algebraic identity",
        "trig equation",
        "quadratic rational roots",
        "numeric root finder"
      ]
    }
  },
  "d2-boolean": {
    "zh": {
      "what": "布尔代数工具支持带括号表达式（`&`, `|`, `!`, `^`）的求值、真值表生成、最小项（$\\Sigma m$）与最大项（$\\Pi M$）枚举、对偶式变换、Karnaugh 卡诺图网格以及 Quine-McCluskey 逻辑化简。",
      "principle": "递归下降解析器识别单字母变量及 `&`/`|`/`!`/`^` 逻辑算符；枚举 $2^n$ 种变量赋值（受 `items`/`steps`/`chars` 预算限制，最多建议 $\\le 8$ 变量）；`karnaugh` 按 Gray 码 $g(x)=x \\oplus \\lfloor x/2 \\rfloor$ 排列行列索引；`simplify` 调用 Quine-McCluskey 算法合并相邻最小项得到最简与或式（SOP）。",
      "usage": "选择 `mode`：`truth`、`minterms`、`maxterms`、`dual`、`karnaugh`、`simplify` 或 `eval`；在 `expr` 输入布尔表达式，`eval` 时在 `assign` 填入如 `A=1,B=0,C=0`。\n\n```text\n表达式:   A&B|!C\n卡诺图:   mode=karnaugh, expr=A&B|!C\n单点求值: mode=eval, expr=A&B|!C, assign=A=1,B=0,C=0\n```",
      "formulas": [
        {
          "tex": "f^D(x_1, \\dots, x_n) = \\overline{f(\\overline{x_1}, \\dots, \\overline{x_n})}",
          "caption": "布尔对偶原理（互换与/或与常量 0/1）"
        },
        {
          "tex": "g(k) = k \\oplus \\lfloor k / 2 \\rfloor",
          "caption": "Karnaugh 卡诺图使用的反射格雷码"
        }
      ],
      "tips": [
        "变量识别为单个英文字母（大小写不敏感归一为大写），多变量真值表行数呈 $2^n$ 增长。",
        "Quine-McCluskey 化简适合 $\\le 8$ 变量的 CTF 逻辑门逆向或开关函数化简。"
      ],
      "examples": [
        {
          "in": "A&B|!C",
          "param": "mode=minterms",
          "out": "变量：A, B, C\n最小项（Σm）：0, 2, 4, 6, 7",
          "desc": "求布尔表达式的最小项集合",
          "run": {
            "dir": "run",
            "params": {
              "mode": "minterms"
            },
            "match": "exact"
          }
        },
        {
          "in": "A&B|!C",
          "param": "mode=simplify",
          "out": "化简：!C | AB\n（最小项：0, 2, 4, 6, 7）",
          "desc": "Quine-McCluskey 布尔化简",
          "run": {
            "dir": "run",
            "params": {
              "mode": "simplify"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "布尔代数",
        "真值表",
        "卡诺图",
        "Quine-McCluskey 化简",
        "最小项最大项",
        "Boolean simplifier"
      ]
    },
    "en": {
      "what": "Boolean Algebra Suite evaluates expressions using `&`, `|`, `!`, `^`, generates truth tables, enumerates minterms ($\\Sigma m$) and maxterms ($\\Pi M$), computes duals, renders Gray-coded Karnaugh maps, and minimizes SOP via Quine-McCluskey.",
      "principle": "Parses single-letter uppercase variables and standard bitwise/logical operators. Enumerates $2^n$ assignments under `items`/`steps`/`chars` budgets; `karnaugh` orders axes via Gray code $g(k)=k \\oplus \\lfloor k/2 \\rfloor$; `dual` swaps `&`/`|` and `0`/`1`; `simplify` executes Quine-McCluskey prime-implicant minimization.",
      "usage": "Choose `mode` (`truth`, `minterms`, `maxterms`, `dual`, `karnaugh`, `simplify`, `eval`), enter `expr`, and for `eval` provide `assign` (e.g. `A=1,B=0,C=0`).\n\n```text\nMinterms: mode=minterms, expr=A&B|!C\nSimplify: mode=simplify, expr=A&B|!C\nEvaluate: mode=eval,     expr=A&B|!C, assign=A=1,B=0,C=0\n```",
      "formulas": [
        {
          "tex": "f^D(x_1, \\dots, x_n) = \\overline{f(\\overline{x_1}, \\dots, \\overline{x_n})}",
          "caption": "Boolean duality principle (swap AND/OR and 0/1)"
        },
        {
          "tex": "g(k) = k \\oplus \\lfloor k / 2 \\rfloor",
          "caption": "Reflected Gray code indexing for Karnaugh maps"
        }
      ],
      "tips": [
        "Variables are normalized single letters `A..Z`; keep $n \\le 8$ for fast truth-table and Quine-McCluskey execution.",
        "`dual` syntactically swaps `&` with `|` and `0` with `1` in the expression string."
      ],
      "examples": [
        {
          "in": "A&B|!C",
          "param": "mode=minterms",
          "out": "变量：A, B, C\n最小项（Σm）：0, 2, 4, 6, 7",
          "desc": "Enumerate minterms of A&B|!C",
          "run": {
            "dir": "run",
            "params": {
              "mode": "minterms"
            },
            "match": "exact"
          }
        },
        {
          "in": "A&B|!C",
          "param": "mode=simplify",
          "out": "化简：!C | AB\n（最小项：0, 2, 4, 6, 7）",
          "desc": "Quine-McCluskey minimization of A&B|!C",
          "run": {
            "dir": "run",
            "params": {
              "mode": "simplify"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Boolean algebra",
        "truth table",
        "Karnaugh map",
        "Quine-McCluskey",
        "minterms maxterms",
        "logic minimizer"
      ]
    }
  },
  "d2-expression": {
    "zh": {
      "what": "安全表达式计算器支持四则幂模运算（`+ - * / % ^`）、常用三角/双曲/对数/指数函数、特殊函数（`erf`、`erfc`、`dawson`、`gamma`、`fact`）、数学常数（$\\pi, e, \\phi, \\tau$）及自定义变量赋值求值。",
      "principle": "内置纯 JS 递归下降安全求值器 `evalExpr`（无 `eval`/`Function` 注入风险），按 `vars` 传入的 `name=value` 列表绑定变量，执行 IEEE-754 双精度浮点求值并保留至多 12 位有效数字，对 `NaN` 或无穷结果显式报错。",
      "usage": "在 `expr`（或主输入框）输入数学表达式，在 `vars` 以逗号或分号分隔填入变量赋值（默认 `x=1`）。\n\n```text\n算术:   expr=2+3*4^2\n含变量: expr=sin(x)+ln(y), vars=x=1.5,y=2.71828\n阶乘:   expr=gamma(5)+erf(1)\n```",
      "formulas": [
        {
          "tex": "\\varphi = \\frac{1 + \\sqrt{5}}{2}, \\qquad \\tau = 2\\pi",
          "caption": "内置常数黄金分割比与圆周倍数"
        }
      ],
      "tips": [
        "仅 `fact`、`gamma`、`erf` 等白名单函数受支持，不能包含任意 JavaScript 代码。",
        "乘幂使用 `^`（右结合），支持 Unicode 运算符 `−`、`×`、`÷` 自动规范化。"
      ],
      "examples": [
        {
          "in": "2+3*4^2",
          "param": "vars=x=1",
          "out": "2+3*4^2 = 50",
          "desc": "算术与乘方优先级计算",
          "run": {
            "dir": "run",
            "params": {
              "vars": "x=1"
            },
            "match": "exact"
          }
        },
        {
          "in": "sqrt(x^2+y^2)",
          "param": "vars=x=3,y=4",
          "out": "sqrt(x^2+y^2) = 5",
          "desc": "多变量数学表达式求值",
          "run": {
            "dir": "run",
            "params": {
              "vars": "x=3,y=4"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "表达式计算器",
        "科学计算器",
        "安全公式求值",
        "expression evaluator",
        "math parser",
        "variable calculator"
      ]
    },
    "en": {
      "what": "Safe Expression Evaluator computes mathematical formulas with `+ - * / % ^`, trigonometric/hyperbolic/log/exp functions, special functions (`erf`, `erfc`, `dawson`, `gamma`, `fact`), constants (`pi`, `e`, `phi`, `tau`), and user-defined variables.",
      "principle": "Runs a sandboxed recursive-descent parser `evalExpr` (without `eval` or `Function`) binding numeric assignments from `vars` and computing IEEE-754 double results formatted to 12 significant digits, raising an error on `NaN` or infinity.",
      "usage": "Enter the formula in `expr` (or main input) and comma/semicolon-separated `name=value` bindings in `vars`.\n\n```text\nArithmetic: expr=2+3*4^2\nVariables:  expr=sqrt(x^2+y^2), vars=x=3,y=4\nSpecial fn: expr=gamma(5)+erf(1)\n```",
      "formulas": [
        {
          "tex": "\\varphi = \\frac{1 + \\sqrt{5}}{2}, \\qquad \\tau = 2\\pi",
          "caption": "Built-in golden ratio and tau constants"
        }
      ],
      "tips": [
        "Only whitelisted math functions and numeric bindings are evaluated; non-numeric or undefined symbols are rejected.",
        "Exponentiation uses `^`; Unicode `−`, `×`, `÷` operators are accepted as aliases."
      ],
      "examples": [
        {
          "in": "2+3*4^2",
          "param": "vars=x=1",
          "out": "2+3*4^2 = 50",
          "desc": "Evaluate arithmetic with exponent precedence",
          "run": {
            "dir": "run",
            "params": {
              "vars": "x=1"
            },
            "match": "exact"
          }
        },
        {
          "in": "sqrt(x^2+y^2)",
          "param": "vars=x=3,y=4",
          "out": "sqrt(x^2+y^2) = 5",
          "desc": "Evaluate multi-variable expression",
          "run": {
            "dir": "run",
            "params": {
              "vars": "x=3,y=4"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "expression evaluator",
        "scientific calculator",
        "safe formula parser",
        "math expression solver",
        "variable evaluator",
        "symbolic constant calculator"
      ]
    }
  },
  "d2-integral": {
    "zh": {
      "what": "数值积分与原函数工具使用复合 Simpson 法则计算一元定积分（1000 段）、矩形区域二重积分（$80\\times 80$ 网格）及长方体区域三重积分（$30\\times 30\\times 30$ 网格），并可对一元多项式输出精确符号原函数。",
      "principle": "`single`、`double`、`triple` 分别在 1D/2D/3D 张量积网格上应用 $1-4-2-\\dots-4-1$ 复合辛普森权（误差 $O(h^4)$），通过 `budgetSteps` 限制表达式总求值次数；`primitive` 调用 `parsePolyExpr` 与 `polyInteg` 对多项式各项 $c_k x^k$ 给出精确有理系数原函数 $\\frac{c_k}{k+1}x^{k+1} + C$。",
      "usage": "选择 `mode`：`single`、`double`、`triple` 或 `primitive`，输入被积函数 `expr`（分别使用 `x`、`x,y`、`x,y,z`）及各维上下限 `a,b,c,d,e,f`。\n\n```text\n一元积分: mode=single,    expr=x^2, a=0, b=1\n二重积分: mode=double,    expr=x*y, a=0, b=1, c=0, d=1\n原函数:   mode=primitive, expr=3x^2+2x+1\n```",
      "formulas": [
        {
          "tex": "\\int_a^b f(x)\\,dx \\approx \\frac{h}{3}\\Bigl(f(x_0)+4f(x_1)+2f(x_2)+\\dots+f(x_n)\\Bigr), \\quad h=\\frac{b-a}{n}",
          "caption": "复合 Simpson 数值积分公式"
        },
        {
          "tex": "\\int \\sum_{k=0}^m c_k x^k \\, dx = \\sum_{k=0}^m \\frac{c_k}{k+1} x^{k+1} + C",
          "caption": "一元多项式精确不定积分"
        }
      ],
      "tips": [
        "对含奇点或剧烈震荡函数的区间，固定网格数（1000/80/30）可能产生较大离散误差或触发 `NaN`。",
        "仅 `primitive` 返回符号表达式（且仅限关于 $x$ 的多项式），其余模式返回 10 位有效数字数值近似。"
      ],
      "examples": [
        {
          "in": "x^2",
          "param": "mode=single a=0 b=1",
          "out": "∫[0,1] x^2 dx ≈ 0.3333333333",
          "desc": "计算 x^2 在 [0,1] 的一元 Simpson 定积分",
          "run": {
            "dir": "run",
            "params": {
              "mode": "single",
              "a": "0",
              "b": "1"
            },
            "match": "exact"
          }
        },
        {
          "in": "3x^2+2x+1",
          "param": "mode=primitive",
          "out": "原函数：x^3 + x^2 + x + C",
          "desc": "求多项式精确原函数",
          "run": {
            "dir": "run",
            "params": {
              "mode": "primitive"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "数值积分",
        "Simpson 积分",
        "多重积分",
        "原函数计算",
        "definite integral",
        "Simpson rule"
      ]
    },
    "en": {
      "what": "Numerical Integration & Antiderivative computes 1D definite integrals (1000-segment Simpson), 2D box double integrals ($80\\times 80$), and 3D box triple integrals ($30\\times 30\\times 30$), plus exact rational antiderivatives for univariate polynomials.",
      "principle": "Applies composite Simpson weights $(1,4,2,\\dots,4,1)$ on 1D ($n=1000$), 2D ($80\\times 80$), and 3D ($30\\times 30\\times 30$) tensor grids with $O(h^4)$ convergence for smooth integrands; `primitive` parses polynomial terms and integrates each monomial exactly via `polyInteg`.",
      "usage": "Set `mode` (`single`, `double`, `triple`, `primitive`), integrand `expr` (`x`, `x,y`, `x,y,z`), and bounds `a..f`.\n\n```text\n1D integral:    mode=single,    expr=x^2, a=0, b=1\n2D integral:    mode=double,    expr=x*y, a=0, b=1, c=0, d=1\nAntiderivative: mode=primitive, expr=3x^2+2x+1\n```",
      "formulas": [
        {
          "tex": "\\int_a^b f(x)\\,dx \\approx \\frac{h}{3}\\Bigl(f(x_0)+4f(x_1)+2f(x_2)+\\dots+f(x_n)\\Bigr), \\quad h=\\frac{b-a}{n}",
          "caption": "Composite Simpson quadrature rule"
        },
        {
          "tex": "\\int \\sum_{k=0}^m c_k x^k \\, dx = \\sum_{k=0}^m \\frac{c_k}{k+1} x^{k+1} + C",
          "caption": "Exact polynomial antiderivative"
        }
      ],
      "tips": [
        "Avoid endpoint singularities inside `[a, b]` because Simpson evaluates boundary nodes directly.",
        "`primitive` requires a polynomial in `x` and outputs exact rational coefficients."
      ],
      "examples": [
        {
          "in": "x^2",
          "param": "mode=single a=0 b=1",
          "out": "∫[0,1] x^2 dx ≈ 0.3333333333",
          "desc": "1D Simpson integral of x^2 over [0,1]",
          "run": {
            "dir": "run",
            "params": {
              "mode": "single",
              "a": "0",
              "b": "1"
            },
            "match": "exact"
          }
        },
        {
          "in": "3x^2+2x+1",
          "param": "mode=primitive",
          "out": "原函数：x^3 + x^2 + x + C",
          "desc": "Exact polynomial antiderivative",
          "run": {
            "dir": "run",
            "params": {
              "mode": "primitive"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "numerical integration",
        "Simpson quadrature",
        "double triple integral",
        "polynomial primitive",
        "antiderivative",
        "definite integral"
      ]
    }
  },
  "d2-function": {
    "zh": {
      "what": "函数综合分析器对单变量函数 $f(x)$ 执行 24 种数值分析，涵盖求值、函数表、零点/原像、1~3 阶中心差分导数、黄金分割极值、单调区间、奇偶性、极限、渐近线、切线、两曲线交点、平均值、反函数表、定义域扫描与周期检测。",
      "principle": "基于 `evalF` 求值：$1\\sim 3$ 阶导数采用步长 $h=10^{-4}$ 的中心差分；零点与交点在 $[a,b]$ 上扫描 4000 网格变号并二分精化；极值使用黄金分割搜索（`goldenExtremum`）；极限与渐近线用 $\\pm 10^7$ 与 $x_0 \\pm 10^{-6}$ 近似；周期搜索遍历 $2\\pi/k, \\pi/k$ 与 $k/200$ 候选并在 4 个测试点校核 $|f(x+T)-f(x)| < 10^{-4}$。",
      "usage": "选择 `mode`（共 24 项），输入表达式 `expr`（默认变量 `x`），按需配置点 `x`、区间 `[a,b]`、目标值 `y`、步长 `step`、第二函数 `expr2` 或极限点 `at`。\n\n```text\n求值: mode=eval,       expr=x^2-4, x=3\n导数: mode=derivative, expr=x^2-4, x=3\n零点: mode=roots,      expr=x^2-4, a=-10, b=10\n```",
      "formulas": [
        {
          "tex": "f'(x) \\approx \\frac{f(x+h)-f(x-h)}{2h}, \\qquad f''(x) \\approx \\frac{f(x+h)-2f(x)+f(x-h)}{h^2}",
          "caption": "步长 h=10^-4 的中心差分一二阶导数"
        },
        {
          "tex": "\\bar{f}_{[a,b]} = \\frac{1}{b-a}\\int_a^b f(x)\\,dx",
          "caption": "区间积分平均值公式"
        }
      ],
      "tips": [
        "所有微积分性质（定义域、极限、单调性、周期、渐近线）均基于有限采样数值启发式，不构成严格符号证明。",
        "使用 `roots` 或 `extremum` 时合理缩小 `[a,b]` 可提升采样分辨率，减少漏根。"
      ],
      "examples": [
        {
          "in": "x^2-4",
          "param": "mode=derivative x=3",
          "out": "1 阶导数在 x=3 处 ≈ 6",
          "desc": "计算 x^2-4 在 x=3 处的一阶数值导数",
          "run": {
            "dir": "run",
            "params": {
              "mode": "derivative",
              "x": "3"
            },
            "match": "exact"
          }
        },
        {
          "in": "x^2-4",
          "param": "mode=roots a=-10 b=10",
          "out": "f(x) = 0 的数值解（[-10,10]）：\n-2\n2",
          "desc": "扫描 [-10,10] 内的方程数值零点",
          "run": {
            "dir": "run",
            "params": {
              "mode": "roots",
              "a": "-10",
              "b": "10"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "函数分析",
        "数值求导",
        "函数零点",
        "极值与单调性",
        "切线方程",
        "function analyzer"
      ]
    },
    "en": {
      "what": "Univariate Function Analyzer provides 24 numeric modes for $f(x)$: evaluation, tables, roots/preimages, 1st-3rd central-difference derivatives, golden-section extrema, monotonicity, parity, limits, asymptotes, tangents, curve intersections, mean value, inverse table, domain scan, and period search.",
      "principle": "Evaluates $f(x)$ via `evalF`: derivatives use central finite differences with $h=10^{-4}$; roots/intersections scan 4000 segments on $[a,b]$; extrema run `goldenExtremum`; limits/asymptotes sample $x_0 \\pm 10^{-6}$ and $\\pm 10^7$; periodicity tests candidate shifts against 4 probe points within tolerance $10^{-4}$.",
      "usage": "Pick `mode`, provide `expr` (in `x`), and configure `x`, `[a, b]`, `y`, `step`, `expr2`, or `at` as needed.\n\n```text\nDerivative: mode=derivative, expr=x^2-4, x=3\nRoots:      mode=roots,      expr=x^2-4, a=-10, b=10\nTangent:    mode=tangent,    expr=x^2-4, x=3\n```",
      "formulas": [
        {
          "tex": "f'(x) \\approx \\frac{f(x+h)-f(x-h)}{2h}, \\qquad f''(x) \\approx \\frac{f(x+h)-2f(x)+f(x-h)}{h^2}",
          "caption": "Central finite-difference approximations (h = 10^-4)"
        },
        {
          "tex": "\\bar{f}_{[a,b]} = \\frac{1}{b-a}\\int_a^b f(x)\\,dx",
          "caption": "Interval average value via Simpson quadrature"
        }
      ],
      "tips": [
        "Domain, monotonicity, limit, and period detectors are numerical heuristics over sampled grids rather than symbolic proofs.",
        "Narrowing `[a, b]` improves root and extremum localization on oscillating functions."
      ],
      "examples": [
        {
          "in": "x^2-4",
          "param": "mode=derivative x=3",
          "out": "1 阶导数在 x=3 处 ≈ 6",
          "desc": "1st numeric derivative of x^2-4 at x=3",
          "run": {
            "dir": "run",
            "params": {
              "mode": "derivative",
              "x": "3"
            },
            "match": "exact"
          }
        },
        {
          "in": "x^2-4",
          "param": "mode=roots a=-10 b=10",
          "out": "f(x) = 0 的数值解（[-10,10]）：\n-2\n2",
          "desc": "Numeric roots of x^2-4 on [-10,10]",
          "run": {
            "dir": "run",
            "params": {
              "mode": "roots",
              "a": "-10",
              "b": "10"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "function analyzer",
        "numerical derivative",
        "root finder",
        "extrema monotonicity",
        "tangent line",
        "asymptote limit"
      ]
    }
  },
  "d2-interpolation": {
    "zh": {
      "what": "多项式插值工具对给定的平面离散点列 $(x_i, y_i)$（$x_i$ 互异）使用 Lagrange 插值、Newton 均差商法、Neville 递推求值或展开构造幂基插值多项式 $P(x)$ 并在目标点 $x$ 求值。",
      "principle": "校验点数 $\\ge 2$ 且 $x_i$ 无重复后（$O(n^3)$ 受 `bigSteps` 预算保护）：`lagrange` 直接累加基多项式 $\\ell_i(x)$；`neville` 执行阶梯递推求单点值；`newton` 构造差商表并按嵌套乘法求值；`poly` 累加各拉格朗日基展开的浮点多项式系数。",
      "usage": "选择 `mode`：`lagrange`、`newton`、`neville` 或 `poly`，在 `points` 输入分号分隔点列 `x,y;x,y`，并在 `x` 输入求值点。\n\n```text\n拉格朗日求值: mode=lagrange, points=0,1;1,2;2,5, x=3\n牛顿差商:     mode=newton,   points=0,1;1,2;2,5, x=3\n展开多项式:   mode=poly,     points=0,1;1,2;2,5, x=3\n```",
      "formulas": [
        {
          "tex": "P(x) = \\sum_{i=0}^{n-1} y_i \\prod_{j \\ne i} \\frac{x - x_j}{x_i - x_j}",
          "caption": "Lagrange 插值多项式公式"
        },
        {
          "tex": "P_{i,j}(x) = \\frac{(x - x_i) P_{i+1,j}(x) - (x - x_j) P_{i,j-1}(x)}{x_j - x_i}",
          "caption": "Neville 递推关系"
        }
      ],
      "tips": [
        "Shamir 秘密分享求值通常工作在有限域 $\\mathbb{F}_p$ 上，而本工具在实数域浮点下运算；大模数整数插值请用模算数工具。",
        "高次（如 $n > 20$）等距节点在实数域会出现 Runge 振荡及浮点病态。"
      ],
      "examples": [
        {
          "in": "0,1;1,2;2,5",
          "param": "mode=lagrange x=3",
          "out": "L(3) = 10",
          "desc": "过三点 (0,1),(1,2),(2,5) 的 Lagrange 插值在 x=3 的值",
          "run": {
            "dir": "run",
            "params": {
              "mode": "lagrange",
              "x": "3"
            },
            "match": "exact"
          }
        },
        {
          "in": "0,1;1,2;2,5",
          "param": "mode=poly x=3",
          "out": "插值多项式：x^2 + 1\nP(3) = 10",
          "desc": "展开插值多项式并求 P(3)",
          "run": {
            "dir": "run",
            "params": {
              "mode": "poly",
              "x": "3"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "多项式插值",
        "拉格朗日插值",
        "牛顿插值",
        "Neville 插值",
        "Lagrange interpolation",
        "Newton divided differences"
      ]
    },
    "en": {
      "what": "Polynomial Interpolation constructs or evaluates the unique degree-$\\le n-1$ interpolant through distinct-abscissa points $(x_i, y_i)$ using Lagrange basis evaluation, Newton divided differences, Neville's recursion, or explicit power-basis expansion.",
      "principle": "Requires $\\ge 2$ points with unique $x_i$ ($O(n^3)$ complexity bounded by `bigSteps`): `lagrange` evaluates $\\sum y_i \\ell_i(x)$; `neville` builds recursive linear interpolants; `newton` computes divided differences and Horner evaluation; `poly` accumulates floating-point polynomial coefficients.",
      "usage": "Set `mode` (`lagrange`, `newton`, `neville`, `poly`), pass `points` as `x,y;x,y`, and set evaluation point `x`.\n\n```text\nLagrange: mode=lagrange, points=0,1;1,2;2,5, x=3\nNewton:   mode=newton,   points=0,1;1,2;2,5, x=3\nExpanded: mode=poly,     points=0,1;1,2;2,5, x=3\n```",
      "formulas": [
        {
          "tex": "P(x) = \\sum_{i=0}^{n-1} y_i \\prod_{j \\ne i} \\frac{x - x_j}{x_i - x_j}",
          "caption": "Lagrange interpolating polynomial"
        },
        {
          "tex": "P_{i,j}(x) = \\frac{(x - x_i) P_{i+1,j}(x) - (x - x_j) P_{i,j-1}(x)}{x_j - x_i}",
          "caption": "Neville recursive evaluation"
        }
      ],
      "tips": [
        "This tool interpolates over floating-point reals rather than finite fields $\\mathbb{F}_p$ used in Shamir Secret Sharing.",
        "High-degree equispaced interpolation can suffer from Runge oscillation and double-precision conditioning loss."
      ],
      "examples": [
        {
          "in": "0,1;1,2;2,5",
          "param": "mode=lagrange x=3",
          "out": "L(3) = 10",
          "desc": "Lagrange evaluation at x=3 through 3 points",
          "run": {
            "dir": "run",
            "params": {
              "mode": "lagrange",
              "x": "3"
            },
            "match": "exact"
          }
        },
        {
          "in": "0,1;1,2;2,5",
          "param": "mode=poly x=3",
          "out": "插值多项式：x^2 + 1\nP(3) = 10",
          "desc": "Expanded interpolating polynomial and P(3)",
          "run": {
            "dir": "run",
            "params": {
              "mode": "poly",
              "x": "3"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "polynomial interpolation",
        "Lagrange interpolation",
        "Newton divided difference",
        "Neville algorithm",
        "curve fitting polynomial",
        "interpolant coefficients"
      ]
    }
  },
  "d2-line": {
    "zh": {
      "what": "解析几何直线工具支持根据两点求斜率（方向系数）、斜截式/一般式方程、$x/y$ 轴截距、过定点垂线、两直线交点以及曲线 $f(x)$ 在指定横坐标处的切线方程。",
      "principle": "基于浮点坐标运算：`slope`/`coefficient` 计算 $(y_2-y_1)/(x_2-x_1)$ 并特判垂直线 $x_1=x_2$；`perpendicular` 取负倒数斜率 $-1/m$；`intersection` 联立两直线斜截式（或特判垂直线）求交点 $(x_i, y_i)$；`tangent` 对曲线表达式以 $h=10^{-5}$ 中心差分估算切线斜率。",
      "usage": "选择 `mode`：`slope`、`coefficient`、`equation`、`intercepts`、`abscissa`、`ordinate`、`perpendicular`、`intersection` 或 `tangent`，按模式填写坐标 `x1,y1,x2,y2`、垂线定点 `px,py`、第二线 `x3..y4` 或曲线 `expr,x`。\n\n```text\n两点方程: mode=equation,      x1=-1, y1=-1, x2=1, y2=1\n垂线方程: mode=perpendicular, x1=0, y1=0, x2=2, y2=2, px=1, py=0\n曲线切线: mode=tangent,       expr=x^2, x=1\n```",
      "formulas": [
        {
          "tex": "m = \\frac{y_2 - y_1}{x_2 - x_1}, \\qquad m_{\\perp} = -\\frac{1}{m}",
          "caption": "直线斜率与正交垂线斜率关系"
        },
        {
          "tex": "y - f(x_0) = f'(x_0)(x - x_0)",
          "caption": "曲线在切点处的切线点斜式方程"
        }
      ],
      "tips": [
        "`intersection` 中若第一条直线垂直（$x_1 = x_2$）请将垂直线放到第二线（`x3,x4`），否则会因 $m_1 = \\infty$ 得不到有限交点。",
        "斜率为 0 的水平线调用 `perpendicular` 时自动退化为垂直线 $x = p_x$。"
      ],
      "examples": [
        {
          "in": "",
          "param": "mode=equation x1=-1 y1=-1 x2=1 y2=1",
          "out": "直线方程：y = 1x + 0\n标准式：1x - y + 0 = 0",
          "desc": "求过 (-1,-1) 与 (1,1) 的直线方程",
          "run": {
            "dir": "run",
            "params": {
              "mode": "equation",
              "x1": "-1",
              "y1": "-1",
              "x2": "1",
              "y2": "1"
            },
            "match": "exact"
          }
        },
        {
          "in": "",
          "param": "mode=tangent expr=x^2 x=2",
          "out": "切点 (2, 4)，斜率 4\n切线：y = 4x - 4",
          "desc": "求 y=x^2 在 x=2 处的切线方程",
          "run": {
            "dir": "run",
            "params": {
              "mode": "tangent",
              "expr": "x^2",
              "x": "2"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "直线方程",
        "斜率与截距",
        "垂线与交点",
        "曲线切线",
        "line equation",
        "slope and tangent"
      ]
    },
    "en": {
      "what": "2D Line Geometry computes slope (direction coefficient), slope-intercept and standard line equations, x/y intercepts, perpendicular through a point, line-line intersection, and tangent lines to a curve $f(x)$.",
      "principle": "Computes slope $(y_2-y_1)/(x_2-x_1)$ with vertical-line handling for `x1=x2`. `perpendicular` uses negative reciprocal slope $-1/m$; `intersection` solves simultaneous linear equations; `tangent` estimates $f'(x_0)$ by central difference with $h=10^{-5}$.",
      "usage": "Choose `mode` (`slope`, `coefficient`, `equation`, `intercepts`, `abscissa`, `ordinate`, `perpendicular`, `intersection`, `tangent`) and fill `x1..y2`, `px,py`, `x3..y4`, or `expr,x`.\n\n```text\nLine eq:      mode=equation,      x1=-1, y1=-1, x2=1, y2=1\nPerpendicular:mode=perpendicular, x1=0, y1=0, x2=2, y2=2, px=1, py=0\nTangent:      mode=tangent,       expr=x^2, x=2\n```",
      "formulas": [
        {
          "tex": "m = \\frac{y_2 - y_1}{x_2 - x_1}, \\qquad m_{\\perp} = -\\frac{1}{m}",
          "caption": "Two-point slope and orthogonal slope relation"
        },
        {
          "tex": "y - f(x_0) = f'(x_0)(x - x_0)",
          "caption": "Point-slope tangent line at x_0"
        }
      ],
      "tips": [
        "If one of two intersecting lines is vertical, assign it to `(x3,y3)-(x4,y4)` so `m1` stays finite.",
        "`perpendicular` handles both horizontal (`m=0`) and vertical (`x1=x2`) base lines automatically."
      ],
      "examples": [
        {
          "in": "",
          "param": "mode=equation x1=-1 y1=-1 x2=1 y2=1",
          "out": "直线方程：y = 1x + 0\n标准式：1x - y + 0 = 0",
          "desc": "Equation of line through (-1,-1) and (1,1)",
          "run": {
            "dir": "run",
            "params": {
              "mode": "equation",
              "x1": "-1",
              "y1": "-1",
              "x2": "1",
              "y2": "1"
            },
            "match": "exact"
          }
        },
        {
          "in": "",
          "param": "mode=tangent expr=x^2 x=2",
          "out": "切点 (2, 4)，斜率 4\n切线：y = 4x - 4",
          "desc": "Tangent line to x^2 at x=2",
          "run": {
            "dir": "run",
            "params": {
              "mode": "tangent",
              "expr": "x^2",
              "x": "2"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "line equation",
        "two-point slope",
        "x y intercepts",
        "perpendicular line",
        "line intersection",
        "curve tangent"
      ]
    }
  },
  "d2-root": {
    "zh": {
      "what": "平方根、立方根与 $n$ 次根计算器对任意大小整数支持 `BigInt` 精确整根判定（突破 $2^{53}$ 浮点限制），对非完全幂整数给出高精度科学计数近似，并支持小数浮点开方与负数奇次实根。",
      "principle": "对纯整数字符串先计算位数并校核 `bigSteps` 预算，调用 `irootB(|n|, k)`（基于牛顿迭代的整数下取整 $k$ 次根）：若 $r^k = |n|$ 则输出完全精确整数根；否则截取前 15 位有效数字配合对数换算输出形如 `m.dddeE` 的无理根近似，避免大整数转 `Number` 溢出；`nth` 模式支持 $n \\in [1, 64]$。",
      "usage": "选择 `mode`：`sqrt`、`cbrt` 或 `nth`，在 `value` 输入被开方数；`nth` 模式下在 `n` 设置根指数（$1..64$）。\n\n```text\n大整数精确开方: mode=sqrt, value=1000000000000000000000000\n负整数奇次根:   mode=cbrt, value=-27\n任意次实根:     mode=nth,  value=625, n=4\n```",
      "formulas": [
        {
          "tex": "r_{t+1} = \\left\\lfloor \\frac{(k-1)r_t + \\lfloor N / r_t^{k-1} \\rfloor}{k} \\right\\rfloor",
          "caption": "BigInt 整数 k 次根牛顿迭代公式"
        }
      ],
      "tips": [
        "在 RSA 低指数广播/小 $e$（如 $e=3$ 且 $m^3 < N$）CTF 题中，可直接用 `cbrt` 对大整数密文精确开立方根恢复明文。",
        "负数取偶次实根（`k % 2 === 0`）将报错，奇次根则合法返回负实根。"
      ],
      "examples": [
        {
          "in": "1000000000000000000000000",
          "param": "mode=sqrt",
          "out": "√1000000000000000000000000 = 1000000000000",
          "desc": "超出 Number 安全整数范围的 10^24 精确 BigInt 开平方",
          "run": {
            "dir": "run",
            "params": {
              "mode": "sqrt"
            },
            "match": "exact"
          }
        },
        {
          "in": "-27",
          "param": "mode=cbrt",
          "out": "∛-27 = -3",
          "desc": "负整数精确立方根",
          "run": {
            "dir": "run",
            "params": {
              "mode": "cbrt"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "大整数开方",
        "平方根立方根",
        "n 次根",
        "BigInt iroot",
        "nth root calculator",
        "exact integer root"
      ]
    },
    "en": {
      "what": "Square, Cube & $n$-th Root Calculator computes exact `BigInt` integer roots beyond the $2^{53}$ double limit, high-magnitude scientific approximations for non-perfect integer powers, floating-point roots, and odd real roots of negatives.",
      "principle": "For integer inputs, checks `bigSteps` from digit count and runs Newton integer $k$-th root `irootB(|n|, k)`: returns exact `BigInt` when $r^k = |n|$; otherwise computes a base-10 log-mantissa approximation (`12` decimal places + exponent) without overflowing IEEE-754 `Number`. Supports $n \\in [1, 64]$ in `nth` mode.",
      "usage": "Select `mode` (`sqrt`, `cbrt`, or `nth`), enter radicand in `value`, and set index `n` ($1..64$) for `nth`.\n\n```text\nBigInt exact sqrt: mode=sqrt, value=1000000000000000000000000\nNegative cube:     mode=cbrt, value=-27\n4th root:          mode=nth,  value=625, n=4\n```",
      "formulas": [
        {
          "tex": "r_{t+1} = \\left\\lfloor \\frac{(k-1)r_t + \\lfloor N / r_t^{k-1} \\rfloor}{k} \\right\\rfloor",
          "caption": "Newton integer k-th root iteration in BigInt"
        }
      ],
      "tips": [
        "Ideal for small-exponent RSA attacks ($m^e < N$) because `BigInt` integer roots stay exact far beyond $2^{53}$.",
        "Even real roots of negative numbers raise an error, while odd roots return real negative values."
      ],
      "examples": [
        {
          "in": "1000000000000000000000000",
          "param": "mode=sqrt",
          "out": "√1000000000000000000000000 = 1000000000000",
          "desc": "Exact BigInt square root of 10^24",
          "run": {
            "dir": "run",
            "params": {
              "mode": "sqrt"
            },
            "match": "exact"
          }
        },
        {
          "in": "-27",
          "param": "mode=cbrt",
          "out": "∛-27 = -3",
          "desc": "Exact cube root of negative integer",
          "run": {
            "dir": "run",
            "params": {
              "mode": "cbrt"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "square root",
        "cube root",
        "nth root",
        "BigInt integer root",
        "RSA small exponent root",
        "radical calculator"
      ]
    }
  },
  "d2-angle": {
    "zh": {
      "what": "角度单位换算器在角度制（deg, $^{\\circ}$）、弧度制（rad）、百分度/梯度（grad/gon）与整圆转数（turn）四种常用平面角单位之间同步转换，统一输出 12 位有效数字。",
      "principle": "以角度制 $\\text{deg}$ 为中间基准进行线性比例换算：$1\\text{ turn} = 360^{\\circ} = 2\\pi\\text{ rad} = 400\\text{ grad}$（即 $1\\text{ grad} = 0.9^{\\circ}$），一次给出全部四种单位等价数值。",
      "usage": "在 `mode` 选择输入单位（`deg`、`rad`、`grad`、`turn`），在 `value` 输入数值。\n\n```text\n角度转全单位: mode=deg,  value=180\n弧度转全单位: mode=rad,  value=3.14159265359\n转数换算:     mode=turn, value=0.25\n```",
      "formulas": [
        {
          "tex": "360^{\\circ} = 2\\pi\\text{ rad} = 400\\text{ grad} = 1\\text{ turn}",
          "caption": "四种平面角测量单位换算恒等式"
        }
      ],
      "tips": [
        "百分度（gradian/gon）将直角定义为 $100\\text{ grad}$，全圆为 $400\\text{ grad}$，常见于测绘与欧洲计算器。",
        "输入无长度限制的实数均按 IEEE-754 双精度换算，保留 12 位有效数字。"
      ],
      "examples": [
        {
          "in": "180",
          "param": "mode=deg",
          "out": "180° = 3.14159265359 rad = 200 grad = 0.5 turn",
          "desc": "180 度换算为弧度、百分度与转数",
          "run": {
            "dir": "run",
            "params": {
              "mode": "deg"
            },
            "match": "exact"
          }
        },
        {
          "in": "0.25",
          "param": "mode=turn",
          "out": "90° = 1.570796326795 rad = 100 grad = 0.25 turn",
          "desc": "0.25 圈换算为 90 度等等价单位",
          "run": {
            "dir": "run",
            "params": {
              "mode": "turn"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "角度换算",
        "弧度制转角度",
        "百分度",
        "转数换算",
        "angle unit converter",
        "degrees radians gradians"
      ]
    },
    "en": {
      "what": "Angle Unit Converter transforms planar angles across degrees (`deg`), radians (`rad`), gradians (`grad`), and revolutions (`turn`), outputting all four equivalents to 12 significant digits.",
      "principle": "Normalizes the input value to degrees via $1\\text{ turn} = 360^{\\circ}$, $1\\text{ rad} = 180/\\pi^{\\circ}$, and $1\\text{ grad} = 0.9^{\\circ}$, then projects onto all four scales.",
      "usage": "Pick the input unit in `mode` (`deg`, `rad`, `grad`, `turn`) and provide the numeric value in `value`.\n\n```text\nFrom degrees: mode=deg,  value=180\nFrom turns:   mode=turn, value=0.25\n```",
      "formulas": [
        {
          "tex": "360^{\\circ} = 2\\pi\\text{ rad} = 400\\text{ grad} = 1\\text{ turn}",
          "caption": "Equivalence across degree, radian, gradian, and turn"
        }
      ],
      "tips": [
        "A right angle equals $90^{\\circ} = \\pi/2\\text{ rad} = 100\\text{ grad} = 0.25\\text{ turn}$.",
        "All conversions run in IEEE-754 double precision and format to 12 significant digits."
      ],
      "examples": [
        {
          "in": "180",
          "param": "mode=deg",
          "out": "180° = 3.14159265359 rad = 200 grad = 0.5 turn",
          "desc": "Convert 180 degrees to rad, grad, and turn",
          "run": {
            "dir": "run",
            "params": {
              "mode": "deg"
            },
            "match": "exact"
          }
        },
        {
          "in": "0.25",
          "param": "mode=turn",
          "out": "90° = 1.570796326795 rad = 100 grad = 0.25 turn",
          "desc": "Convert 0.25 turn to 90 degrees and equivalents",
          "run": {
            "dir": "run",
            "params": {
              "mode": "turn"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "angle converter",
        "degree to radian",
        "gradian gon",
        "turn revolution",
        "angular units",
        "rad deg grad"
      ]
    }
  },
  "d2-triangle": {
    "zh": {
      "what": "三角形全要素求解器支持已知三边（`sss`）、两边及其夹角（`sas`）、两角及夹边（`asa`）或直角三角形任意两边（`right`），统一求解三边 $a,b,c$、三角 $A,B,C$（度）、海伦面积、周长与外接圆半径 $R$。",
      "principle": "使用余弦定理与正弦定理联立解算未知边角（并校验三角不等式与角度范围）：`sss` 由三边用余弦定理求角；`sas` 中 `a,b,c` 分别代表两边 $a,b$ 及夹角 $C^{\\circ}$；`asa` 中 `a,b,c` 代表角 $A^{\\circ}, B^{\\circ}$ 与夹边 $c$；`right` 自动识别两条直角边或一斜边一 leg；最后用 Heron 公式求面积及 $R = abc/(4S)$。",
      "usage": "选择 `mode`：`sss`、`sas`、`asa` 或 `right`，在 `vals` 中输入键值串（如 `a=3,b=4,c=5`）。注意在 `sas` 中 `c` 表示角 $C$，在 `asa` 中 `a,b` 表示角 $A,B$（均为角度制）。\n\n```text\n三边 SSS:   mode=sss,   vals=a=3,b=4,c=5\n边角边 SAS: mode=sas,   vals=a=3,b=4,c=90\n角边角 ASA: mode=asa,   vals=a=45,b=45,c=10\n直角三角:   mode=right, vals=a=5,c=13\n```",
      "formulas": [
        {
          "tex": "c^2 = a^2 + b^2 - 2ab\\cos C, \\qquad S = \\sqrt{s(s-a)(s-b)(s-c)}, \\quad s=\\frac{a+b+c}{2}",
          "caption": "余弦定理与 Heron 海伦面积公式"
        },
        {
          "tex": "R = \\frac{abc}{4S} = \\frac{a}{2\\sin A}",
          "caption": "三角形外接圆半径公式"
        }
      ],
      "tips": [
        "参数键名固定使用小写 `a,b,c`：`sas` 里 `c` 是夹角 $C$（度），`asa` 里 `a,b` 是两底角 $A,B$（度），`right` 里 `c` 为斜边。",
        "SSA（两边一对角）存在双解歧义，当前提供确定唯一解的四种经典条件。"
      ],
      "examples": [
        {
          "in": "a=3,b=4,c=5",
          "param": "mode=sss",
          "out": "边：a=3，b=4，c=5\n角：A=36.86989765°，B=53.13010235°，C=90°\n面积=6，周长=12\n外接圆 R=2.5",
          "desc": "3-4-5 直角三角形全要素与外接圆半径",
          "run": {
            "dir": "run",
            "params": {
              "mode": "sss"
            },
            "match": "exact"
          }
        },
        {
          "in": "a=5,c=13",
          "param": "mode=right",
          "out": "边：a=5，b=12，c=13\n角：A=22.61986495°，B=67.38013505°，C=90°\n面积=30，周长=30\n外接圆 R=6.5",
          "desc": "已知一直角边和斜边求解直角三角形",
          "run": {
            "dir": "run",
            "params": {
              "mode": "right"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "三角形求解",
        "余弦定理",
        "海伦公式",
        "外接圆半径",
        "triangle solver",
        "SSS SAS ASA solver"
      ]
    },
    "en": {
      "what": "Triangle Solver computes all three sides $a,b,c$, angles $A,B,C$ (in degrees), area, perimeter, and circumradius $R$ from SSS, SAS, ASA, or right-triangle specifications.",
      "principle": "Applies the Laws of Cosines and Sines after validating triangle inequality and angle sums: `sss` uses `(a,b,c)` as sides; `sas` uses `a,b` as sides and `c` as included angle $C^\\circ$; `asa` uses `a,b` as angles $A^\\circ, B^\\circ$ and `c` as included side $c$; `right` accepts any two of legs `a,b` and hypotenuse `c`. Area comes from Heron's formula and $R=abc/(4S)$.",
      "usage": "Choose `mode` (`sss`, `sas`, `asa`, `right`) and supply key-value pairs in `vals` (always keys `a,b,c`).\n\n```text\nSSS:   mode=sss,   vals=a=3,b=4,c=5\nSAS:   mode=sas,   vals=a=3,b=4,c=90\nASA:   mode=asa,   vals=a=45,b=45,c=10\nRight: mode=right, vals=a=5,c=13\n```",
      "formulas": [
        {
          "tex": "c^2 = a^2 + b^2 - 2ab\\cos C, \\qquad S = \\sqrt{s(s-a)(s-b)(s-c)}, \\quad s=\\frac{a+b+c}{2}",
          "caption": "Law of Cosines and Heron's area formula"
        },
        {
          "tex": "R = \\frac{abc}{4S} = \\frac{a}{2\\sin A}",
          "caption": "Circumradius relation"
        }
      ],
      "tips": [
        "Remember the key overloading: `c` is angle $C^\\circ$ in `sas`, while `a,b` are angles $A^\\circ, B^\\circ$ in `asa`.",
        "Ambiguous SSA is omitted in favor of the four uniquely determined configurations."
      ],
      "examples": [
        {
          "in": "a=3,b=4,c=5",
          "param": "mode=sss",
          "out": "边：a=3，b=4，c=5\n角：A=36.86989765°，B=53.13010235°，C=90°\n面积=6，周长=12\n外接圆 R=2.5",
          "desc": "Solve 3-4-5 triangle sides, angles, area, and circumradius",
          "run": {
            "dir": "run",
            "params": {
              "mode": "sss"
            },
            "match": "exact"
          }
        },
        {
          "in": "a=5,c=13",
          "param": "mode=right",
          "out": "边：a=5，b=12，c=13\n角：A=22.61986495°，B=67.38013505°，C=90°\n面积=30，周长=30\n外接圆 R=6.5",
          "desc": "Solve right triangle from leg a=5 and hypotenuse c=13",
          "run": {
            "dir": "run",
            "params": {
              "mode": "right"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "triangle solver",
        "law of cosines",
        "Heron formula",
        "circumradius",
        "SSS SAS ASA",
        "right triangle calculator"
      ]
    }
  },
  "d2-pick": {
    "zh": {
      "what": "Pick 定理（皮克定理）计算器针对顶点全部落在整数格点上的简单多边形，使用 `BigInt` 精确计算多边形鞋带面积 $A$、边界格点数 $B$ 以及内部格点数 $I = A - B/2 + 1$。",
      "principle": "按分号或换行解析整数坐标序列 $(x_k, y_k)$，先累计有向鞋带面积两倍值 $2A = |\\sum (x_i y_{i+1} - x_{i+1} y_i)|$，同时利用 `gcdB(|x_{i+1}-x_i|, |y_{i+1}-y_i|)` 逐边累加边界整数格点 $B$，再由 Pick 恒等式 $I = A - B/2 + 1$ 反解内部格点数；全程采用 `BigInt` 精确计算并校验面积非零/无自交偶数性。",
      "usage": "在 `points`（或主输入框）按顺序输入至少 3 个整数顶点 `x,y`，用分号或换行分隔。\n\n```text\n正方形: 0,0;0,2;2,2;2,0\n三角形: (0,0);(4,0);(0,3)\n```",
      "formulas": [
        {
          "tex": "A = I + \\frac{B}{2} - 1, \\qquad B = \\sum_{i=1}^{n} \\gcd(|x_{i+1}-x_i|, |y_{i+1}-y_i|)",
          "caption": "Pick 定理与边界格点 GCD 计数公式"
        }
      ],
      "tips": [
        "顶点坐标必须为整数，且需按顺时针或逆时针边界顺序排列（不可自交），否则将报错或得出无效内部点数。",
        "内部使用 `BigInt` 鞋带与 GCD，大坐标多边形（如数万格宽）也不会产生浮点误差。"
      ],
      "examples": [
        {
          "in": "0,0;0,2;2,2;2,0",
          "param": "",
          "out": "面积 A = 4\n边界格点 B = 8\n内部格点 I = 1\n校验 A = I + B/2 − 1 = 4",
          "desc": "计算 2x2 格点正方形的面积、边界点与内部点",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "0,0;4,0;0,3",
          "param": "",
          "out": "面积 A = 6\n边界格点 B = 8\n内部格点 I = 3\n校验 A = I + B/2 − 1 = 6",
          "desc": "计算 3-4-5 格点直角三角形的 Pick 定理结果",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Pick 定理",
        "皮克定理",
        "格点多边形面积",
        "鞋带公式",
        "Pick's theorem",
        "lattice polygon"
      ]
    },
    "en": {
      "what": "Pick's Theorem Calculator computes exact `BigInt` shoelace area $A$, boundary lattice point count $B$, and interior lattice point count $I = A - B/2 + 1$ for simple integer-vertex polygons.",
      "principle": "Parses ordered integer vertices $(x_i, y_i)$ using `BigInt`, computes doubled area $2A = |\\sum (x_i y_{i+1} - x_{i+1} y_i)|$, sums segment lattice points $B = \\sum \\gcd(|\\Delta x|, |\\Delta y|)$ via `gcdB`, and derives $I = A - B/2 + 1$ with parity self-intersection checks.",
      "usage": "Supply at least 3 integer vertices as `x,y` separated by semicolons or newlines in `points` (or main input).\n\n```text\nSquare:   0,0;0,2;2,2;2,0\nTriangle: 0,0;4,0;0,3\n```",
      "formulas": [
        {
          "tex": "A = I + \\frac{B}{2} - 1, \\qquad B = \\sum_{i=1}^{n} \\gcd(|x_{i+1}-x_i|, |y_{i+1}-y_i|)",
          "caption": "Pick's theorem and edge GCD lattice point count"
        }
      ],
      "tips": [
        "Vertices must be integers ordered consecutively around a non-self-intersecting boundary.",
        "All area and GCD calculations run in exact `BigInt`, immune to large-coordinate rounding drift."
      ],
      "examples": [
        {
          "in": "0,0;0,2;2,2;2,0",
          "param": "",
          "out": "面积 A = 4\n边界格点 B = 8\n内部格点 I = 1\n校验 A = I + B/2 − 1 = 4",
          "desc": "Area, boundary, and interior lattice points of a 2x2 square",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "0,0;4,0;0,3",
          "param": "",
          "out": "面积 A = 6\n边界格点 B = 8\n内部格点 I = 3\n校验 A = I + B/2 − 1 = 6",
          "desc": "Pick's theorem on a 3-4-5 lattice right triangle",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Pick's theorem",
        "lattice polygon area",
        "shoelace formula",
        "interior lattice points",
        "boundary grid points",
        "integer polygon"
      ]
    }
  },
  "d2-coords": {
    "zh": {
      "what": "2D 与 3D 坐标系互转工具支持平面直角坐标 $\\leftrightarrow$ 极坐标（`cart2polar` / `polar2cart`）、三维直角坐标 $\\leftrightarrow$ 柱坐标（`cart2cyl` / `cyl2cart`）以及三维直角坐标 $\\leftrightarrow$ 球坐标（`cart2sph` / `sph2cart`）。",
      "principle": "依据标准几何投影：`cart2polar` 由 $(x,y)$ 计算 $r=\\sqrt{x^2+y^2}$ 与 $\\theta=\\operatorname{atan2}(y,x)$（同时输出度与弧度）；球坐标 `cart2sph` 采用数学/ISO 物理惯例，即方位角 $\\theta=\\operatorname{atan2}(y,x)$、极角（天顶角）$\\phi=\\arccos(z/r)$；逆变换均按角度制输入 $\\theta^{\\circ}, \\phi^{\\circ}$。",
      "usage": "选择 `mode`，依次填写参数 `x`（或半径 $r / \\rho$）、`y`（或角度 $\\theta^{\\circ}$）、`z`（或极角 $\\phi^{\\circ}$），或在主输入框用逗号分隔输入。\n\n```text\n直角→极坐标: mode=cart2polar, x=1, y=1\n极坐标→直角: mode=polar2cart, x=2, y=45\n直角→球坐标: mode=cart2sph,   x=1, y=1, z=1\n```",
      "formulas": [
        {
          "tex": "x = r \\sin\\phi \\cos\\theta, \\quad y = r \\sin\\phi \\sin\\theta, \\quad z = r \\cos\\phi",
          "caption": "三维球坐标到直角坐标变换（theta 为方位角，phi 为极角）"
        },
        {
          "tex": "r = \\sqrt{x^2+y^2+z^2}, \\quad \\theta = \\operatorname{atan2}(y,x), \\quad \\phi = \\arccos(z/r)",
          "caption": "三维直角坐标到球坐标逆变换"
        }
      ],
      "tips": [
        "注意反变换（`polar2cart`、`cyl2cart`、`sph2cart`）输入的角度均为**角度制（度）**而非弧度。",
        "球坐标中 $\\phi$ 是与 $+z$ 轴的夹角（极角/余纬 $0^{\\circ}\\dots 180^{\\circ}$），而非赤道纬度角。"
      ],
      "examples": [
        {
          "in": "",
          "param": "mode=cart2polar x=1 y=1",
          "out": "r = 1.4142135624\nθ = 45° = 0.7853981634 rad",
          "desc": "直角坐标 (1,1) 转极坐标 (r, theta)",
          "run": {
            "dir": "run",
            "params": {
              "mode": "cart2polar",
              "x": "1",
              "y": "1"
            },
            "match": "exact"
          }
        },
        {
          "in": "",
          "param": "mode=sph2cart x=2 y=90 z=90",
          "out": "x = 0\ny = 2\nz = 0",
          "desc": "球坐标 r=2, theta=90°, phi=90° 转三维直角坐标",
          "run": {
            "dir": "run",
            "params": {
              "mode": "sph2cart",
              "x": "2",
              "y": "90",
              "z": "90"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "坐标变换",
        "极坐标转换",
        "球坐标柱坐标",
        "coordinate conversion",
        "polar spherical cylindrical",
        "atan2 coords"
      ]
    },
    "en": {
      "what": "2D/3D Coordinate Converter transforms between Cartesian and polar (`cart2polar`/`polar2cart`), cylindrical (`cart2cyl`/`cyl2cart`), and spherical (`cart2sph`/`sph2cart`) coordinates.",
      "principle": "Uses `Math.hypot` and `Math.atan2` for radii and azimuth angles (reporting both degrees and radians in 2D). Spherical convention uses azimuth $\\theta=\\operatorname{atan2}(y,x)$ and polar/zenith angle $\\phi=\\arccos(z/r)$ from $+z$. Inverse modes expect angles in degrees.",
      "usage": "Set `mode` and enter `x` ($x/r/\\rho$), `y` ($y/\\theta^\\circ$), `z` ($z/\\phi^\\circ$) or comma-separated values in the main input.\n\n```text\nCartesian->Polar:     mode=cart2polar, x=1, y=1\nSpherical->Cartesian: mode=sph2cart,   x=2, y=90, z=90\n```",
      "formulas": [
        {
          "tex": "x = r \\sin\\phi \\cos\\theta, \\quad y = r \\sin\\phi \\sin\\theta, \\quad z = r \\cos\\phi",
          "caption": "Spherical-to-Cartesian conversion (azimuth theta, zenith phi)"
        },
        {
          "tex": "r = \\sqrt{x^2+y^2+z^2}, \\quad \\theta = \\operatorname{atan2}(y,x), \\quad \\phi = \\arccos(z/r)",
          "caption": "Cartesian-to-Spherical conversion"
        }
      ],
      "tips": [
        "All angular inputs in `polar2cart`, `cyl2cart`, and `sph2cart` are interpreted in degrees.",
        "Here $\\phi \\in [0^\\circ, 180^\\circ]$ is measured down from $+z$ (colatitude), not from the $xy$-plane."
      ],
      "examples": [
        {
          "in": "",
          "param": "mode=cart2polar x=1 y=1",
          "out": "r = 1.4142135624\nθ = 45° = 0.7853981634 rad",
          "desc": "Convert Cartesian (1,1) to polar coordinates",
          "run": {
            "dir": "run",
            "params": {
              "mode": "cart2polar",
              "x": "1",
              "y": "1"
            },
            "match": "exact"
          }
        },
        {
          "in": "",
          "param": "mode=sph2cart x=2 y=90 z=90",
          "out": "x = 0\ny = 2\nz = 0",
          "desc": "Convert spherical (r=2, theta=90, phi=90) to Cartesian",
          "run": {
            "dir": "run",
            "params": {
              "mode": "sph2cart",
              "x": "2",
              "y": "90",
              "z": "90"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "coordinate converter",
        "polar coordinates",
        "spherical coordinates",
        "cylindrical coordinates",
        "Cartesian transform",
        "2D 3D geometry"
      ]
    }
  },
  "d2-koch": {
    "zh": {
      "what": "Koch 雪花分形计算器根据初始等边三角形边长 $s$ 与迭代次数 $n \\in [0, 20]$，精确计算第 $n$ 阶 Koch 雪花的边数、分形周长、有限面积以及 $n \\to \\infty$ 时的极限面积（$\\frac{8}{5}A_0$）。",
      "principle": "第 0 阶为边长 $s$、面积 $A_0 = \\frac{\\sqrt{3}}{4}s^2$ 的等边三角形；每次迭代将每条边替换为 4 条长度为原来 $1/3$ 的折线段并向外增生等边小三角形，故边数为 $3\\cdot 4^n$、周长为 $3s(4/3)^n$（呈指数发散），而面积按几何级数公比 $4/9$ 收敛至极限 $\\frac{2\\sqrt{3}}{5}s^2$。",
      "usage": "在 `side`（或主输入框）输入正实数边长 $s$，在 `n` 输入迭代次数（`0..20`）。\n\n```text\ns=1, n=3 -> 边数 192，周长 7.111...，面积与极限面积\n```",
      "formulas": [
        {
          "tex": "E_n = 3\\cdot 4^n, \\qquad P_n = 3s\\left(\\frac{4}{3}\\right)^n",
          "caption": "第 n 阶 Koch 雪花边数与周长公式"
        },
        {
          "tex": "A_n = \\frac{\\sqrt{3}}{4}s^2 + \\frac{3\\sqrt{3}}{20}s^2\\left(1 - \\left(\\frac{4}{9}\\right)^n\\right) \\xrightarrow{n\\to\\infty} \\frac{2\\sqrt{3}}{5}s^2",
          "caption": "Koch 雪花几何级数面积与极限收敛值"
        }
      ],
      "tips": [
        "Koch 雪花是经典的“有限面积包围无限周长”分形，其边界 Hausdorff 维数为 $\\ln 4 / \\ln 3 \\approx 1.2619$。",
        "代码将 $n$ 限制在 `0..20`（$n=20$ 时边数已达 $3\\cdot 4^{20} \\approx 3.3\\times 10^{12}$）。"
      ],
      "examples": [
        {
          "in": "1",
          "param": "n=3",
          "out": "边长 1，迭代 3\n边数 = 192\n周长 = 7.1111111111\n面积 = 0.6700114235\n极限面积 = 0.692820323",
          "desc": "单位边长第 3 阶 Koch 雪花的边数、周长与面积",
          "run": {
            "dir": "run",
            "params": {
              "n": "3"
            },
            "match": "exact"
          }
        },
        {
          "in": "3",
          "param": "n=0",
          "out": "边长 3，迭代 0\n边数 = 3\n周长 = 9\n面积 = 3.897114317\n极限面积 = 6.2353829072",
          "desc": "边长 3 的第 0 阶初始等边三角形对照",
          "run": {
            "dir": "run",
            "params": {
              "n": "0"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Koch 雪花",
        "科赫雪花分形",
        "分形周长面积",
        "Koch snowflake",
        "fractal geometry",
        "Hausdorff dimension"
      ]
    },
    "en": {
      "what": "Koch Snowflake Calculator computes edge count, perimeter, enclosed area at iteration $n \\in [0, 20]$, and the infinite-limit area ($\\frac{8}{5}A_0$) given initial equilateral side length $s$.",
      "principle": "Starting from an equilateral triangle of side $s$ and area $A_0 = \\frac{\\sqrt{3}}{4}s^2$, each step replaces every edge by 4 edges of length $1/3$ while adding smaller triangles whose areas form a geometric series of ratio $4/9$, yielding $3\\cdot 4^n$ edges, diverging perimeter $3s(4/3)^n$, and converging area.",
      "usage": "Supply initial side `side` ($> 0$) and iteration `n` (`0..20`).\n\n```text\nside=1, n=3 -> 192 edges, perimeter ~7.111..., area & limit\n```",
      "formulas": [
        {
          "tex": "E_n = 3\\cdot 4^n, \\qquad P_n = 3s\\left(\\frac{4}{3}\\right)^n",
          "caption": "Edge count and perimeter at iteration n"
        },
        {
          "tex": "A_n = \\frac{\\sqrt{3}}{4}s^2 + \\frac{3\\sqrt{3}}{20}s^2\\left(1 - \\left(\\frac{4}{9}\\right)^n\\right) \\xrightarrow{n\\to\\infty} \\frac{2\\sqrt{3}}{5}s^2",
          "caption": "Closed-form area and asymptotic limit"
        }
      ],
      "tips": [
        "Demonstrates finite area enclosed by an infinite boundary of fractal dimension $\\ln 4 / \\ln 3 \\approx 1.2619$.",
        "Iteration count is bounded to `0..20` via `boundedInt`."
      ],
      "examples": [
        {
          "in": "1",
          "param": "n=3",
          "out": "边长 1，迭代 3\n边数 = 192\n周长 = 7.1111111111\n面积 = 0.6700114235\n极限面积 = 0.692820323",
          "desc": "Unit-side Koch snowflake at iteration n=3",
          "run": {
            "dir": "run",
            "params": {
              "n": "3"
            },
            "match": "exact"
          }
        },
        {
          "in": "3",
          "param": "n=0",
          "out": "边长 3，迭代 0\n边数 = 3\n周长 = 9\n面积 = 3.897114317\n极限面积 = 6.2353829072",
          "desc": "Base equilateral triangle (n=0) with side 3",
          "run": {
            "dir": "run",
            "params": {
              "n": "0"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Koch snowflake",
        "Koch curve",
        "fractal perimeter area",
        "geometric series fractal",
        "Hausdorff dimension",
        "snowflake iteration"
      ]
    }
  },
  "d2-stats": {
    "zh": {
      "what": "描述性统计分析器对实数序列计算 14 种模式指标，包括综合摘要（`summary`）、算术/几何/调和/加权平均、中位数、众数、极差、总体与样本方差及标准差、四分位数（$Q_1,Q_2,Q_3,\\mathrm{IQR}$）、任意分位数 `q` 与频数分布表（`draws`）。",
      "principle": "排序副本数组后以线性插值位置 `pos = (n-1)*q` 计算任意分位数与四分位数；总体方差除以 $n$，样本方差采用 Bessel 校正除以 $n-1$（$n=1$ 时返回 0）；几何平均通过对数求和防溢出并要求全正数；调和平均要求不含 0；加权平均校验权重向量与数值等长且和非零。",
      "usage": "选择 `mode`（默认 `summary`），在 `nums` 输入空格/逗号/分号分隔的数字列表；`weighted` 需同步填 `weights`，`quantile` 需填 `q`（$0\\dots 1$）。\n\n```text\n综合摘要: mode=summary,  nums=1 2 2 3 5 8\n加权平均: mode=weighted, nums=80 90 100, weights=2 3 5\n分位数:   mode=quantile, nums=1 2 2 3 5 8, q=0.25\n```",
      "formulas": [
        {
          "tex": "s^2 = \\frac{1}{n-1}\\sum_{i=1}^n (x_i - \\bar{x})^2, \\qquad \\sigma^2 = \\frac{1}{n}\\sum_{i=1}^n (x_i - \\bar{x})^2",
          "caption": "样本方差（Bessel 校正）与总体方差"
        },
        {
          "tex": "G = \\left(\\prod_{i=1}^n x_i\\right)^{1/n}, \\qquad H = \\frac{n}{\\sum_{i=1}^n x_i^{-1}}",
          "caption": "几何平均与调和平均"
        }
      ],
      "tips": [
        "与 `math-stats` 类似，`d2-stats` 额外支持几何平均、调和平均、加权平均、任意 `quantile` 与频数表 `draws`。",
        "四分位数采用连续线性插值法（`pos = (n-1)*q`），不同教材对 $Q_1, Q_3$ 边界插值约定可能略有差异。"
      ],
      "examples": [
        {
          "in": "1 2 2 3 5 8",
          "param": "mode=summary",
          "out": "n = 6\n和 = 21\n算术平均 = 3.5\n中位数 = 2.5\n众数 = 2\n极差 = 7\n总体方差 = 5.583333333333\n总体标准差 = 2.362907813126\n样本标准差 = 2.588435821109\nQ1/Q2/Q3 = 2 / 2.5 / 4.5",
          "desc": "输出数列全部基础统计摘要",
          "run": {
            "dir": "run",
            "params": {
              "mode": "summary"
            },
            "match": "exact"
          }
        },
        {
          "in": "80 90 100",
          "param": "mode=weighted weights=2 3 5",
          "out": "加权平均 = 93",
          "desc": "计算带权重的加权平均值",
          "run": {
            "dir": "run",
            "params": {
              "mode": "weighted",
              "weights": "2 3 5"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "描述性统计",
        "均值方差标准差",
        "四分位数 IQR",
        "加权与调和平均",
        "descriptive statistics",
        "weighted geometric harmonic mean"
      ]
    },
    "en": {
      "what": "Descriptive Statistics Suite computes 14 statistical modes on numeric lists: full `summary`, arithmetic/geometric/harmonic/weighted means, median, mode, population and sample variance/stddev, quartiles (`Q1/Q2/Q3/IQR`), arbitrary quantiles `q`, and frequency breakdown (`draws`).",
      "principle": "Uses linear index interpolation `pos = (n-1)*q` on the sorted array for medians, quartiles, and quantiles. Computes both population variance ($/n$) and Bessel-corrected sample variance ($/(n-1)$); computes geometric mean via $\\exp(\\frac{1}{n}\\sum \\ln x_i)$ (positive inputs) and validates non-zero weight sums for `weighted`.",
      "usage": "Select `mode` (default `summary`), enter numbers in `nums`, and supply `weights` (for `weighted`) or `q` in `[0,1]` (for `quantile`).\n\n```text\nSummary:  mode=summary,  nums=1 2 2 3 5 8\nWeighted: mode=weighted, nums=80 90 100, weights=2 3 5\nQuantile: mode=quantile, nums=1 2 2 3 5 8, q=0.25\n```",
      "formulas": [
        {
          "tex": "s^2 = \\frac{1}{n-1}\\sum_{i=1}^n (x_i - \\bar{x})^2, \\qquad \\sigma^2 = \\frac{1}{n}\\sum_{i=1}^n (x_i - \\bar{x})^2",
          "caption": "Sample variance (Bessel-corrected) and population variance"
        },
        {
          "tex": "G = \\left(\\prod_{i=1}^n x_i\\right)^{1/n}, \\qquad H = \\frac{n}{\\sum_{i=1}^n x_i^{-1}}",
          "caption": "Geometric mean and harmonic mean"
        }
      ],
      "tips": [
        "Adds `geometric`, `harmonic`, `weighted`, `quantile`, and frequency-count `draws` modes beyond basic summaries.",
        "Quartiles follow linear `(n-1)*q` index interpolation (R type-7 convention)."
      ],
      "examples": [
        {
          "in": "1 2 2 3 5 8",
          "param": "mode=summary",
          "out": "n = 6\n和 = 21\n算术平均 = 3.5\n中位数 = 2.5\n众数 = 2\n极差 = 7\n总体方差 = 5.583333333333\n总体标准差 = 2.362907813126\n样本标准差 = 2.588435821109\nQ1/Q2/Q3 = 2 / 2.5 / 4.5",
          "desc": "Full statistical summary of sample list",
          "run": {
            "dir": "run",
            "params": {
              "mode": "summary"
            },
            "match": "exact"
          }
        },
        {
          "in": "80 90 100",
          "param": "mode=weighted weights=2 3 5",
          "out": "加权平均 = 93",
          "desc": "Weighted arithmetic mean",
          "run": {
            "dir": "run",
            "params": {
              "mode": "weighted",
              "weights": "2 3 5"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "descriptive statistics",
        "mean median mode",
        "variance standard deviation",
        "quartiles IQR",
        "geometric harmonic mean",
        "weighted average"
      ]
    }
  },
  "d2-percent": {
    "zh": {
      "what": "百分比、置信区间与分类指标计算器覆盖比例百分比、增减变化率、二项样本比例的 Wald 与 Wilson Score 置信区间、抽样误差边际（MOE）以及分类评估指标 Precision、Recall 与 $F_1$。",
      "principle": "`confidence`/`margin` 根据置信水平 `level`（支持 $\\ge 0.99, \\ge 0.95, \\ge 0.90$ 等阶梯映射 $z$-分位：2.575829, 1.959964, 1.644854, 1.281552）计算 Wald 区间 $\\hat{p}\\pm z\\sqrt{\\hat{p}(1-\\hat{p})/n}$ 及小样本稳健的 Wilson Score 区间；`precision`/`rappel` 由混淆矩阵 `tp,fp,fn` 计算查准率、查全率及调和平均 $F_1$。",
      "usage": "选择 `mode`：`percent`、`proportion`、`change`、`confidence`、`margin`、`precision` 或 `rappel`，并输入对应字段参数。\n\n```text\n百分比:   mode=percent,    part=25, total=200\n置信区间: mode=confidence, p=0.5, n=100, level=0.95\n分类指标: mode=precision,  tp=8, fp=2, fn=1\n```",
      "formulas": [
        {
          "tex": "\\frac{\\hat{p} + \\frac{z^2}{2n} \\pm z\\sqrt{\\frac{\\hat{p}(1-\\hat{p})}{n} + \\frac{z^2}{4n^2}}}{1 + \\frac{z^2}{n}}",
          "caption": "Wilson Score 样本比例置信区间公式"
        },
        {
          "tex": "F_1 = \\frac{2\\cdot P \\cdot R}{P + R} = \\frac{2\\,\\mathrm{TP}}{2\\,\\mathrm{TP} + \\mathrm{FP} + \\mathrm{FN}}",
          "caption": "Precision、Recall 与 F1 分数"
        }
      ],
      "tips": [
        "当样本量较小或 $\\hat{p}$ 接近 $0$ 或 $1$ 时，优先选用结果中的 Wilson 区间，Wald 区间可能会越界到 $[0,1]$ 之外。",
        "分类指标模式下同时输出 Precision、Recall 与 $F_1$（保留 10 位有效数字）。"
      ],
      "examples": [
        {
          "in": "",
          "param": "mode=confidence p=0.5 n=100 level=0.95",
          "out": "样本比例 = 0.5，n = 100，置信水平 0.95\nWald 区间：[0.4020018, 0.5979982]\nWilson 区间：[0.40383153, 0.59616847]\n误差边际 ≈ 0.0979982",
          "desc": "样本比例 0.5 (n=100) 的 95% Wald 与 Wilson 置信区间",
          "run": {
            "dir": "run",
            "params": {
              "mode": "confidence",
              "p": "0.5",
              "n": "100",
              "level": "0.95"
            },
            "match": "exact"
          }
        },
        {
          "in": "",
          "param": "mode=precision tp=8 fp=2 fn=1",
          "out": "Precision = 0.8\nRecall = 0.8888888889\nF1 = 0.8421052632",
          "desc": "由 TP=8, FP=2, FN=1 计算 Precision/Recall/F1",
          "run": {
            "dir": "run",
            "params": {
              "mode": "precision",
              "tp": "8",
              "fp": "2",
              "fn": "1"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "百分比与变化率",
        "置信区间计算",
        "Wilson 区间",
        "误差边际",
        "Precision Recall F1",
        "confidence interval calculator"
      ]
    },
    "en": {
      "what": "Percentage, Confidence Interval & Classification Metrics computes percentages, percentage change, Wald and Wilson score binomial confidence intervals, margin of error, and Precision/Recall/$F_1$.",
      "principle": "`confidence`/`margin` maps `level` thresholds (`0.99`, `0.95`, `0.90`, fallback `0.80`) to normal quantiles ($z = 2.575829, 1.959964, 1.644854, 1.281552$) to compute both Wald $\\hat{p} \\pm z\\,\\mathrm{SE}$ and Wilson score intervals; `precision`/`rappel` derives $P, R, F_1$ from `tp`, `fp`, `fn`.",
      "usage": "Set `mode` (`percent`, `proportion`, `change`, `confidence`, `margin`, `precision`, `rappel`) and matching parameters.\n\n```text\nConfidence: mode=confidence, p=0.5, n=100, level=0.95\nMetrics:    mode=precision,  tp=8, fp=2, fn=1\nChange:     mode=change,     old=100, new=120\n```",
      "formulas": [
        {
          "tex": "\\frac{\\hat{p} + \\frac{z^2}{2n} \\pm z\\sqrt{\\frac{\\hat{p}(1-\\hat{p})}{n} + \\frac{z^2}{4n^2}}}{1 + \\frac{z^2}{n}}",
          "caption": "Wilson score confidence interval for binomial proportion"
        },
        {
          "tex": "F_1 = \\frac{2\\cdot P \\cdot R}{P + R} = \\frac{2\\,\\mathrm{TP}}{2\\,\\mathrm{TP} + \\mathrm{FP} + \\mathrm{FN}}",
          "caption": "Precision, Recall, and F1 score"
        }
      ],
      "tips": [
        "Prefer the Wilson interval over Wald when $n$ is small or $\\hat{p}$ is near $0$ or $1$.",
        "Note `rappel` is an alias for `precision`, returning all three metrics (`Precision`, `Recall`, `F1`)."
      ],
      "examples": [
        {
          "in": "",
          "param": "mode=confidence p=0.5 n=100 level=0.95",
          "out": "样本比例 = 0.5，n = 100，置信水平 0.95\nWald 区间：[0.4020018, 0.5979982]\nWilson 区间：[0.40383153, 0.59616847]\n误差边际 ≈ 0.0979982",
          "desc": "95% Wald and Wilson confidence intervals for p=0.5, n=100",
          "run": {
            "dir": "run",
            "params": {
              "mode": "confidence",
              "p": "0.5",
              "n": "100",
              "level": "0.95"
            },
            "match": "exact"
          }
        },
        {
          "in": "",
          "param": "mode=precision tp=8 fp=2 fn=1",
          "out": "Precision = 0.8\nRecall = 0.8888888889\nF1 = 0.8421052632",
          "desc": "Compute Precision, Recall, and F1 from TP=8, FP=2, FN=1",
          "run": {
            "dir": "run",
            "params": {
              "mode": "precision",
              "tp": "8",
              "fp": "2",
              "fn": "1"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "percentage calculator",
        "Wilson confidence interval",
        "margin of error",
        "precision recall F1",
        "proportion change",
        "binomial interval"
      ]
    }
  },
  "d2-color": {
    "zh": {
      "what": "光物理量与数字颜色编码换算器既可依据 2019 年 SI 精确常数实现波长（nm）、频率（THz）与光子能量（eV / J）三向互转，也可完成 `#RRGGBB` Hex、RGB 三元组与 24 位无符号整数（`0..16777215`）之间的颜色编码转换。",
      "principle": "光学部分使用真空光速 $c = 299792458\\text{ m/s}$、普朗克常数 $h = 6.62607015\\times 10^{-34}\\text{ J}\\cdot\\text{s}$ 与元电荷 $e = 1.602176634\\times 10^{-19}\\text{ C}$ 的 SI 精确定义值完成 $\\lambda \\leftrightarrow \\nu \\leftrightarrow E$ 换算；颜色编码采用大端打包 $(R \\ll 16) \\mid (G \\ll 8) \\mid B$ 并在 `0..16777215` 范围校验字节边界。",
      "usage": "选择 `mode`：`wavelength`、`frequency`、`energy`、`hex2rgb`、`rgb2hex`、`int2rgb` 或 `rgb2int`，在 `value` 输入相应数值或颜色字符串。\n\n```text\n光子波长: mode=wavelength, value=500\nHex->RGB: mode=hex2rgb,    value=#2563EB\nRGB->Hex: mode=rgb2hex,    value=37,99,235\n```",
      "formulas": [
        {
          "tex": "E = h\\nu = \\frac{hc}{\\lambda}",
          "caption": "Planck-Einstein 光子能量、频率与波长关系"
        },
        {
          "tex": "N_{24} = 65536 R + 256 G + B \\in [0, 16777215]",
          "caption": "24 位 RGB 整数打包编码"
        }
      ],
      "tips": [
        "可见光波长大约在 $380\\sim 750\\text{ nm}$，对应光子能量约 $1.65\\sim 3.26\\text{ eV}$。",
        "24 位整数与 `#RRGGBB` 互转常用于像素隐写（LSB/RGB 通道）或图形配置文件的颜色值解析。"
      ],
      "examples": [
        {
          "in": "500",
          "param": "mode=wavelength",
          "out": "λ = 500 nm\nν = 599.584916 THz\nE = 2.47968397 eV = 3.972892e-19 J",
          "desc": "将 500 nm 绿光波长换算为频率 THz 与光子能量 eV/J",
          "run": {
            "dir": "run",
            "params": {
              "mode": "wavelength"
            },
            "match": "exact"
          }
        },
        {
          "in": "#2563EB",
          "param": "mode=hex2rgb",
          "out": "RGB = (37, 99, 235)\n整数 = 2450411",
          "desc": "将十六进制颜色 #2563EB 解析为 RGB 分量与 24 位整数",
          "run": {
            "dir": "run",
            "params": {
              "mode": "hex2rgb"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "波长频率光子能量",
        "RGB 转 Hex",
        "24 位颜色整数",
        "photon energy calculator",
        "wavelength frequency",
        "RGB hex int converter"
      ]
    },
    "en": {
      "what": "Photon Optics & Color Code Converter performs exact-SI conversions among wavelength (nm), frequency (THz), and photon energy (eV / J), plus lossless encoding across `#RRGGBB` hex, `(R,G,B)` triples, and 24-bit color integers (`0..16777215`).",
      "principle": "Applies exact 2019 SI constants $c = 299792458\\text{ m/s}$, $h = 6.62607015\\times 10^{-34}\\text{ J}\\cdot\\text{s}$, and $e = 1.602176634\\times 10^{-19}\\text{ C}$ for $\\lambda \\leftrightarrow \\nu \\leftrightarrow E$. Color modes pack `(R<<16)|(G<<8)|B` with strict `0..255` channel bounds.",
      "usage": "Select `mode` (`wavelength`, `frequency`, `energy`, `hex2rgb`, `rgb2hex`, `int2rgb`, `rgb2int`) and provide `value`.\n\n```text\nWavelength: mode=wavelength, value=500\nHex->RGB:   mode=hex2rgb,    value=#2563EB\nRGB->Hex:   mode=rgb2hex,    value=37,99,235\n```",
      "formulas": [
        {
          "tex": "E = h\\nu = \\frac{hc}{\\lambda}",
          "caption": "Planck-Einstein photon energy relation"
        },
        {
          "tex": "N_{24} = 65536 R + 256 G + B \\in [0, 16777215]",
          "caption": "24-bit RGB integer packing"
        }
      ],
      "tips": [
        "Visible light spans roughly $380\\text{--}750\\text{ nm}$ ($1.65\\text{--}3.26\\text{ eV}$).",
        "`int2rgb` enforces `[0, 16777215]` via `boundedInt` and ignores alpha channels."
      ],
      "examples": [
        {
          "in": "500",
          "param": "mode=wavelength",
          "out": "λ = 500 nm\nν = 599.584916 THz\nE = 2.47968397 eV = 3.972892e-19 J",
          "desc": "Convert 500 nm wavelength to THz and eV/J",
          "run": {
            "dir": "run",
            "params": {
              "mode": "wavelength"
            },
            "match": "exact"
          }
        },
        {
          "in": "#2563EB",
          "param": "mode=hex2rgb",
          "out": "RGB = (37, 99, 235)\n整数 = 2450411",
          "desc": "Decode #2563EB into RGB tuple and 24-bit int",
          "run": {
            "dir": "run",
            "params": {
              "mode": "hex2rgb"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "wavelength to eV",
        "photon energy frequency",
        "hex to RGB",
        "24-bit color integer",
        "optics color converter",
        "Planck Einstein"
      ]
    }
  },
  "d2-atomic": {
    "zh": {
      "what": "化学元素周期表与原子序数密码工具支持全部 118 号元素的序数/符号/英文名互查、考虑常见构造原理特例（如 Cr/Cu/Mo/Pd/Ag/Au 等）的基态电子排布推算，以及元素符号串与原子序数序列的编码/解码替换。",
      "principle": "内置 1~118 号元素符号与名称表：`config` 按 Madelung 构造顺序填充 `1s..7p` 并内置 19 种 $d/f$ 轨道半满/全满例外校正表，随后提取稀有气体原子实与最外层价电子数；`encode` 对无空格字母串贪心优先匹配 2 字母元素符号（再退化匹配 1 字母符号）替换为原子序数序列。",
      "usage": "选择 `mode`：`lookup`（或 `element`）、`config`（电子排布）、`encode`（字母串 $\\to$ 序数）或 `decode`（序数 $\\to$ 元素符号），输入 `value`。\n\n```text\n查询元素: mode=lookup, value=Fe\n电子排布: mode=config, value=Cu\n元素编码: mode=encode, value=BaCoN\n序数解码: mode=decode, value=56-27-7\n```",
      "formulas": [
        {
          "tex": "1s^2 \\; 2s^2 2p^6 \\; 3s^2 3p^6 \\; 4s^2 3d^{10} 4p^6 \\dots \\quad (n+l\\text{ Madelung rule})",
          "caption": "Aufbau 构造原理与常见过渡/镧系例外排布"
        }
      ],
      "tips": [
        "在 CTF 脑洞密码题中，若密文形如一串 1~118 的数字（如 `8-2-16`）或由元素符号拼接的单词（如 `BaCoN`），可用 `decode`/`encode` 快速编解码。",
        "`encode` 使用 2 字母优先贪心分词；若出现无法匹配两字母或单字母的元素位置会显式报错。"
      ],
      "examples": [
        {
          "in": "Cu",
          "param": "mode=config",
          "out": "Cu（Z=29）电子排布：\n[Ar] 3d10 4s1\n（含常见例外校正）\n最外层电子数 = 1",
          "desc": "查询铜 (Z=29) 含构造例外校正的基态电子排布",
          "run": {
            "dir": "run",
            "params": {
              "mode": "config"
            },
            "match": "exact"
          }
        },
        {
          "in": "BaCoN",
          "param": "mode=encode",
          "out": "元素符号 → 原子序数：\n56-27-7",
          "desc": "将字符串 BaCoN 按元素符号贪心编码为原子序数",
          "run": {
            "dir": "run",
            "params": {
              "mode": "encode"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "元素周期表查询",
        "电子排布",
        "原子序数密码",
        "元素符号替换",
        "periodic table cipher",
        "electron configuration"
      ]
    },
    "en": {
      "what": "Periodic Table, Electron Configuration & Atomic Number Cipher supports lookups across all 118 elements, Aufbau electron configurations with 19 transition/lanthanide/actinide exceptions (Cr, Cu, Pd, Au, etc.), and greedy element-symbol <-> atomic-number encoding/decoding.",
      "principle": "`config` fills subshells in Madelung order `1s..7p` overriding known exceptions (e.g., `24: 4s1 3d5`, `29: 4s1 3d10`, `46: 5s0 4d10`), compresses the noble-gas core, and counts outermost electrons. `encode` performs greedy 2-letter-first symbol matching (`SYM`) to output hyphenated atomic numbers.",
      "usage": "Choose `mode` (`lookup`, `element`, `config`, `encode`, `decode`) and enter an element, formula/word, or number list in `value`.\n\n```text\nLookup: mode=lookup, value=Fe\nConfig: mode=config, value=Cu\nEncode: mode=encode, value=BaCoN\nDecode: mode=decode, value=56-27-7\n```",
      "formulas": [
        {
          "tex": "1s^2 \\; 2s^2 2p^6 \\; 3s^2 3p^6 \\; 4s^2 3d^{10} 4p^6 \\dots \\quad (n+l\\text{ Madelung rule})",
          "caption": "Aufbau filling order with shell-stability exceptions"
        }
      ],
      "tips": [
        "Useful in CTF steganography/ciphers that hide ASCII or text inside atomic numbers (`1..118`) or element-symbol spellings.",
        "`encode` strips whitespace and uses 2-char greedy matching, failing if any character cannot start a valid element symbol."
      ],
      "examples": [
        {
          "in": "Cu",
          "param": "mode=config",
          "out": "Cu（Z=29）电子排布：\n[Ar] 3d10 4s1\n（含常见例外校正）\n最外层电子数 = 1",
          "desc": "Electron configuration of Copper (Z=29) with exception",
          "run": {
            "dir": "run",
            "params": {
              "mode": "config"
            },
            "match": "exact"
          }
        },
        {
          "in": "BaCoN",
          "param": "mode=encode",
          "out": "元素符号 → 原子序数：\n56-27-7",
          "desc": "Encode word BaCoN into atomic numbers",
          "run": {
            "dir": "run",
            "params": {
              "mode": "encode"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "periodic table lookup",
        "electron configuration",
        "Aufbau exceptions",
        "atomic number cipher",
        "element symbol encode",
        "chemistry cipher"
      ]
    }
  },
  "d2-radioactivity": {
    "zh": {
      "what": "放射性指数衰变计算器依据一阶衰变定律计算给定半衰期 $T_{1/2}$ 与时间 $t$ 后的剩余核素量 $N(t)$、放射性活度 $A(t)$、衰变到目标比例所需时间 $t$ 以及由观测时间比值反推半衰期。",
      "principle": "由半衰期求衰变常数 $\\lambda = \\frac{\\ln 2}{T_{1/2}}$，再在双精度浮点下按解析指数式 $N(t)=N_0 e^{-\\lambda t}$、$A(t)=A_0 e^{-\\lambda t}$、$t = -\\frac{1}{\\lambda}\\ln(N_{\\text{target}}/N_0)$ 与 $T_{1/2} = -\\frac{t_2 \\ln 2}{\\ln r}$ 计算；时间单位只需前后保持一致（秒、天、年均可）。",
      "usage": "选择 `mode`：`remaining`、`activity`、`time` 或 `halflife`，填入初始值 `n0`、半衰期 `half`、时间 `time` 及对应模式参数 `a0`/`target`/`t2`/`ratio`。\n\n```text\n剩余量:   mode=remaining, n0=100, half=10, time=10\n所需时间: mode=time,      n0=100, half=10, target=25\n反推半衰: mode=halflife,  t2=10, ratio=0.5\n```",
      "formulas": [
        {
          "tex": "N(t) = N_0 e^{-\\lambda t} = N_0 \\left(\\frac{1}{2}\\right)^{t / T_{1/2}}, \\qquad \\lambda = \\frac{\\ln 2}{T_{1/2}}",
          "caption": "放射性指数衰变与半衰期关系"
        }
      ],
      "tips": [
        "半衰期与经过时间必须采用相同的单位；注意在 `remaining` 模式中，`剩余比例` 输出按 `100 * exp(-lambda * time)` 计算并假设参考归一化基准。",
        "求衰变时间 `time` 模式要求目标量满足 $0 < \\text{target} \\le N_0$。"
      ],
      "examples": [
        {
          "in": "100",
          "param": "mode=remaining half=10 time=20",
          "out": "λ = 0.0693147181\n剩余 N(20) = 25\n剩余比例 = 25%",
          "desc": "经过两个半衰期（20 单位时间）后的剩余核素量",
          "run": {
            "dir": "run",
            "params": {
              "mode": "remaining",
              "half": "10",
              "time": "20"
            },
            "match": "exact"
          }
        },
        {
          "in": "100",
          "param": "mode=time half=10 target=25",
          "out": "达到 25 所需时间 t = 20",
          "desc": "核素从 100 衰变到 25 所需时间",
          "run": {
            "dir": "run",
            "params": {
              "mode": "time",
              "half": "10",
              "target": "25"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "放射性衰变",
        "半衰期计算",
        "衰变常数",
        "活度计算",
        "radioactive decay",
        "half-life calculator"
      ]
    },
    "en": {
      "what": "Radioactive Decay Calculator computes remaining nuclei $N(t)$, activity $A(t)$, elapsed time $t$ to reach a target level, and half-life $T_{1/2}$ from an observed survival ratio.",
      "principle": "Computes decay constant $\\lambda = \\ln(2)/T_{1/2}$ and evaluates exact closed-form exponential laws $N(t)=N_0 e^{-\\lambda t}$, $t = -\\ln(\\text{target}/N_0)/\\lambda$, and $T_{1/2} = -t_2 \\ln(2)/\\ln(\\text{ratio})$ in double precision. Any consistent time unit works.",
      "usage": "Select `mode` (`remaining`, `activity`, `time`, `halflife`) and supply `n0`, `half`, `time`, plus `a0`, `target`, `t2`, `ratio` as required.\n\n```text\nRemaining: mode=remaining, n0=100, half=10, time=20\nTime req:  mode=time,      n0=100, half=10, target=25\nHalf-life: mode=halflife,  t2=10, ratio=0.5\n```",
      "formulas": [
        {
          "tex": "N(t) = N_0 e^{-\\lambda t} = N_0 \\left(\\frac{1}{2}\\right)^{t / T_{1/2}}, \\qquad \\lambda = \\frac{\\ln 2}{T_{1/2}}",
          "caption": "Exponential radioactive decay law"
        }
      ],
      "tips": [
        "Keep `half` and `time` in identical units; `time` requires $0 < \\text{target} \\le N_0$.",
        "Note `halflife` derives $T_{1/2}$ directly from any observed `(t2, ratio)` pair with $0 < \\text{ratio} < 1$."
      ],
      "examples": [
        {
          "in": "100",
          "param": "mode=remaining half=10 time=20",
          "out": "λ = 0.0693147181\n剩余 N(20) = 25\n剩余比例 = 25%",
          "desc": "Remaining nuclei after two half-lives",
          "run": {
            "dir": "run",
            "params": {
              "mode": "remaining",
              "half": "10",
              "time": "20"
            },
            "match": "exact"
          }
        },
        {
          "in": "100",
          "param": "mode=time half=10 target=25",
          "out": "达到 25 所需时间 t = 20",
          "desc": "Time required to decay from 100 to 25",
          "run": {
            "dir": "run",
            "params": {
              "mode": "time",
              "half": "10",
              "target": "25"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "radioactive decay",
        "half-life calculator",
        "decay constant lambda",
        "nuclear activity",
        "exponential decay",
        "radiocarbon time"
      ]
    }
  },
  "d2-relativity": {
    "zh": {
      "what": "狭义相对论计算器根据无量纲速度比 $\\beta = v/c \\in [0, 1)$ 计算洛伦兹因子 $\\gamma$，以及运动参考系的时间膨胀 $t = \\gamma t_0$ 与长度收缩 $L = L_0 / \\gamma$。",
      "principle": "校验 $0 \\le \\beta < 1$ 后直接按闭合代数式计算洛伦兹因子 $\\gamma = (1 - \\beta^2)^{-1/2}$，其中时间膨胀与长度收缩均保留 10 位有效数字；静止物体（$\\beta=0$）对应 $\\gamma=1$。",
      "usage": "在 `beta`（或主输入框）输入速度与光速比值 $\\beta = v/c$（$0 \\le \\beta < 1$），并可选设置固有时间 `t0` 与固有长度 `L0`。\n\n```text\nbeta=0.8, t0=1, L0=1 -> gamma = 1.666666667, t = 1.666666667, L = 0.6\n```",
      "formulas": [
        {
          "tex": "\\gamma = \\frac{1}{\\sqrt{1 - \\beta^2}}, \\qquad t = \\gamma t_0, \\qquad L = \\frac{L_0}{\\gamma}",
          "caption": "洛伦兹因子、时间膨胀与长度收缩公式"
        }
      ],
      "tips": [
        "速度以光速 $c$ 为单位（例如 $0.8c$ 输入 `0.8`），不接受 $\\beta \\ge 1$ 或负值。",
        "固有时间 $t_0$ 与固有长度 $L_0$ 可以任意相同单位输入，结果自动保持同单位。"
      ],
      "examples": [
        {
          "in": "0.8",
          "param": "t0=1 L0=1",
          "out": "β = 0.8\nγ = 1.6666666667\n固有时间 t₀ = 1 → 观测时间 t = 1.6666666667\n固有长度 L₀ = 1 → 观测长度 L = 0.6",
          "desc": "v=0.8c 时经典的 5/3 洛伦兹因子与时空变换",
          "run": {
            "dir": "run",
            "params": {
              "t0": "1",
              "L0": "1"
            },
            "match": "exact"
          }
        },
        {
          "in": "0.6",
          "param": "t0=10 L0=100",
          "out": "β = 0.6\nγ = 1.25\n固有时间 t₀ = 10 → 观测时间 t = 12.5\n固有长度 L₀ = 100 → 观测长度 L = 80",
          "desc": "v=0.6c 时的时间膨胀与长度收缩",
          "run": {
            "dir": "run",
            "params": {
              "t0": "10",
              "L0": "100"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "狭义相对论",
        "洛伦兹因子",
        "时间膨胀",
        "长度收缩",
        "Lorentz factor",
        "time dilation length contraction"
      ]
    },
    "en": {
      "what": "Special Relativity Calculator computes the Lorentz factor $\\gamma$, dilated time $t = \\gamma t_0$, and contracted length $L = L_0 / \\gamma$ from dimensionless speed $\\beta = v/c \\in [0, 1)$.",
      "principle": "Validates $0 \\le \\beta < 1$ and evaluates $\\gamma = 1/\\sqrt{1-\\beta^2}$ in IEEE-754 double precision, outputting $\\gamma$, $t$, and $L$ to 10 significant digits.",
      "usage": "Enter speed ratio `beta` ($0 \\le \\beta < 1$) and optional proper time `t0` and proper length `L0`.\n\n```text\nbeta=0.8, t0=1, L0=1 -> gamma = 1.666666667, t = 1.666666667, L = 0.6\n```",
      "formulas": [
        {
          "tex": "\\gamma = \\frac{1}{\\sqrt{1 - \\beta^2}}, \\qquad t = \\gamma t_0, \\qquad L = \\frac{L_0}{\\gamma}",
          "caption": "Lorentz factor, time dilation, and length contraction"
        }
      ],
      "tips": [
        "Pass velocity as a fraction of $c$ (e.g. `0.8` for $0.8c$); values outside $[0, 1)$ are rejected.",
        "`t0` and `L0` can be in any consistent physical units."
      ],
      "examples": [
        {
          "in": "0.8",
          "param": "t0=1 L0=1",
          "out": "β = 0.8\nγ = 1.6666666667\n固有时间 t₀ = 1 → 观测时间 t = 1.6666666667\n固有长度 L₀ = 1 → 观测长度 L = 0.6",
          "desc": "Classic 5/3 Lorentz factor at v=0.8c",
          "run": {
            "dir": "run",
            "params": {
              "t0": "1",
              "L0": "1"
            },
            "match": "exact"
          }
        },
        {
          "in": "0.6",
          "param": "t0=10 L0=100",
          "out": "β = 0.6\nγ = 1.25\n固有时间 t₀ = 10 → 观测时间 t = 12.5\n固有长度 L₀ = 100 → 观测长度 L = 80",
          "desc": "Time dilation and length contraction at v=0.6c",
          "run": {
            "dir": "run",
            "params": {
              "t0": "10",
              "L0": "100"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "special relativity",
        "Lorentz factor",
        "time dilation",
        "length contraction",
        "relativistic gamma",
        "beta speed of light"
      ]
    }
  },
  "d2-series": {
    "zh": {
      "what": "经典数列与连分数工具涵盖大整数 Fibonacci/Lucas 数列、调和数 $H_n$ 精确有理分数、有理数有限连分数展开、非平方正整数 $\\sqrt{D}$ 周期连分数展开以及连分数逆向求值。",
      "principle": "`fibonacci`/`lucas` 采用 $O(\\log n)$ 快速倍增（`fibPairBig`）精确计算大整数（由输出位数限制 `chars`/`bigSteps` 预算）；`harmonic` 用有理 `BigInt` 通分累加 $1/1 + \\dots + 1/n$ 输出最简分数及 18 位定标小数；`cf` 对分数作 Euclid 辗转相除；`sqrtcf` 运行整数三元组递推 $(m,d,a)$ 直到 $a = 2\\lfloor\\sqrt{D}\\rfloor$ 捕获最小正周期（Pell 方程与 Wiener 攻击基础）；`evalcf` 从末项倒推求浮点值。",
      "usage": "选择 `mode`：`fibonacci`、`lucas`、`harmonic`、`cf`、`sqrtcf` 或 `evalcf`，在 `value` 填入参数。\n\n```text\n大数斐波那契: mode=fibonacci, value=100\n精确调和分数: mode=harmonic,  value=10\n分数连分展开: mode=cf,        value=355/113\n二次无理周期: mode=sqrtcf,    value=19\n连分数求值:   mode=evalcf,    value=3;7,15,1\n```",
      "formulas": [
        {
          "tex": "F_{2k} = F_k(2F_{k+1} - F_k), \\quad F_{2k+1} = F_{k+1}^2 + F_k^2, \\quad L_n = 2F_{n+1} - F_n",
          "caption": "Fibonacci 与 Lucas 快速倍增恒等式"
        },
        {
          "tex": "\\sqrt{D} = [a_0; \\overline{a_1, a_2, \\dots, a_L}], \\qquad H_n = \\sum_{k=1}^n \\frac{1}{k}",
          "caption": "二次根式周期连分数与精确调和级数"
        }
      ],
      "tips": [
        "在 RSA Wiener 小解密指数攻击中，公钥 $(e, N)$ 经 `cf` 模式展开为连分数后，渐近分数即泄露私指数候选。",
        "`sqrtcf` 捕获一个完整的 $\\sqrt{D}$ 连分数周期，其中倒数第二项处的渐近分数直接给出 Pell 方程 $x^2 - D y^2 = \\pm 1$ 最小解。"
      ],
      "examples": [
        {
          "in": "355/113",
          "param": "mode=cf",
          "out": "连分数 = [3; 7; 16]",
          "desc": "展开密率 355/113 的有限连分数 [3; 7, 16]",
          "run": {
            "dir": "run",
            "params": {
              "mode": "cf"
            },
            "match": "exact"
          }
        },
        {
          "in": "19",
          "param": "mode=sqrtcf",
          "out": "√19 = [4; (2, 1, 3, 1, 2, 8)]\n周期长度 = 6",
          "desc": "求 sqrt(19) 的周期连分数展开与周期长度",
          "run": {
            "dir": "run",
            "params": {
              "mode": "sqrtcf"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "斐波那契数列",
        "调和数精确分数",
        "连分数展开",
        "周期连分数",
        "continued fraction",
        "Fibonacci fast doubling"
      ]
    },
    "en": {
      "what": "Sequences & Continued Fractions computes arbitrary-size Fibonacci and Lucas numbers, exact rational harmonic numbers $H_n$, simple continued-fraction expansions of fractions (`cf`), periodic continued fractions of $\\sqrt{D}$ (`sqrtcf`), and numeric continued-fraction evaluation (`evalcf`).",
      "principle": "`fibonacci`/`lucas` runs $O(\\log n)$ `fibPairBig` fast doubling with digit-budget checks; `harmonic` sums $1/k$ in exact reduced `BigInt` rationals plus an 18-digit decimal preview; `cf` executes Euclidean division; `sqrtcf` iterates $(m,d,a)$ until $a = 2\\lfloor\\sqrt{D}\\rfloor$ to find the exact repeating period of $\\sqrt{D}$.",
      "usage": "Pick `mode` (`fibonacci`, `lucas`, `harmonic`, `cf`, `sqrtcf`, `evalcf`) and supply `value`.\n\n```text\nFibonacci:   mode=fibonacci, value=100\nHarmonic:    mode=harmonic,  value=10\nRational CF: mode=cf,        value=355/113\nSqrt(D) CF:  mode=sqrtcf,    value=19\nEval CF:     mode=evalcf,    value=3;7,15,1\n```",
      "formulas": [
        {
          "tex": "F_{2k} = F_k(2F_{k+1} - F_k), \\quad F_{2k+1} = F_{k+1}^2 + F_k^2, \\quad L_n = 2F_{n+1} - F_n",
          "caption": "Fast-doubling Fibonacci and Lucas identities"
        },
        {
          "tex": "\\sqrt{D} = [a_0; \\overline{a_1, a_2, \\dots, a_L}], \\qquad H_n = \\sum_{k=1}^n \\frac{1}{k}",
          "caption": "Periodic continued fraction of sqrt(D) and exact harmonic sum"
        }
      ],
      "tips": [
        "Use `cf` on `e/N` to inspect partial quotients for RSA Wiener's attack.",
        "`sqrtcf` directly reveals the fundamental period required to solve Pell's equation $x^2 - D y^2 = \\pm 1$."
      ],
      "examples": [
        {
          "in": "355/113",
          "param": "mode=cf",
          "out": "连分数 = [3; 7; 16]",
          "desc": "Continued fraction expansion of 355/113",
          "run": {
            "dir": "run",
            "params": {
              "mode": "cf"
            },
            "match": "exact"
          }
        },
        {
          "in": "19",
          "param": "mode=sqrtcf",
          "out": "√19 = [4; (2, 1, 3, 1, 2, 8)]\n周期长度 = 6",
          "desc": "Periodic continued fraction of sqrt(19)",
          "run": {
            "dir": "run",
            "params": {
              "mode": "sqrtcf"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Fibonacci sequence",
        "Lucas numbers",
        "harmonic fraction",
        "continued fraction",
        "sqrt periodic CF",
        "Wiener attack CF"
      ]
    }
  },
  "d2-graph": {
    "zh": {
      "what": "网格路径与数字金字塔动态规划工具提供两种经典图/网格求解：`grid` 用广度优先搜索（BFS）求解四邻域二维迷宫从起点 `S` 到终点 `E` 的最短步数与高亮路径；`pyramid` 计算三角形数字阵自顶向下相邻路径的最大累计和。",
      "principle": "`grid` 模式把 `#` 视为障碍物，`.` 等其余格视为通行格，执行标准 $O(H\\cdot W)$ 四方向 BFS 并标记 `*` 渲染最优路径；`pyramid` 模式校验第 $i$ 行含 $i+1$ 个数字后做逐行动态规划 $\\text{dp}[j] = a_{i,j} + \\max(\\text{dp}[j-1], \\text{dp}[j])$，同步输出最大和与底层各落点累计值。",
      "usage": "选择 `mode`：`grid` 或 `pyramid`，在 `grid` 输入字符迷宫（`#` 墙、`S` 起点、`E` 终点），或在 `triangle` 输入逐行数字金字塔。\n\n```text\n网格迷宫 (mode=grid):\nS..#\n.#..\n...E\n\n数字金字塔 (mode=pyramid):\n3\n7 4\n2 4 6\n8 5 9 3\n```",
      "formulas": [
        {
          "tex": "\\mathrm{dp}[i][j] = a_{i,j} + \\max\\bigl(\\mathrm{dp}[i-1][j-1],\\; \\mathrm{dp}[i-1][j]\\bigr)",
          "caption": "数字金字塔自顶向下动态规划状态转移方程"
        }
      ],
      "tips": [
        "网格必须包含唯一的 `S` 与 `E`，行走方向限制为上下左右四连通，不可斜向移动。",
        "数字金字塔每行数字个数必须严格为 `1, 2, 3, ...`，若某行缺数字会显式报错。"
      ],
      "examples": [
        {
          "in": "S..#\n.#..\n...E",
          "param": "mode=grid",
          "out": "最短路径长度 = 5 步\n路径：(0,0) → (1,0) → (2,0) → (2,1) → (2,2) → (2,3)\nS..#\n*#..\n***E",
          "desc": "求 3x4 迷宫从 S 到 E 的 BFS 最短路径",
          "run": {
            "dir": "run",
            "params": {
              "mode": "grid"
            },
            "match": "exact"
          }
        },
        {
          "in": "3\n7 4\n2 4 6\n8 5 9 3",
          "param": "mode=pyramid",
          "out": "最大路径和 = 23\n底层累计：20, 19, 23, 16",
          "desc": "计算经典 4 层数字金字塔的最大路径和 (3+7+4+9=23)",
          "run": {
            "dir": "run",
            "params": {
              "mode": "pyramid"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "迷宫最短路径",
        "网格 BFS",
        "数字三角形 DP",
        "最大路径和",
        "grid shortest path",
        "number pyramid DP"
      ]
    },
    "en": {
      "what": "Grid Path & Number Pyramid Solver tackles two classic grid/graph problems: `grid` runs 4-neighbor Breadth-First Search from `S` to `E` around `#` walls, and `pyramid` solves top-down maximum path sum dynamic programming on triangular number arrays.",
      "principle": "`grid` runs $O(HW)$ BFS over `.` cells avoiding `#` walls and renders the shortest step count and path coordinates; `pyramid` validates triangular row widths $1, 2, \\dots, k$ and computes $\\mathrm{dp}[j] = a_{i,j} + \\max(\\mathrm{dp}[j-1], \\mathrm{dp}[j])$ under item and step budgets.",
      "usage": "Set `mode` (`grid` or `pyramid`) and pass a maze in `grid` (`#`, `S`, `E`) or rows in `triangle`.\n\n```text\nMaze (mode=grid):\nS..#\n.#..\n...E\n\nPyramid (mode=pyramid):\n3\n7 4\n2 4 6\n8 5 9 3\n```",
      "formulas": [
        {
          "tex": "\\mathrm{dp}[i][j] = a_{i,j} + \\max\\bigl(\\mathrm{dp}[i-1][j-1],\\; \\mathrm{dp}[i-1][j]\\bigr)",
          "caption": "Top-down dynamic programming recurrence for number pyramids"
        }
      ],
      "tips": [
        "`grid` only allows orthogonal 4-way movement and requires `S` and `E` markers.",
        "`pyramid` strictly checks that row `i` (0-based) has `i + 1` valid numbers."
      ],
      "examples": [
        {
          "in": "S..#\n.#..\n...E",
          "param": "mode=grid",
          "out": "最短路径长度 = 5 步\n路径：(0,0) → (1,0) → (2,0) → (2,1) → (2,2) → (2,3)\nS..#\n*#..\n***E",
          "desc": "Shortest 4-neighbor BFS path in a 3x4 grid",
          "run": {
            "dir": "run",
            "params": {
              "mode": "grid"
            },
            "match": "exact"
          }
        },
        {
          "in": "3\n7 4\n2 4 6\n8 5 9 3",
          "param": "mode=pyramid",
          "out": "最大路径和 = 23\n底层累计：20, 19, 23, 16",
          "desc": "Maximum path sum on a 4-row number pyramid",
          "run": {
            "dir": "run",
            "params": {
              "mode": "pyramid"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "grid BFS shortest path",
        "maze solver",
        "number pyramid DP",
        "triangle path sum",
        "dynamic programming path",
        "orthogonal labyrinth"
      ]
    }
  },
  "d2-biology": {
    "zh": {
      "what": "生物信息与细胞自动机工具支持标准遗传密码子表（64 种三联体密码子）将 DNA/RNA 序列翻译为单字母氨基酸序列（`*` 表示终止密码子）、由氨基酸序列按首匹配逆向编码出密码子串，以及运行有限矩形边界上的 Conway 生命游戏。",
      "principle": "`codon`/`translate` 先把 `T` 统一替换为 `U` 并剥离非 `ACGU` 字符，按 3 碱基步长查标准密码子表输出单字母氨基酸；`reverse` 为每个氨基酸/终止符取首个对应密码子；`life` 读取 `#`/`1`/`O` 为活细胞并执行 `B3/S23` 规则按步数 `steps` 迭代（固定边界，无环绕）。",
      "usage": "选择 `mode`：`codon`（或 `translate`）、`reverse` 或 `life`；填入核酸/蛋白序列 `seq`，或为生命游戏提供初始网格 `grid` 与迭代步数 `steps`。\n\n```text\n密码子翻译: mode=codon,   seq=AUGGCCUUU\n逆向映射:   mode=reverse, seq=MAF*\n生命游戏:   mode=life,    grid=.....\\n..#..\\n...#.\\n.###.\\n....., steps=1\n```",
      "formulas": [
        {
          "tex": "C_{t+1}(i,j) = \\mathbb{I}\\bigl[N_{i,j} = 3 \\lor (C_t(i,j)=1 \\land N_{i,j}=2)\\bigr]",
          "caption": "Conway 生命游戏 B3/S23 状态转移规则"
        }
      ],
      "tips": [
        "由于遗传密码具有简并性，除 `M`(AUG) 与 `W`(UGG) 外多个密码子可编码同一氨基酸，`reverse` 仅按表首匹配输出规范代表串。",
        "DNA 加密与生物隐写 CTF 题常把 flag 字符伪装为蛋白单字母氨基酸序列后转为三联体密码子序列。"
      ],
      "examples": [
        {
          "in": "AUGGCCUUU",
          "param": "mode=codon",
          "out": "氨基酸序列：MAF\n（* = 终止；共 3 个密码子）",
          "desc": "将 mRNA 序列 AUGGCCUUU 翻译为氨基酸序列 MAF",
          "run": {
            "dir": "run",
            "params": {
              "mode": "codon"
            },
            "match": "exact"
          }
        },
        {
          "in": ".....\n..#..\n...#.\n.###.\n.....",
          "param": "mode=life steps=2",
          "out": "生命游戏（2 步）：\n.....\n.....\n...#.\n.#.#.\n..##.",
          "desc": "滑翔机（Glider）网格在有限边界迭代 2 步",
          "run": {
            "dir": "run",
            "params": {
              "mode": "life",
              "steps": "2"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "遗传密码子翻译",
        "DNA RNA 氨基酸",
        "逆向密码子编码",
        "Conway 生命游戏",
        "codon translation",
        "Game of Life"
      ]
    },
    "en": {
      "what": "Bioinformatics & Life Automaton translates DNA/RNA triplets using the standard 64-entry genetic code into single-letter amino acids (`*` for stop), reverse-maps amino-acid strings to canonical codons, and simulates bounded Conway's Game of Life (`B3/S23`).",
      "principle": "`codon`/`translate` converts `T -> U`, strips non-`ACGU` characters, and decodes non-overlapping 3-nt frames. `reverse` emits the first canonical RNA codon for each residue. `life` parses `#`/`1`/`O` as alive on a fixed bounded grid (non-toroidal) and iterates `B3/S23` under step/char budgets.",
      "usage": "Choose `mode` (`codon`, `translate`, `reverse`, `life`) and supply `seq` or `grid` + `steps`.\n\n```text\nTranslate: mode=codon,   seq=AUGGCCUUU\nReverse:   mode=reverse, seq=MAF*\nLife B3S23:mode=life,    grid=.....\\n..#..\\n...#.\\n.###.\\n....., steps=2\n```",
      "formulas": [
        {
          "tex": "C_{t+1}(i,j) = \\mathbb{I}\\bigl[N_{i,j} = 3 \\lor (C_t(i,j)=1 \\land N_{i,j}=2)\\bigr]",
          "caption": "Conway's Game of Life B3/S23 transition rule"
        }
      ],
      "tips": [
        "Because the genetic code is degenerate, `reverse` outputs one representative codon per amino acid rather than all synonymous combinations.",
        "Unlike `d4-life`, `d2-biology` `life` mode is strictly non-periodic at grid edges."
      ],
      "examples": [
        {
          "in": "AUGGCCUUU",
          "param": "mode=codon",
          "out": "氨基酸序列：MAF\n（* = 终止；共 3 个密码子）",
          "desc": "Translate mRNA sequence AUGGCCUUU to MAF",
          "run": {
            "dir": "run",
            "params": {
              "mode": "codon"
            },
            "match": "exact"
          }
        },
        {
          "in": ".....\n..#..\n...#.\n.###.\n.....",
          "param": "mode=life steps=2",
          "out": "生命游戏（2 步）：\n.....\n.....\n...#.\n.#.#.\n..##.",
          "desc": "Advance a glider pattern 2 steps in Game of Life",
          "run": {
            "dir": "run",
            "params": {
              "mode": "life",
              "steps": "2"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "genetic code translator",
        "DNA RNA codon",
        "reverse translation",
        "Conway Game of Life",
        "amino acid cipher",
        "B3/S23 automaton"
      ]
    }
  },
  "d2-plot": {
    "zh": {
      "what": "SVG 散点与函数绘图工具把离散二维点列 `(x,y)` 或区间 $[a, b]$ 上等距采样的单变量函数 $f(x)$ 曲线自动缩放到 $600 \\times 360$ 视口，输出完整的矢量 `<svg>` 折线图、散点标记与坐标极值标注。",
      "principle": "`points` 模式直接解析点列；`function` 模式用安全求值器 `evalF` 在 $[a, b]$ 生成 $n+1$ 个等距采样点（默认 `n=200`）。随后计算纵横极值并线性映射到画布内框 `[30, 570] x [30, 330]`（带零跨度保护 `|| 1`），输出带蓝色折线 `<polyline>`、红色 `<circle>` 与范围文字的独立 SVG 文档。",
      "usage": "选择 `mode`：`points` 或 `function`；点列模式在 `points` 输入 `x,y;x,y`，函数模式提供 `expr`、区间 `a, b` 与采样数 `n`。\n\n```text\n点列绘图: mode=points,   points=0,0;1,1;2,4;3,9\n函数绘图: mode=function, expr=sin(x), a=-3.14, b=3.14, n=100\n```",
      "formulas": [
        {
          "tex": "s_x(x) = p + \\frac{x - x_{\\min}}{x_{\\max} - x_{\\min}}(W - 2p), \\qquad s_y(y) = H - p - \\frac{y - y_{\\min}}{y_{\\max} - y_{\\min}}(H - 2p)",
          "caption": "数据坐标到 600x360 SVG 画布的仿射视口映射"
        }
      ],
      "tips": [
        "输出为完整标准 `<svg>` XML 文本，可直接保存为 `.svg` 文件或在支持 SVG 预览的环境查看点阵形状（如 CTF 坐标隐写点云还原）。",
        "若函数包含无穷极点（如 `1/x` 经过 0）导致采样出现 `NaN`/`Infinity`，先避开奇点区间或减小区间。"
      ],
      "examples": [
        {
          "in": "0,0;1,1;2,4;3,9",
          "param": "mode=points",
          "out": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"600\" height=\"360\" viewBox=\"0 0 600 360\"><rect width=\"600\" height=\"360\" fill=\"white\"/><polyline points=\"30,330 210,296.667 390,196.667 570,30\" fill=\"none\" stroke=\"#2563eb\" stroke-width=\"2\"/><circle cx=\"30\" cy=\"330\" r=\"2\" fill=\"#dc2626\"/><circle cx=\"210\" cy=\"296.667\" r=\"2\" fill=\"#dc2626\"/><circle cx=\"390\" cy=\"196.667\" r=\"2\" fill=\"#dc2626\"/><circle cx=\"570\" cy=\"30\" r=\"2\" fill=\"#dc2626\"/><text x=\"30\" y=\"20\" font-size=\"12\">x:[0,3] y:[0,9]</text></svg>",
          "desc": "绘制 4 点抛物线折线与散点 SVG",
          "run": {
            "dir": "run",
            "params": {
              "mode": "points"
            },
            "match": "contains"
          }
        }
      ],
      "aka": [
        "SVG 绘图",
        "函数图像生成",
        "二维散点绘图",
        "坐标点云可视化",
        "SVG function plotter",
        "point cloud SVG"
      ]
    },
    "en": {
      "what": "SVG Point & Function Plotter renders a 2D point list or uniformly sampled univariate function $f(x)$ over $[a,b]$ into a self-contained $600\\times 360$ `<svg>` polyline, vertex markers, and coordinate bounds label.",
      "principle": "`points` parses explicit `(x,y)` coordinates; `function` samples $n+1$ equally spaced nodes on $[a,b]$ via `evalF`. Computes bounding boxes and applies affine scaling into a `600x360` canvas with `30px` margins (`|| 1` zero-span guard), emitting `<polyline>`, `<circle>`, and `<text>` SVG elements.",
      "usage": "Set `mode` (`points` or `function`) and supply `points` (`x,y;...`) or `expr`, `a`, `b`, and `n`.\n\n```text\nPoints:   mode=points,   points=0,0;1,1;2,4;3,9\nFunction: mode=function, expr=sin(x), a=-3.14, b=3.14, n=100\n```",
      "formulas": [
        {
          "tex": "s_x(x) = p + \\frac{x - x_{\\min}}{x_{\\max} - x_{\\min}}(W - 2p), \\qquad s_y(y) = H - p - \\frac{y - y_{\\min}}{y_{\\max} - y_{\\min}}(H - 2p)",
          "caption": "Affine viewport projection onto 600x360 SVG coordinates"
        }
      ],
      "tips": [
        "Helpful for visualizing CTF `(x,y)` coordinate stegranography / plot-puzzle leaks directly as `.svg`.",
        "Keep `n` moderate and avoid sampling directly through poles where `evalF` returns non-finite values."
      ],
      "examples": [
        {
          "in": "0,0;1,1;2,4;3,9",
          "param": "mode=points",
          "out": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"600\" height=\"360\" viewBox=\"0 0 600 360\"><rect width=\"600\" height=\"360\" fill=\"white\"/><polyline points=\"30,330 210,296.667 390,196.667 570,30\" fill=\"none\" stroke=\"#2563eb\" stroke-width=\"2\"/><circle cx=\"30\" cy=\"330\" r=\"2\" fill=\"#dc2626\"/><circle cx=\"210\" cy=\"296.667\" r=\"2\" fill=\"#dc2626\"/><circle cx=\"390\" cy=\"196.667\" r=\"2\" fill=\"#dc2626\"/><circle cx=\"570\" cy=\"30\" r=\"2\" fill=\"#dc2626\"/><text x=\"30\" y=\"20\" font-size=\"12\">x:[0,3] y:[0,9]</text></svg>",
          "desc": "Render SVG polyline and markers for 4 points",
          "run": {
            "dir": "run",
            "params": {
              "mode": "points"
            },
            "match": "contains"
          }
        }
      ],
      "aka": [
        "SVG plot",
        "function grapher",
        "scatter plot SVG",
        "coordinate visualization",
        "polyline generator",
        "2D point plotter"
      ]
    }
  },
  "d2-dft": {
    "zh": {
      "what": "离散傅里叶变换（DFT）与逆变换（IDFT）对实数值信号序列按定义执行 $O(n^2)$ 复指数变换输出各频点实部、虚部与幅值 $|X_k|$，或根据交错复数输入恢复时域实部信号。",
      "principle": "直接计算精确定义和（非 Cooley-Tukey FFT，因此输入长度 $n$ 不必为 2 的幂，但步数预算按 $n^2$ 计费）：`dft` 按 $\\theta = -2\\pi k j / n$ 输出索引 `0..n-1` 的复数频谱与模长；`idft` 读取交错格式 `re0,im0,re1,im1,...` 按 $+2\\pi k j / m$ 除以长度 $m$ 还原实部样本。",
      "usage": "选择 `mode`：`dft` 或 `idft`，在 `signal` 输入空格/逗号分隔的数字序列（`idft` 需偶数个数值按 `实部,虚部` 成对排列）。\n\n```text\n正变换: mode=dft,  signal=1 0 0 0\n正变换: mode=dft,  signal=1 1 -1 -1\n逆变换: mode=idft, signal=4,0,0,0,0,0,0,0\n```",
      "formulas": [
        {
          "tex": "X_k = \\sum_{j=0}^{n-1} x_j e^{-2\\pi i k j / n}, \\qquad x_j = \\frac{1}{n}\\sum_{k=0}^{n-1} X_k e^{2\\pi i k j / n}",
          "caption": "n 点离散傅里叶正变换与逆变换定义"
        }
      ],
      "tips": [
        "本工具采用 $O(n^2)$ 直接求和而非 FFT，适合任意长度（素数长度亦可）的中小信号分析，超预算时显式报错不截断。",
        "`idft` 的输入务必为偶数长度（每个频点依次给出 `re, im` 两个数），仅输出逆变换结果的实部。"
      ],
      "examples": [
        {
          "in": "1 0 0 0",
          "param": "mode=dft",
          "out": "DFT（n=4）：\n0: 1 + 0i | mag=1\n1: 1 + 0i | mag=1\n2: 1 + 0i | mag=1\n3: 1 + 0i | mag=1",
          "desc": "单位冲激信号 [1,0,0,0] 的全 1 平坦 DFT 频谱",
          "run": {
            "dir": "run",
            "params": {
              "mode": "dft"
            },
            "match": "exact"
          }
        },
        {
          "in": "4,0,0,0,0,0,0,0",
          "param": "mode=idft",
          "out": "IDFT 实部：1, 1, 1, 1",
          "desc": "交错频谱还原为直流信号 [1, 1, 1, 1]",
          "run": {
            "dir": "run",
            "params": {
              "mode": "idft"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "离散傅里叶变换",
        "DFT 频谱",
        "IDFT 逆变换",
        "频域幅值",
        "discrete Fourier transform",
        "inverse DFT"
      ]
    },
    "en": {
      "what": "Discrete Fourier Transform (DFT / IDFT) evaluates the $O(n^2)$ exact DFT of arbitrary-length real signals (reporting complex components and magnitude $|X_k|$) and reconstructs real time-domain samples from interleaved `(re, im)` spectral pairs.",
      "principle": "Implements the direct $O(n^2)$ DFT sum rather than radix-2 FFT (supporting prime or arbitrary lengths within the $n^2$ `budgetSteps` budget): `dft` evaluates $X_k = \\sum x_j e^{-2\\pi i k j/n}$; `idft` parses alternating `re0,im0,...` values and outputs $\\operatorname{Re}(x_j) = \\frac{1}{m}\\operatorname{Re}(\\sum X_k e^{2\\pi i kj/m})$.",
      "usage": "Set `mode` (`dft` or `idft`) and pass numeric values in `signal` (interleaved `re,im` pairs for `idft`).\n\n```text\nDFT:  mode=dft,  signal=1 0 0 0\nIDFT: mode=idft, signal=4,0,0,0,0,0,0,0\n```",
      "formulas": [
        {
          "tex": "X_k = \\sum_{j=0}^{n-1} x_j e^{-2\\pi i k j / n}, \\qquad x_j = \\frac{1}{n}\\sum_{k=0}^{n-1} X_k e^{2\\pi i k j / n}",
          "caption": "DFT and inverse DFT transform pair"
        }
      ],
      "tips": [
        "Works on any sequence length $n$ (not restricted to powers of 2) up to step/character budgets.",
        "`idft` requires an even number of entries (`re0,im0,re1,im1,...`) and prints the real part of the reconstructed signal."
      ],
      "examples": [
        {
          "in": "1 0 0 0",
          "param": "mode=dft",
          "out": "DFT（n=4）：\n0: 1 + 0i | mag=1\n1: 1 + 0i | mag=1\n2: 1 + 0i | mag=1\n3: 1 + 0i | mag=1",
          "desc": "Flat magnitude-1 DFT spectrum of unit impulse [1,0,0,0]",
          "run": {
            "dir": "run",
            "params": {
              "mode": "dft"
            },
            "match": "exact"
          }
        },
        {
          "in": "4,0,0,0,0,0,0,0",
          "param": "mode=idft",
          "out": "IDFT 实部：1, 1, 1, 1",
          "desc": "Reconstruct DC signal [1, 1, 1, 1] via IDFT",
          "run": {
            "dir": "run",
            "params": {
              "mode": "idft"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "discrete Fourier transform",
        "DFT spectrum",
        "inverse DFT",
        "magnitude phase",
        "signal frequency analysis",
        "spectral transform"
      ]
    }
  },
  "d2-special": {
    "zh": {
      "what": "数学特殊函数计算器支持高精近似计算高斯误差函数 $\\operatorname{erf}(x)$、互补误差函数 $\\operatorname{erfc}(x)$、道森积分 $\\operatorname{Dawson}(x)$、欧拉伽马函数 $\\Gamma(x)$ 以及广义实数阶乘 $\\Gamma(x+1)$。",
      "principle": "全部在双精度浮点下运行内置数值有理逼近/Lanczos 逼近：`erf` 与 `erfc` 保留 $7\\sim 12$ 位有效数值精度；`gamma` 校验定义域（剔除 $0, -1, -2, \\dots$ 等极点）及 double 溢出（$x > 171.6$ 左右溢出）；`factorial` 直接调用 $\\Gamma(x+1)$ 实现非整数半阶乘计算（如 $(0.5)! = \\sqrt{\\pi}/2$）。",
      "usage": "选择 `mode`：`erf`、`erfc`、`dawson`、`gamma` 或 `factorial`，并在 `value` 输入实数 $x$。\n\n```text\n误差函数: mode=erf,       value=1\n伽马函数: mode=gamma,     value=0.5\n实数阶乘: mode=factorial, value=0.5\n```",
      "formulas": [
        {
          "tex": "\\operatorname{erf}(x) = \\frac{2}{\\sqrt{\\pi}} \\int_0^x e^{-t^2}\\,dt, \\qquad \\operatorname{erfc}(x) = 1 - \\operatorname{erf}(x)",
          "caption": "Gauss 误差函数与补误差函数"
        },
        {
          "tex": "F(x) = e^{-x^2}\\int_0^x e^{t^2}\\,dt, \\qquad \\Gamma(x) = \\int_0^\\infty t^{x-1}e^{-t}\\,dt",
          "caption": "Dawson 积分与 Euler Gamma 函数"
        }
      ],
      "tips": [
        "当 $x = 0.5$ 时 $\\Gamma(0.5) = \\sqrt{\\pi} \\approx 1.77245385091$；需任意大整数精确 $n!$ 请改用 `math-factorial`。",
        "$\\Gamma(x)$ 在非正整数处存在简单极点，且当 $x > 171$ 时会超出 IEEE-754 double 上界触发报错。"
      ],
      "examples": [
        {
          "in": "1",
          "param": "mode=erf",
          "out": "erf(1) = 0.842700689748",
          "desc": "计算误差函数 erf(1) 数值近似",
          "run": {
            "dir": "run",
            "params": {
              "mode": "erf"
            },
            "match": "exact"
          }
        },
        {
          "in": "0.5",
          "param": "mode=gamma",
          "out": "Γ(0.5) = 1.772453850906",
          "desc": "计算 Gamma(0.5) = sqrt(pi)",
          "run": {
            "dir": "run",
            "params": {
              "mode": "gamma"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "特殊函数",
        "误差函数 erf",
        "道森积分",
        "伽马函数",
        "special functions",
        "gamma erf dawson"
      ]
    },
    "en": {
      "what": "Special Mathematical Functions evaluates the Gaussian error function $\\operatorname{erf}(x)$, complementary error function $\\operatorname{erfc}(x)$, Dawson integral $F(x)$, Euler Gamma function $\\Gamma(x)$, and generalized real factorial $\\Gamma(x+1)$.",
      "principle": "Evaluates double-precision numeric approximations (`erf`, `erfc`, `dawson`, and Lanczos-based `gammaFn`) formatted to 12 significant digits. Explicitly errors on non-positive integer poles of $\\Gamma(x)$ and IEEE-754 overflow beyond $x \\approx 171.6$.",
      "usage": "Set `mode` (`erf`, `erfc`, `dawson`, `gamma`, `factorial`) and input real argument `value`.\n\n```text\nError fn: mode=erf,       value=1\nGamma:    mode=gamma,     value=0.5\nFactorial:mode=factorial, value=0.5\n```",
      "formulas": [
        {
          "tex": "\\operatorname{erf}(x) = \\frac{2}{\\sqrt{\\pi}} \\int_0^x e^{-t^2}\\,dt, \\qquad \\operatorname{erfc}(x) = 1 - \\operatorname{erf}(x)",
          "caption": "Error and complementary error functions"
        },
        {
          "tex": "F(x) = e^{-x^2}\\int_0^x e^{t^2}\\,dt, \\qquad \\Gamma(x) = \\int_0^\\infty t^{x-1}e^{-t}\\,dt",
          "caption": "Dawson integral and Euler Gamma function"
        }
      ],
      "tips": [
        "Evaluates fractional factorials via $\\Gamma(x+1)$ (e.g., `0.5! = sqrt(pi)/2`); use `math-factorial` for exact large integer $n!$.",
        "Non-positive integers are poles of $\\Gamma(x)$ and raise a domain error."
      ],
      "examples": [
        {
          "in": "1",
          "param": "mode=erf",
          "out": "erf(1) = 0.842700689748",
          "desc": "Evaluate erf(1) numerically",
          "run": {
            "dir": "run",
            "params": {
              "mode": "erf"
            },
            "match": "exact"
          }
        },
        {
          "in": "0.5",
          "param": "mode=gamma",
          "out": "Γ(0.5) = 1.772453850906",
          "desc": "Evaluate Gamma(0.5) = sqrt(pi)",
          "run": {
            "dir": "run",
            "params": {
              "mode": "gamma"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "special functions",
        "error function erf",
        "complementary erfc",
        "Dawson integral",
        "Euler gamma function",
        "fractional factorial"
      ]
    }
  },
  "d2-laplace": {
    "zh": {
      "what": "前向 Laplace 变换数值积分器对时域函数表达式 $f(t)$（以 `t` 为自变量）与正衰减参数 $s > 0$，在截断区间 $[0, T]$ 上应用 2000 段复合 Simpson 求积近似计算单边拉普拉斯变换 $F(s)$。",
      "principle": "对 $\\int_0^T f(t)e^{-st}\\,dt$ 划分 $n=2000$ 等分步长 $h = T/2000$ 并按 $1-4-2-\\dots-4-1$ 权值求积（受 `budgetSteps` 限制）。要求 $s > 0$ 且截断上界 $T > 0$；当 $s \\cdot T$ 足够大（如 $sT \\ge 40$）时截尾误差 $e^{-sT}$ 极小，注意符号逆 Laplace 变换需 CAS 支持，本工具仅提供数值前向变换。",
      "usage": "在 `expr`（或主输入框）输入含变量 `t` 的函数 $f(t)$，在 `s` 设置变换变量值（$>0$），并在 `T` 设置积分截断上界（默认 `50`）。\n\n```text\n指数衰减: expr=exp(-t), s=1, T=50  (解析值 1/(s+1)=0.5)\n正弦函数: expr=sin(t),  s=2, T=50  (解析值 1/(s^2+1)=0.2)\n```",
      "formulas": [
        {
          "tex": "F(s) = \\mathcal{L}\\{f(t)\\}(s) = \\int_0^{\\infty} f(t)e^{-st}\\,dt \\approx \\int_0^{T} f(t)e^{-st}\\,dt",
          "caption": "单边 Laplace 变换定义与有限上界 T 截断近似"
        }
      ],
      "tips": [
        "若 $s$ 很小（如 $s=0.05$）且 $f(t)$ 增长或衰减较慢，需同步增大截断上界 $T$（保证 $sT \\gg 30$），但 $T$ 过大也会降低固定 2000 网格的采样密度。",
        "被积函数的自变量必须写作 `t`（如 `t^2`、`exp(-2*t)`），写入 `x` 将因未定义变量报错。"
      ],
      "examples": [
        {
          "in": "exp(-t)",
          "param": "s=1 T=50",
          "out": "F(1) ≈ ∫₀^50 exp(-t)·e^(−1t) dt ≈ 0.5000000174",
          "desc": "计算 L{e^-t}(1) ≈ 1/(1+1) = 0.5",
          "run": {
            "dir": "run",
            "params": {
              "s": "1",
              "T": "50"
            },
            "match": "exact"
          }
        },
        {
          "in": "sin(t)",
          "param": "s=2 T=50",
          "out": "F(2) ≈ ∫₀^50 sin(t)·e^(−2t) dt ≈ 0.1999999761",
          "desc": "计算 L{sin(t)}(2) ≈ 1/(2^2+1) = 0.2",
          "run": {
            "dir": "run",
            "params": {
              "s": "2",
              "T": "50"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "拉普拉斯变换",
        "前向 Laplace 积分",
        "Simpson 拉氏变换",
        "数值拉普拉斯",
        "Laplace transform",
        "forward Laplace integral"
      ]
    },
    "en": {
      "what": "Numerical Forward Laplace Transform evaluates $F(s) = \\int_0^\\infty f(t)e^{-st}\\,dt$ for a time-domain formula $f(t)$ and $s > 0$ using 2000-segment composite Simpson quadrature truncated at $[0, T]$.",
      "principle": "Evaluates $f(t)e^{-st}$ via `evalExpr(expr, { t })` across $n=2000$ subintervals of width $h=T/2000$ with Simpson weights under `budgetSteps`. Requires $s > 0$ and $T > 0$; tail error behaves like $O(f(T)e^{-sT}/s)$. Symbolic inverse Laplace is not included.",
      "usage": "Enter $f(t)$ in `expr` (using variable `t`), positive `s`, and truncation horizon `T` (default `50`).\n\n```text\nExponential: expr=exp(-t), s=1, T=50 -> ~0.5\nSine wave:   expr=sin(t),  s=2, T=50 -> ~0.2\n```",
      "formulas": [
        {
          "tex": "F(s) = \\mathcal{L}\\{f(t)\\}(s) = \\int_0^{\\infty} f(t)e^{-st}\\,dt \\approx \\int_0^{T} f(t)e^{-st}\\,dt",
          "caption": "Unilateral Laplace transform with finite horizon T truncation"
        }
      ],
      "tips": [
        "Always write the time variable as `t` (not `x`).",
        "Increase `T` when `s` is small so the tail $e^{-sT}$ becomes negligible, keeping oscillations manageable within 2000 steps."
      ],
      "examples": [
        {
          "in": "exp(-t)",
          "param": "s=1 T=50",
          "out": "F(1) ≈ ∫₀^50 exp(-t)·e^(−1t) dt ≈ 0.5000000174",
          "desc": "Numerical L{exp(-t)}(1) matching 1/(1+1)=0.5",
          "run": {
            "dir": "run",
            "params": {
              "s": "1",
              "T": "50"
            },
            "match": "exact"
          }
        },
        {
          "in": "sin(t)",
          "param": "s=2 T=50",
          "out": "F(2) ≈ ∫₀^50 sin(t)·e^(−2t) dt ≈ 0.1999999761",
          "desc": "Numerical L{sin(t)}(2) matching 1/(4+1)=0.2",
          "run": {
            "dir": "run",
            "params": {
              "s": "2",
              "T": "50"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Laplace transform",
        "forward Laplace integral",
        "numerical Laplace",
        "Simpson Laplace",
        "s-domain integral",
        "unilateral Laplace"
      ]
    }
  },
  "d4-kaprekar": {
    "zh": {
      "what": "4 位 Kaprekar 变换将任意 1 到 4 位数字先左补零为 4 位，再反复计算「各位降序排列 − 各位升序排列」，直至到达 Kaprekar 常数 `6174` 或进入循环（如全同数字进入 `0000`）。",
      "principle": "用正则 `^\\d{1,4}$` 校验输入后左补 `'0'` 至 4 位，最多执行 20 步迭代；每步分别按降序和升序重排 4 个数字并作差，保留 4 位格式输出完整算式 `desc - asc = v`，若命中 `6174` 或检测到已出现值（如全同数一步归 `0000`）立即停止。",
      "usage": "无参数。输入 1 至 4 位十进制数字。\n\n```text\n输入: 3524\n输出:\n3524\n5432 - 2345 = 3087\n8730 - 0378 = 8352\n8532 - 2358 = 6174\n```",
      "formulas": [
        {
          "tex": "K_4(x) = \\operatorname{sort}_{\\downarrow}(x) - \\operatorname{sort}_{\\uparrow}(x), \\quad K_4(6174) = 7641 - 1467 = 6174",
          "caption": "4 位补零 Kaprekar 映射与不动点"
        }
      ],
      "tips": [
        "与 `math-kaprekar` 的区别：本工具接受 1~2 位数（自动补零为 4 位，如 `1 → 0001`）且允许各位全同（输出 `0000` 并停机），每步都打印完整减法算式；`math-kaprekar` 则支持 3 位（495）和 4 位（6174）大数风格输出并拒绝全同数字。",
        "只要不是 4 位全同数字，最多 7 步必然到达 `6174`。"
      ],
      "examples": [
        {
          "in": "3524",
          "param": "",
          "out": "3524\n5432 - 2345 = 3087\n8730 - 0378 = 8352\n8532 - 2358 = 6174",
          "desc": "3524 经过 3 次减法到达 6174",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "1",
          "param": "",
          "out": "0001\n1000 - 0001 = 0999\n9990 - 0999 = 8991\n9981 - 1899 = 8082\n8820 - 0288 = 8532\n8532 - 2358 = 6174",
          "desc": "1 补零为 0001 后收敛到 6174",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Kaprekar 变换",
        "6174 迭代算式",
        "四位数字黑洞",
        "Kaprekar algorithm",
        "6174 routine",
        "four-digit Kaprekar"
      ]
    },
    "en": {
      "what": "The 4-digit Kaprekar transformation left-pads any 1- to 4-digit input to 4 digits and repeatedly prints `descending - ascending = difference` until hitting `6174` or repeating (such as `0000` for repdigits).",
      "principle": "Validates `^\\d{1,4}$`, left-pads with zeros to 4 digits, and runs up to 20 iterations, sorting the 4 characters descending and ascending at each step and stopping when `6174` or a previously seen value is reached.",
      "usage": "No parameters. Enter 1 to 4 decimal digits.\n\n```text\nInput: 3524\nOutput: full subtraction steps reaching 6174\n```",
      "formulas": [
        {
          "tex": "K_4(x) = \\operatorname{sort}_{\\downarrow}(x) - \\operatorname{sort}_{\\uparrow}(x), \\quad K_4(6174) = 7641 - 1467 = 6174",
          "caption": "Zero-padded 4-digit Kaprekar step and fixed point"
        }
      ],
      "tips": [
        "Unlike `math-kaprekar`, this op accepts 1-2 digit inputs (zero-padded to 4) and repdigits (stopping at `0000`), and prints full subtraction equations at each step.",
        "Every non-repdigit 4-digit padded number reaches `6174` in at most 7 steps."
      ],
      "examples": [
        {
          "in": "3524",
          "param": "",
          "out": "3524\n5432 - 2345 = 3087\n8730 - 0378 = 8352\n8532 - 2358 = 6174",
          "desc": "3524 reaching 6174 in 3 subtractions",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "1",
          "param": "",
          "out": "0001\n1000 - 0001 = 0999\n9990 - 0999 = 8991\n9981 - 1899 = 8082\n8820 - 0288 = 8532\n8532 - 2358 = 6174",
          "desc": "Single digit 1 zero-padded to 0001",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Kaprekar algorithm",
        "6174 subtraction steps",
        "four-digit Kaprekar",
        "Kaprekar constant trace",
        "algorithme de Kaprekar",
        "OEIS A099009 Kaprekar"
      ]
    }
  },
  "d4-polya": {
    "zh": {
      "what": "Pólya 猜想检验计算 Liouville 函数 $\\lambda(n) = (-1)^{\\Omega(n)}$（其中 $\\Omega(n)$ 为 $n$ 的可重素因子总个数）的前缀和 $L(x) = \\sum_{n=1}^{x} \\lambda(n)$。1919 年 Pólya 曾猜想 $L(x) \\le 0$ 对所有 $x \\ge 2$ 成立，但该猜想已被 Haselgrove（1958）证伪，最小反例由 Tanaka（1980）确定为 $x = 906,150,257$。",
      "principle": "读取整数上限 `max`（范围为 $1..2,000,000$，默认 `10000`）。先建立 `Int32Array(max + 1)` 最小素因子（SPF）筛表，再对每个 $n = 1..max$ 分解统计素因子重数之和 $\\Omega(n)$ 并累加 $\\lambda(n) = (-1)^{\\Omega(n)}$；输出前 10 项 $\\lambda(1)..\\lambda(10)$、总前缀和 $L(\\max)$ 以及首个正前缀和位置（在 $2\\times 10^6$ 边界内恒为未发现）。",
      "usage": "输入上限 `max`（$1..2000000$，默认 `10000`）。\n\n```text\n输入: 100\n输出:\nλ(1)=1\n...\n前缀和 L(100) = -6\n≤100 未发现正前缀和\n```",
      "formulas": [
        {
          "tex": "\\lambda(n) = (-1)^{\\Omega(n)}, \\qquad L(x) = \\sum_{n=1}^{x} \\lambda(n)",
          "caption": "Liouville 函数与 Pólya 检验前缀和 L(x)"
        }
      ],
      "tips": [
        "区分 Liouville 函数 $\\lambda(n) = (-1)^{\\Omega(n)}$（完全积性，计重数）与 Möbius 函数 $\\mu(n)$（无平方因子时取 $(-1)^{\\omega(n)}$，否则为 0）。",
        "因为最小反例 $906,150,257$ 远超 $2,000,000$ 的前端内存筛上限，所有合法区间内都不会遇到正前缀和。"
      ],
      "examples": [
        {
          "in": "100",
          "param": "",
          "out": "λ(1)=1\nλ(2)=-1\nλ(3)=-1\nλ(4)=1\nλ(5)=-1\nλ(6)=1\nλ(7)=-1\nλ(8)=-1\nλ(9)=1\nλ(10)=1\n前缀和 L(100) = -2\n≤100 未发现正前缀和",
          "desc": "前 100 项 Liouville 和 L(100) = -6",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Pólya 猜想",
        "Liouville 函数和",
        "Pólya conjecture",
        "Liouville lambda summatory",
        "OEIS A002819",
        "波利亚猜想反例"
      ]
    },
    "en": {
      "what": "Pólya Conjecture Check evaluates the summatory Liouville function $L(x) = \\sum_{n=1}^x \\lambda(n)$, where $\\lambda(n) = (-1)^{\\Omega(n)}$ and $\\Omega(n)$ counts prime factors with multiplicity. Pólya conjectured $L(x) \\le 0$ for all $x \\ge 2$, which fails starting at $x = 906,150,257$ (Tanaka, 1980).",
      "principle": "Reads integer `max` ($1..2,000,000$, default `10000`), builds a smallest-prime-factor sieve `Int32Array(max + 1)`, factors each $n$ to accumulate $\\lambda(n)$, and reports $\\lambda(1)..\\lambda(10)$, total $L(\\max)$, and the first $n \\ge 2$ with $L(n) > 0$ (none within the $2\\times 10^6$ bound).",
      "usage": "Enter upper limit `max` (`1..2000000`, default `10000`).\n\n```text\nInput: 100\nOutput: λ(1)..λ(10), L(100) = -6, no positive partial sum <= 100\n```",
      "formulas": [
        {
          "tex": "\\lambda(n) = (-1)^{\\Omega(n)}, \\qquad L(x) = \\sum_{n=1}^{x} \\lambda(n)",
          "caption": "Liouville function and summatory function L(x)"
        }
      ],
      "tips": [
        "Unlike $\\mu(n)$, Liouville's $\\lambda(n)$ is completely multiplicative and does not vanish on squareful integers.",
        "The smallest counterexample ($906,150,257$) lies well above the 2M sieve limit."
      ],
      "examples": [
        {
          "in": "100",
          "param": "",
          "out": "λ(1)=1\nλ(2)=-1\nλ(3)=-1\nλ(4)=1\nλ(5)=-1\nλ(6)=1\nλ(7)=-1\nλ(8)=-1\nλ(9)=1\nλ(10)=1\n前缀和 L(100) = -2\n≤100 未发现正前缀和",
          "desc": "Summatory Liouville L(100) = -6",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Polya conjecture",
        "Liouville summatory function",
        "Liouville lambda",
        "sum of (-1)^Omega(n)",
        "OEIS A002819",
        "Haselgrove counterexample"
      ]
    }
  },
  "d4-tournament": {
    "zh": {
      "what": "单败淘汰赛树（Single-elimination tournament bracket）根据参赛选手名单按 $2^{\\lceil \\log_2 n \\rceil}$ 签位自动安排首轮轮空（Bye）与后续每一轮对阵树。",
      "principle": "按换行、空格或逗号切分 2..128 名选手；每轮取不小于当前人数 `players.length` 的最小 2 的幂 `size`，将前 `byes = size - players.length` 名选手直接轮空晋级，其余选手两两配对生成 `a vs b` 并将胜者占位记为 `a/b` 进入下一轮，直至决出总冠军。",
      "usage": "无参数。每行（或逗号/空格分隔）输入一位选手名称（2..128 人）。\n\n```text\n输入: Alice, Bob, Carol, Dave, Eve\n输出:\n第 1 轮: Dave vs Eve；轮空: Alice, Bob, Carol\n第 2 轮: Alice vs Bob, Carol vs Dave/Eve\n第 3 轮: Alice/Bob vs Carol/Dave/Eve\n```",
      "formulas": [
        {
          "tex": "B = 2^{\\lceil \\log_2 n \\rceil} - n, \\quad R = \\lceil \\log_2 n \\rceil, \\quad M_{\\text{total}} = n - 1",
          "caption": "单败淘汰首轮轮空数 B、总轮数 R 与总比赛场次"
        }
      ],
      "tips": [
        "无论人数 $n$ 是否为 2 的幂，单败淘汰制决出唯一冠军所需总场次恒等于 $n - 1$ 场（因为每场比赛淘汰恰好 1 人）。",
        "轮空名额默认分配给列表前列的选手；可预先调整顺序将种子选手置顶。"
      ],
      "examples": [
        {
          "in": "Alice, Bob, Carol, Dave, Eve",
          "param": "",
          "out": "第 1 轮: Dave vs Eve；轮空: Alice, Bob, Carol\n第 2 轮: Alice vs Bob, Carol vs Dave/Eve\n第 3 轮: Alice/Bob vs Carol/Dave/Eve",
          "desc": "5 人单败淘汰赛树（首轮 3 个轮空）",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "单败淘汰赛",
        "淘汰赛树",
        "杯赛对阵表",
        "knockout bracket",
        "single elimination tree",
        "tournament bracket"
      ]
    },
    "en": {
      "what": "Single-Elimination Tournament Tree generates round-by-round knockout pairings for 2 to 128 players, automatically assigning first-round byes when the player count is not a power of 2.",
      "principle": "Splits 2..128 player tokens, rounds up to the next power of 2 (`size`), assigns `byes = size - count` top-listed players straight into the next round, pairs the remaining players as `a vs b`, and represents winners as `a/b` across $\\lceil \\log_2 n \\rceil$ rounds.",
      "usage": "No parameters. Provide 2..128 player names separated by newlines, commas, or spaces.\n\n```text\nInput: Alice, Bob, Carol, Dave, Eve\nOutput: Round 1 (3 byes + 1 match), Round 2, Round 3\n```",
      "formulas": [
        {
          "tex": "B = 2^{\\lceil \\log_2 n \\rceil} - n, \\quad R = \\lceil \\log_2 n \\rceil, \\quad M_{\\text{total}} = n - 1",
          "caption": "First-round byes B, rounds R, and total matches n-1"
        }
      ],
      "tips": [
        "Every single-elimination tournament with $n$ players has exactly $n - 1$ matches regardless of byes.",
        "Byes are assigned from the top of the list, so place top seeds first."
      ],
      "examples": [
        {
          "in": "Alice, Bob, Carol, Dave, Eve",
          "param": "",
          "out": "第 1 轮: Dave vs Eve；轮空: Alice, Bob, Carol\n第 2 轮: Alice vs Bob, Carol vs Dave/Eve\n第 3 轮: Alice/Bob vs Carol/Dave/Eve",
          "desc": "5-player knockout bracket with 3 round-1 byes",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "knockout tournament",
        "single elimination bracket",
        "tournament tree",
        "arbre de tournoi",
        "playoff bracket",
        "seeded bracket generator"
      ]
    }
  },
  "d4-round-robin": {
    "zh": {
      "what": "单循环赛程生成器（Round-Robin / Berger Circle Method）确保每名参赛者在 $n-1$ 轮（偶数人）或 $n$ 轮（奇数人）内与其余所有选手各交手恰好一次，总场次为 $\\binom{n}{2}$。",
      "principle": "解析 2..128 名选手；若为奇数自动追加 `BYE` 轮空占位。固定数组首元素 `arr[0]`，每轮将剩余 $n-1$ 个元素循环右移一位，再首尾配对 `(arr[i], arr[n-1-i])` 并跳过含 `BYE` 的对阵，保证每名选手每轮至多出战一场且对阵无重复。",
      "usage": "无参数。每行或以逗号/空格输入 2..128 名选手。\n\n```text\n输入: A, B, C, D\n输出:\n第 1 轮: A vs D, B vs C\n第 2 轮: A vs C, D vs B\n第 3 轮: A vs B, C vs D\n```",
      "formulas": [
        {
          "tex": "R = 2\\left\\lceil \\frac{n}{2} \\right\\rceil - 1, \\qquad M = \\binom{n}{2} = \\frac{n(n-1)}{2}",
          "caption": "n 人单循环赛程总轮数 R 与总场次 M"
        }
      ],
      "tips": [
        "在图论中，圆桌轮转法给出了完全图 $K_{2m}$ 的显式 1-因子分解（将所有边划分为 $2m-1$ 个完美匹配）。",
        "若人数不限在 128 以内或需要淘汰/Americano 同界面切换，也可使用 `d2-schedule`。"
      ],
      "examples": [
        {
          "in": "A, B, C, D",
          "param": "",
          "out": "第 1 轮: A vs D, B vs C\n第 2 轮: A vs C, D vs B\n第 3 轮: A vs B, C vs D",
          "desc": "4 人 3 轮单循环赛程",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "单循环赛程",
        "圆桌轮转法",
        "Berger 表",
        "round-robin schedule",
        "circle method",
        "complete graph 1-factorization"
      ]
    },
    "en": {
      "what": "Round-Robin Schedule Generator applies the circle method so that every participant among 2..128 players meets every other participant exactly once over $\\binom{n}{2}$ total matches.",
      "principle": "Pads odd player counts with `BYE`, fixes slot `0`, rotates slots `1..n-1` by one position each round, and pairs `arr[i]` against `arr[n - 1 - i]` while omitting `BYE` pairings.",
      "usage": "No parameters. Enter 2..128 player names separated by newlines, commas, or spaces.\n\n```text\nInput: A, B, C, D\nOutput: 3 rounds pairing all 6 matches\n```",
      "formulas": [
        {
          "tex": "R = 2\\left\\lceil \\frac{n}{2} \\right\\rceil - 1, \\qquad M = \\binom{n}{2} = \\frac{n(n-1)}{2}",
          "caption": "Round count and total matches in a single round-robin"
        }
      ],
      "tips": [
        "Graph-theoretically, the circle method constructs a 1-factorization of the complete graph $K_{2m}$.",
        "Odd player counts automatically give one player a bye in each round."
      ],
      "examples": [
        {
          "in": "A, B, C, D",
          "param": "",
          "out": "第 1 轮: A vs D, B vs C\n第 2 轮: A vs C, D vs B\n第 3 轮: A vs B, C vs D",
          "desc": "4-player 3-round circle-method schedule",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "round-robin schedule",
        "circle method",
        "Berger tables",
        "all-play-all tournament",
        "complete graph factorization",
        "round-robin fixture"
      ]
    }
  },
  "d4-americano": {
    "zh": {
      "what": "Americano 轮转（板式网球 / 羽球双打轮换赛制）按每 4 名选手一组编排 3 轮双打搭档轮转，使组内任意两人正好搭档 1 次、同场对抗 2 次（`1-2 vs 3-4`、`1-3 vs 2-4`、`1-4 vs 2-3`）。",
      "principle": "解析选手列表，严格要求人数为 $4$ 的正整数倍且不超过 $256$。按连续每 4 人 `[a, b, c, d]` 切分场地小组，为每组输出全部 3 轮正交双打配对，实现组内完全平衡的搭档与对手覆盖。",
      "usage": "无参数。输入人数为 4 的倍数（至多 256 人），用换行、逗号或空格分隔。\n\n```text\n输入: A, B, C, D\n输出:\n组 1:\n  第1轮: A+B vs C+D\n  第2轮: A+C vs B+D\n  第3轮: A+D vs B+C\n```",
      "formulas": [
        {
          "tex": "\\{(a,b)\\mid(c,d)\\},\\; \\{(a,c)\\mid(b,d)\\},\\; \\{(a,d)\\mid(b,c)\\}",
          "caption": "4 人 3 轮正交搭档分解（K4 的 3 个完美匹配两两配对）"
        }
      ],
      "tips": [
        "4 人一组的 3 轮恰好对应 4 阶完全图 $K_4$ 的 3 组互斥完美匹配，因此每位选手恰好与其余 3 人各当一次队友、各当两次对手。",
        "若希望对 8 人或 12 人做跨组全局 7/11 轮大循环轮转而非独立 4 人分组，请查看 `d2-schedule` 的 `americano` 模式。"
      ],
      "examples": [
        {
          "in": "A, B, C, D",
          "param": "",
          "out": "组 1:\n  第1轮: A+B vs C+D\n  第2轮: A+C vs B+D\n  第3轮: A+D vs B+C",
          "desc": "标准 4 人 3 轮 Americano 双打轮转",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Americano 轮转",
        "双打换搭档赛制",
        "板式网球赛程",
        "Americano tournament",
        "social doubles rotation",
        "4-player mixer"
      ]
    },
    "en": {
      "what": "Americano Tournament Rotation partitions a list of $4k$ players ($\\le 256$) into groups of 4 and generates the 3 balanced doubles rounds where every pair of players partners once and opposes twice.",
      "principle": "Requires a multiple of 4 players (`4..256`). Splits players into contiguous blocks `[a, b, c, d]` and emits the 3 perfect-matching pairings of $K_4$: `a+b vs c+d`, `a+c vs b+d`, and `a+d vs b+c`.",
      "usage": "No parameters. Provide $4k$ player names (up to 256) separated by newlines, commas, or spaces.\n\n```text\nInput: A, B, C, D\nOutput: 3 rounds of balanced 2v2 pairings\n```",
      "formulas": [
        {
          "tex": "\\{(a,b)\\mid(c,d)\\},\\; \\{(a,c)\\mid(b,d)\\},\\; \\{(a,d)\\mid(b,c)\\}",
          "caption": "The three orthogonal 1-factors of K_4"
        }
      ],
      "tips": [
        "For cross-group $n-1$ round Americano mixing on $8$ or $12$ players, use `d2-schedule` (`mode=americano`).",
        "Player count must be divisible by 4."
      ],
      "examples": [
        {
          "in": "A, B, C, D",
          "param": "",
          "out": "组 1:\n  第1轮: A+B vs C+D\n  第2轮: A+C vs B+D\n  第3轮: A+D vs B+C",
          "desc": "3-round Americano schedule for 4 players",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Americano rotation",
        "padel Americano",
        "doubles mixer",
        "balanced partner rotation",
        "K4 matching schedule",
        "tennis Americano mixer"
      ]
    }
  },
  "d4-life": {
    "zh": {
      "what": "Conway 生命游戏（Game of Life）是经典的二维元胞自动机（B3/S23 规则）：活细胞在 Moore 8 邻域有 2 或 3 个活邻居时存活，死细胞恰好有 3 个活邻居时诞生，其余情况死亡。",
      "principle": "解析由 `#`/`1`（活）与 `.`/`0`（死）构成的矩形网格（面积上限 $10^6$ 格，行尾不足自动以 `.` 补齐），采用**环面（Toroidal）周期边界条件**（上下左右边缘回绕相连）按 `gens`（$0..1000$，默认 `1`）代同步更新全部单元，最终以 `#`/`.` 字符矩阵输出。",
      "usage": "在主输入框填入 `#`/`.`（或 `1`/`0`）网格，参数 `gens` 指定演化代数（$0..1000$，默认 `1`）。\n\n```text\n输入（水平闪烁子 Blinker）:\n.....\n.###.\n.....\ngens=1 → 变为竖直闪烁子\n```",
      "formulas": [
        {
          "tex": "s_{t+1}(x,y) = \\begin{cases} 1, & (s_t=1 \\land N\\in\\{2,3\\}) \\lor (s_t=0 \\land N=3) \\\\ 0, & \\text{otherwise} \\end{cases}, \\quad N = \\sum_{(dx,dy)\\ne(0,0)} s_t((x+dx)\\bmod w,\\; (y+dy)\\bmod h)",
          "caption": "生命游戏 B3/S23 规则与周期边界 8 邻域计数"
        }
      ],
      "tips": [
        "请注意边界差异：本算子采用**周期回绕边界**（环面），而 `d2-biology` 的 `life` 模式采用固定硬边界（边界外视作死细胞）；对于接触边缘的滑翔机（Glider），两者结果会不同。",
        "闪烁子（Blinker，周期 2）、静物方块（Block）和滑翔机（Glider）是最常见的标准校验图样。"
      ],
      "examples": [
        {
          "in": ".....\n.###.\n.....",
          "param": "gens=1",
          "out": "..#..\n..#..\n..#..",
          "desc": "周期 2 闪烁子 Blinker 演化 1 代",
          "run": {
            "dir": "run",
            "params": {
              "gens": "1"
            },
            "match": "exact"
          }
        },
        {
          "in": ".....\n.###.\n.....",
          "param": "gens=2",
          "out": ".###.\n.###.\n.###.",
          "desc": "Blinker 演化 2 代回到原状",
          "run": {
            "dir": "run",
            "params": {
              "gens": "2"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "生命游戏",
        "康威生命游戏",
        "B3/S23 元胞自动机",
        "Game of Life",
        "Conway's Life",
        "toroidal cellular automaton"
      ]
    },
    "en": {
      "what": "Conway's Game of Life is the classic 2D B3/S23 cellular automaton: live cells with 2 or 3 live Moore neighbors survive, dead cells with exactly 3 live neighbors become alive, and all others die.",
      "principle": "Reads a rectangular grid of `#`/`1` (alive) and `.`/`0` (dead) up to $10^6$ cells (right-padding ragged rows with `.`), and evolves `gens` ($0..1000$, default `1`) generations using **toroidal wrap-around boundaries** (`(y + dy + h) % h`, `(x + dx + w) % w`).",
      "usage": "Enter `#`/`.` (or `1`/`0`) rows and set `gens` (`0..1000`, default `1`).\n\n```text\nInput:\n.....\n.###.\n.....\ngens=1 -> vertical blinker\n```",
      "formulas": [
        {
          "tex": "s_{t+1}(x,y) = \\begin{cases} 1, & (s_t=1 \\land N\\in\\{2,3\\}) \\lor (s_t=0 \\land N=3) \\\\ 0, & \\text{otherwise} \\end{cases}, \\quad N = \\sum_{(dx,dy)\\ne(0,0)} s_t((x+dx)\\bmod w,\\; (y+dy)\\bmod h)",
          "caption": "B3/S23 transition rule on a toroidal grid"
        }
      ],
      "tips": [
        "This op wraps edges toroidally, whereas `d2-biology` (`mode=life`) uses dead-border fixed boundaries.",
        "A horizontal 3-cell blinker flips vertically at `gens=1` and returns at `gens=2`."
      ],
      "examples": [
        {
          "in": ".....\n.###.\n.....",
          "param": "gens=1",
          "out": "..#..\n..#..\n..#..",
          "desc": "Blinker after 1 generation",
          "run": {
            "dir": "run",
            "params": {
              "gens": "1"
            },
            "match": "exact"
          }
        },
        {
          "in": ".....\n.###.\n.....",
          "param": "gens=2",
          "out": ".###.\n.###.\n.###.",
          "desc": "Blinker returns after 2 generations",
          "run": {
            "dir": "run",
            "params": {
              "gens": "2"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Game of Life",
        "Conway cellular automaton",
        "B3/S23",
        "toroidal Life",
        "Jeu de la Vie",
        "2D automaton"
      ]
    }
  },
  "d4-syllogism": {
    "zh": {
      "what": "亚里士多德三段论有效性判定（Categorical Syllogism Validator）识别三行直言命题（大前提、小前提、结论）的量词类型 `A/E/I/O`、中项 `M` 与第 `1..4` 格，依据传统逻辑 24 个有效式（Mood-Figure）判定推理是否有效。",
      "principle": "对三行非空命题先按词边界剥离可选行首结论引导词（`Therefore`/`Donc`/`So`/`Thus` 及其可选 `,`/`:` 与中文 `结论:`/`结论：`）并去除末尾标点，再解析英法四类命题：`All/Every/Tous/Toutes S are/is/sont/est P`（`A`）、`No/Aucun/Aucune S are/is/sont/est P`（`E`）、`Some/Certains/Certaines S are/is/sont/est P`（`I`）、`Some/Certains/Certaines S are/is/sont/est not P` 或 `Certains/Certaines S ne sont/est pas P`（`O`）。自动以结论谓项 `P` 定位大前提、确定中项 `M` 与第 `1..4` 格，并查表核对全部 24 个亚里士多德有效式。",
      "usage": "无参数。输入恰好三行单单词词项的直言命题（支持英语 `All/Every/No/Some ... are [not] ...`、法语 `Tous/Toutes/Aucun/Aucune/Certains/Certaines ... sont/est ...` 与 `ne sont/est pas`，以及 `Therefore`/`So,`/`Donc`/`结论：` 引导词）。\n\n```text\n输入:\nAll metals are conductors\nSome rocks are metals\nSo, some rocks are conductors\n输出: 格: 1 / 式: AII-1 / 中项: metals / 有效性: 有效\n```",
      "formulas": [
        {
          "tex": "\\text{Mood} \\in \\{A,E,I,O\\}^3, \\quad \\text{Figure} \\in \\{1,2,3,4\\}, \\quad |\\text{Valid}| = 24 \\subset 256",
          "caption": "256 种三段论式-格组合中的 24 个经典有效三段论"
        }
      ],
      "tips": [
        "24 个有效式中包含 15 个无条件有效式与 9 个需预设词项非空（存在预设）的弱化有效式（如 `AAI-1`、`EAO-1`）。",
        "完整支持英文特称命题 `Some ... are [not] ...` 与法语 `Certains/Certaines ... ne sont/est pas ...`；词项仅支持单单词 `\\w+`（忽略大小写与重音，法语无需加定冠词 `les`），请确保大项、中项、小项拼写一致。"
      ],
      "examples": [
        {
          "in": "All men are mortal\nAll Greeks are men\nAll Greeks are mortal",
          "param": "",
          "out": "格: 1\n式: AAA-1\n中项: men\n有效性: 有效",
          "desc": "经典第一格 AAA-1（Barbara）有效三段论",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "All metals are conductors\nSome rocks are metals\nSo, some rocks are conductors",
          "param": "",
          "out": "格: 1\n式: AII-1\n中项: metals\n有效性: 有效",
          "desc": "含英文 Some 特称命题与 So, 引导词的第一格 AII-1（Darii）有效三段论",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "All dogs are mammals\nAll cats are mammals\nAll cats are dogs",
          "param": "",
          "out": "格: 2\n式: AAA-2\n中项: mammals\n有效性: 无效",
          "desc": "中项不周延谬误（AAA-2 无效）",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "三段论校验",
        "直言三段论",
        "逻辑格与式",
        "syllogism validator",
        "Aristotelian logic",
        "Barbara AAA-1"
      ]
    },
    "en": {
      "what": "Categorical Syllogism Validator parses three lines (major premise, minor premise, conclusion), classifies propositions as `A`/`E`/`I`/`O`, determines the middle term $M$ and figure `1..4`, and checks validity against the 24 classically valid syllogistic forms.",
      "principle": "Strips optional word-bounded conclusion connectors (`Therefore`, `Donc`, `So`, `Thus` with optional `,`/`:`, or Chinese `结论:`) and trailing punctuation, then matches English/French `A`/`E`/`I`/`O` forms (`All/Every/Tous/Toutes`, `No/Aucun/Aucune`, `Some/Certains/Certaines ... are/is/sont/est [not]`, plus French `ne sont/est pas`). Locates the major premise via the conclusion predicate, determines middle term $M$ and Figure `1..4`, and checks the 24 classically valid moods.",
      "usage": "No parameters. Enter three single-word-term categorical statements in English (`All/Every/No/Some ... are [not] ...`) or French (`Tous/Aucun/Certains ... sont/est ...` and `ne sont/est pas`), with optional connectors like `Therefore`/`So,`.\n\n```text\nInput:\nAll metals are conductors\nSome rocks are metals\nSo, some rocks are conductors\nOutput: Figure 1, AII-1, valid\n```",
      "formulas": [
        {
          "tex": "\\text{Mood} \\in \\{A,E,I,O\\}^3, \\quad \\text{Figure} \\in \\{1,2,3,4\\}, \\quad |\\text{Valid}| = 24 \\subset 256",
          "caption": "24 classically valid mood-figure combinations out of 256"
        }
      ],
      "tips": [
        "All 24 Aristotelian forms are included (15 unconditionally valid plus 9 subaltern/existential forms such as `AAI-1`).",
        "Supports English particular propositions (`Some ... are [not] ...`) and idiomatic French negatives (`Certains ... ne sont/est pas ...`); terms must be single `\\w+` tokens spelled consistently across all three lines."
      ],
      "examples": [
        {
          "in": "All men are mortal\nAll Greeks are men\nAll Greeks are mortal",
          "param": "",
          "out": "格: 1\n式: AAA-1\n中项: men\n有效性: 有效",
          "desc": "Valid Barbara (AAA-1) syllogism",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "All metals are conductors\nSome rocks are metals\nSo, some rocks are conductors",
          "param": "",
          "out": "格: 1\n式: AII-1\n中项: metals\n有效性: 有效",
          "desc": "Valid Darii (AII-1) syllogism with English Some and So, connector",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "All dogs are mammals\nAll cats are mammals\nAll cats are dogs",
          "param": "",
          "out": "格: 2\n式: AAA-2\n中项: mammals\n有效性: 无效",
          "desc": "Invalid AAA-2 (undistributed middle fallacy)",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "syllogism validator",
        "categorical syllogism",
        "Barbara AAA-1",
        "mood and figure",
        "Aristotelian logic",
        "syllogistic validity"
      ]
    }
  },
  "d4-random-sample": {
    "zh": {
      "what": "无放回随机抽样（Random Sampling without replacement）从给定候选项列表中利用密码学安全伪随机数生成器（CSPRNG）等概率地抽取互不重复的 $k$ 个位置项。",
      "principle": "将换行、空格、逗号或分号分隔的输入切分为数组 `a`，要求 $1 \\le k \\le |a|$（超限报错）。调用基于统一随机源 `randomBytes` 的 `shuffled(a)` 执行完整 Fisher–Yates 原地洗牌，随后取前 $k$ 项换行输出；每次排列出现的概率严格均为 $1/|a|!$。",
      "usage": "在主输入框填入候选项列表，参数 `k` 指定抽取数量（$1 \\le k \\le n$，默认 `3`）。\n\n```text\n输入: Alice, Bob, Carol, Dave, Eve\n参数: k=3\n输出: 随机抽取的 3 个不重复成员（每行一项）\n```",
      "formulas": [
        {
          "tex": "P(x_i \\in S) = \\frac{k}{n}, \\qquad |\\Omega| = \\binom{n}{k} \\;\\text{(unordered)},\\; \\frac{n!}{(n-k)!} \\;\\text{(ordered)}",
          "caption": "无放回均匀抽样包含概率与样本空间大小"
        }
      ],
      "tips": [
        "底层随机源调用主程序统一 CSPRNG（拒绝采样 `randInt` 消除模偏差），适合密码抽签与公平随机抽样。",
        "如果需要固定种子以复现抽样结果，请改用 `d2-random` 并填写 `seed`。"
      ],
      "examples": [
        {
          "in": "alpha",
          "param": "k=1",
          "out": "alpha",
          "desc": "单项列表抽样 k=1 返回确定结果 alpha",
          "run": {
            "dir": "run",
            "params": {
              "k": "1"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "随机抽样",
        "无放回抽样",
        "Fisher-Yates 抽样",
        "random sample",
        "without replacement",
        "CSPRNG sample"
      ]
    },
    "en": {
      "what": "Random Sample without replacement draws $k$ items uniformly at random from an input list using the unified CSPRNG (`randomBytes`), ensuring no index is chosen twice.",
      "principle": "Splits tokens by newlines, spaces, commas, or semicolons, validates `1 <= k <= a.length`, applies Fisher–Yates `shuffled(a)` backed by rejection-sampled `randInt`, and returns the first $k$ items one per line.",
      "usage": "Enter candidate tokens in the main input box and set `k` ($1 \\le k \\le n$, default `3`).\n\n```text\nInput: Alice, Bob, Carol, Dave, Eve (k=3)\nOutput: 3 randomly ordered sampled items\n```",
      "formulas": [
        {
          "tex": "P(x_i \\in S) = \\frac{k}{n}, \\qquad |\\Omega| = \\binom{n}{k} \\;\\text{(unordered)},\\; \\frac{n!}{(n-k)!} \\;\\text{(ordered)}",
          "caption": "Inclusion probability and sample-space cardinality without replacement"
        }
      ],
      "tips": [
        "Uses rejection sampling on `randomBytes` to avoid modulo bias.",
        "If you need a reproducible seeded sample, use `d2-random` with a `seed`."
      ],
      "examples": [
        {
          "in": "alpha",
          "param": "k=1",
          "out": "alpha",
          "desc": "Single-item sample k=1 deterministically yields alpha",
          "run": {
            "dir": "run",
            "params": {
              "k": "1"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "random sample",
        "sampling without replacement",
        "Fisher-Yates sample",
        "CSPRNG shuffle",
        "uniform subset draw",
        "Knuth shuffle sample"
      ]
    }
  },
  "d4-random-digits": {
    "zh": {
      "what": "随机数字串生成器利用密码学安全随机源（CSPRNG）生成指定长度 $n$ 的均匀独立十进制数字串（每一位均等概率取自 `0..9`）。",
      "principle": "校验位数 `n` 为 $1..100,000$ 的整数（默认 `16`），循环 $n$ 次调用拒绝采样函数 `randInt(10)`（内部从 32 位均匀随机数中舍弃 $\\ge \\lfloor 2^{32}/10 \\rfloor \\cdot 10$ 的尾部值以消除模 $10$ 偏差），拼接为长度恰好为 $n$ 的十进制字符串。",
      "usage": "在参数 `n` 或主输入框指定所需位数（$1..100000$，默认 `16`）。\n\n```text\n参数: n=16\n输出: 16 位密码学随机数字串（如 4920817356029481）\n```",
      "formulas": [
        {
          "tex": "P(D_i = d) = \\frac{1}{10} \\; (d \\in \\{0,\\dots,9\\}), \\qquad H = n \\log_2 10 \\approx 3.3219\\,n\\text{ bits}",
          "caption": "均匀独立十进制数字串分布与 Shannon 熵"
        }
      ],
      "tips": [
        "使用拒绝采样避免了 `uint32 % 10` 对 `0..5` 造成的微小偏置（约 $2^{-31}$ 级偏差）。",
        "输出允许前导 `0`，因为生成的是等概率随机数字串而非去除前导零的整数。"
      ],
      "examples": [
        {
          "in": "",
          "param": "n=16",
          "out": "8552185871647743",
          "desc": "生成 16 位 CSPRNG 十进制数字串（正则校验 `^\\d{16}$`）",
          "run": {
            "dir": "run",
            "params": {
              "n": "16"
            },
            "match": "regex",
            "pattern": "^\\d{16}$"
          }
        }
      ],
      "aka": [
        "随机数字串",
        "密码学数字生成",
        "均匀随机十进制位",
        "random digits",
        "CSPRNG digits",
        "random PIN generator"
      ]
    },
    "en": {
      "what": "Random Digits generates a string of $n$ independent, uniformly distributed decimal digits (`0..9`) using the unified CSPRNG (`randomBytes`).",
      "principle": "Validates `1 <= n <= 100000` (default `16`) and calls rejection-sampled `randInt(10)` $n$ times (discarding values above the largest multiple of `10` below $2^{32}$ to eliminate modulo bias).",
      "usage": "Specify digit length `n` (`1..100000`, default `16`) in parameter `n` or the main input.\n\n```text\nParam: n=16\nOutput: 16 uniform random digits (leading zeros allowed)\n```",
      "formulas": [
        {
          "tex": "P(D_i = d) = \\frac{1}{10} \\; (d \\in \\{0,\\dots,9\\}), \\qquad H = n \\log_2 10 \\approx 3.3219\\,n\\text{ bits}",
          "caption": "Uniform digit distribution and entropy"
        }
      ],
      "tips": [
        "Rejection sampling eliminates the $2^{-31}$ modulo bias of naive `rand32 % 10`.",
        "Leading zeros are preserved since every position is an independent digit in `0..9`."
      ],
      "examples": [
        {
          "in": "",
          "param": "n=16",
          "out": "4324602383373008",
          "desc": "Generate 16 CSPRNG decimal digits",
          "run": {
            "dir": "run",
            "params": {
              "n": "16"
            },
            "match": "regex",
            "pattern": "^\\d{16}$"
          }
        }
      ],
      "aka": [
        "random digits",
        "CSPRNG digits",
        "random decimal string",
        "unbiased digit generator",
        "uniform PIN digits",
        "random numeric sequence"
      ]
    }
  },
  "d4-draw": {
    "zh": {
      "what": "随机抽取（Tirage au Sort）从给定候选项列表中利用 CSPRNG 等概率抽取唯一一项（$1/n$ 均匀分布）。",
      "principle": "将换行、逗号、分号或空格分隔的输入切分为非空列表 `a`，拒绝空列表后直接返回 `a[randInt(a.length)]`；`randInt` 通过统一随机源的 32 位拒绝采样严格保证每个下标出现概率精确等于 $1/|a|$。",
      "usage": "无参数。输入以换行、逗号或空格分隔的候选项列表。\n\n```text\n输入: Alice, Bob, Carol\n输出: 等概率抽中其中 1 项\n```",
      "formulas": [
        {
          "tex": "P(X = a_i) = \\frac{1}{n}, \\qquad i \\in \\{0, 1, \\dots, n-1\\}",
          "caption": "均匀离散抽签概率分布"
        }
      ],
      "tips": [
        "如果列表中某项重复出现多次，该项被抽中的总概率会按其出现频数成比例加权。",
        "需要一次性抽取多项不重复结果时，请使用 `d4-random-sample`。"
      ],
      "examples": [
        {
          "in": "alpha",
          "param": "",
          "out": "alpha",
          "desc": "单项列表抽签确定返回 alpha",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "随机抽取",
        "随机抽签",
        "等概率选一",
        "random draw",
        "tirage au sort",
        "uniform picker"
      ]
    },
    "en": {
      "what": "Random Draw (`Tirage au Sort`) picks one item uniformly at random ($1/n$) from a list of candidates using the unified CSPRNG.",
      "principle": "Splits non-empty tokens separated by newlines, spaces, commas, or semicolons and returns `a[randInt(a.length)]`, using rejection sampling on 32-bit `randomBytes` to avoid modulo bias.",
      "usage": "No parameters. Enter candidate items separated by newlines, commas, or spaces.\n\n```text\nInput: Alice, Bob, Carol\nOutput: one randomly chosen item\n```",
      "formulas": [
        {
          "tex": "P(X = a_i) = \\frac{1}{n}, \\qquad i \\in \\{0, 1, \\dots, n-1\\}",
          "caption": "Uniform discrete selection probability"
        }
      ],
      "tips": [
        "Duplicate entries increase the selection weight of that value proportionally.",
        "For $k > 1$ draws without replacement, use `d4-random-sample`."
      ],
      "examples": [
        {
          "in": "alpha",
          "param": "",
          "out": "alpha",
          "desc": "Single-item draw deterministically yields alpha",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "random draw",
        "tirage au sort",
        "uniform choice",
        "random item picker",
        "CSPRNG draw",
        "raffle draw generator"
      ]
    }
  },
  "d4-number-sets": {
    "zh": {
      "what": "数集判定（Ensembles de Nombres）判断给定数值表达式属于标准数学嵌套数集链 $\\mathbb{N} \\subset \\mathbb{Z} \\subset \\mathbb{D} \\subset \\mathbb{Q} \\subset \\mathbb{R} \\subset \\mathbb{C}$ 中的哪些集合（其中 $\\mathbb{D}$ 为法语教材常用的十进制有限小数集）。",
      "principle": "移除空白并将 `√` 规范为 `sqrt` 后按句法分类：整数归入 $\\mathbb{N}$（若 $\\ge 0$）、$\\mathbb{Z},\\mathbb{D},\\mathbb{Q},\\mathbb{R},\\mathbb{C}$；有限小数与分数 `a/b` 在此句法模式下归入 $\\mathbb{D},\\mathbb{Q},\\mathbb{R},\\mathbb{C}$；`sqrt(n)`（非负整根式）归入 $\\mathbb{R},\\mathbb{C}$；纯虚数 `i/j` 与复数 `a+bi` 归入 $\\mathbb{C}$。",
      "usage": "无参数。支持整数、小数、分数 `a/b`、`√n`/`sqrt(n)`、虚数 `i` 及 `a+bi`。\n\n```text\n输入: -5     → 所属数集: Z, D, Q, R, C\n输入: 3+4i   → 所属数集: C\n```",
      "formulas": [
        {
          "tex": "\\mathbb{N} \\subset \\mathbb{Z} \\subset \\mathbb{D} \\subset \\mathbb{Q} \\subset \\mathbb{R} \\subset \\mathbb{C}",
          "caption": "标准数集包含链（含十进小数集 D）"
        }
      ],
      "tips": [
        "注意本工具按输入记号句法做判定：例如 `sqrt(4)` 仍按根式格式识别为 `R, C`（不会化简为 `2`），而所有 `a/b` 分数均附带标注 `D, Q`（即使分母含 3 亦按该简化规则标出 `D`）。",
        "若需把带分母检验（如是否属于有限小数或无限循环小数）的分数严格还原，请用 `d2-fraction-periodic`。"
      ],
      "examples": [
        {
          "in": "-5",
          "param": "",
          "out": "数: -5\n所属数集: Z, D, Q, R, C",
          "desc": "负整数属于 Z, D, Q, R, C",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "3+4i",
          "param": "",
          "out": "数: 3+4i\n所属数集: C",
          "desc": "复数仅属于 C",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "数集判定",
        "自然数整数有理数",
        "复数集合",
        "number sets",
        "N Z D Q R C",
        "ensembles de nombres"
      ]
    },
    "en": {
      "what": "Number Sets Classification identifies which sets in the classical chain $\\mathbb{N} \\subset \\mathbb{Z} \\subset \\mathbb{D} \\subset \\mathbb{Q} \\subset \\mathbb{R} \\subset \\mathbb{C}$ (where $\\mathbb{D}$ denotes decimal numbers) an input expression belongs to.",
      "principle": "Normalizes whitespace and `√` to `sqrt`, then classifies syntactically: non-negative integers map to `N, Z, D, Q, R, C`; negative integers omit `N`; decimal literals and `a/b` fractions map to `D, Q, R, C`; `sqrt(n)` maps to `R, C`; and `i`/`j` or `a+bi` map to `C`.",
      "usage": "No parameters. Enter an integer, decimal, fraction `a/b`, `sqrt(n)`, `i`, or `a+bi`.\n\n```text\nInput: -5    -> Z, D, Q, R, C\nInput: 3+4i  -> C\n```",
      "formulas": [
        {
          "tex": "\\mathbb{N} \\subset \\mathbb{Z} \\subset \\mathbb{D} \\subset \\mathbb{Q} \\subset \\mathbb{R} \\subset \\mathbb{C}",
          "caption": "Nested hierarchy of number sets"
        }
      ],
      "tips": [
        "Classification is syntactic: `sqrt(4)` is treated as a radical (`R, C`), and all `a/b` inputs tag `D, Q` without simplifying.",
        "Use `d2-fraction-periodic` to check whether a fraction actually terminates in base 10."
      ],
      "examples": [
        {
          "in": "-5",
          "param": "",
          "out": "数: -5\n所属数集: Z, D, Q, R, C",
          "desc": "Negative integer -5 belongs to Z, D, Q, R, C",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "3+4i",
          "param": "",
          "out": "数: 3+4i\n所属数集: C",
          "desc": "Complex number 3+4i belongs to C",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "number sets",
        "N Z D Q R C",
        "ensembles de nombres",
        "real complex rational",
        "number classification",
        "number hierarchy test"
      ]
    }
  },
  "d4-boolean": {
    "zh": {
      "what": "布尔代数工具支持逻辑表达式的符号求值（`eval`）、完整真值表枚举（`truth`）以及 De Morgan 对偶式构造（`dual`，交换合取 `&` 与析取 `|` 并互换常数 `0` 与 `1`）。",
      "principle": "用 `boolNorm` 将 `AND/OR/NOT/XOR` 与逻辑符号 `∧·∨+¬~⊕` 统一规范为 `& | ! ^`，再经调度场（Shunting-yard）算法转化为逆波兰序列求值（运算符优先级 `! > & > ^ > |`）。变量最多支持 6 个（`truth` 模式生成 $2^k$ 行真值表；`eval` 模式需在 `env` 中赋予所有变量 `0/1` 值）。",
      "usage": "在主输入框输入布尔表达式，参数 `mode` 选 `eval`（配合 `env` 如 `A=1,B=0,C=1`）、`truth` 或 `dual`。\n\n```text\n求值:   (A & B) | !C  (mode=eval, env=A=1,B=0,C=0) → 1\n真值表: A ^ B         (mode=truth) → 4 行真值表\n对偶式: A & (B | 0)   (mode=dual)  → A | ( B & 1 )\n```",
      "formulas": [
        {
          "tex": "F^D(x_1,\\dots,x_n) = \\neg F(\\neg x_1,\\dots,\\neg x_n), \\quad (\\land,\\lor,0,1) \\leftrightarrow (\\lor,\\land,1,0)",
          "caption": "布尔函数对偶变换原理"
        }
      ],
      "tips": [
        "多字符变量名（如 `x1`、`flag`）在此入口同样受支持（`d2-boolean` 则只支持单字母 `A-Z`）。",
        "对偶变换不改变 `!` 与 `^` 运算符的位置，仅交换 `&`/`|` 与 `0`/`1`。"
      ],
      "examples": [
        {
          "in": "(A & B) | !C",
          "param": "mode=eval env=A=1,B=0,C=0",
          "out": "(A & B) | !C = 1",
          "desc": "给定变量赋值求布尔表达式值",
          "run": {
            "dir": "run",
            "params": {
              "mode": "eval",
              "env": "A=1,B=0,C=0"
            },
            "match": "exact"
          }
        },
        {
          "in": "A ^ B",
          "param": "mode=truth",
          "out": "A B | F\n0 0 | 0\n0 1 | 1\n1 0 | 1\n1 1 | 0",
          "desc": "异或表达式真值表",
          "run": {
            "dir": "run",
            "params": {
              "mode": "truth"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "布尔求值",
        "真值表",
        "对偶式",
        "Boolean evaluator",
        "truth table",
        "Boolean dual"
      ]
    },
    "en": {
      "what": "Boolean Expression Evaluator computes truth values (`eval`), full $2^n$-row truth tables (`truth`), and dual formulas (`dual`, swapping `&`/`|` and `0`/`1`) for expressions with up to 6 variables.",
      "principle": "Normalizes `AND/OR/NOT/XOR` and Unicode symbols (`∧·∨+¬~⊕`) to `& | ! ^`, compiles via shunting-yard to RPN (precedence `! > & > ^ > |`), and evaluates either under explicit `env` assignments (`0`/`1`) or across all $2^n$ assignments.",
      "usage": "Enter a Boolean expression and choose `mode` (`eval` with `env`, `truth`, or `dual`).\n\n```text\nEval:  (A & B) | !C (mode=eval, env=A=1,B=0,C=0) -> 1\nTruth: A ^ B        (mode=truth) -> 4-row table\n```",
      "formulas": [
        {
          "tex": "F^D(x_1,\\dots,x_n) = \\neg F(\\neg x_1,\\dots,\\neg x_n), \\quad (\\land,\\lor,0,1) \\leftrightarrow (\\lor,\\land,1,0)",
          "caption": "Boolean duality principle"
        }
      ],
      "tips": [
        "Multi-character identifiers like `x1` are allowed here (whereas `d2-boolean` restricts variables to single letters `A-Z`).",
        "Note that `+` is treated as logical OR (`|`) after normalization."
      ],
      "examples": [
        {
          "in": "(A & B) | !C",
          "param": "mode=eval env=A=1,B=0,C=0",
          "out": "(A & B) | !C = 1",
          "desc": "Evaluate Boolean expression with assignment",
          "run": {
            "dir": "run",
            "params": {
              "mode": "eval",
              "env": "A=1,B=0,C=0"
            },
            "match": "exact"
          }
        },
        {
          "in": "A ^ B",
          "param": "mode=truth",
          "out": "A B | F\n0 0 | 0\n0 1 | 1\n1 0 | 1\n1 1 | 0",
          "desc": "Truth table of XOR",
          "run": {
            "dir": "run",
            "params": {
              "mode": "truth"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Boolean expression",
        "truth table",
        "Boolean dual",
        "logic evaluator",
        "shunting-yard logic",
        "propositional logic table"
      ]
    }
  },
  "d4-minterms": {
    "zh": {
      "what": "最小项与最大项（Minterms & Maxterms）将布尔函数表示为标准主析取范式索引集合 $\\sum m(\\dots)$（使输出为 `1` 的真值表行号）和主合取范式索引集合 $\\prod M(\\dots)$（使输出为 `0` 的行号）。",
      "principle": "解析 1..8 个变量的布尔表达式（变量按首次出现顺序提取拼接列出），遍历全部 $2^k$ 种赋值（高位变量在前对应二进制索引 $0..2^k-1$），将输出为真的索引归入 `Σm`、为假的索引归入 `ΠM`；空集输出 `∅`。",
      "usage": "无参数。输入含 1..8 个变量的布尔表达式。\n\n```text\n输入: A & (B | C)\n输出:\n变量: ABC\nΣm: 5,6,7\nΠM: 0,1,2,3,4\n```",
      "formulas": [
        {
          "tex": "f(x_1,\\dots,x_n) = \\bigvee_{i \\in \\Sigma m} m_i = \\bigwedge_{j \\in \\Pi M} M_j, \\quad \\Sigma m \\sqcup \\Pi M = \\{0,1,\\dots,2^n-1\\}",
          "caption": "主析取范式（最小项之和）与主合取范式（最大项之积）互补划分"
        }
      ],
      "tips": [
        "变量索引顺序按变量在表达式中出现顺序排列（不按字母排序），若变量出现顺序不同行号也会对应变化。",
        "最小项集合与最大项集合互为全集 $\\{0,\\dots,2^n-1\\}$ 内的补集。"
      ],
      "examples": [
        {
          "in": "A & (B | C)",
          "param": "",
          "out": "变量: ABC\nΣm: 5,6,7\nΠM: 0,1,2,3,4",
          "desc": "3 变量函数的最小项 5,6,7 与最大项 0..4",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "最小项最大项",
        "主析取范式",
        "主合取范式",
        "minterms maxterms",
        "canonical SOP POS",
        "Boolean normal form"
      ]
    },
    "en": {
      "what": "Minterms and Maxterms decompose a Boolean expression of 1..8 variables into its canonical sum-of-minterms indices $\\Sigma m$ (rows evaluating to `1`) and product-of-maxterms indices $\\Pi M$ (rows evaluating to `0`).",
      "principle": "Extracts `1..8` variables in order of appearance, enumerates all $2^k$ binary assignments ($0..2^k-1$, MSB first), and partitions indices into `Σm` (true) and `ΠM` (false).",
      "usage": "No parameters. Enter a Boolean expression over 1..8 variables.\n\n```text\nInput: A & (B | C)\nOutput:\n变量: ABC\nΣm: 5,6,7\nΠM: 0,1,2,3,4\n```",
      "formulas": [
        {
          "tex": "f(x_1,\\dots,x_n) = \\bigvee_{i \\in \\Sigma m} m_i = \\bigwedge_{j \\in \\Pi M} M_j, \\quad \\Sigma m \\sqcup \\Pi M = \\{0,1,\\dots,2^n-1\\}",
          "caption": "Complementary partition of truth-table rows into minterms and maxterms"
        }
      ],
      "tips": [
        "Variable bit order matches the order variables first appear in the expression.",
        "`Σm` and `ΠM` always form an exact partition of $\\{0, 1, \\dots, 2^n - 1\\}$."
      ],
      "examples": [
        {
          "in": "A & (B | C)",
          "param": "",
          "out": "变量: ABC\nΣm: 5,6,7\nΠM: 0,1,2,3,4",
          "desc": "Canonical minterms 5,6,7 and maxterms 0..4",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "minterms and maxterms",
        "canonical sum of products",
        "canonical product of sums",
        "Boolean normal forms",
        "SOP POS indices",
        "canonical Boolean form"
      ]
    }
  },
  "d4-kmap": {
    "zh": {
      "what": "卡诺图化简（Karnaugh Map Minimization）利用 Quine–McCluskey 算法对 1 到 4 个变量的布尔表达式求最小质蕴涵项覆盖，输出最简积之和（SOP）逻辑表达式。",
      "principle": "枚举 1..4 变量表达式全部真值表获得最小项集合（空集直接返回 `0`），通过 Quine–McCluskey 两两合并仅差 1 比特的立方块找出全部质蕴涵项（Prime Implicants），提取必须质蕴涵项并用贪心覆盖剩余最小项，最终将每个立方块还原为乘积项并用 ` + ` 连接。",
      "usage": "无参数。输入含 1..4 个变量的布尔表达式（可用 `& | ! ^` 或 `AND/OR/NOT/XOR`）。\n\n```text\n输入: (A & B) | (A & !B)\n输出: A\n```",
      "formulas": [
        {
          "tex": "f = \\bigvee_{p \\in \\mathcal{P}^*} p, \\quad x\\bar{y} \\lor xy = x",
          "caption": "相邻最小项消元与最小质蕴涵项覆盖"
        }
      ],
      "tips": [
        "1..4 变量范围内严格等价于卡诺图画圈化简，且输出用 `+` 表示或、`!` 表示非（如 `A!B + C`）。",
        "超过 4 个变量的布尔化简（最多支持 8 个变量）可使用 `d2-boolean` 的 `simplify` 模式。"
      ],
      "examples": [
        {
          "in": "(A & B) | (A & !B)",
          "param": "",
          "out": "A",
          "desc": "相邻最小项合并化简为 A",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "(!A & !B & C) | (!A & B & C) | (A & B & C)",
          "param": "",
          "out": "!A & C | B & C",
          "desc": "3 变量函数化简为 !AC + BC",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "卡诺图化简",
        "布尔表达式化简",
        "最简积之和",
        "Karnaugh map",
        "Quine-McCluskey",
        "SOP minimization"
      ]
    },
    "en": {
      "what": "Karnaugh Map Simplification minimizes 1- to 4-variable Boolean expressions to a minimal Sum-of-Products (SOP) form using Quine–McCluskey prime-implicant reduction.",
      "principle": "Evaluates the truth table to collect minterms (returning `0` if empty), iteratively merges cubes differing in a single bit to find all prime implicants, selects essential prime implicants, and greedily covers any remaining minterms.",
      "usage": "No parameters. Enter a Boolean expression with 1..4 variables.\n\n```text\nInput: (A & B) | (A & !B)\nOutput: A\n```",
      "formulas": [
        {
          "tex": "f = \\bigvee_{p \\in \\mathcal{P}^*} p, \\quad x\\bar{y} \\lor xy = x",
          "caption": "Boolean adjacency absorption and prime-implicant cover"
        }
      ],
      "tips": [
        "Output uses `!` for negation, juxtaposition for AND, and `+` for OR.",
        "For 5 to 8 variables, switch to `d2-boolean` with `mode=simplify`."
      ],
      "examples": [
        {
          "in": "(A & B) | (A & !B)",
          "param": "",
          "out": "A",
          "desc": "Simplifies AB + A!B to A",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "(!A & !B & C) | (!A & B & C) | (A & B & C)",
          "param": "",
          "out": "!A & C | B & C",
          "desc": "Minimizes 3-variable expression",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Karnaugh map",
        "K-map minimization",
        "Quine-McCluskey",
        "Boolean simplification",
        "sum of products",
        "prime implicants solver"
      ]
    }
  },
  "d4-resistor": {
    "zh": {
      "what": "电阻色环解码与反推（Resistor Color Code，IEC 60062）：将 4 环或 5 环色名序列换算为标称阻值（$\\Omega/\\text{k}\\Omega/\\text{M}\\Omega$）与误差百分比；输入纯数字阻值（$\\Omega$）时按标准 4 环（金色 $\\pm 5\\%$）反推色环。",
      "principle": "色环映射表兼容英文与常见法语色名（`black/noir=0`, `brown/brun/marron=1`, ..., `white/blanc=9`；倍率支持 `gold/or=-1`, `silver/argent=-2`；误差支持 `brown/red/green/blue/violet/gray/gold/silver/none`）。4 环按 $(10d_1 + d_2)\\times 10^m$ 计算，5 环按 $(100d_1 + 10d_2 + d_3)\\times 10^m$ 计算。",
      "usage": "输入 4 或 5 个空格/逗号分隔的颜色名称，或输入纯数字阻值（单位 $\\Omega$）。\n\n```text\n色环→阻值: brown black red gold → 1 kΩ (1000 Ω) ±5%\n阻值→色环: 4700                 → yellow violet red gold\n```",
      "formulas": [
        {
          "tex": "R_4 = (10 d_1 + d_2)\\cdot 10^m, \\qquad R_5 = (100 d_1 + 10 d_2 + d_3)\\cdot 10^m",
          "caption": "4 环与 5 环电阻标称阻值计算公式"
        }
      ],
      "tips": [
        "色环支持英语和法语名称混写（如 `marron noir rouge or` 与 `brown black red gold` 均得 `1 kΩ`）。",
        "反推模式固定按 2 位有效数字 + 4 环（金色 $\\pm 5\\%$ 误差环）编码，两位之后若含非零小数会四舍五入。"
      ],
      "examples": [
        {
          "in": "brown black red gold",
          "param": "",
          "out": "色环: brown black red gold\n阻值: 1 kΩ (1000 Ω)\n误差: ±5%",
          "desc": "常见 1 kΩ ±5% 四环电阻",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "4700",
          "param": "",
          "out": "阻值: 4.7 kΩ (4700 Ω)\n色环: yellow violet red gold\n误差: ±5%",
          "desc": "4.7 kΩ 阻值反推四环颜色",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "电阻色环",
        "四环电阻",
        "五环电阻",
        "resistor color code",
        "IEC 60062",
        "ohm band decoder"
      ]
    },
    "en": {
      "what": "Resistor Color Code (IEC 60062) decodes 4-band or 5-band resistor color sequences into resistance ($\\Omega$) and tolerance ($\\pm\\%$), and encodes a numeric resistance ($\\Omega$) back into a 4-band color sequence.",
      "principle": "Supports English and French color names (`black/noir=0`, `brown/brun/marron=1`, ..., `gold/or=-1`, `silver/argent=-2`). Computes $(10d_1+d_2)\\cdot 10^m$ for 4 bands and $(100d_1+10d_2+d_3)\\cdot 10^m$ for 5 bands; pure numeric input normalizes the mantissa to $[10, 100)$ and outputs 4 bands with `gold` ($pm 5\\%$).",
      "usage": "Enter 4 or 5 space/comma-separated color names in `bands` or main input, or a numeric resistance in ohms.\n\n```text\nDecode: brown black red gold -> 1 kΩ (1000 Ω) ±5%\nEncode: 4700                 -> yellow violet red gold\n```",
      "formulas": [
        {
          "tex": "R_4 = (10 d_1 + d_2)\\cdot 10^m, \\qquad R_5 = (100 d_1 + 10 d_2 + d_3)\\cdot 10^m",
          "caption": "4-band and 5-band resistor value equations"
        }
      ],
      "tips": [
        "Both English and French color names are accepted (`marron`, `rouge`, `or`, etc.).",
        "Reverse encoding always uses 4 bands (2 significant digits + multiplier + `gold` 5% tolerance)."
      ],
      "examples": [
        {
          "in": "brown black red gold",
          "param": "",
          "out": "色环: brown black red gold\n阻值: 1 kΩ (1000 Ω)\n误差: ±5%",
          "desc": "Decode 1 kOhm 5% 4-band resistor",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "4700",
          "param": "",
          "out": "阻值: 4.7 kΩ (4700 Ω)\n色环: yellow violet red gold\n误差: ±5%",
          "desc": "Encode 4700 Ohms to 4-band colors",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "resistor color code",
        "4-band resistor",
        "5-band resistor",
        "IEC 60062",
        "ohm color bands",
        "axial resistor decoder"
      ]
    }
  },
  "d4-capacitor": {
    "zh": {
      "what": "电容三位数字标称码（Capacitor 3-Digit Code）解析瓷片/聚酯等小型电容器表面的 `XYZ[T]` 印字：前两位 `XY` 为有效数字，第三位 `Z` 为 $10^Z$ 倍率（基准单位皮法 $\\text{pF}$），可选尾字母标明容差。",
      "principle": "正则匹配 `^(\\d{2})(\\d)([JKMZ])?$`：计算电容量 $C = \\text{XY} \\times 10^Z\\text{ pF}$，同步换算为 $\\text{nF}$（$/10^3$）与 $\\mu\\text{F}$（$/10^6$）；若附带字母则映射公差（`J: ±5%`, `K: ±10%`, `M: ±20%`, `Z: ±80%`）。",
      "usage": "无参数。输入 3 位数字码（可跟可选容差字母 `J/K/M/Z`）。\n\n```text\n输入: 104K\n输出:\n码: 104K\n容量: 100000 pF = 100 nF = 0.1 µF\n误差: ±10%\n```",
      "formulas": [
        {
          "tex": "C = (10 d_1 + d_2) \\cdot 10^{d_3}\\;\\mathrm{pF} = C_{\\mathrm{pF}}\\cdot 10^{-3}\\;\\mathrm{nF} = C_{\\mathrm{pF}}\\cdot 10^{-6}\\;\\mu\\mathrm{F}",
          "caption": "三位电容数码与 pF/nF/uF 换算式"
        }
      ],
      "tips": [
        "最常见的旁路电容标号 `104` 即 $10 \\times 10^4\\text{ pF} = 100\\text{ nF} = 0.1\\,\\mu\\text{F}$；`103` 为 $10\\text{ nF}$；`472` 为 $4.7\\text{ nF}$。",
        "注：带 `Z` 的电容代码在工业上常表 $+80\\%/-20\\%$ 非对称公差，此处简记为 `±80%`。"
      ],
      "examples": [
        {
          "in": "104K",
          "param": "",
          "out": "码: 104K\n容量: 100000 pF = 100 nF = 0.1 µF\n误差: ±10%",
          "desc": "经典 0.1 µF (±10%) 旁路电容标号",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "电容数码",
        "三位数电容值",
        "瓷片电容读数",
        "capacitor code",
        "104 capacitor",
        "pF nF uF decoder"
      ]
    },
    "en": {
      "what": "Capacitor 3-Digit Code decodes markings such as `104K` on ceramic and film capacitors into capacitance in $\\text{pF}$, $\\text{nF}$, and $\\mu\\text{F}$, plus optional tolerance letter (`J/K/M/Z`).",
      "principle": "Matches `^(\\d{2})(\\d)([JKMZ])?$` and computes $C = (10d_1 + d_2) \\cdot 10^{d_3}\\text{ pF}$, dividing by $10^3$ for $\\text{nF}$ and $10^6$ for $\\mu\\text{F}$, with tolerance mapping `{J: 5, K: 10, M: 20, Z: 80}`.",
      "usage": "No parameters. Enter a 3-digit code with optional trailing tolerance letter `J`, `K`, `M`, or `Z`.\n\n```text\nInput: 104K\nOutput: 100000 pF = 100 nF = 0.1 µF (±10%)\n```",
      "formulas": [
        {
          "tex": "C = (10 d_1 + d_2) \\cdot 10^{d_3}\\;\\mathrm{pF} = C_{\\mathrm{pF}}\\cdot 10^{-3}\\;\\mathrm{nF} = C_{\\mathrm{pF}}\\cdot 10^{-6}\\;\\mu\\mathrm{F}",
          "caption": "3-digit capacitor marking value conversion"
        }
      ],
      "tips": [
        "`104` means $10 \\times 10^4\\text{ pF} = 100\\text{ nF} = 0.1\\,\\mu\\text{F}$; `103` is $10\\text{ nF}$; `472` is $4.7\\text{ nF}$.",
        "Only 3-digit EIA codes (not R-decimal notations like `4R7`) are accepted."
      ],
      "examples": [
        {
          "in": "104K",
          "param": "",
          "out": "码: 104K\n容量: 100000 pF = 100 nF = 0.1 µF\n误差: ±10%",
          "desc": "Decode 104K = 0.1 uF +/-10%",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "capacitor code",
        "EIA capacitor marking",
        "104 capacitor",
        "ceramic capacitor decoder",
        "pF nF uF",
        "three-digit capacitor code"
      ]
    }
  },
  "d4-rib": {
    "zh": {
      "what": "法国 RIB（Relevé d'Identité Bancaire）校验用于计算与验证法国银行账户的 2 位控制键（`clé RIB`，范围 `01..97`），保障 5 位银行码、5 位网点码与 11 位账号（可含字母）的录入完整性。",
      "principle": "要求输入空格分隔的 3 段或 4 段：`banque`（5 位）`guichet`（5 位）`compte`（11 位）及可选 `clé`（2 位）。先把三段中的所有字母按法国银行业标准转成数字（`A..I → 1..9`，`J..R → 1..9`，`S..Z → 2..9`），再按加权模 $97$ 公式计算校验键 $K = 97 - ((89 B + 15 G + 3 C) \\bmod 97)$；若提供第 4 段则输出有效/无效比对结果。",
      "usage": "无参数。输入空格分隔的 `banque guichet compte`（生成 2 位校验键）或 `banque guichet compte clé`（校验已有 RIB）。\n\n```text\n生成校验键: 30003 01234 00012345678\n校验完整码: 30003 01234 00012345678 19\n```",
      "formulas": [
        {
          "tex": "K = 97 - \\bigl((89 B + 15 G + 3 C) \\bmod 97\\bigr) \\in \\{1, 2, \\dots, 97\\}",
          "caption": "法国 RIB 模 97 加权校验键公式（等价于整体 23 位数 mod 97 == 0）"
        }
      ],
      "tips": [
        "加权系数 `89, 15, 3` 分别源于 $10^{18} \\bmod 97 = 89$、$10^{13} \\bmod 97 = 15$ 和 $10^2 \\bmod 97 = 3$，从而无需大数拼接即可检查整体模 97 余数为 0。",
        "字母 `S` 对应 `2`（不是 `1`），因为字母表从 `S..Z` 偏移 17 而不是 18。"
      ],
      "examples": [
        {
          "in": "30003 01234 00012345678",
          "param": "",
          "out": "banque: 30003\nguichet: 01234\ncompte: 00012345678\n校验键: 54\n完整 RIB: 30003012340001234567854",
          "desc": "由银行码/网点码/账号计算 2 位 RIB 校验键",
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
          "desc": "验证 4 段完整 RIB 有效",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "法国 RIB 校验",
        "银行账号校验码",
        "模 97 校验",
        "Clé RIB",
        "French bank key",
        "modulo 97 checksum"
      ]
    },
    "en": {
      "what": "French RIB Checksum (`Clé RIB`) computes or verifies the 2-digit modulo-97 check key (`01..97`) of a French bank account identifier consisting of a 5-char bank code, 5-char branch code, and 11-char account number.",
      "principle": "Reads 3 or 4 whitespace-separated fields (`banque` 5, `guichet` 5, `compte` 11, optional 2-digit `clé`), transliterates letters via `A..I->1..9`, `J..R->1..9`, `S..Z->2..9`, and evaluates $K = 97 - ((89 B + 15 G + 3 C) \\bmod 97)$. If `clé` is provided, compares and reports validity.",
      "usage": "No parameters. Enter `banque guichet compte [clé]` separated by spaces.\n\n```text\nCompute key: 30003 01234 00012345678\nVerify RIB:  30003 01234 00012345678 19\n```",
      "formulas": [
        {
          "tex": "K = 97 - \\bigl((89 B + 15 G + 3 C) \\bmod 97\\bigr) \\in \\{1, 2, \\dots, 97\\}",
          "caption": "Weighted modulo-97 RIB check digit formula"
        }
      ],
      "tips": [
        "Weights `89, 15, 3` equal $10^{18}\\bmod 97$, $10^{13}\\bmod 97$, and $10^2\\bmod 97$, making the 23-digit concatenated number divisible by 97.",
        "Letters `S..Z` map to `2..9` (offset by 17), matching French banking rules."
      ],
      "examples": [
        {
          "in": "30003 01234 00012345678",
          "param": "",
          "out": "banque: 30003\nguichet: 01234\ncompte: 00012345678\n校验键: 54\n完整 RIB: 30003012340001234567854",
          "desc": "Compute 2-digit RIB check key",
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
          "desc": "Validate complete 4-part RIB",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "French RIB check",
        "Cle RIB",
        "bank account checksum",
        "modulo 97 bank key",
        "Releve d'Identite Bancaire",
        "BBAN key validator"
      ]
    }
  },
  "e1-azimuth": {
    "zh": {
      "what": "方位角（Azimuth / Forward Bearing）计算球面地球上从起点 $P_1(\\varphi_1, \\lambda_1)$ 沿大圆弧前往终点 $P_2(\\varphi_2, \\lambda_2)$ 的初始航向角（以正北为 $0^\\circ$、顺时针方向度量，范围 $[0^\\circ, 360^\\circ)$），同时给出 16 方位罗盘方向、后向方位角与 Haversine 距离。",
      "principle": "解析两对十进制度坐标（纬度 $[-90, 90]$、经度 $[-180, 180]$，支持分号、换行或竖线分隔），利用球面三角正切公式 $\\theta = \\operatorname{atan2}(\\sin\\Delta\\lambda \\cos\\varphi_2,\\; \\cos\\varphi_1\\sin\\varphi_2 - \\sin\\varphi_1\\cos\\varphi_2\\cos\\Delta\\lambda)$ 求初始方位角；当两点重合（$|x|,|y| < 10^{-15}$）时显式报错。后向方位简化为 $(\\theta + 180^\\circ) \\bmod 360^\\circ$（此处与地球半径 $R=6371\\text{ km}$ 下距离一并输出）。",
      "usage": "无参数。在主输入框提供两个十进制度坐标点（可用分号、换行、`|` 或四个数字分隔）。\n\n```text\n输入: 48.8566,2.3522; 51.5074,-0.1278\n输出:\n方位角: 330.068°\n罗盘方位: NNW\n后向方位: 150.068°\n两点距离: 343.556 km\n```",
      "formulas": [
        {
          "tex": "\\theta = \\operatorname{atan2}\\!\\left(\\sin\\Delta\\lambda \\cos\\varphi_2,\\; \\cos\\varphi_1\\sin\\varphi_2 - \\sin\\varphi_1\\cos\\varphi_2\\cos\\Delta\\lambda\\right)",
          "caption": "球面大圆初始方位角公式（由正北顺时针度量）"
        }
      ],
      "tips": [
        "除正南北或赤道航线外，大圆航线上的方位角随行进不断变化，因此后向方位角 $(\\theta+180^\\circ)\\bmod 360^\\circ$ 是对初始方位角的反向角近似，并非终点反测初方位角（高精度反测需直接交换两点再算）。",
        "支持 16 方位罗盘离散化（每 $22.5^\\circ$ 一档，如 `N, NNE, NE, ..., NNW`）。"
      ],
      "examples": [
        {
          "in": "48.8566,2.3522; 51.5074,-0.1278",
          "param": "",
          "out": "方位角: 330.021°\n罗盘方位: NNW\n后向方位: 150.021°\n两点距离: 343.556 km",
          "desc": "巴黎至伦敦的初始方位角与距离",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "方位角",
        "大圆航向角",
        "罗盘方位",
        "Azimuth",
        "forward bearing",
        "compass bearing",
        "spherical bearing"
      ]
    },
    "en": {
      "what": "Azimuth (initial great-circle forward bearing) computes the clockwise angle from true north ($0^\\circ$ to $360^\\circ$) from point $P_1(\\varphi_1,\\lambda_1)$ toward $P_2(\\varphi_2,\\lambda_2)$ on a spherical Earth, along with the 16-wind compass sector, back azimuth, and Haversine distance.",
      "principle": "Parses two decimal-degree `(lat, lon)` coordinates ($\\text{lat} \\in [-90,90]$, $\\text{lon} \\in [-180,180]$) and evaluates $\\theta = \\operatorname{atan2}(\\sin\\Delta\\lambda\\cos\\varphi_2,\\; \\cos\\varphi_1\\sin\\varphi_2 - \\sin\\varphi_1\\cos\\varphi_2\\cos\\Delta\\lambda)$. Coincident points trigger an error; distance uses mean Earth radius $R = 6371\\text{ km}$.",
      "usage": "No parameters. Enter two coordinates separated by `;`, newline, `|`, or four plain numbers.\n\n```text\nInput: 48.8566,2.3522; 51.5074,-0.1278\nOutput: bearing 330.068°, compass NNW, distance 343.556 km\n```",
      "formulas": [
        {
          "tex": "\\theta = \\operatorname{atan2}\\!\\left(\\sin\\Delta\\lambda \\cos\\varphi_2,\\; \\cos\\varphi_1\\sin\\varphi_2 - \\sin\\varphi_1\\cos\\varphi_2\\cos\\Delta\\lambda\\right)",
          "caption": "Initial great-circle bearing formula (clockwise from north)"
        }
      ],
      "tips": [
        "Great-circle bearing varies along the path except along meridians or the equator, so `back azimuth` here is $(\\theta + 180^\\circ)\\bmod 360^\\circ$; swap the two points for the exact destination-to-origin bearing.",
        "Coordinates must be decimal degrees rather than DMS (`deg/min/sec`) notation."
      ],
      "examples": [
        {
          "in": "48.8566,2.3522; 51.5074,-0.1278",
          "param": "",
          "out": "方位角: 330.021°\n罗盘方位: NNW\n后向方位: 150.021°\n两点距离: 343.556 km",
          "desc": "Bearing and distance from Paris to London",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "azimuth",
        "forward bearing",
        "compass bearing",
        "great-circle azimuth",
        "GPS bearing",
        "16-point compass"
      ]
    }
  },
  "e1-geo-calc": {
    "zh": {
      "what": "地理坐标计算提供球面大圆几何中的两项常用计算：1. 已知两点求球面中点（Midpoint）与方位/距离；2. 已知起点、初始方位角与球面距离求终点坐标（Destination / Direct geodesic）。",
      "principle": "在半径 $R$（默认 $6371\\text{ km}$）的球面模型上工作：`midpoint` 模式把 $\\Delta\\lambda$ 投射到三维弦向量分量 $B_x = \\cos\\varphi_2 \\cos\\Delta\\lambda,\\; B_y = \\cos\\varphi_2 \\sin\\Delta\\lambda$ 再用 `atan2` 还原中点经纬度并将经度归一化到 $[-180, 180]$；`destination` 模式取角距离 $\\delta = d/R$，用球面正弦/余弦定理推算终点 $\\varphi_2, \\lambda_2$。",
      "usage": "参数 `mode` 选 `midpoint`（主输入填两点坐标）或 `destination`（主输入填起点，参数填 `bearing` 度与 `distance` km）；`radius` 默认 `6371`。\n\n```text\n中点: 48.8566,2.3522; 51.5074,-0.1278 (mode=midpoint)\n终点: 48.8566,2.3522 (mode=destination, bearing=90, distance=100)\n```",
      "formulas": [
        {
          "tex": "\\varphi_m = \\operatorname{atan2}\\!\\left(\\sin\\varphi_1 + \\sin\\varphi_2,\\; \\sqrt{(\\cos\\varphi_1 + B_x)^2 + B_y^2}\\right), \\quad \\lambda_m = \\lambda_1 + \\operatorname{atan2}(B_y, \\cos\\varphi_1 + B_x)",
          "caption": "大圆球面中点计算公式"
        },
        {
          "tex": "\\varphi_2 = \\arcsin(\\sin\\varphi_1 \\cos\\delta + \\cos\\varphi_1 \\sin\\delta \\cos\\theta), \\quad \\delta = \\frac{d}{R}",
          "caption": "已知起点、方位角 θ 与距离 d 的终点纬度公式"
        }
      ],
      "tips": [
        "球面大圆中点不同于平面坐标算术平均 $(\\varphi_1+\\varphi_2)/2$，在高纬度或跨经度较广时差异尤为明显。",
        "在地理寻宝（Geocaching）与 CTF Misc 题目中，常用 `destination` 模式根据方位角与距离投影定位目标点。"
      ],
      "examples": [
        {
          "in": "48.8566,2.3522; 51.5074,-0.1278",
          "param": "mode=midpoint",
          "out": "中点: 50.188595, 1.146618\n方位角 P1→P2: 330.021°\n距离: 343.556 km\n半径: 6371 km",
          "desc": "巴黎与伦敦的球面大圆中点",
          "run": {
            "dir": "run",
            "params": {
              "mode": "midpoint"
            },
            "match": "exact"
          }
        },
        {
          "in": "48.8566,2.3522",
          "param": "mode=destination bearing=90 distance=100",
          "out": "终点: 48.848523, 3.718916\n方位角: 90°\n距离: 100 km\n半径: 6371 km",
          "desc": "从巴黎正东行进 100 km 的终点",
          "run": {
            "dir": "run",
            "params": {
              "mode": "destination",
              "bearing": "90",
              "distance": "100"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "地理坐标计算",
        "球面中点",
        "航位推算终点",
        "geodesic midpoint",
        "destination point",
        "waypoint projection"
      ]
    },
    "en": {
      "what": "Geographic Coordinate Calculator solves two spherical Earth problems: finding the great-circle midpoint between two points (`midpoint`) and projecting a destination coordinate from a start point, initial bearing, and distance (`destination`).",
      "principle": "Uses a spherical model of radius `radius` (default $6371\\text{ km}$). `midpoint` forms $B_x = \\cos\\varphi_2\\cos\\Delta\\lambda$ and $B_y = \\cos\\varphi_2\\sin\\Delta\\lambda$ to locate the midpoint via `atan2` and normalizes longitude to $[-180, 180]$. `destination` applies spherical law of cosines/sines with angular distance $\\delta = d/R$.",
      "usage": "Set `mode` to `midpoint` (input two points) or `destination` (input start point with `bearing`, `distance`, and `radius`).\n\n```text\nMidpoint:    48.8566,2.3522; 51.5074,-0.1278 (mode=midpoint)\nDestination: 48.8566,2.3522 (mode=destination, bearing=90, distance=100)\n```",
      "formulas": [
        {
          "tex": "\\varphi_m = \\operatorname{atan2}\\!\\left(\\sin\\varphi_1 + \\sin\\varphi_2,\\; \\sqrt{(\\cos\\varphi_1 + B_x)^2 + B_y^2}\\right), \\quad \\lambda_m = \\lambda_1 + \\operatorname{atan2}(B_y, \\cos\\varphi_1 + B_x)",
          "caption": "Great-circle spherical midpoint formula"
        },
        {
          "tex": "\\varphi_2 = \\arcsin(\\sin\\varphi_1 \\cos\\delta + \\cos\\varphi_1 \\sin\\delta \\cos\\theta), \\quad \\delta = \\frac{d}{R}",
          "caption": "Direct spherical destination latitude for angular distance delta = d/R"
        }
      ],
      "tips": [
        "The great-circle midpoint differs from the arithmetic average $(\\varphi_1+\\varphi_2)/2$, especially across wide longitudes or high latitudes.",
        "Commonly used for waypoint projection in geocaching and OSINT/CTF coordinate puzzles."
      ],
      "examples": [
        {
          "in": "48.8566,2.3522; 51.5074,-0.1278",
          "param": "mode=midpoint",
          "out": "中点: 50.188595, 1.146618\n方位角 P1→P2: 330.021°\n距离: 343.556 km\n半径: 6371 km",
          "desc": "Spherical midpoint between Paris and London",
          "run": {
            "dir": "run",
            "params": {
              "mode": "midpoint"
            },
            "match": "exact"
          }
        },
        {
          "in": "48.8566,2.3522",
          "param": "mode=destination bearing=90 distance=100",
          "out": "终点: 48.848523, 3.718916\n方位角: 90°\n距离: 100 km\n半径: 6371 km",
          "desc": "Point 100 km due east of Paris",
          "run": {
            "dir": "run",
            "params": {
              "mode": "destination",
              "bearing": "90",
              "distance": "100"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "geographic calculator",
        "great-circle midpoint",
        "destination waypoint",
        "direct geodesic",
        "bearing projection",
        "geodesic midpoint"
      ]
    }
  },
  "e1-antipodal": {
    "zh": {
      "what": "对跖点（Antipodal point）是指地球球面上与给定位置穿过地心对称的点：两点的球心角恰好为 $180^\\circ$（半个大圆周长）。",
      "principle": "解析单个十进制度坐标 $(\\varphi, \\lambda)$（$\\varphi \\in [-90,90],\\; \\lambda \\in [-180,180]$），将纬度取反 $\\varphi' = -\\varphi$，将经度加 $180^\\circ$ 并经 `normLon` 折叠归一化到 $[-180, 180]$（等价于正经度减 $180^\\circ$、负经度加 $180^\\circ$）。",
      "usage": "无参数。在主输入框输入单个十进制度坐标 `lat,lon`。\n\n```text\n输入: -12.345, 67.890\n输出: 对跖点: 12.345, -112.11\n```",
      "formulas": [
        {
          "tex": "(\\varphi',\\; \\lambda') = \\bigl(-\\varphi,\\; ((\\lambda + 180 + 180) \\bmod 360) - 180\\bigr)",
          "caption": "球面对跖点坐标映射（经度规范化至 [-180, 180]）"
        }
      ],
      "tips": [
        "除南极（$-90^\\circ$）与北极（$+90^\\circ$）互为对跖点外，绝大多数陆地的对跖点都在海洋上（例如北京的对跖点位于阿根廷布兰卡港附近，西班牙与新西兰大致互为对跖）。",
        "任何点与其对跖点在球面模型下的 Haversine 距离恒为 $\\pi R \\approx 20015.087\\text{ km}$。"
      ],
      "examples": [
        {
          "in": "-12.345, 67.890",
          "param": "",
          "out": "对跖点: 12.345, -112.11\n原始坐标: -12.345, 67.89\n规则: 纬度取反，经度 +180°",
          "desc": "常规对跖点变换",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "对跖点",
        "地球对称点",
        "穿过地心坐标",
        "antipodes",
        "antipodal coordinates",
        "opposite side of Earth"
      ]
    },
    "en": {
      "what": "The antipodal point of a location on a sphere is the diametrically opposite point through the center, separated by a central angle of $180^\\circ$.",
      "principle": "Parses a decimal-degree coordinate `lat,lon`, negates latitude ($\\varphi' = -\\varphi$), shifts longitude by $+180^\\circ$, and normalizes longitude into $[-180, 180]$ via `normLon`.",
      "usage": "No parameters. Enter `lat,lon` in decimal degrees.\n\n```text\nInput: -12.345, 67.890\nOutput: 对跖点: 12.345, -112.11\n```",
      "formulas": [
        {
          "tex": "(\\varphi',\\; \\lambda') = \\bigl(-\\varphi,\\; ((\\lambda + 180 + 180) \\bmod 360) - 180\\bigr)",
          "caption": "Antipodal coordinate transformation"
        }
      ],
      "tips": [
        "Antipodes are separated by half a great circle ($\\pi R \\approx 20,015\\text{ km}$).",
        "Most land points have oceanic antipodes; notable exceptions include Spain/New Zealand and parts of China/Argentina."
      ],
      "examples": [
        {
          "in": "-12.345, 67.890",
          "param": "",
          "out": "对跖点: 12.345, -112.11\n原始坐标: -12.345, 67.89\n规则: 纬度取反，经度 +180°",
          "desc": "Antipodal coordinates of (-12.345, 67.890)",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "antipodal coordinates",
        "antipodes",
        "diametrically opposite point",
        "Earth opposite point",
        "antipode finder",
        "antipodal point calculator"
      ]
    }
  },
  "e1-haversine": {
    "zh": {
      "what": "Haversine 球面距离公式根据两点的经纬度坐标计算球面大圆弧长（测地线最短距离），同时输出千米（km）、英里（mi）与圆心角（度）。",
      "principle": "读取两对十进制度坐标及球体半径 `radius`（默认地球平均半径 $6371\\text{ km}$），计算半正矢函数 $a = \\sin^2(\\Delta\\varphi/2) + \\cos\\varphi_1\\cos\\varphi_2\\sin^2(\\Delta\\lambda/2)$ 与圆心角 $c = 2\\operatorname{atan2}(\\sqrt{a}, \\sqrt{1-a})$（并对 $a$ 夹逼至 $[0,1]$ 避免浮点越界 NaN），最终距离 $d = R\\cdot c$。",
      "usage": "在主输入框提供两个坐标 `lat1,lon1; lat2,lon2`，可选参数 `radius` 指定球体半径（km，默认 `6371`）。\n\n```text\n输入: 48.8566,2.3522; 51.5074,-0.1278\n输出:\n距离: 343.556 km\n距离: 213.476 mi\n圆心角: 3.08966°\n```",
      "formulas": [
        {
          "tex": "a = \\sin^2\\!\\left(\\frac{\\Delta\\varphi}{2}\\right) + \\cos\\varphi_1\\cos\\varphi_2\\sin^2\\!\\left(\\frac{\\Delta\\lambda}{2}\\right), \\quad d = 2R\\operatorname{atan2}\\!\\left(\\sqrt{a},\\sqrt{1-a}\\right)",
          "caption": "数值稳定的 Haversine 球面大圆距离公式"
        }
      ],
      "tips": [
        "相比直接使用球面余弦定理 $\\arccos(\\sin\\varphi_1\\sin\\varphi_2 + \\dots)$，Haversine 公式在极近距离下不会出现浮点精度坍塌。",
        "本工具假设正球体（默认 $R=6371\\text{ km}$），与 WGS-84 椭球面（Vincenty）相比最大偏差约 $0.3\\%$；修改 `radius` 还可用于月球或火星距离计算。"
      ],
      "examples": [
        {
          "in": "48.8566,2.3522; 51.5074,-0.1278",
          "param": "radius=6371",
          "out": "距离: 343.556 km\n距离: 213.476 mi\n圆心角: 3.089674°\n半径: 6371 km",
          "desc": "巴黎至伦敦的 Haversine 球面距离",
          "run": {
            "dir": "run",
            "params": {
              "radius": "6371"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Haversine 公式",
        "半正矢公式",
        "球面大圆距离",
        "GPS 距离",
        "Haversine distance",
        "great-circle distance",
        "spherical distance"
      ]
    },
    "en": {
      "what": "Haversine Distance computes the great-circle distance between two `(lat, lon)` points on a sphere of radius $R$ (default $6371\\text{ km}$), returning kilometers, miles, and central angle in degrees.",
      "principle": "Evaluates $a = \\sin^2(\\Delta\\varphi/2) + \\cos\\varphi_1\\cos\\varphi_2\\sin^2(\\Delta\\lambda/2)$ clamped to $[0,1]$, computes central angle $c = 2\\operatorname{atan2}(\\sqrt{a}, \\sqrt{1-a})$, and scales by `radius` ($6371\\text{ km}$ default).",
      "usage": "Enter two decimal-degree points `lat1,lon1; lat2,lon2` and optional `radius` in km (default `6371`).\n\n```text\nInput: 48.8566,2.3522; 51.5074,-0.1278\nOutput: 343.556 km / 213.476 mi / 3.08966°\n```",
      "formulas": [
        {
          "tex": "a = \\sin^2\\!\\left(\\frac{\\Delta\\varphi}{2}\\right) + \\cos\\varphi_1\\cos\\varphi_2\\sin^2\\!\\left(\\frac{\\Delta\\lambda}{2}\\right), \\quad d = 2R\\operatorname{atan2}\\!\\left(\\sqrt{a},\\sqrt{1-a}\\right)",
          "caption": "Numerically stable Haversine great-circle formula"
        }
      ],
      "tips": [
        "Unlike the spherical law of cosines, the Haversine formula remains accurate for very small point separations.",
        "Uses a spherical Earth approximation (~0.3% max difference vs. WGS-84 ellipsoid Vincenty distance)."
      ],
      "examples": [
        {
          "in": "48.8566,2.3522; 51.5074,-0.1278",
          "param": "radius=6371",
          "out": "距离: 343.556 km\n距离: 213.476 mi\n圆心角: 3.089674°\n半径: 6371 km",
          "desc": "Paris to London Haversine distance",
          "run": {
            "dir": "run",
            "params": {
              "radius": "6371"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Haversine formula",
        "great-circle distance",
        "GPS distance",
        "spherical distance",
        "orthodromic distance",
        "geodesic sphere"
      ]
    }
  },
  "e1-dept-fr": {
    "zh": {
      "what": "法国省份查询表收录法国全部 101 个省（96 个本土省 + 5 个海外省）及 8 个海外集体/领地（共 109 条记录），支持官方编号（含科西嘉 `2A/2B` 及三位海外编号 `971..989`）与省名的双向查询。",
      "principle": "内置 109 项固定映射表（`01..95` 含 `2A/2B`，`971..976` 及 `975/977..989` 集体）。支持一行或多行（分号/换行分隔）检索：单数字编号自动左补零（`1 → 01`）；文本名称先经 NFD 规范化剥离重音符号并转小写（如 `Bouches-du-Rhône` 与 `bouches du rhone` 等价），同时内置 `Reunion`、`Clipperton` 别名；留空或输入 `*`/`all` 时列出全表。",
      "usage": "无参数。输入编号或省名（支持分号或换行批量查询），留空或 `*` 列出全部 109 项。\n\n```text\n输入: 75; 2A; Ain\n输出:\n75\tParis\tdépartement\n2A\tCorse-du-Sud\tdépartement\n01\tAin\tdépartement\n```",
      "formulas": [
        {
          "tex": "C_{\\text{FR}} = \\{01,\\dots,19,\\; 2\\text{A},\\; 2\\text{B},\\; 21,\\dots,95\\} \\cup \\{971,\\dots,978,\\; 984,\\; 986,\\dots,989\\}, \\quad |C_{\\text{FR}}| = 109",
          "caption": "法国省与海外集体官方编码集合基数"
        }
      ],
      "tips": [
        "科西嘉岛于 1976 年拆分为南科西嘉 `2A` 与上科西嘉 `2B`（紧排在 `19` 与 `21` 之间，跳过了旧编号 `20`）。",
        "该编号常见于法国 INSEE 代码、邮政编码前缀与车牌尾号谜题。"
      ],
      "examples": [
        {
          "in": "75; 2A; Ain",
          "param": "",
          "out": "75\tParis\tdépartement\n2A\tCorse-du-Sud\tdépartement\n01\tAin\tdépartement",
          "desc": "编号与省名混合批量查询",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "法国省份",
        "法国行政区代码",
        "INSEE 省码",
        "Départements français",
        "French departments",
        "2A 2B Corsica"
      ]
    },
    "en": {
      "what": "French Departments Lookup provides bidirectional lookup between official department/collectivity codes and names across all 101 French departments (96 metropolitan including `2A`/`2B` + 5 overseas `971..976`) and 8 overseas collectivities (`109` total entries).",
      "principle": "Matches codes (zero-padding single digits like `1 -> 01`) or accent-stripped lowercase names (`NFD` normalization), plus common aliases (`Reunion`, `Clipperton`). Multiple queries can be separated by newlines or `;`; an empty input, `*`, or `all` dumps all 109 records.",
      "usage": "No parameters. Enter codes or names (separated by `;` or newlines), or leave empty / `*` to list all 109 entries.\n\n```text\nInput: 75; 2A; Ain\nOutput:\n75\tParis\tdépartement\n2A\tCorse-du-Sud\tdépartement\n01\tAin\tdépartement\n```",
      "formulas": [
        {
          "tex": "C_{\\text{FR}} = \\{01,\\dots,19,\\; 2\\text{A},\\; 2\\text{B},\\; 21,\\dots,95\\} \\cup \\{971,\\dots,978,\\; 984,\\; 986,\\dots,989\\}, \\quad |C_{\\text{FR}}| = 109",
          "caption": "Official set of 109 French department and collectivity codes"
        }
      ],
      "tips": [
        "Corsica uses `2A` and `2B` between `19` and `21` (code `20` is omitted in department numbering).",
        "French department prefixes frequently appear in CTF challenges via postal codes, INSEE codes, and license plates."
      ],
      "examples": [
        {
          "in": "75; 2A; Ain",
          "param": "",
          "out": "75\tParis\tdépartement\n2A\tCorse-du-Sud\tdépartement\n01\tAin\tdépartement",
          "desc": "Mixed code and name lookup",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "French departments",
        "Departements francais",
        "French department codes",
        "2A 2B Corsica",
        "DOM-TOM codes",
        "INSEE department lookup"
      ]
    }
  },
  "e1-compass-route": {
    "zh": {
      "what": "罗盘路径化简（Compass Route Simplification）将一系列按 8 个罗盘方向（正交及斜向步数，法语 `O` = 西 / 英语 `W` = 西）行走的指令合并为净东西/南北位移，同时给出总步数、直线欧氏距离及航向方位角。",
      "principle": "用正则 `(\\d+)\\s*(NE|NO|NW|SE|SO|SW|N|S|E|O|W)` 扫描所有方向步数段。各向分量按网格向量累加：正北/南/东/西取 $(0,\\pm 1), (\\pm 1,0)$，四斜向（`NE/NO/NW/SE/SO/SW`）按网格对角向量 $(\\pm 1, \\pm 1)$ 累加，总步数累加标量步数 $n$；最终直线距离为 $\\sqrt{\\Delta x^2 + \\Delta y^2}$，方位角为 $(\\operatorname{atan2}(\\Delta x, \\Delta y)\\cdot 180/\\pi + 360) \\bmod 360$。",
      "usage": "无参数。输入由数字与方向组成的路径串（可用 `-`、空格或逗号连接，支持法语 `O` 与英语 `W`）。\n\n```text\n输入: 40N-30E-20S-10O\n输出:\n简化路径: 20N, 20E\n最终坐标: 20E, 20N\n总步数: 100\n直线距离: 28.284\n方位角: 45°\n```",
      "formulas": [
        {
          "tex": "(\\Delta x, \\Delta y) = \\sum_{i} n_i \\mathbf{v}(d_i), \\quad D_{\\text{straight}} = \\sqrt{\\Delta x^2 + \\Delta y^2}, \\quad \\theta = \\operatorname{atan2}(\\Delta x, \\Delta y)",
          "caption": "网格向量叠加、欧氏直线距离与正北方位角"
        }
      ],
      "tips": [
        "请注意：对角线方向（如 `NE`、`SO`）按整数网格步向量 $(1,1)$、$(-1,-1)$ 叠加，而非单位圆分量 $(1/\\sqrt{2}, 1/\\sqrt{2})$。",
        "法语 `O`（Ouest）与英语 `W`（West）自动等效处理。"
      ],
      "examples": [
        {
          "in": "40N-30E-20S-10O",
          "param": "",
          "out": "简化路径: 20N, 20E\n最终坐标: 20E, 20N\n总步数: 100\n直线距离: 28.284\n方位角: 45°",
          "desc": "正交罗盘路径合并为 20N, 20E",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "10NE 5SO",
          "param": "",
          "out": "简化路径: 5N, 5E\n最终坐标: 5E, 5N\n总步数: 15\n直线距离: 7.071\n方位角: 45°",
          "desc": "对角线方向按网格向量加减",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "罗盘路径化简",
        "航迹合并",
        "网格方位路径",
        "compass route",
        "vector walk simplification",
        "cardinal path"
      ]
    },
    "en": {
      "what": "Compass Route Simplification reduces a sequence of 8-direction compass steps (supporting both French `O` and English `W` for West) to net North/South and East/West displacements, total step count, straight-line distance, and bearing.",
      "principle": "Parses `(\\d+)\\s*(NE|NO|NW|SE|SO|SW|N|S|E|O|W)` segments and sums grid step vectors: orthogonal directions contribute $(\\pm 1, 0)$ or $(0, \\pm 1)$, and diagonal directions (`NE`, `NO`/`NW`, `SE`, `SO`/`SW`) contribute $(\\pm 1, \\pm 1)$. Computes Euclidean distance $\\sqrt{\\Delta x^2 + \\Delta y^2}$ and clockwise bearing from North via `atan2(dx, dy)`.",
      "usage": "No parameters. Enter step+direction tokens (separated by `-`, spaces, or commas).\n\n```text\nInput: 40N-30E-20S-10O\nOutput: simplified 20N, 20E; total 100; distance 28.284; bearing 45°\n```",
      "formulas": [
        {
          "tex": "(\\Delta x, \\Delta y) = \\sum_{i} n_i \\mathbf{v}(d_i), \\quad D_{\\text{straight}} = \\sqrt{\\Delta x^2 + \\Delta y^2}, \\quad \\theta = \\operatorname{atan2}(\\Delta x, \\Delta y)",
          "caption": "Grid vector summation, Euclidean distance, and bearing"
        }
      ],
      "tips": [
        "Diagonal moves use grid coordinates $(\\pm 1, \\pm 1)$ per step rather than $1/\\sqrt{2}$ unit-circle steps.",
        "French `O` (Ouest) and `NO`/`SO` are accepted alongside `W`, `NW`, and `SW`."
      ],
      "examples": [
        {
          "in": "40N-30E-20S-10O",
          "param": "",
          "out": "简化路径: 20N, 20E\n最终坐标: 20E, 20N\n总步数: 100\n直线距离: 28.284\n方位角: 45°",
          "desc": "Simplify orthogonal route to 20N, 20E",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "10NE 5SO",
          "param": "",
          "out": "简化路径: 5N, 5E\n最终坐标: 5E, 5N\n总步数: 15\n直线距离: 7.071\n方位角: 45°",
          "desc": "Diagonal grid-vector cancellation",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "compass route",
        "route simplification",
        "cardinal vector sum",
        "grid navigation",
        "parcours boussole",
        "compass walk reducer"
      ]
    }
  },
  "e2-taylor": {
    "zh": {
      "what": "有理系数泰勒 / Maclaurin 幂级数展开器在 $x=0$ 处对初等函数组合（`sin, cos, tan, exp, log/ln, sqrt, atan, sinh, cosh, tanh`、四则运算与非负整数幂）计算截断至 $O(x^{N+1})$ 的精确有理数系数幂级数。",
      "principle": "递归下降解析表达式为截断至 $N$ 阶的 `BigInt` 有理系数截断幂级数（Formal Power Series）环 $\\mathbb{Q}[x]/(x^{N+1})$：加法、减法、柯西卷积乘法与长除法 `sDiv`（要求除数常数项非 $0$）均精确计算；`sin/cos/tan/exp/atan/sinh/cosh/tanh` 要求内层表达式常数项为 $0$，`log/ln/sqrt` 要求常数项为 $1$，拒绝将 `pi/e` 视作有理常数。预算受 $(N+1)^3$ `bigSteps` 与 `chars` 约束。",
      "usage": "在主输入框或 `expr` 填入含变量 `x` 的表达式，参数 `n` 指定展开阶数 $N$（默认 `8`）。\n\n```text\n输入: exp(x) * sin(x), n=5\n输出: f(x) = x + x^2 + 1/3*x^3 - 1/30*x^5 + O(x^6)\n```",
      "formulas": [
        {
          "tex": "f(x) = \\sum_{k=0}^{N} \\frac{f^{(k)}(0)}{k!} x^k + O(x^{N+1}), \\quad a_k \\in \\mathbb{Q}",
          "caption": "x=0 处精确有理系数截断泰勒多项式"
        }
      ],
      "tips": [
        "因系数环限制在有理数 $\\mathbb{Q}$，对数和根号只能展开 `log(1 + g(x))` 或 `sqrt(1 + g(x))`（满足 $g(0)=0$），不能展开 `log(x)` 或 `sqrt(x)`。",
        "多项式复合直接利用截断幂级数复合运算完成，可瞬间给出如 `tan(sin(x))` 的精确分数系数。"
      ],
      "examples": [
        {
          "in": "sin(x)",
          "param": "n=7",
          "out": "f(x) = x - x^3/6 + x^5/120 - x^7/5040 + O(x^8)",
          "desc": "sin(x) 至 7 阶 Maclaurin 精确级数",
          "run": {
            "dir": "run",
            "params": {
              "n": "7"
            },
            "match": "exact"
          }
        },
        {
          "in": "exp(x)/(1+x)",
          "param": "n=5",
          "out": "f(x) = 1 + x^2/2 - x^3/3 + 3/8*x^4 - 11/30*x^5 + O(x^6)",
          "desc": "有理商级数展开 exp(x)/(1+x)",
          "run": {
            "dir": "run",
            "params": {
              "n": "5"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "泰勒展开",
        "麦克劳林级数",
        "形式幂级数",
        "Taylor series",
        "Maclaurin expansion",
        "exact power series"
      ]
    },
    "en": {
      "what": "Rational Taylor / Power Series Expansion computes exact rational-coefficient Maclaurin expansions at $x = 0$ up to $O(x^{N+1})$ for arithmetic combinations and non-negative integer powers of `sin, cos, tan, exp, log/ln, sqrt, atan, sinh, cosh, tanh`.",
      "principle": "Recursively evaluates expressions over the truncated formal power series ring $\\mathbb{Q}[x]/(x^{N+1})$ using `BigInt` reduced fractions: `sMul` Cauchy convolution, `sDiv` series inversion (requiring nonzero constant term), and analytic series composition (`0` constant term required for `sin/cos/tan/exp/atan/sinh/cosh/tanh`; `1` constant term required for `log/ln/sqrt`; `pi`/`e` constants rejected as irrational). Bounded by $(N+1)^3$ `bigSteps` and `chars` budgets.",
      "usage": "Enter an expression in `x` in the main box or `expr`, and set order `n` (default `8`).\n\n```text\nInput: sin(x), n=7\nOutput: f(x) = x - 1/6*x^3 + 1/120*x^5 - 1/5040*x^7 + O(x^8)\n```",
      "formulas": [
        {
          "tex": "f(x) = \\sum_{k=0}^{N} \\frac{f^{(k)}(0)}{k!} x^k + O(x^{N+1}), \\quad a_k \\in \\mathbb{Q}",
          "caption": "Exact rational Maclaurin expansion at x = 0"
        }
      ],
      "tips": [
        "Because coefficients remain in $\\mathbb{Q}$, `log(...)` and `sqrt(...)` require constant term `1` (e.g., `log(1+x)`), and `sin(x)`/`exp(x)` require constant term `0`.",
        "Composite functions such as `tan(sin(x))` compute exact rational coefficients without numerical differentiation error."
      ],
      "examples": [
        {
          "in": "sin(x)",
          "param": "n=7",
          "out": "f(x) = x - x^3/6 + x^5/120 - x^7/5040 + O(x^8)",
          "desc": "7th-order Maclaurin expansion of sin(x)",
          "run": {
            "dir": "run",
            "params": {
              "n": "7"
            },
            "match": "exact"
          }
        },
        {
          "in": "exp(x)/(1+x)",
          "param": "n=5",
          "out": "f(x) = 1 + x^2/2 - x^3/3 + 3/8*x^4 - 11/30*x^5 + O(x^6)",
          "desc": "Quotient power series exp(x)/(1+x)",
          "run": {
            "dir": "run",
            "params": {
              "n": "5"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Taylor series",
        "Maclaurin expansion",
        "formal power series",
        "exact series coefficients",
        "polynomial series ring",
        "truncated Taylor polynomial"
      ]
    }
  },
  "e2-invlaplace": {
    "zh": {
      "what": "有理函数逆 Laplace 变换将 $s$ 域真分式 $F(s) = P(s)/Q(s)$（$\\deg P < \\deg Q$）分解为部分分式之和，并还原为时域函数 $f(t)$（包含 $e^{rt}$、$t^{k-1}e^{rt}$ 与阻尼三角项 $e^{at}(\\cos\\omega t + \\sin\\omega t)$）。",
      "principle": "严格解析单顶层 `/` 的有理分式为精确 `BigInt` 有理系数多项式，校验 $\\deg P < \\deg Q$ 与次数预算上限。用有理根定理 `ratRootsOf(Q)` 提取全部有理一次因子及其重数 $m$；若剩余部分为判别式 $<0$ 的二次不可约因子则配方保留为共轭复根二次项（高次无有理根不可约因子会显式报错）。随后建立线性方程组并通过精确有理 Gauss–Jordan 消元 `solveRatSystem` 解出部分分式系数再逐项逆变换。",
      "usage": "在主输入框或 `expr` 填入变量为 `s` 的真分式 `P(s)/Q(s)`。\n\n```text\n输入: 1/(s^2+1)     → f(t) = (cos(t)) 或 sin(t)\n输入: (2*s+3)/((s+1)*(s+2)) → f(t) = e^(-t) + e^(-2*t)\n```",
      "formulas": [
        {
          "tex": "\\mathcal{L}^{-1}\\!\\left\\{\\frac{1}{(s-r)^k}\\right\\} = \\frac{t^{k-1}}{(k-1)!}e^{rt}, \\qquad \\mathcal{L}^{-1}\\!\\left\\{\\frac{B s + C}{(s+a)^2 + \\omega^2}\\right\\} = e^{-at}\\!\\left(B\\cos\\omega t + \\frac{C - Ba}{\\omega}\\sin\\omega t\\right)",
          "caption": "重实极点与共轭复极点逆 Laplace 变换标准映射"
        }
      ],
      "tips": [
        "分母常数项和首项系数过大或包含高次无理根（如 $s^3 - 2$）时无法在有理数域内部分分式分解，工具会明确提示需要符号 CAS。",
        "必须确保分子次数严格小于分母次数（真分式），假分式请先做多项式带余除法。"
      ],
      "examples": [
        {
          "in": "1/(s^2+1)",
          "param": "",
          "out": "F(s) = (1) / (s^2 + 1)\nf(t) = (sin(t))",
          "desc": "基本正弦逆 Laplace 变换 1/(s^2+1) → sin(t)",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "(2*s+3)/((s+1)*(s+2))",
          "param": "",
          "out": "F(s) = (2*s + 3) / (s^2 + 3*s + 2)\nf(t) = e^(-t) + e^(-2t)",
          "desc": "互异实极点部分分式分解",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "逆 Laplace 变换",
        "拉普拉斯逆变换",
        "部分分式分解",
        "inverse Laplace transform",
        "partial fraction expansion",
        "s-domain to time-domain"
      ]
    },
    "en": {
      "what": "Inverse Laplace Transform (Rational Functions) decomposes a proper rational $s$-domain function $F(s) = P(s)/Q(s)$ ($\\deg P < \\deg Q$) into partial fractions and returns the time-domain function $f(t)$ in terms of exponentials, $t^{k-1}e^{rt}$, and damped sinusoids.",
      "principle": "Splits at the single top-level `/` into exact rational polynomials in `s`, enforcing $\\deg P < \\deg Q$ and degree bounds. Extracts rational roots with multiplicities via `ratRootsOf(Q)`, allows one irreducible quadratic factor with negative discriminant, solves the linear coefficient system via exact rational `solveRatSystem`, and maps each term back to $f(t)$.",
      "usage": "Enter a proper rational function in `s` in the main box or `expr`.\n\n```text\nInput: 1/(s^2+1)\nOutput: F(s) = (1) / (s^2 + 1)\n        f(t) = (sin(t))\n```",
      "formulas": [
        {
          "tex": "\\mathcal{L}^{-1}\\!\\left\\{\\frac{1}{(s-r)^k}\\right\\} = \\frac{t^{k-1}}{(k-1)!}e^{rt}, \\qquad \\mathcal{L}^{-1}\\!\\left\\{\\frac{B s + C}{(s+a)^2 + \\omega^2}\\right\\} = e^{-at}\\!\\left(B\\cos\\omega t + \\frac{C - Ba}{\\omega}\\sin\\omega t\\right)",
          "caption": "Exact inverse Laplace rules for repeated real and conjugate complex poles"
        }
      ],
      "tips": [
        "Only proper fractions ($\\deg P < \\deg Q$) whose denominators split into rational linear factors and at most one irreducible quadratic are supported.",
        "If `Q(s)` has irrational real roots or high-degree irreducible factors, an explicit CAS-required message is returned."
      ],
      "examples": [
        {
          "in": "1/(s^2+1)",
          "param": "",
          "out": "F(s) = (1) / (s^2 + 1)\nf(t) = (sin(t))",
          "desc": "Inverse Laplace of 1/(s^2+1)",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "(2*s+3)/((s+1)*(s+2))",
          "param": "",
          "out": "F(s) = (2*s + 3) / (s^2 + 3*s + 2)\nf(t) = e^(-t) + e^(-2t)",
          "desc": "Partial-fraction inverse Laplace with two real poles",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "inverse Laplace transform",
        "partial fraction decomposition",
        "s-domain inversion",
        "rational Laplace inverse",
        "Bromwich rational",
        "rational transfer inversion"
      ]
    }
  },
  "e2-schur": {
    "zh": {
      "what": "实 Schur 分解（Real Schur Decomposition）将实方阵 $A$ 正交相似化为 $A = Q T Q^\\mathsf{T}$（即 $Q^\\mathsf{T} A Q = T$），其中 $Q$ 为正交矩阵，$T$ 为准上三角矩阵（实特征值在 $1\\times 1$ 对角元上，共轭复特征值对保留为 $2\\times 2$ 对角块）。",
      "principle": "解析实方阵后：若在容差 `tol`（默认 `1e-10`）内对称，直接运行 Jacobi 旋转对角化 `jacobiEigen`；对一般非对称实矩阵，先执行 Householder 上 Hessenberg 相似约化（$Q_0^\\mathsf{T} A Q_0 = H$），再运行 Francis 隐式双位移 QR 迭代（全矩阵相似更新、停滞异常位移、收敛的 $2\\times 2$ 实特征值块经 Givens 旋转精确三角化，最多 2000 轮，受 $2000 n^3 \\le 2\\times 10^8$ `steps` 预算保护，即 $n \\le 46$）。结果以最多 12 位小数格式化输出 $Q$、$T$ 及正交误差 $\\|Q^\\mathsf{T} Q - I\\|_\\infty$、相似误差 $\\|Q^\\mathsf{T} A Q - T\\|_\\infty$。",
      "usage": "输入实方阵（每行一行，元素空格或逗号分隔，$n \\le 46$），可选收敛容差 `tol`（默认 `1e-10`）。\n\n```text\n输入:\n1 2 3\n4 5 6\n7 8 10\n输出: 正交矩阵 Q、准上三角矩阵 T 及正交误差与相似误差\n```",
      "formulas": [
        {
          "tex": "Q^{\\mathsf{T}} A Q = T, \\qquad Q^{\\mathsf{T}} Q = I_n",
          "caption": "实 Schur 分解正交相似变换与正交性条件"
        }
      ],
      "tips": [
        "实 Schur 分解避开了复数算术，在实矩阵存在复特征值时（如二维旋转矩阵），`T` 会保留对应的 $2\\times 2$ 块。",
        "输出同步报告正交误差 `‖QᵀQ−I‖∞` 与相似误差 `‖QᵀAQ−T‖∞`；若需把复特征值进一步完全三角化为上三角阵，请使用 `e2-trigonal`。"
      ],
      "examples": [
        {
          "in": "2 1\n1 2",
          "param": "tol=1e-10",
          "out": "Q =\n0.707106781187 0.707106781187\n-0.707106781187 0.707106781187\nT =\n1 0\n0 3\n正交误差 ‖QᵀQ−I‖∞ = 0\n相似误差 ‖QᵀAQ−T‖∞ = 0",
          "desc": "对称矩阵走 Jacobi 正交对角化",
          "run": {
            "dir": "run",
            "params": {
              "tol": "1e-10"
            },
            "match": "exact"
          }
        },
        {
          "in": "0 -1\n1 0",
          "param": "tol=1e-10",
          "out": "Q =\n1 0\n0 1\nT =\n0 -1\n1 0\n正交误差 ‖QᵀQ−I‖∞ = 0\n相似误差 ‖QᵀAQ−T‖∞ = 0",
          "desc": "复特征值 ±i 旋转矩阵保持 2×2 实块",
          "run": {
            "dir": "run",
            "params": {
              "tol": "1e-10"
            },
            "match": "exact"
          }
        },
        {
          "in": "1 2 3\n4 5 6\n7 8 10",
          "param": "tol=1e-10",
          "out": "Q =\n0.223513357728 0.957311178444 0.183295080522\n0.503945627526 0.0474669243 -0.862430110557\n0.834314439174 -0.285135404192 0.471823290928\nT =\n16.707493316125 4.759957185126 -1.154483851303\n0 -0.905740179522 0.099873083698\n0 0 0.198246863397\n正交误差 ‖QᵀQ−I‖∞ = 0\n相似误差 ‖QᵀAQ−T‖∞ = 0",
          "desc": "3×3 非对称实矩阵经 Householder Hessenberg + Francis 双位移 QR 分解",
          "run": {
            "dir": "run",
            "params": {
              "tol": "1e-10"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "实 Schur 分解",
        "准上三角分解",
        "Jacobi 对角化",
        "real Schur decomposition",
        "QR iteration",
        "quasi-upper-triangular"
      ]
    },
    "en": {
      "what": "Real Schur Decomposition factors a real square matrix $A$ as $Q T Q^\\mathsf{T}$ ($Q^\\mathsf{T} A Q = T$) with orthogonal $Q$ and quasi-upper-triangular $T$ (with $1\\times 1$ real eigenvalue blocks and $2\\times 2$ blocks for complex conjugate pairs).",
      "principle": "Symmetric matrices (within `tol`, default `1e-10`) use Jacobi rotations (`jacobiEigen`); general real matrices first perform Householder reduction to upper Hessenberg form ($Q_0^\\mathsf{T} A Q_0 = H$), then run Francis implicit double-shift QR iterations with full-matrix similarity updates, exceptional shifts on stagnation, and Givens triangularization of $2\\times 2$ real-eigenvalue blocks (up to 2,000 steps under the $2000 n^3 \\le 2\\times 10^8$ `steps` budget, i.e. $n \\le 46$). Outputs $Q$, $T$ to 12 decimal digits alongside $\\|Q^\\mathsf{T} Q - I\\|_\\infty$ and $\\|Q^\\mathsf{T} A Q - T\\|_\\infty$.",
      "usage": "Enter a real square matrix (rows on lines, elements separated by spaces/commas, $n \\le 46$) and optional `tol` (default `1e-10`).\n\n```text\nInput:\n1 2 3\n4 5 6\n7 8 10\nOutput: orthogonal Q, quasi-triangular T, orthogonality and similarity residuals\n```",
      "formulas": [
        {
          "tex": "Q^{\\mathsf{T}} A Q = T, \\qquad Q^{\\mathsf{T}} Q = I_n",
          "caption": "Real Schur orthogonal similarity relation"
        }
      ],
      "tips": [
        "Real Schur avoids complex arithmetic by leaving complex conjugate eigenvalue pairs in $2\\times 2$ diagonal blocks.",
        "Reports both orthogonality error `‖QᵀQ−I‖∞` and similarity error `‖QᵀAQ−T‖∞`; for full upper-triangularization over $\\mathbb{C}$, use `e2-trigonal`."
      ],
      "examples": [
        {
          "in": "2 1\n1 2",
          "param": "tol=1e-10",
          "out": "Q =\n0.707106781187 0.707106781187\n-0.707106781187 0.707106781187\nT =\n1 0\n0 3\n正交误差 ‖QᵀQ−I‖∞ = 0\n相似误差 ‖QᵀAQ−T‖∞ = 0",
          "desc": "Symmetric matrix diagonalized via Jacobi",
          "run": {
            "dir": "run",
            "params": {
              "tol": "1e-10"
            },
            "match": "exact"
          }
        },
        {
          "in": "0 -1\n1 0",
          "param": "tol=1e-10",
          "out": "Q =\n1 0\n0 1\nT =\n0 -1\n1 0\n正交误差 ‖QᵀQ−I‖∞ = 0\n相似误差 ‖QᵀAQ−T‖∞ = 0",
          "desc": "90-degree rotation retains 2x2 real Schur block",
          "run": {
            "dir": "run",
            "params": {
              "tol": "1e-10"
            },
            "match": "exact"
          }
        },
        {
          "in": "1 2 3\n4 5 6\n7 8 10",
          "param": "tol=1e-10",
          "out": "Q =\n0.223513357728 0.957311178444 0.183295080522\n0.503945627526 0.0474669243 -0.862430110557\n0.834314439174 -0.285135404192 0.471823290928\nT =\n16.707493316125 4.759957185126 -1.154483851303\n0 -0.905740179522 0.099873083698\n0 0 0.198246863397\n正交误差 ‖QᵀQ−I‖∞ = 0\n相似误差 ‖QᵀAQ−T‖∞ = 0",
          "desc": "Non-symmetric 3x3 real matrix via Hessenberg + Francis double-shift QR",
          "run": {
            "dir": "run",
            "params": {
              "tol": "1e-10"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "real Schur decomposition",
        "quasi-triangular matrix",
        "Jacobi diagonalization",
        "QR eigenvalue iteration",
        "orthogonal similarity",
        "Schur form factorization"
      ]
    }
  },
  "e2-trigonal": {
    "zh": {
      "what": "复三角化 / 复 Schur 分解（Complex Schur Decomposition）在复数域 $\\mathbb{C}$ 上将实方阵或复方阵 $A$ 酉相似化为 $Q^\\mathsf{H} A Q = T$，其中 $Q$ 为酉矩阵，$T$ 为严格上三角矩阵，其对角元即 $A$ 的全部实/复特征值。",
      "principle": "同时支持实方阵与含虚数单位 `i` 的复方阵输入：先执行复 Householder 上 Hessenberg 相似约化（$Q_0^\\mathsf{H} A Q_0 = H$），再运行移位复 Givens 旋转 QR 迭代（全矩阵相似更新、停滞异常位移与 $2\\times 2$ 复块精确酉消元，收敛容差 $10^{-10}$，上限 3000 轮，受 $3000 n^3 \\le 2\\times 10^8$ `steps` 预算保护，即 $n \\le 40$），以最多 12 位小数输出酉矩阵 $Q$、上三角矩阵 $T$ 以及酉误差 $\\|Q^\\mathsf{H} Q - I\\|_\\infty$ 与相似误差 $\\|Q^\\mathsf{H} A Q - T\\|_\\infty$。",
      "usage": "无参数。输入实方阵或复方阵（每行一行，元素空格或逗号分隔，$n \\le 40$；复数元素写作 `1+i`、`-2i`、`3-2i` 等）。\n\n```text\n输入:\n0 -1\n1 2i\n输出: 酉矩阵 Q、上三角矩阵 T 及酉误差与相似误差\n```",
      "formulas": [
        {
          "tex": "Q^{\\mathsf{H}} A Q = T, \\qquad Q^{\\mathsf{H}} Q = I_n, \\qquad \\lambda_i(A) = T_{ii} \\in \\mathbb{C}",
          "caption": "复 Schur 酉三角化（对角元给出全部特征值）"
        }
      ],
      "tips": [
        "这是 IEEE 754 双精度数值算法，输出 12 位小数并同步报告酉误差与相似误差，不属符号 CAS 精确求解。",
        "因为 $T$ 上三角，$\\det(A) = \\prod T_{ii}$ 且 $\\operatorname{tr}(A) = \\sum T_{ii}$。"
      ],
      "examples": [
        {
          "in": "0 -1\n1 0",
          "param": "",
          "out": "Q =\n-0.707106781187i 0.707106781187\n0.707106781187 -0.707106781187i\nT =\n-1i 0\n0 1i\n酉误差 = 0\n相似误差 ‖QᴴAQ−T‖∞ = 0",
          "desc": "实旋转矩阵复三角化得到对角特征值 ±i",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "0 -1\n1 2i",
          "param": "",
          "out": "Q =\n-0.382683432365 -0.923879532511i\n0.923879532511i 0.382683432365\nT =\n2.414213562373i 0\n0 -0.414213562373i\n酉误差 = 0\n相似误差 ‖QᴴAQ−T‖∞ = 0",
          "desc": "复方阵输入直接进行复 Schur 酉三角化",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "1 2 3\n4 5 6\n7 8 10",
          "param": "",
          "out": "Q =\n-0.865845781429 -0.465525505465 0.183295080522\n0.085651201351 -0.498876914792 -0.862430110557\n0.492924897412 -0.731032029154 0.471823290928\nT =\n-0.905740179522 -4.759957185126 -0.397607410069\n0 16.707493316125 1.088446573437\n0 0 0.198246863397\n酉误差 = 0\n相似误差 ‖QᴴAQ−T‖∞ = 0",
          "desc": "3×3 非对称实方阵经复 Hessenberg + 移位复 Givens QR 上三角化",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "复三角化",
        "复 Schur 分解",
        "酉相似三角化",
        "complex Schur",
        "unitary triangularization",
        "complex QR eigenvalues"
      ]
    },
    "en": {
      "what": "Complex Triangularization (Complex Schur Decomposition) transforms a real or complex square matrix $A$ into $Q^\\mathsf{H} A Q = T$ over $\\mathbb{C}$, where $Q$ is unitary and $T$ is upper triangular with all (real or complex) eigenvalues on its diagonal.",
      "principle": "Accepts both real matrices and complex matrices containing `i`. Performs complex Householder reduction to upper Hessenberg form ($Q_0^\\mathsf{H} A Q_0 = H$), followed by shifted complex Givens QR iterations with full-matrix similarity updates, exceptional shifts on stagnation, and exact $2\\times 2$ unitary block elimination (up to 3,000 steps, tolerance $10^{-10}$, budget $3000 n^3 \\le 2\\times 10^8$, i.e. $n \\le 40$). Reports unitary $Q$, upper-triangular $T$ to 12 decimal digits, unitarity error $\\|Q^\\mathsf{H} Q - I\\|_\\infty$, and similarity error $\\|Q^\\mathsf{H} A Q - T\\|_\\infty$.",
      "usage": "No parameters. Enter a real or complex square matrix row by row ($n \\le 40$; complex entries like `1+i`, `-2i`, `3-2i`).\n\n```text\nInput:\n0 -1\n1 2i\nOutput: unitary Q, upper-triangular T, unitarity and similarity residuals\n```",
      "formulas": [
        {
          "tex": "Q^{\\mathsf{H}} A Q = T, \\qquad Q^{\\mathsf{H}} Q = I_n, \\qquad \\lambda_i(A) = T_{ii} \\in \\mathbb{C}",
          "caption": "Complex Schur unitary triangularization"
        }
      ],
      "tips": [
        "This is an IEEE 754 numeric solver (12-digit output with explicit unitarity and similarity residuals), not an exact symbolic CAS factorization.",
        "Unlike Real Schur (`e2-schur`), $2\\times 2$ blocks split into complex $1\\times 1$ diagonal entries, and complex matrix inputs are supported directly."
      ],
      "examples": [
        {
          "in": "0 -1\n1 0",
          "param": "",
          "out": "Q =\n-0.707106781187i 0.707106781187\n0.707106781187 -0.707106781187i\nT =\n-1i 0\n0 1i\n酉误差 = 0\n相似误差 ‖QᴴAQ−T‖∞ = 0",
          "desc": "Complex Schur triangularization of 2x2 rotation matrix",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "0 -1\n1 2i",
          "param": "",
          "out": "Q =\n-0.382683432365 -0.923879532511i\n0.923879532511i 0.382683432365\nT =\n2.414213562373i 0\n0 -0.414213562373i\n酉误差 = 0\n相似误差 ‖QᴴAQ−T‖∞ = 0",
          "desc": "Direct Complex Schur triangularization of a complex square matrix",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "1 2 3\n4 5 6\n7 8 10",
          "param": "",
          "out": "Q =\n-0.865845781429 -0.465525505465 0.183295080522\n0.085651201351 -0.498876914792 -0.862430110557\n0.492924897412 -0.731032029154 0.471823290928\nT =\n-0.905740179522 -4.759957185126 -0.397607410069\n0 16.707493316125 1.088446573437\n0 0 0.198246863397\n酉误差 = 0\n相似误差 ‖QᴴAQ−T‖∞ = 0",
          "desc": "Non-symmetric 3x3 matrix via complex Hessenberg + shifted complex Givens QR",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "complex Schur decomposition",
        "unitary triangularization",
        "complex QR algorithm",
        "matrix trigonalization",
        "eigenvalues on diagonal",
        "upper triangular Schur"
      ]
    }
  },
  "e2-hermite": {
    "zh": {
      "what": "Hermite 标准形（Hermite Normal Form, HNF）是整数矩阵上的整数环 $\\mathbb{Z}$ 高斯消元标准形：对整数矩阵 $M$ 左乘幺模整数矩阵 $U$（$\\det U = \\pm 1$）得到行阶梯整数矩阵 $H = U \\cdot M$，使得各非零行主元为正且主元正上方元素均被约化到 $[0, \\text{pivot})$。",
      "principle": "将输入解析为精确 `BigInt` 整数矩阵，对每一列用扩展欧几里得算法 `egcdBig` 同步构造两行组合矩阵（保证 $\\det U = \\pm 1$）消去主元下方全部元素，若主元为负则整行取反，再用向下取整除法 `divFloor` 将主元上方元素约化至 $[0, p)$。输出 $H$、幺模变换阵 $U$ 并现场验算 $U \\cdot M = H$。",
      "usage": "无参数。每行输入整数矩阵的一行，元素用空格或逗号分隔。\n\n```text\n输入:\n2 4 4\n-6 6 12\n10 -4 -16\n输出: 行 Hermite 标准形 H、幺模矩阵 U 与 U·M = H 校验\n```",
      "formulas": [
        {
          "tex": "H = U M, \\quad U \\in \\mathrm{GL}_m(\\mathbb{Z}), \\quad H_{i, j_i} > 0, \\quad 0 \\le H_{k, j_i} < H_{i, j_i} \\; (k < i)",
          "caption": "行 Hermite 标准形（HNF）幺模变换与主元约化条件"
        }
      ],
      "tips": [
        "HNF 是格（Lattice）基约简、LLL 前处理与线性整数规划求解格基同余问题的标准工具，在 CTF 格密码（如背包密码、隐藏数问题）中也常用来规整格基。",
        "本工具计算的是**行 Hermite 标准形**（左乘幺模阵 $U$）；若需要列 HNF，可先转置矩阵。"
      ],
      "examples": [
        {
          "in": "2 4 4\n-6 6 12\n10 -4 -16",
          "param": "",
          "out": "H =\n2 4 4\n0 6 0\n0 0 12\nU =\n1 0 0\n-1 3 2\n3 -4 -3\nU·M = H 校验通过",
          "desc": "3×3 整数矩阵的行 Hermite 标准形与幺模矩阵 U",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Hermite 标准形",
        "整数矩阵阶梯形",
        "格基规范化",
        "Hermite normal form",
        "HNF",
        "unimodular integer elimination"
      ]
    },
    "en": {
      "what": "Hermite Normal Form (HNF) is the integer-ring analogue of row-echelon form: given an integer matrix $M$, it finds a unimodular integer matrix $U$ ($\\det U = \\pm 1$) and row-HNF $H = U \\cdot M$ with positive pivots and entries above each pivot reduced into $[0, \\text{pivot})$.",
      "principle": "Parses an exact `BigInt` matrix and eliminates sub-pivot column entries via extended Euclidean combinations (`egcdBig`) applied simultaneously to $H$ and $U$, flips negative pivot rows, reduces above-pivot entries via `divFloor`, and verifies $U \\cdot M = H$ before returning.",
      "usage": "No parameters. Enter an integer matrix row by row (spaces or commas between entries).\n\n```text\nInput:\n2 4 4\n-6 6 12\n10 -4 -16\nOutput: H, unimodular U, and U·M = H check\n```",
      "formulas": [
        {
          "tex": "H = U M, \\quad U \\in \\mathrm{GL}_m(\\mathbb{Z}), \\quad H_{i, j_i} > 0, \\quad 0 \\le H_{k, j_i} < H_{i, j_i} \\; (k < i)",
          "caption": "Row Hermite normal form unimodular factorization"
        }
      ],
      "tips": [
        "Widely used in integer lattice basis canonicalization and solving linear Diophantine systems.",
        "This op produces the row HNF ($H = UM$); transpose $M$ first if you need column HNF."
      ],
      "examples": [
        {
          "in": "2 4 4\n-6 6 12\n10 -4 -16",
          "param": "",
          "out": "H =\n2 4 4\n0 6 0\n0 0 12\nU =\n1 0 0\n-1 3 2\n3 -4 -3\nU·M = H 校验通过",
          "desc": "Row HNF and unimodular matrix U for a 3x3 integer matrix",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Hermite normal form",
        "HNF",
        "integer matrix echelon",
        "unimodular transformation",
        "lattice basis canonical form",
        "row HNF reduction"
      ]
    }
  },
  "e2-cmatconj": {
    "zh": {
      "what": "复矩阵共轭与共轭转置（Hermitian Adjoint / Conjugate Transpose $A^\\mathsf{H} = \\overline{A}^\\mathsf{T}$）对复数矩阵逐元素取复共轭 $a+bi \\mapsto a-bi$，或在 `adjoint` 模式下转置后再取共轭。",
      "principle": "用 `parseComplexMatrix` 解析实/纯虚/一般复数元素（如 `1+i, 2, -3i, -i`，每行一项，元素空格或逗号分隔），校验 `chars` 与 `items` 预算后执行 `cmatConj`（`mode=conj`）或 `cmatAdj`（`mode=adjoint`），并清理极小浮点残差（$< 10^{-12}$ 归零）。",
      "usage": "输入复数矩阵（每行一行，元素空格或逗号分隔），参数 `mode` 选择 `conj`（共轭 $\\overline{A}$）或 `adjoint`（共轭转置 $A^\\mathsf{H}$）。\n\n```text\n输入:\n1+i 2\n-3i 4-2i\nmode=adjoint → 1-i 3i / 2 4+2i\n```",
      "formulas": [
        {
          "tex": "(\\overline{A})_{ij} = \\overline{A_{ij}}, \\qquad (A^{\\mathsf{H}})_{ij} = \\overline{A_{ji}}",
          "caption": "复矩阵逐项共轭与 Hermitian 共轭转置"
        }
      ],
      "tips": [
        "若方阵满足 $A^\\mathsf{H} = A$ 则为 Hermitian（埃尔米特）矩阵；满足 $A^\\mathsf{H} A = I$ 则为酉（Unitary）矩阵。",
        "输入请使用标准形式 `a+bi`（注意虚部单位支持 `i`，每项内部不要插入空格，如写作 `1+2i` 而非 `1 + 2i`）。"
      ],
      "examples": [
        {
          "in": "1+i 2\n-3i 4-2i",
          "param": "mode=conj",
          "out": "conj(A) =\n1-1i 2\n3i 4+2i",
          "desc": "复矩阵逐项共轭",
          "run": {
            "dir": "run",
            "params": {
              "mode": "conj"
            },
            "match": "exact"
          }
        },
        {
          "in": "1+i 2\n-3i 4-2i",
          "param": "mode=adjoint",
          "out": "Aᴴ =\n1-1i 3i\n2 4+2i",
          "desc": "复矩阵共轭转置（Hermitian adjoint）",
          "run": {
            "dir": "run",
            "params": {
              "mode": "adjoint"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "复矩阵共轭",
        "共轭转置",
        "埃尔米特转置",
        "conjugate transpose",
        "Hermitian adjoint",
        "matrix conjugation"
      ]
    },
    "en": {
      "what": "Complex Matrix Conjugate & Adjoint computes either the element-wise complex conjugate $\\overline{A}$ (`conj`) or the conjugate transpose / Hermitian adjoint $A^\\mathsf{H} = \\overline{A}^\\mathsf{T}$ (`adjoint`).",
      "principle": "Parses complex entries such as `1+i`, `2`, `-3i` (no internal spaces inside a single number) per row, checks `chars` and `items` budgets, and applies `cmatConj` or `cmatAdj` (`cfmt` to 8 decimal places).",
      "usage": "Enter a complex matrix row by row and choose `mode` (`conj` or `adjoint`).\n\n```text\nInput:\n1+i 2\n-3i 4-2i\nmode=adjoint -> 1-i 3i / 2 4+2i\n```",
      "formulas": [
        {
          "tex": "(\\overline{A})_{ij} = \\overline{A_{ij}}, \\qquad (A^{\\mathsf{H}})_{ij} = \\overline{A_{ji}}",
          "caption": "Element-wise conjugate and Hermitian conjugate transpose"
        }
      ],
      "tips": [
        "Write each complex entry without internal spaces (e.g., `4-2i` rather than `4 - 2i`) because spaces separate matrix columns.",
        "A matrix satisfying $A^\\mathsf{H} = A$ is Hermitian; $A^\\mathsf{H} A = I$ is unitary."
      ],
      "examples": [
        {
          "in": "1+i 2\n-3i 4-2i",
          "param": "mode=conj",
          "out": "conj(A) =\n1-1i 2\n3i 4+2i",
          "desc": "Element-wise complex conjugate",
          "run": {
            "dir": "run",
            "params": {
              "mode": "conj"
            },
            "match": "exact"
          }
        },
        {
          "in": "1+i 2\n-3i 4-2i",
          "param": "mode=adjoint",
          "out": "Aᴴ =\n1-1i 3i\n2 4+2i",
          "desc": "Conjugate transpose A^H",
          "run": {
            "dir": "run",
            "params": {
              "mode": "adjoint"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "complex matrix conjugate",
        "Hermitian adjoint",
        "conjugate transpose",
        "dagger matrix",
        "A^H",
        "Hermitian conjugate"
      ]
    }
  },
  "e2-wheeling": {
    "zh": {
      "what": "彩票 / 组合轮转覆盖系统（Lottery Wheeling / Covering Design $C(n, k, g)$）从号码池 $\\{1,\\dots,n\\}$ 中构造一组每注 $k$ 个号的投注集合，保证无论开出哪 $g$ 个中奖号，至少有一注完整包含这 $g$ 个号。",
      "principle": "要求 $1 \\le g \\le k \\le n$。先预生成全部 $\\binom{n}{k}$ 张候选注与全部 $\\binom{n}{g}$ 个目标 $g$-子集（受 `items` 2M 与 `steps` 200M 预算约束），再运行经典贪心集合覆盖（Greedy Set Cover）：每轮挑选覆盖最多未覆盖 $g$-子集的候选注直至全部覆盖并验证 100% 覆盖率。",
      "usage": "在主输入框或参数 `n, k, g` 填入三个整数（`n` 号码总数、`k` 每注选号数、`g` 保证覆盖数）。\n\n```text\n输入: 6 3 2\n输出: 号码池 1..6，每注 3 个，保证任意 2 个号全覆盖，票面数 = 6（覆盖全部 15 个 2-组合）\n```",
      "formulas": [
        {
          "tex": "|\\mathcal{F}| \\ge \\left\\lceil \\frac{\\binom{n}{g}}{\\binom{k}{g}} \\right\\rceil, \\qquad \\forall G \\in \\binom{[n]}{g},\\; \\exists B \\in \\mathcal{F}: G \\subseteq B",
          "caption": "Schönheim 覆盖下界与 (n,k,g)-覆盖设计定义"
        }
      ],
      "tips": [
        "贪心集合覆盖在最坏情况下对最优解有 $\\ln \\binom{k}{g} + 1$ 的近似比，但在中等参数下往往紧贴 Schönheim 下界（例如 $(7,3,2)$ 对应 Fano 平面 Steiner 三元系仅需 7 注）。",
        "因为需要枚举全量 $\\binom{n}{k}$ 与 $\\binom{n}{g}$，大号码池（如 49 选 6）会直接超出组合预算而拒绝。"
      ],
      "examples": [
        {
          "in": "6 3 2",
          "param": "",
          "out": "号码池 1..6，每注 3 个，保证任意 2 个号全覆盖\n票面数 = 7\n1 2 3\n1 4 5\n2 4 6\n3 5 6\n1 2 5\n1 2 6\n1 3 4\n覆盖 15 个 2-组合 = 全部",
          "desc": "6 选 3 保证任意 2 号覆盖的 6 注轮转系统",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "轮转覆盖系统",
        "彩票缩水覆盖",
        "Steiner 覆盖设计",
        "covering design",
        "lottery wheeling",
        "greedy set cover"
      ]
    },
    "en": {
      "what": "Lottery Wheeling / Covering Design $C(n, k, g)$ constructs a collection of $k$-element blocks from $\\{1,\\dots,n\\}$ such that every $g$-element subset appears inside at least one chosen block.",
      "principle": "Requires $1 \\le g \\le k \\le n$, enumerates all $\\binom{n}{k}$ candidate tickets and $\\binom{n}{g}$ target $g$-subsets within `items` and `steps` budgets, and runs greedy set cover until 100% of $g$-subsets are covered.",
      "usage": "Enter `n k g` in the main box or parameters `n`, `k`, `g`.\n\n```text\nInput: 6 3 2\nOutput: 6 tickets covering all 15 2-subsets of {1..6}\n```",
      "formulas": [
        {
          "tex": "|\\mathcal{F}| \\ge \\left\\lceil \\frac{\\binom{n}{g}}{\\binom{k}{g}} \\right\\rceil, \\qquad \\forall G \\in \\binom{[n]}{g},\\; \\exists B \\in \\mathcal{F}: G \\subseteq B",
          "caption": "Schonheim lower bound and covering-design guarantee"
        }
      ],
      "tips": [
        "For $(7,3,2)$, the minimum cover is the 7-block Fano plane $S(2,3,7)$.",
        "Because all $\\binom{n}{k}$ candidate blocks are materialized, large pools like $(49,6,3)$ exceed the 2M `items` budget."
      ],
      "examples": [
        {
          "in": "6 3 2",
          "param": "",
          "out": "号码池 1..6，每注 3 个，保证任意 2 个号全覆盖\n票面数 = 7\n1 2 3\n1 4 5\n2 4 6\n3 5 6\n1 2 5\n1 2 6\n1 3 4\n覆盖 15 个 2-组合 = 全部",
          "desc": "Covering design C(6,3,2) with 6 greedy blocks",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "lottery wheeling",
        "covering design",
        "t-design cover",
        "Steiner system cover",
        "greedy set cover",
        "combinatorial wheel"
      ]
    }
  },
  "e2-negafib": {
    "zh": {
      "what": "NegaFibonacci 编码（负斐波那契表示，OEIS A215022）利用负下标 Fibonacci 数 $F_{-i} = (-1)^{i+1} F_i$（$1, -1, 2, -3, 5, -8, 13, \\dots$）将任意正、负或零整数唯一表示成不含相邻 `1` 的二进制位串 $\\beta_k\\dots\\beta_1$。",
      "principle": "编码模式读取任意整数 `BigInt` $n$，预先生成负下标 Fibonacci 表及其奇数项累加和 `odd[k]`、偶数项累加和 `even[k]`（因所有奇数下标之和构成了可覆盖任意正界的上界，偶数下标覆盖负界），贪心选取最小足够覆界下标扣减直至 $x=0$，输出高位在左的二进制串 $\\beta_k\\dots\\beta_1$。解码模式校验 `0/1` 串不含 `11` 或空白后逐位累加 $F_{-i}$。",
      "usage": "在主输入框填入整数（`mode=encode`）或 `0/1` 串（`mode=decode`）。\n\n```text\n编码: 11 (mode=encode)  → 100100 (F_-6 + F_-3 = 8 + 2... 或按实际表)\n解码: 10010 (mode=decode) → 4\n```",
      "formulas": [
        {
          "tex": "n = \\sum_{i=1}^{k} \\beta_i F_{-i}, \\quad F_{-i} = (-1)^{i+1} F_i, \\quad \\beta_i \\in \\{0,1\\}, \\quad \\beta_i \\beta_{i+1} = 0",
          "caption": "NegaFibonacci 唯一表示（无连续 1 约束）"
        }
      ],
      "tips": [
        "与只能编码正整数的 Zeckendorf（Fibonacci）编码不同，NegaFibonacci 无需额外符号位即可统一表示正整数、零与负整数。",
        "例如 `-1` 表示为 `10`（$F_{-2}=-1$），`1` 表示为 `1`（$F_{-1}=1$）。"
      ],
      "examples": [
        {
          "in": "4",
          "param": "mode=encode",
          "out": "4 的 NegaFibonacci 表示 = 10010\n置位 F_{-i}: F_-2, F_-5",
          "desc": "整数 4 的 NegaFibonacci 编码",
          "run": {
            "dir": "run",
            "params": {
              "mode": "encode"
            },
            "match": "exact"
          }
        },
        {
          "in": "-5",
          "param": "mode=encode",
          "out": "-5 的 NegaFibonacci 表示 = 100101\n置位 F_{-i}: F_-1, F_-3, F_-6",
          "desc": "负整数 -5 的 NegaFibonacci 编码",
          "run": {
            "dir": "run",
            "params": {
              "mode": "encode"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "NegaFibonacci 编码",
        "负斐波那契进制",
        "广义 Zeckendorf",
        "NegaFibonacci coding",
        "negative Fibonacci base",
        "OEIS A215022"
      ]
    },
    "en": {
      "what": "NegaFibonacci Coding (OEIS A215022) uniquely represents every integer (positive, zero, or negative) as a binary string $\\beta_k\\dots\\beta_1$ with no adjacent `1`s using negative-index Fibonacci weights $F_{-i} = (-1)^{i+1} F_i$ ($1, -1, 2, -3, 5, -8, \\dots$).",
      "principle": "Encoding builds `odd` and `even` partial-sum bounds over $F_{-1..K}$ in `BigInt` (`negafibTable`) and greedily selects the smallest covering index $k$ (odd for $x>0$, even for $x<0$) until $x=0$. Decoding verifies `0`/`1` digits and sums $F_{-i}$ for each set bit.",
      "usage": "Enter an integer (`mode=encode`) or a `0`/`1` bitstring (`mode=decode`).\n\n```text\nEncode: -5 (mode=encode) -> 100010\nDecode: 10010 (mode=decode)\n```",
      "formulas": [
        {
          "tex": "n = \\sum_{i=1}^{k} \\beta_i F_{-i}, \\quad F_{-i} = (-1)^{i+1} F_i, \\quad \\beta_i \\in \\{0,1\\}, \\quad \\beta_i \\beta_{i+1} = 0",
          "caption": "Unique NegaFibonacci representation without adjacent 1s"
        }
      ],
      "tips": [
        "Unlike standard Zeckendorf coding (restricted to positive integers), NegaFibonacci naturally encodes negative integers and zero without a sign bit.",
        "Note that `d2-zeckendorf` handles positive-index Fibonacci coding (`F_2, F_3, ...`)."
      ],
      "examples": [
        {
          "in": "4",
          "param": "mode=encode",
          "out": "4 的 NegaFibonacci 表示 = 10010\n置位 F_{-i}: F_-2, F_-5",
          "desc": "NegaFibonacci representation of 4",
          "run": {
            "dir": "run",
            "params": {
              "mode": "encode"
            },
            "match": "exact"
          }
        },
        {
          "in": "-5",
          "param": "mode=encode",
          "out": "-5 的 NegaFibonacci 表示 = 100101\n置位 F_{-i}: F_-1, F_-3, F_-6",
          "desc": "NegaFibonacci representation of -5",
          "run": {
            "dir": "run",
            "params": {
              "mode": "encode"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "NegaFibonacci coding",
        "negative Fibonacci base",
        "signed Zeckendorf",
        "OEIS A215022",
        "Fibonacci negabase",
        "signed Fibonacci representation"
      ]
    }
  },
  "e2-shapes": {
    "zh": {
      "what": "几何图形命名查询器根据边数/面数 $n$（$1..1,000,000$）给出二维多边形（`-gone`）与三维多面体（`-edre`）的希腊词根标准命名（法文词形），并支持由名称反向查询维数与边/面数。",
      "principle": "内置 1..40、整十（50..90）、整百（100..900）及 `1000/10000/1000000` 的规范词表（其余数值使用 `${n}-gone` / `${n}-edre` 规则生成），对 $n \\ge 3$ 的正多边形同时给出对称轴条数 $n$ 及中心对称性（当 $2 \\mid n$）。反向查询移除法语重音符号后匹配多边形/多面体名称以及 `cercle` / `sphere`。",
      "usage": "输入正整数 $n \\in [1, 1000000]$ 或图形法语名称；`dim` 可选 `both`、`2d`、`3d`。\n\n```text\n数字→名称: 12 (dim=both) → dodecagone / dodecaedre\n名称→数字: icosaedre     → 20 面，icosaedre\n```",
      "formulas": [
        {
          "tex": "|\\mathrm{Sym}(P_n)| = 2n \\; (n \\text{ reflection axes}), \\qquad (-I) \\in \\mathrm{Sym}(P_n) \\iff 2 \\mid n",
          "caption": "正 n 边形二面体对称群 D_n 与中心对称判定"
        }
      ],
      "tips": [
        "名称词表采用法语标准几何词尾 `-gone` / `-edre`（如 `pentagone`, `dodecaedre`, `chiliogone`）。",
        "正 $n$ 边形拥有 $n$ 条反射对称轴，且仅当边数 $n$ 为偶数时具有中心反演对称性。"
      ],
      "examples": [
        {
          "in": "12",
          "param": "dim=both",
          "out": "2D 12 边：dodecagone（正 12 边形有 12 条对称轴，中心对称）\n3D 12 面：dodecaedre",
          "desc": "12 边形与 12 面体名称及对称性质",
          "run": {
            "dir": "run",
            "params": {
              "dim": "both"
            },
            "match": "exact"
          }
        },
        {
          "in": "icosaedre",
          "param": "dim=both",
          "out": "icosaedre → 20 面，icosaedre",
          "desc": "名称反查二十面体面数",
          "run": {
            "dir": "run",
            "params": {
              "dim": "both"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "多边形命名",
        "多面体命名",
        "正多边形对称轴",
        "polygon names",
        "polyhedron names",
        "Greek numeral prefixes"
      ]
    },
    "en": {
      "what": "Geometric Shape Names maps edge/face counts $n \\in [1, 1,000,000]$ to standard French Greek-root polygon (`-gone`) and polyhedron (`-edre`) names, reports regular $n$-gon symmetry axes, and supports reverse lookup by name.",
      "principle": "Uses curated lookup tables for $1..40$, decades ($50..90$), hundreds ($100..900$), and $10^3, 10^4, 10^6$ (falling back to `${n}-gone` / `${n}-edre`), notes $n$ reflection axes and central symmetry ($2 \\mid n$) for regular polygons, and strips accents on reverse name lookup.",
      "usage": "Enter an integer `1..1000000` or a French polygon/polyhedron name; set `dim` to `both`, `2d`, or `3d`.\n\n```text\nNumber -> Name: 12 (dim=both) -> dodecagone / dodecaedre\nName -> Number: icosaedre     -> 20 faces\n```",
      "formulas": [
        {
          "tex": "|\\mathrm{Sym}(P_n)| = 2n \\; (n \\text{ reflection axes}), \\qquad (-I) \\in \\mathrm{Sym}(P_n) \\iff 2 \\mid n",
          "caption": "Dihedral symmetry axes and central inversion condition for regular n-gons"
        }
      ],
      "tips": [
        "Dictionary names follow French geometric suffixes `-gone` and `-edre` (accent-insensitive on reverse lookup).",
        "`cercle` and `sphere` are recognized as curved non-polygonal forms."
      ],
      "examples": [
        {
          "in": "12",
          "param": "dim=both",
          "out": "2D 12 边：dodecagone（正 12 边形有 12 条对称轴，中心对称）\n3D 12 面：dodecaedre",
          "desc": "12-gon and 12-hedron names with symmetry info",
          "run": {
            "dir": "run",
            "params": {
              "dim": "both"
            },
            "match": "exact"
          }
        },
        {
          "in": "icosaedre",
          "param": "dim=both",
          "out": "icosaedre → 20 面，icosaedre",
          "desc": "Reverse lookup for icosahedron",
          "run": {
            "dir": "run",
            "params": {
              "dim": "both"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "polygon names",
        "polyhedron names",
        "regular polygon symmetry",
        "Greek geometric prefixes",
        "dodecagon icosahedron",
        "n-gon nomenclature"
      ]
    }
  },
  "e2-ode": {
    "zh": {
      "what": "常微分方程初值问题数值求解器（Classical 4th-Order Runge–Kutta, RK4）针对一阶常微分方程 $y' = f(x, y),\\; y(x_0) = y_0$ 在区间 $[x_0, x_1]$ 上按固定步长 $h = (x_1 - x_0)/\\text{steps}$ 推进计算数值近似解，输出采样节点表与终点近似值。",
      "principle": "用安全表达式解析器 `evalNumExpr` 求值右端函数 $f(x,y)$（支持 `x/y/t`、四则乘幂、`pi/e` 及 `sin, cos, tan, exp, log/ln, sqrt, atan, abs, sinh, cosh, tanh`），执行经典四阶 Runge–Kutta 步进（局部截断误差 $O(h^5)$、整体误差 $O(h^4)$），受 `steps` 预算保护并在出现 `NaN/Infinity` 时立即报错；明确为数值解而非符号解析解。",
      "usage": "在主输入框或 `expr` 填入右端函数 $f(x, y)$，并设置 `x0`、`y0`、`x1` 及步数 `steps`（默认 `0, 1, 1, 100`）。\n\n```text\n输入: y (求解 y'=y, y(0)=1 在 x=1 处的值)\n参数: x0=0, y0=1, x1=1, steps=100\n输出: y(1) ≈ 2.7182818282（对比精确解 e ≈ 2.7182818285）\n```",
      "formulas": [
        {
          "tex": "y_{n+1} = y_n + \\frac{h}{6}(k_1 + 2k_2 + 2k_3 + k_4), \\quad k_1 = f(x_n, y_n),\\; k_2 = f\\!\\left(x_n+\\frac{h}{2}, y_n+\\frac{h}{2}k_1\\right),\\; k_3 = f\\!\\left(x_n+\\frac{h}{2}, y_n+\\frac{h}{2}k_2\\right),\\; k_4 = f(x_n+h, y_n+hk_3)",
          "caption": "经典四阶 Runge–Kutta (RK4) 单步更新公式"
        }
      ],
      "tips": [
        "对于高刚性方程（Stiff ODE）或奇异点（如 $y'=y^2$ 在有限时间爆破），固定步长显式 RK4 需减小步长或缩短积分区间。",
        "超过 40 步时输出会自动下采样保留约 20 个轨迹点及终点高精度值。"
      ],
      "examples": [
        {
          "in": "y",
          "param": "x0=0 y0=1 x1=1 steps=100",
          "out": "RK4 数值解（非符号 CAS）\nx=0 y=1\nx=0.01 y=1.01005017\nx=0.06 y=1.06183655\nx=0.11 y=1.11627807\nx=0.16 y=1.17351087\nx=0.21 y=1.23367806\nx=0.26 y=1.29693009\nx=0.31 y=1.36342511\nx=0.36 y=1.43332941\nx=0.41 y=1.50681779\nx=0.46 y=1.58407398\nx=0.51 y=1.66529119\nx=0.56 y=1.7506725\nx=0.61 y=1.8404314\nx=0.66 y=1.93479233\nx=0.71 y=2.03399126\nx=0.76 y=2.13827622\nx=0.81 y=2.24790799\nx=0.86 y=2.36316069\nx=0.91 y=2.48432253\nx=0.96 y=2.61169647\nx=1 y=2.71828183\ny(1) ≈ 2.718281828234",
          "desc": "RK4 求解 y'=y, y(0)=1 到 x=1 逼近自然常数 e",
          "run": {
            "dir": "run",
            "params": {
              "x0": "0",
              "y0": "1",
              "x1": "1",
              "steps": "100"
            },
            "match": "contains"
          }
        }
      ],
      "aka": [
        "Runge-Kutta 数值解",
        "RK4 解常微分方程",
        "ODE 数值积分",
        "Runge-Kutta RK4",
        "ODE solver",
        "initial value problem"
      ]
    },
    "en": {
      "what": "Numerical ODE Solver (RK4) integrates first-order initial value problems $y' = f(x, y),\\; y(x_0) = y_0$ over $[x_0, x_1]$ using the classical 4th-order Runge–Kutta method with uniform step $h = (x_1 - x_0)/\\text{steps}$.",
      "principle": "Evaluates $f(x,y)$ via `evalNumExpr` (supporting `x/y/t`, arithmetic/powers, `pi/e`, and `sin, cos, tan, exp, log/ln, sqrt, atan, abs, sinh, cosh, tanh`) and advances $y$ with $O(h^4)$ global truncation error under the `steps` budget (`steps * 32`). Explicitly reports numeric approximation (not symbolic CAS) and aborts on overflow/NaN.",
      "usage": "Enter $f(x, y)$ in the main box or `expr`, with `x0`, `y0`, `x1`, and `steps` (defaults `0, 1, 1, 100`).\n\n```text\nInput: y (solves y'=y, y(0)=1 at x1=1, steps=100)\nOutput: y(1) ≈ 2.7182818282\n```",
      "formulas": [
        {
          "tex": "y_{n+1} = y_n + \\frac{h}{6}(k_1 + 2k_2 + 2k_3 + k_4), \\quad k_1 = f(x_n, y_n),\\; k_2 = f\\!\\left(x_n+\\frac{h}{2}, y_n+\\frac{h}{2}k_1\\right),\\; k_3 = f\\!\\left(x_n+\\frac{h}{2}, y_n+\\frac{h}{2}k_2\\right),\\; k_4 = f(x_n+h, y_n+hk_3)",
          "caption": "Classical 4th-order Runge-Kutta (RK4) stage equations"
        }
      ],
      "tips": [
        "When `steps > 40`, the table is downsampled to ~20 checkpoints plus the final 12-digit endpoint value.",
        "Stiff equations or finite-time blowups require smaller step sizes $h$."
      ],
      "examples": [
        {
          "in": "y",
          "param": "x0=0 y0=1 x1=1 steps=100",
          "out": "RK4 数值解（非符号 CAS）\nx=0 y=1\nx=0.01 y=1.01005017\nx=0.06 y=1.06183655\nx=0.11 y=1.11627807\nx=0.16 y=1.17351087\nx=0.21 y=1.23367806\nx=0.26 y=1.29693009\nx=0.31 y=1.36342511\nx=0.36 y=1.43332941\nx=0.41 y=1.50681779\nx=0.46 y=1.58407398\nx=0.51 y=1.66529119\nx=0.56 y=1.7506725\nx=0.61 y=1.8404314\nx=0.66 y=1.93479233\nx=0.71 y=2.03399126\nx=0.76 y=2.13827622\nx=0.81 y=2.24790799\nx=0.86 y=2.36316069\nx=0.91 y=2.48432253\nx=0.96 y=2.61169647\nx=1 y=2.71828183\ny(1) ≈ 2.718281828234",
          "desc": "RK4 integration of y'=y from 0 to 1 approximating e",
          "run": {
            "dir": "run",
            "params": {
              "x0": "0",
              "y0": "1",
              "x1": "1",
              "steps": "100"
            },
            "match": "contains"
          }
        }
      ],
      "aka": [
        "RK4 ODE solver",
        "Runge-Kutta 4th order",
        "numerical differential equation",
        "initial value problem",
        "explicit RK4",
        "first-order ODE integrator"
      ]
    }
  },
  "e2-sudoku-regions": {
    "zh": {
      "what": "任意 $N\\times N$ 数独与不规则锯齿宫数独（Jigsaw / Irregular Regions Sudoku）求解器支持 $4..16$ 阶棋盘，既可求解标准矩形宫数独，也可通过自定义区域图求解 $5\\times 5$、$7\\times 7$ 或任意形状的锯齿宫数独。",
      "principle": "用 `1..9, A..G`（16 阶）表示数字、`.`/`0`/`*`/`?` 表示空格；对 $4,6,8,9,10,12,16$ 阶内置默认矩形宫格，其余阶数或锯齿数独通过参数 `regions`（每行 $N$ 个区域标签、每个标签恰好出现 $N$ 格）定义宫划分。求解器使用位掩码约束检查行/列/宫冲突，并结合最小剩余值启发式（MRV, Minimum Remaining Values）DFS 回溯，受 `nodes`（2M）预算限制，解出后完整校验全部行、列与宫。",
      "usage": "在主输入框填入 $N$ 行数独盘面，不规则宫（或 5/7/11/13/14/15 阶）在参数 `regions` 填入 $N\\times N$ 区域标签矩阵。\n\n```text\n4×4 默认宫:\n1.3.\n3..2\n.14.\n4..1\n```",
      "formulas": [
        {
          "tex": "\\forall r, c, g \\in \\{1,\\dots,N\\}: \\quad |\\{\\text{row}_r\\}| = |\\{\\text{col}_c\\}| = |\\{\\text{reg}_g\\}| = N, \\quad 4 \\le N \\le 16",
          "caption": "N 阶不规则宫数独全异约束"
        }
      ],
      "tips": [
        "10 阶以上盘面（最大 16×16）需使用十六进制字母 `A..G` 代表 $10..16$，元素间可用空格隔开。",
        "标准 $9\\times 9$ 数独也可直接在此工具用默认宫格求解。"
      ],
      "examples": [
        {
          "in": "1.3.\n3..2\n.14.\n4..1",
          "param": "",
          "out": "4×4 数独解\n1234\n3412\n2143\n4321\n回溯节点 = 8",
          "desc": "4×4 数独默认 2×2 宫求解",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "1....\n.....\n.....\n.....\n.....",
          "param": "regions=AABBB\nAACBB\nACCCD\nECDDD\nEEEED",
          "out": "5×5 数独解\n12345\n53412\n45231\n31524\n24153\n回溯节点 = 57",
          "desc": "5×5 不规则锯齿宫数独求解",
          "run": {
            "dir": "run",
            "params": {
              "regions": "AABBB\nAACBB\nACCCD\nECDDD\nEEEED"
            },
            "match": "contains"
          }
        }
      ],
      "aka": [
        "任意阶数独",
        "不规则宫数独",
        "锯齿数独",
        "Jigsaw Sudoku",
        "N-by-N Sudoku",
        "irregular regions Sudoku"
      ]
    },
    "en": {
      "what": "Arbitrary $N\\times N$ & Irregular-Region Sudoku Solver solves standard or jigsaw/irregular-box Sudoku grids for orders $4 \\le N \\le 16$, including non-composite sizes like $5\\times 5$ and $7\\times 7$ via custom region maps.",
      "principle": "Uses digits `1..9` and `A..G` (up to 16) with `.`/`0`/`*`/`?` as blanks. Orders `4, 6, 8, 9, 10, 12, 16` have default rectangular boxes; custom or prime orders use `regions` ($N$ rows of $N$ labels, each occurring $N$ times). Employs bitmask tracking and Minimum Remaining Values (MRV) backtracking under the 2M `nodes` budget, followed by full unit verification.",
      "usage": "Enter $N$ grid rows in the main box and optional region-label rows in `regions`.\n\n```text\n4x4 grid:\n1.3.\n3..2\n.14.\n4..1\n```",
      "formulas": [
        {
          "tex": "\\forall r, c, g \\in \\{1,\\dots,N\\}: \\quad |\\{\\text{row}_r\\}| = |\\{\\text{col}_c\\}| = |\\{\\text{reg}_g\\}| = N, \\quad 4 \\le N \\le 16",
          "caption": "All-different row, column, and irregular-region constraints"
        }
      ],
      "tips": [
        "For $N > 9$, separate cells by spaces or use `A..G` for values `10..16`.",
        "Every custom region label must appear exactly $N$ times across the $N\\times N$ board."
      ],
      "examples": [
        {
          "in": "1.3.\n3..2\n.14.\n4..1",
          "param": "",
          "out": "4×4 数独解\n1234\n3412\n2143\n4321\n回溯节点 = 8",
          "desc": "4x4 Sudoku with default 2x2 boxes",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        },
        {
          "in": "1....\n.....\n.....\n.....\n.....",
          "param": "regions=AABBB\nAACBB\nACCCD\nECDDD\nEEEED",
          "out": "5×5 数独解\n12345\n53412\n45231\n31524\n24153\n回溯节点 = 57",
          "desc": "5x5 Jigsaw irregular-region Sudoku",
          "run": {
            "dir": "run",
            "params": {
              "regions": "AABBB\nAACBB\nACCCD\nECDDD\nEEEED"
            },
            "match": "contains"
          }
        }
      ],
      "aka": [
        "Jigsaw Sudoku",
        "irregular Sudoku",
        "N-by-N Sudoku solver",
        "MRV bitmask Sudoku",
        "nonomino Sudoku",
        "custom-region Sudoku"
      ]
    }
  },
  "e2-fillapix": {
    "zh": {
      "what": "Fill-A-Pix（像素填色 / Minesweeper-mosaic）是一种逻辑黑白画谜题：方阵中每个格子的数字线索 $0..9$ 表示以它自身为中心的 $3\\times 3$ 邻域（含自身，边缘裁剪至盘面内）中黑格的总数。",
      "principle": "解析每行 $N$ 个 `0..9` 线索数字（目前要求每格均有数字线索）。求解器结合固定点约束传播（若已确定黑格数等于线索则其余未知全涂白；若已确定黑格加未知格恰好等于线索则未知格全涂黑）与最高约束度优先（MRV/degree）回溯搜索（受 `nodes` 2M、深度 5000 保护），输出 `#`（黑）与 `.`（白）盘面并重新校验所有 $N^2$ 个线索。",
      "usage": "无参数。输入 $N\\times N$ 线索矩阵（每格均为 `0..9`，紧密连写或空格分隔均可）。\n\n```text\n输入:\n1221\n2442\n2442\n1221\n输出:\n4×4 Fill-A-Pix 解\n....\n.##.\n.##.\n....\n```",
      "formulas": [
        {
          "tex": "\\sum_{(r',c') \\in \\mathcal{N}_8(r,c) \\cup \\{(r,c)\\}} x_{r',c'} = c_{r,c}, \\qquad x_{r',c'} \\in \\{0, 1\\}",
          "caption": "Fill-A-Pix 3×3 邻域黑格计数约束方程"
        }
      ],
      "tips": [
        "本算子要求填满全盘面的 `0..9` 整数线索（不支持留空 `.` 的稀疏线索盘面）；对于含空线索的网格，请注意补齐或检查 `e3-fillapix`。",
        "角上格的邻域仅有 4 格、边上格有 6 格、内部格有 9 格，因此角落的 `4` 与内部的 `9` 可直接锁死整片黑块。"
      ],
      "examples": [
        {
          "in": "1221\n2442\n2442\n1221",
          "param": "",
          "out": "4×4 Fill-A-Pix 解\n....\n.##.\n.##.\n....\n搜索节点 = 22",
          "desc": "4×4 中心 2×2 黑块 Fill-A-Pix 推理",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Fill-A-Pix 推理",
        "数字填色画",
        "Mosaic 谜题",
        "Fill-A-Pix solver",
        "Nurie puzzle",
        "3x3 neighborhood mosaic"
      ]
    },
    "en": {
      "what": "Fill-A-Pix (Mosaic) is a logic pixel-coloring puzzle where each clue $0..9$ in an $N\\times N$ grid gives the exact number of black cells within its $3\\times 3$ neighborhood (including itself, clipped to the grid boundary).",
      "principle": "Parses an $N\\times N$ grid of `0..9` clues and solves using fixed-point constraint propagation (forcing remaining unknowns white when `black === clue`, or black when `black + unknown === clue`) paired with highest-degree backtracking (`nodes` capped at 2M, max depth 5,000), outputting `#`/`.` and verifying all $N^2$ clues.",
      "usage": "No parameters. Enter an $N\\times N$ matrix of digits `0..9` (compact or space-separated).\n\n```text\nInput:\n1221\n2442\n2442\n1221\nOutput: .... / .##. / .##. / ....\n```",
      "formulas": [
        {
          "tex": "\\sum_{(r',c') \\in \\mathcal{N}_8(r,c) \\cup \\{(r,c)\\}} x_{r',c'} = c_{r,c}, \\qquad x_{r',c'} \\in \\{0, 1\\}",
          "caption": "Fill-A-Pix 3x3 neighborhood sum constraint"
        }
      ],
      "tips": [
        "Every cell in this solver expects a digit clue `0..9` (blank/partial-clue boards are handled by `e3-fillapix`).",
        "Clues `0`, `4` (at corners), `6` (on edges), and `9` (interior) immediately determine all neighbors."
      ],
      "examples": [
        {
          "in": "1221\n2442\n2442\n1221",
          "param": "",
          "out": "4×4 Fill-A-Pix 解\n....\n.##.\n.##.\n....\n搜索节点 = 22",
          "desc": "4x4 Fill-A-Pix yielding a centered 2x2 black block",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Fill-A-Pix",
        "Mosaic puzzle",
        "Minesweeper logic grid",
        "3x3 pixel puzzle",
        "constraint propagation grid",
        "Nurie pixel solver"
      ]
    }
  },
  "e2-bernoulli": {
    "zh": {
      "what": "Bernoulli 数 $B_n$（OEIS A027641 / A027642）是出现在幂和（Faulhaber 公式）、Euler–Maclaurin 求和公式以及 $\\frac{x}{e^x - 1}$ 与 $\\tan x$ 泰勒展开中的核心有理数序列。本工具采用现代第二类 Bernoulli 数约定，即 $B_1 = +1/2$。",
      "principle": "读取非负安全整数 $n$（默认 `10`），先用渐近增长率估算分子/分母位数并校核 `chars` 与 `bigSteps` 预算，随后运行 $O(n^2)$ **Akiyama–Tanigawa 算法**（在 `BigInt` 约分有理数数组上执行 `A[m]=1/(m+1)` 与 `A[j-1]=j(A[j-1]-A[j])`），输出 $B_0$ 到 $B_n$ 的全部精确既约分数。",
      "usage": "输入非负整数 `n`（默认 `10`），输出 $B_0$ 至 $B_n$ 的精确分数。\n\n```text\n输入: 6\n输出: B0=1, B1=1/2, B2=1/6, B3=0, B4=-1/30, B5=0, B6=1/42\n```",
      "formulas": [
        {
          "tex": "\\frac{x e^x}{e^x - 1} = \\sum_{n=0}^{\\infty} B_n^+ \\frac{x^n}{n!}, \\qquad B_1^+ = +\\frac{1}{2}, \\quad B_{2k+1}^+ = 0 \\; (k \\ge 1)",
          "caption": "第二类 Bernoulli 数（B1 = +1/2 约定）指数生成函数"
        }
      ],
      "tips": [
        "注意符号约定差异：Akiyama–Tanigawa 算法天然生成 $B_1 = +1/2$（对应 $x e^x / (e^x - 1)$）；若需要第一类约定 $B_1 = -1/2$，仅将 $B_1$ 取负即可，其余偶次项完全一致。",
        "由 Clausen–von Staudt 定理，$B_{2k}$ 的分母恰好等于所有满足 $(p-1)\\mid 2k$ 的素数 $p$ 之乘积。"
      ],
      "examples": [
        {
          "in": "6",
          "param": "",
          "out": "B0 = 1\nB1 = 1/2\nB2 = 1/6\nB3 = 0\nB4 = -1/30\nB5 = 0\nB6 = 1/42",
          "desc": "精确计算 B0 到 B6（B1=+1/2, B6=1/42）",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Bernoulli 数",
        "伯努利数",
        "Akiyama-Tanigawa 算法",
        "Bernoulli numbers",
        "second Bernoulli convention",
        "OEIS A027641"
      ]
    },
    "en": {
      "what": "Bernoulli numbers $B_n$ are fundamental rationals appearing in power sums (Faulhaber's formula), the Euler–Maclaurin formula, and the series of $\\tan x$ and $x/(e^x - 1)$. This op outputs $B_0..B_n$ using the modern $B_1 = +1/2$ convention.",
      "principle": "Accepts non-negative `n` (default `10`), checks estimated numerator/denominator digit budgets (`chars` and `bigSteps`), and runs the $O(n^2)$ Akiyama–Tanigawa algorithm over exact `BigInt` fractions (`A[m] = 1/(m+1)`, `A[j-1] = j*(A[j-1] - A[j])`).",
      "usage": "Enter non-negative integer `n` (default `10`) to print $B_0..B_n$ as exact reduced fractions.\n\n```text\nInput: 6\nOutput: B0=1, B1=1/2, B2=1/6, B3=0, B4=-1/30, B5=0, B6=1/42\n```",
      "formulas": [
        {
          "tex": "\\frac{x e^x}{e^x - 1} = \\sum_{n=0}^{\\infty} B_n^+ \\frac{x^n}{n!}, \\qquad B_1^+ = +\\frac{1}{2}, \\quad B_{2k+1}^+ = 0 \\; (k \\ge 1)",
          "caption": "Exponential generating function under the B1 = +1/2 convention"
        }
      ],
      "tips": [
        "To convert to the $B_1^- = -1/2$ convention, simply negate $B_1$; all other Bernoulli numbers are identical.",
        "By the von Staudt–Clausen theorem, the denominator of $B_{2k}$ is the product of primes $p$ such that $(p-1)\\mid 2k$."
      ],
      "examples": [
        {
          "in": "6",
          "param": "",
          "out": "B0 = 1\nB1 = 1/2\nB2 = 1/6\nB3 = 0\nB4 = -1/30\nB5 = 0\nB6 = 1/42",
          "desc": "Exact fractions B0 through B6",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Bernoulli numbers",
        "Akiyama-Tanigawa algorithm",
        "Faulhaber coefficients",
        "Euler-Maclaurin numbers",
        "OEIS A027641",
        "exact rational Bernoulli"
      ]
    }
  },
  "e2-eulerian": {
    "zh": {
      "what": "Eulerian 数 $A(n, k)$（或 $\\langle\\begin{smallmatrix}n\\\\k\\end{smallmatrix}\\rangle$，OEIS A008292）计数 ${1,\\dots,n}$ 的全部排列中恰好包含 $k$ 个上升（ascent，即满足 $\\pi(i) < \\pi(i+1)$ 的位置数）的排列个数；第 $n$ 行之和恒等于 $n!$。",
      "principle": "读取非负安全整数 `n`（$0..1,000,000$，默认 `6`），校验 `bigSteps` 与 `chars` 预算后按帕斯卡型递推 $A(m, k) = (m-k)A(m-1, k-1) + (k+1)A(m-1, k)$ 用 `BigInt` 逐行生成至第 $n$ 行（$k = 0..n-1$，特判 $n=0$ 返回 `[1]`），同时求和校验等于 $n!$。",
      "usage": "输入非负整数 `n`（默认 `6`），输出 Eulerian 三角第 `n` 行及行和校验。\n\n```text\n输入: 4\n输出:\nn=4: 1, 11, 11, 1\n行和 = 24（应等于 4!）\n```",
      "formulas": [
        {
          "tex": "A(n, k) = (n - k)\\,A(n-1, k-1) + (k + 1)\\,A(n-1, k), \\qquad \\sum_{k=0}^{n-1} A(n, k) = n!",
          "caption": "Eulerian 数递推式与排列数行和恒等式"
        }
      ],
      "tips": [
        "每一行具有左右回文对称性：$A(n, k) = A(n, n - 1 - k)$，且正负交错和构成切线/正割数相关系数。",
        "Worpitzky 恒等式把幂与组合数联系起来：$x^n = \\sum_{k=0}^{n-1} A(n, k) \\binom{x+k}{n}$。"
      ],
      "examples": [
        {
          "in": "4",
          "param": "",
          "out": "n=4: 1, 11, 11, 1\n行和 = 24（应等于 4!）",
          "desc": "n=4 行 Eulerian 数 [1, 11, 11, 1]（行和 24）",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Eulerian 数",
        "欧拉数三角形",
        "排列上升数",
        "Eulerian numbers",
        "permutation ascents",
        "Worpitzky triangle",
        "OEIS A008292"
      ]
    },
    "en": {
      "what": "Eulerian numbers $A(n, k)$ (OEIS A008292) count permutations of $\\{1,\\dots,n\\}$ with exactly $k$ ascents ($\\pi(i) < \\pi(i+1)$); row $n$ sums to $n!$.",
      "principle": "Accepts non-negative `n` (default `6`) within `bigSteps` and `chars` budgets, and builds row $n$ ($k=0..n-1$, or `1` for $n=0$) in `BigInt` via $A(m, k) = (m-k)A(m-1, k-1) + (k+1)A(m-1, k)$, reporting the row and its sum $n!$.",
      "usage": "Enter non-negative integer `n` (default `6`).\n\n```text\nInput: 4\nOutput:\nn=4: 1, 11, 11, 1\n行和 = 24（应等于 4!）\n```",
      "formulas": [
        {
          "tex": "A(n, k) = (n - k)\\,A(n-1, k-1) + (k + 1)\\,A(n-1, k), \\qquad \\sum_{k=0}^{n-1} A(n, k) = n!",
          "caption": "Eulerian number recurrence and row-sum identity"
        }
      ],
      "tips": [
        "Each row is symmetric: $A(n, k) = A(n, n-1-k)$.",
        "Do not confuse Eulerian numbers $A(n,k)$ with Euler numbers $E_n$ (secant/tangent Taylor coefficients) or Euler's totient $\\varphi(n)$."
      ],
      "examples": [
        {
          "in": "4",
          "param": "",
          "out": "n=4: 1, 11, 11, 1\n行和 = 24（应等于 4!）",
          "desc": "4th row of Eulerian triangle: 1, 11, 11, 1",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Eulerian numbers",
        "Eulerian triangle",
        "permutation ascents",
        "Worpitzky identity",
        "OEIS A008292",
        "Eulerian polynomial coefficients"
      ]
    }
  },
  "e2-stirling1": {
    "zh": {
      "what": "第一类 Stirling 数：无符号第一类 Stirling 数 $|s(n, k)| = \\genfrac{[}{]}{0pt}{}{n}{k}$（OEIS A132393）计数将 $n$ 个元素排成 $k$ 个非空不相交轮换（Cycles）的排列数，其行和为 $n!$；带符号第一类 Stirling 数 $s(n, k) = (-1)^{n-k}|s(n, k)|$（OEIS A048994）则是在下降阶乘 $x^{\\underline{n}} = \\sum_{k=0}^n s(n,k)x^k$ 中的展开系数。",
      "principle": "读取非负安全整数 `n`（默认 `6`），校验 `bigSteps` 与 `chars` 预算后利用递推 $s(m, k) = s(m-1, k-1) - (m-1) s(m-1, k)$ 用 `BigInt` 算出 $k=1..n$ 的带符号一整行，同时取绝对值 $|s(n, k)|$ 并校验绝对值行和等于 $n!$。",
      "usage": "输入正整数 `n`（默认 `6`），输出带符号行 $s(n,k)$、无符号行 $|s(n,k)|$ 及行和校验。\n\n```text\n输入: 4\n输出:\ns(4,k) = -6, 11, -6, 1\n|s(4,k)| = 6, 11, 6, 1\n行和 = 24（应等于 4!）\n```",
      "formulas": [
        {
          "tex": "s(n, k) = s(n-1, k-1) - (n-1)\\,s(n-1, k), \\qquad x(x-1)\\cdots(x-n+1) = \\sum_{k=0}^{n} s(n, k)\\,x^k",
          "caption": "带符号第一类 Stirling 数递推与下降阶乘生成多项式"
        },
        {
          "tex": "\\sum_{k=1}^{n} \\genfrac{[}{]}{0pt}{}{n}{k} = n!, \\qquad |s(n,k)| = (-1)^{n-k} s(n,k)",
          "caption": "无符号轮换数行和等于 n!"
        }
      ],
      "tips": [
        "无符号 $|s(n,1)| = (n-1)!$ 恰好是 $n$ 元单轮换（圆排列）数目，$|s(n,n)| = 1$。",
        "带符号第一类与第二类 Stirling 数矩阵互逆：$\\sum_k s(n,k) S(k,m) = \\delta_{nm}$。"
      ],
      "examples": [
        {
          "in": "4",
          "param": "",
          "out": "s(4,k) = -6, 11, -6, 1\n|s(4,k)| = 6, 11, 6, 1\n行和 = 24（应等于 4!）",
          "desc": "n=4 的第一类 Stirling 数行（带符号与绝对值）",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "第一类 Stirling 数",
        "轮换数",
        "下降阶乘系数",
        "Stirling numbers of the first kind",
        "unsigned Stirling cycles",
        "OEIS A048994"
      ]
    },
    "en": {
      "what": "Stirling numbers of the first kind: unsigned $|s(n, k)| = \\genfrac{[}{]}{0pt}{}{n}{k}$ (OEIS A132393) count permutations of $n$ elements with $k$ disjoint cycles (summing to $n!$), while signed $s(n, k) = (-1)^{n-k}|s(n, k)|$ (OEIS A048994) are coefficients of the falling factorial $x^{\\underline{n}}$.",
      "principle": "For non-negative `n` (default `6`) within `bigSteps` and `chars` budgets, computes the signed row $s(n, k)$ for $k=1..n$ in `BigInt` via $s(m, k) = s(m-1, k-1) - (m-1)s(m-1, k)$, prints both signed $s(n,k)$ and unsigned $|s(n,k)|$, and checks that $\\sum |s(n,k)| = n!$.",
      "usage": "Enter integer `n` (default `6`) to print row $n$ ($k=1..n$).\n\n```text\nInput: 4\nOutput:\ns(4,k) = -6, 11, -6, 1\n|s(4,k)| = 6, 11, 6, 1\n行和 = 24（应等于 4!）\n```",
      "formulas": [
        {
          "tex": "s(n, k) = s(n-1, k-1) - (n-1)\\,s(n-1, k), \\qquad x(x-1)\\cdots(x-n+1) = \\sum_{k=0}^{n} s(n, k)\\,x^k",
          "caption": "Signed Stirling first-kind recurrence and falling-factorial expansion"
        },
        {
          "tex": "\\sum_{k=1}^{n} \\genfrac{[}{]}{0pt}{}{n}{k} = n!, \\qquad |s(n,k)| = (-1)^{n-k} s(n,k)",
          "caption": "Unsigned cycle counts sum to n!"
        }
      ],
      "tips": [
        "The Stirling matrices of the first and second kind are inverses of each other: $\\sum_k s(n,k) S(k,m) = \\delta_{nm}$.",
        "Note that `n=0` returns empty `k=1..0` row with sum `0` (`0! = 1` lives at `k=0`)."
      ],
      "examples": [
        {
          "in": "4",
          "param": "",
          "out": "s(4,k) = -6, 11, -6, 1\n|s(4,k)| = 6, 11, 6, 1\n行和 = 24（应等于 4!）",
          "desc": "Signed and unsigned Stirling first-kind row for n=4",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Stirling numbers of the first kind",
        "Stirling cycle numbers",
        "falling factorial coefficients",
        "signed Stirling",
        "OEIS A048994",
        "cycle permutation count"
      ]
    }
  },
  "e2-ulam": {
    "zh": {
      "what": "Ulam 素数螺旋（Ulam Spiral，Stanislaw Ulam 于 1963 年发现）将正整数 $1, 2, 3, \\dots, n^2$ 从正方形中心出发按逆时针螺旋（先向右、再向上、向左、向下）填满 $n \\times n$ 网格，标记素数后会呈现显著的二次多项式对角线聚集条纹（如 Euler 多项式 $x^2+x+41$）。",
      "principle": "要求奇数边长 $n \\ge 3$（默认 `7`），校验 $n^2$ 对 `items`、`chars` 与 `steps` 预算的约束后从中心 $(\\lfloor n/2 \\rfloor, \\lfloor n/2 \\rfloor)$ 逆时针螺旋填充 $1..n^2$；再对 $1..n^2$ 运行埃拉托斯特尼筛，用 `#` 渲染素数、`.` 渲染 `1` 与合数，并统计网内素数总数 $\\pi(n^2)$。",
      "usage": "输入奇数边长 `n`（$n \\ge 3$，默认 `7`）。\n\n```text\n输入: 5\n输出:\n5×5 Ulam 螺旋\n#.#..\n.#...\n#.#.#\n.#...\n#.#.#\n素数个数 = 9\n```",
      "formulas": [
        {
          "tex": "f(k) = 4k^2 + bk + c, \\qquad \\pi(n^2) = |\\{v \\in [1, n^2] : v \\in \\mathbb{P}\\}|",
          "caption": "沿螺旋主对角线分布的二次生成多项式与网格素数计数"
        }
      ],
      "tips": [
        "网格边长必须为**奇数**（以便拥有唯一中心格 `1`），偶数会直接报错。",
        "尝试 `n=41` 或 `n=101` 时可以清晰看到多条斜穿螺旋的稠密素数斜线。"
      ],
      "examples": [
        {
          "in": "5",
          "param": "",
          "out": "5×5 Ulam 螺旋\n#...#\n.#.#.\n#..##\n.#...\n..#..\n素数个数 = 9",
          "desc": "5×5 Ulam 素数螺旋（含 9 个素数）",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Ulam 螺旋",
        "素数螺旋",
        "二次素数对角线",
        "Ulam spiral",
        "prime spiral",
        "Euler prime polynomial"
      ]
    },
    "en": {
      "what": "The Ulam Prime Spiral (Stanislaw Ulam, 1963) writes $1, 2, \\dots, n^2$ outward from the center in a counterclockwise square spiral (right, up, left, down) and highlights primes (`#`), revealing striking diagonal bands aligned with prime-rich quadratics.",
      "principle": "Requires an odd grid size $n \\ge 3$ (default `7`) within `items`, `chars`, and `steps` budgets. Fills the $n\\times n$ spiral from center $(\\lfloor n/2 \\rfloor, \\lfloor n/2 \\rfloor)$, sieves up to $n^2$, renders primes as `#` and non-primes as `.`, and reports the total prime count $\\pi(n^2)$.",
      "usage": "Enter an odd integer `n >= 3` (default `7`).\n\n```text\nInput: 5\nOutput: 5x5 ASCII grid (# = prime, . = composite/1), prime count = 9\n```",
      "formulas": [
        {
          "tex": "f(k) = 4k^2 + bk + c, \\qquad \\pi(n^2) = |\\{v \\in [1, n^2] : v \\in \\mathbb{P}\\}|",
          "caption": "Diagonal quadratic progressions and total prime count in the n x n spiral"
        }
      ],
      "tips": [
        "Grid dimension $n$ must be odd so that `1` sits at the unique center cell.",
        "Diagonal lines correspond to quadratic polynomials $4k^2 + bk + c$ with unusually high prime density (like $k^2 + k + 41$)."
      ],
      "examples": [
        {
          "in": "5",
          "param": "",
          "out": "5×5 Ulam 螺旋\n#...#\n.#.#.\n#..##\n.#...\n..#..\n素数个数 = 9",
          "desc": "5x5 Ulam spiral with 9 primes",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Ulam spiral",
        "prime spiral",
        "diagonal prime lines",
        "prime-rich quadratics",
        "ASCII prime spiral",
        "square spiral primes"
      ]
    }
  },
  "e2-emirp": {
    "zh": {
      "what": "反素数（Emirp，即 `prime` 的倒拼，OEIS A006567）是指本身是十进制素数、把十进制数字顺序完全反转后得到**另一个不同**的素数的正整数（从而排除了 `11, 101` 等回文素数），前几项为 `13, 17, 31, 37, 71, 73, 79, 97, 107, 113, ...`。",
      "principle": "读取上限 `n`（$\\ge 2$，默认 `1000`），按素数定理估测候选个数预检 `items`、`chars` 与 `steps` 预算。采用分块尺寸 $2^{20}$ 的**分段埃拉托斯特尼筛**（先筛至 $\\lfloor\\sqrt{n}\\rfloor$ 为基底素数表）遍历区间 $2..n$ 的全部素数，对其十进制数字反转 `r = reverseDigits(i)`，若 `r !== i` 且 12 基 Miller–Rabin `isPrime(r)` 为真则列入结果，绝不静默截断。",
      "usage": "输入整数上限 `n`（$n \\ge 2$，默认 `1000`），列出所有 $\\le n$ 的 emirp。\n\n```text\n输入: 100\n输出:\n≤100 的 emirp（8 个）\n13, 17, 31, 37, 71, 73, 79, 97\n```",
      "formulas": [
        {
          "tex": "p \\in \\mathbb{P} \\;\\land\\; \\operatorname{rev}_{10}(p) \\in \\mathbb{P} \\;\\land\\; \\operatorname{rev}_{10}(p) \\ne p",
          "caption": "Emirp（非回文可逆素数）定义"
        }
      ],
      "tips": [
        "除一位数 `2..7` 及两位数 `11` 等回文素数外，所有大于 10 的 emirp 首位数字只能是 `1, 3, 7, 9`（因为反转后末位决定奇偶与被 5 整除性）。",
        "注意这里 emirp 是指十进制反转仍为素数的数，不同于高合成数中的「反素数」（antiprime）。"
      ],
      "examples": [
        {
          "in": "100",
          "param": "",
          "out": "≤100 的 emirp（8 个）\n13, 17, 31, 37, 71, 73, 79, 97",
          "desc": "100 以内的全部 8 个 emirp",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "Emirp",
        "可逆素数",
        "反转素数",
        "非回文素数",
        "reversible prime",
        "OEIS A006567"
      ]
    },
    "en": {
      "what": "An emirp (`prime` spelled backwards, OEIS A006567) is a prime whose base-10 digit reversal is a **different** prime, excluding palindromic primes like `11` and `101`: `13, 17, 31, 37, 71, 73, 79, 97, ...`.",
      "principle": "Accepts upper limit `n >= 2` (default `1000`), validates estimated prime count against `items`, `chars`, and `steps` budgets, runs a segmented Eratosthenes sieve in blocks of $2^{20}$, and filters each prime `i` by `r !== i && isPrime(r)` using deterministic 12-base Miller–Rabin.",
      "usage": "Enter upper limit `n >= 2` (default `1000`) to list all emirps $\\le n$.\n\n```text\nInput: 100\nOutput: 8 emirps: 13, 17, 31, 37, 71, 73, 79, 97\n```",
      "formulas": [
        {
          "tex": "p \\in \\mathbb{P} \\;\\land\\; \\operatorname{rev}_{10}(p) \\in \\mathbb{P} \\;\\land\\; \\operatorname{rev}_{10}(p) \\ne p",
          "caption": "Definition of a base-10 emirp"
        }
      ],
      "tips": [
        "Any multi-digit emirp must begin with `1, 3, 7, 9` since its reversal ends in that digit and must be prime.",
        "Palindromic primes (`11, 101, 131`) are excluded by the strict inequality $\\operatorname{rev}_{10}(p) \\ne p$."
      ],
      "examples": [
        {
          "in": "100",
          "param": "",
          "out": "≤100 的 emirp（8 个）\n13, 17, 31, 37, 71, 73, 79, 97",
          "desc": "All 8 emirps <= 100",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "emirp",
        "reversible prime",
        "OEIS A006567",
        "non-palindromic reversible prime",
        "mirrored prime",
        "reversed digit prime"
      ]
    }
  },
  "e2-matrixexp": {
    "zh": {
      "what": "矩阵指数（Matrix Exponential）$\\exp(A \\cdot t) = \\sum_{k=0}^{\\infty} \\frac{(A t)^k}{k!}$ 是线性常微分方程组 $\\mathbf{x}'(t) = A \\mathbf{x}(t)$ 的基本解矩阵，也用于连续时间 Markov 链转移矩阵与刚体旋转李群映射。",
      "principle": "解析实方阵 $A$、标量时间 $t$（默认 `1`）和截断项数 `terms`（$\\ge 4$，默认 `20`）。采用数值线性代数标准的**缩放-平方（Scaling and Squaring）+ Taylor 级数**算法：先以无穷范数 $\\|At\\|_\\infty$ 按 $2^{-s}$ 缩放使范数 $\\le 0.5$，在缩放矩阵 $B = At/2^s$ 上求取 `terms` 阶 Taylor 多项式之和，最后连续自乘平方 $s$ 次恢复 $\\exp(At) = (\\exp(B))^{2^s}$；受 `steps` 预算与溢出检测保护。",
      "usage": "在主输入框填写方阵 $A$（每行一行，空格或逗号分隔），参数 `t` 为标量时间（默认 `1`），`terms` 为 Taylor 展开项数（默认 `20`）。\n\n```text\n输入（90° 旋转生成元）:\n0 -1\n1 0\nt=1.57079632679 (≈π/2) → [[0, -1], [1, 0]]\n```",
      "formulas": [
        {
          "tex": "\\exp(At) = \\left(\\sum_{k=0}^{m} \\frac{(At / 2^s)^k}{k!}\\right)^{2^s}, \\qquad \\left\\|\\frac{At}{2^s}\\right\\|_\\infty \\le \\frac{1}{2}",
          "caption": "缩放-平方（Scaling & Squaring）矩阵指数数值算法"
        }
      ],
      "tips": [
        "缩放使 $\\|B\\|_\\infty \\le 0.5$ 后 Taylor 级数迅速收敛，$m=20$ 即可达到双精度机器精度级，同时避开了大矩阵幂直接相乘造成的灾难性抵消。",
        "验证常系数线性系统：幂零矩阵（如上三角 Jordan 块）或斜对称矩阵（如 $\\begin{smallmatrix}0&-1\\\\1&0\\end{smallmatrix}$ 给出旋转矩阵 $\\begin{smallmatrix}\\cos t&-\\sin t\\\\\\sin t&\\cos t\\end{smallmatrix}$）非常直观。"
      ],
      "examples": [
        {
          "in": "0 -1\n1 0",
          "param": "t=1.5707963268 terms=20",
          "out": "exp(A·1.57079633) =\n0 -1\n1 0",
          "desc": "斜对称矩阵 exp(A·pi/2) 等于 90 度旋转矩阵",
          "run": {
            "dir": "run",
            "params": {
              "t": "1.5707963268",
              "terms": "20"
            },
            "match": "contains"
          }
        },
        {
          "in": "1 1\n0 1",
          "param": "t=1 terms=20",
          "out": "exp(A·1) =\n2.7182818285 2.7182818285\n0 2.7182818285",
          "desc": "上三角 Jordan 块指数矩阵 [[e, e], [0, e]]",
          "run": {
            "dir": "run",
            "params": {
              "t": "1",
              "terms": "20"
            },
            "match": "contains"
          }
        }
      ],
      "aka": [
        "矩阵指数",
        "缩放平方算法",
        "线性系统状态转移矩阵",
        "matrix exponential",
        "expm(A*t)",
        "scaling and squaring"
      ]
    },
    "en": {
      "what": "Matrix Exponential $\\exp(A \\cdot t) = \\sum_{k=0}^{\\infty} \\frac{(At)^k}{k!}$ yields the state-transition matrix of linear ODE systems $\\mathbf{x}'(t) = A\\mathbf{x}(t)$ and maps Lie algebra generators to rotation/group matrices.",
      "principle": "Parses square real matrix $A$, scalar $t$ (default `1`), and Taylor truncation `terms >= 4` (default `20`). Scales $M = A\\cdot t$ by $2^{-s}$ until $\\|M/2^s\\|_\\infty \\le 0.5$, sums the `terms`-order Taylor series on $B = M/2^s$, and squares $s$ times (`steps` budgeted, checks for NaN/Infinity).",
      "usage": "Enter square matrix $A$ row by row, plus `t` (default `1`) and `terms` (default `20`).\n\n```text\nInput:\n1 1\n0 1\nt=1, terms=20 -> [[e, e], [0, e]]\n```",
      "formulas": [
        {
          "tex": "\\exp(At) = \\left(\\sum_{k=0}^{m} \\frac{(At / 2^s)^k}{k!}\\right)^{2^s}, \\qquad \\left\\|\\frac{At}{2^s}\\right\\|_\\infty \\le \\frac{1}{2}",
          "caption": "Scaling-and-squaring Padé/Taylor matrix exponential scheme"
        }
      ],
      "tips": [
        "Scaling to norm $\\le 0.5$ avoids cancellation error and achieves near machine precision with `terms=20`.",
        "Skew-symmetric generators produce orthogonal rotation matrices."
      ],
      "examples": [
        {
          "in": "0 -1\n1 0",
          "param": "t=1.5707963268 terms=20",
          "out": "exp(A·1.57079633) =\n0 -1\n1 0",
          "desc": "expm of skew-symmetric matrix at t=pi/2 gives 90-degree rotation",
          "run": {
            "dir": "run",
            "params": {
              "t": "1.5707963268",
              "terms": "20"
            },
            "match": "contains"
          }
        },
        {
          "in": "1 1\n0 1",
          "param": "t=1 terms=20",
          "out": "exp(A·1) =\n2.7182818285 2.7182818285\n0 2.7182818285",
          "desc": "Exponential of 2x2 shear/Jordan block",
          "run": {
            "dir": "run",
            "params": {
              "t": "1",
              "terms": "20"
            },
            "match": "contains"
          }
        }
      ],
      "aka": [
        "matrix exponential",
        "expm",
        "scaling and squaring",
        "state transition matrix",
        "Lie algebra exponential",
        "matrix Taylor exp"
      ]
    }
  },
  "e2-graphalgo": {
    "zh": {
      "what": "经典图论算法套件在一份边列表上支持五类核心图计算：单源最短路（Dijkstra）、全源最短路（Floyd–Warshall）、最小生成树（Kruskal + 并查集）、有向无环图拓扑排序（Kahn 入度队列法）以及无向图连通分量分解（DFS）。",
      "principle": "逐行解析边 `U-V:W` 或 `U->V:W`（缺省权值为 `1`），除 `topo` 模式把边作为有向边 `u -> v` 外，其余四种模式均按无向图建图。预算随算法复杂度控制：`dijkstra` 为 $n^2+|E|$，`mst` 为 $|E|\\log|E|+n$，`topo/components` 为 $n+|E|$，`floyd` 为 $n^3$；`dijkstra` 要求非负边权、`topo` 遇到环时显式报错、`mst` 图不连通时报错。",
      "usage": "每行输入一条边 `A-B:权重`（或 `A->B`），选择 `mode`：`dijkstra`（配合 `source`/`target`）、`floyd`、`mst`、`topo` 或 `components`。\n\n```text\n输入:\nA-B:2\nB-C:3\nA-C:10\nmode=dijkstra, source=A, target=C → 最短距离 = 5，路径 = A → B → C\n```",
      "formulas": [
        {
          "tex": "d^{(k)}(i,j) = \\min\\bigl(d^{(k-1)}(i,j),\\; d^{(k-1)}(i,k) + d^{(k-1)}(k,j)\\bigr), \\qquad w(\\mathrm{MST}) = \\sum_{e \\in T} w(e)",
          "caption": "Floyd–Warshall 松弛方程与最小生成树总权重"
        }
      ],
      "tips": [
        "请注意 Dijkstra 模式按无向图执行且假定边权非负；含负权边的图可改用无负环前提下的 `floyd` 模式。",
        "`topo` 模式使用 Kahn 算法按节点首次出现顺序及队列入度 0 顺序输出一种合法拓扑序。"
      ],
      "examples": [
        {
          "in": "A-B:2\nB-C:3\nA-C:10",
          "param": "mode=dijkstra source=A target=C",
          "out": "最短距离 = 5\n路径 = A → B → C",
          "desc": "Dijkstra 求 A 到 C 最短路 A→B→C (总权 5)",
          "run": {
            "dir": "run",
            "params": {
              "mode": "dijkstra",
              "source": "A",
              "target": "C"
            },
            "match": "exact"
          }
        },
        {
          "in": "A-B:2\nB-C:3\nA-C:10",
          "param": "mode=mst",
          "out": "MST 总权重 = 5\n边 = A-B(2), B-C(3)",
          "desc": "Kruskal 求最小生成树（总权重 5）",
          "run": {
            "dir": "run",
            "params": {
              "mode": "mst"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "图论算法",
        "Dijkstra 最短路",
        "Kruskal 最小生成树",
        "Floyd 全源最短路",
        "拓扑排序",
        "graph algorithms",
        "shortest path MST"
      ]
    },
    "en": {
      "what": "Graph Algorithms Suite runs five classic graph algorithms on an edge list: single-source shortest path (`dijkstra`), all-pairs shortest paths (`floyd`), minimum spanning tree (`mst` via Kruskal), DAG topological sort (`topo` via Kahn), and connected components (`components`).",
      "principle": "Parses lines `U-V:W` or `U->V:W` (default weight `1`). `topo` treats edges as directed `u -> v`, while the other four modes treat the graph as undirected. Enforces complexity-matched `steps`/`items`/`chars` budgets ($O(n^2)$ Dijkstra, $O(E\\log E)$ Kruskal, $O(n^3)$ Floyd-Warshall), failing cleanly on unreachable targets, disconnected MSTs, or directed cycles in `topo`.",
      "usage": "Enter one edge per line (`A-B:3` or `A->B`), choose `mode`, and set `source`/`target` when using `dijkstra`.\n\n```text\nInput:\nA-B:2\nB-C:3\nA-C:10\nmode=dijkstra, source=A, target=C -> distance 5, path A -> B -> C\n```",
      "formulas": [
        {
          "tex": "d^{(k)}(i,j) = \\min\\bigl(d^{(k-1)}(i,j),\\; d^{(k-1)}(i,k) + d^{(k-1)}(k,j)\\bigr), \\qquad w(\\mathrm{MST}) = \\sum_{e \\in T} w(e)",
          "caption": "Floyd-Warshall relaxation and MST total weight"
        }
      ],
      "tips": [
        "`dijkstra` assumes non-negative weights and undirected edges.",
        "Node names may consist of letters, digits, and underscores (`[A-Za-z0-9_]+`)."
      ],
      "examples": [
        {
          "in": "A-B:2\nB-C:3\nA-C:10",
          "param": "mode=dijkstra source=A target=C",
          "out": "最短距离 = 5\n路径 = A → B → C",
          "desc": "Dijkstra shortest path A -> B -> C (weight 5)",
          "run": {
            "dir": "run",
            "params": {
              "mode": "dijkstra",
              "source": "A",
              "target": "C"
            },
            "match": "exact"
          }
        },
        {
          "in": "A-B:2\nB-C:3\nA-C:10",
          "param": "mode=mst",
          "out": "MST 总权重 = 5\n边 = A-B(2), B-C(3)",
          "desc": "Kruskal minimum spanning tree (weight 5)",
          "run": {
            "dir": "run",
            "params": {
              "mode": "mst"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "graph algorithms",
        "Dijkstra shortest path",
        "Kruskal MST",
        "Floyd-Warshall",
        "topological sort",
        "connected components"
      ]
    }
  },
  "e2-quaternion": {
    "zh": {
      "what": "四元数（Hamilton Quaternion）运算实现四维超复数 $q = a + bi + cj + dk$（满足 $i^2 = j^2 = k^2 = ijk = -1$）的代数与几何运算：范数 `norm`、共轭 `conj`、乘法逆 `inverse`、单位化 `normalize`、加法 `add` 与非交换 Hamilton 乘法 `mul`。",
      "principle": "解析含 `1/i/j/k` 项的字符串（支持省略系数 `1`，如 `i-j`），按双精度浮点实现各运算：共轭 $\\bar{q} = a - bi - cj - dk$；模长 $|q| = \\sqrt{a^2+b^2+c^2+d^2}$；逆 $q^{-1} = \\bar{q}/|q|^2$（模长为 $0$ 时拒绝求逆或单位化）；乘法遵循不可交换的 $ij=k, jk=i, ki=j, ji=-k$ 规则。",
      "usage": "在主输入框填入四元数 $q_1$（如 `1+2i+3j+4k`），选择 `mode`：`norm`、`conj`、`inverse`、`normalize`、`add` 或 `mul`（二元运算在 `q2` 填写第二个四元数）。\n\n```text\n输入: i, mode=mul, q2=j  → q1 × q2 = k\n输入: 1+2i+3j+4k, mode=norm → |q| = 5.4772255751\n```",
      "formulas": [
        {
          "tex": "i^2 = j^2 = k^2 = ijk = -1, \\quad ij = -ji = k,\\; jk = -kj = i,\\; ki = -ik = j",
          "caption": "Hamilton 四元数非交换乘法基关系"
        },
        {
          "tex": "q^{-1} = \\frac{\\bar{q}}{|q|^2} = \\frac{a - bi - cj - dk}{a^2 + b^2 + c^2 + d^2}",
          "caption": "非零四元数乘法逆元"
        }
      ],
      "tips": [
        "单位四元数（$|q|=1$）常用于三维空间旋转插值（SLERP），绕单位轴 $\\mathbf{u}$ 旋转角度 $\\theta$ 对应 $q = \\cos(\\theta/2) + \\mathbf{u}\\sin(\\theta/2)$。",
        "四元数乘法不满足交换律，因此 `q1 × q2` 与 `q2 × q1` 一般不等（例如 $i \\cdot j = k$ 而 $j \\cdot i = -k$）。"
      ],
      "examples": [
        {
          "in": "i",
          "param": "mode=mul q2=j",
          "out": "q1 × q2 = 1k",
          "desc": "Hamilton 乘法 i × j = k",
          "run": {
            "dir": "run",
            "params": {
              "mode": "mul",
              "q2": "j"
            },
            "match": "exact"
          }
        },
        {
          "in": "1+2i+2j",
          "param": "mode=inverse",
          "out": "q⁻¹ = 0.11111111-0.22222222i-0.22222222j",
          "desc": "四元数 1+2i+2j（模长 3）的乘法逆元",
          "run": {
            "dir": "run",
            "params": {
              "mode": "inverse"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "四元数运算",
        "哈密顿四元数",
        "3D 旋转四元数",
        "quaternion algebra",
        "Hamilton product",
        "non-commutative division algebra"
      ]
    },
    "en": {
      "what": "Quaternion Calculator performs Hamilton quaternion ($q = a + bi + cj + dk$ with $i^2 = j^2 = k^2 = ijk = -1$) arithmetic: norm, conjugate, multiplicative inverse, normalization, addition, and non-commutative Hamilton multiplication.",
      "principle": "Parses `a+bi+cj+dk` terms into IEEE 754 doubles, supporting `norm` ($\\sqrt{a^2+b^2+c^2+d^2}$), `conj` ($a-bi-cj-dk$), `inverse` ($\\bar{q}/|q|^2$, rejecting zero), `normalize` ($q/|q|$), `add`, and `mul` (`q * q2` using $ij=k, jk=i, ki=j, ji=-k$).",
      "usage": "Enter $q_1$ in the main box, pick `mode` (`norm`, `conj`, `inverse`, `normalize`, `add`, `mul`), and supply `q2` for `add`/`mul`.\n\n```text\nInput: i (mode=mul, q2=j) -> q1 × q2 = k\nInput: 1+2i+2j (mode=inverse) -> 0.11111111-0.22222222i-0.22222222j\n```",
      "formulas": [
        {
          "tex": "i^2 = j^2 = k^2 = ijk = -1, \\quad ij = -ji = k,\\; jk = -kj = i,\\; ki = -ik = j",
          "caption": "Hamilton's fundamental quaternion relations"
        },
        {
          "tex": "q^{-1} = \\frac{\\bar{q}}{|q|^2} = \\frac{a - bi - cj - dk}{a^2 + b^2 + c^2 + d^2}",
          "caption": "Multiplicative inverse of a nonzero quaternion"
        }
      ],
      "tips": [
        "Quaternion multiplication is non-commutative ($i \\cdot j = k$ while $j \\cdot i = -k$).",
        "Unit quaternions ($|q|=1$) encode 3D rotations via $q = \\cos(\\theta/2) + \\mathbf{u}\\sin(\\theta/2)$ without gimbal lock."
      ],
      "examples": [
        {
          "in": "i",
          "param": "mode=mul q2=j",
          "out": "q1 × q2 = 1k",
          "desc": "Non-commutative basis product i * j = k",
          "run": {
            "dir": "run",
            "params": {
              "mode": "mul",
              "q2": "j"
            },
            "match": "exact"
          }
        },
        {
          "in": "1+2i+2j",
          "param": "mode=inverse",
          "out": "q⁻¹ = 0.11111111-0.22222222i-0.22222222j",
          "desc": "Inverse of 1+2i+2j (norm 3)",
          "run": {
            "dir": "run",
            "params": {
              "mode": "inverse"
            },
            "match": "exact"
          }
        }
      ],
      "aka": [
        "quaternion calculator",
        "Hamilton quaternions",
        "3D rotation algebra",
        "hypercomplex numbers",
        "quaternion inverse",
        "non-commutative division algebra"
      ]
    }
  },
  "e4-pairs": {
    "zh": {
      "what": "固定搭档循环赛程（Fixed-Pair Round-Robin Schedule）用于双人固定搭档赛事（如双打联赛、桥牌、桌上足球），将所有参赛双人组合按圆桌轮转法编排为无重复对阵的单循环赛程。",
      "principle": "解析逗号、分号或换行分隔的列表：若条目中已包含 `/`（如 `Alice/Bob`），直接视为固定搭档队；若均不含 `/` 且人数为偶数，自动两两配对为 `p[2i]/p[2i+1]`（奇数报错）。若队伍总数为奇数则自动插入虚拟 `BYE` 轮空队，使用标准圆桌法（固定第 0 项、其余项每轮循环右移一位）生成 $n-1$ 轮单循环对阵，并校验 `steps`、`items` 与 `chars` 预算。",
      "usage": "在主输入框（或参数 `text`）每行或用逗号输入一个队伍 `A/B`（或偶数名个人选手由系统依次两两配对）。\n\n```text\n输入:\nA/B\nC/D\nE/F\nG/H\n输出: 3 轮固定搭档单循环赛程\n```",
      "formulas": [
        {
          "tex": "R = 2\\left\\lceil \\frac{m}{2} \\right\\rceil - 1, \\qquad M = \\frac{m(m-1)}{2}",
          "caption": "m 支固定搭档队的单循环轮数 R 与总场次 M"
        }
      ],
      "tips": [
        "若参赛人数需要每轮更换搭档（而不是固定搭档），请改用 `d4-americano` 或 `d2-schedule`。",
        "当固定队伍数为奇数时，每轮恰好有一支队伍轮空。"
      ],
      "examples": [
        {
          "in": "A/B\nC/D\nE/F\nG/H",
          "param": "",
          "out": "队伍 (4): A/B, C/D, E/F, G/H\n第 1 轮: A/B vs G/H；C/D vs E/F\n第 2 轮: A/B vs E/F；G/H vs C/D\n第 3 轮: A/B vs C/D；E/F vs G/H",
          "desc": "4 支固定搭档队的 3 轮循环赛程",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "固定搭档赛程",
        "双打循环赛",
        "圆桌法赛程",
        "fixed-pair round robin",
        "doubles league schedule",
        "circle method pairs"
      ]
    },
    "en": {
      "what": "Fixed-Pair Round-Robin generates a single round-robin tournament schedule for fixed two-player teams (`A/B`), ensuring every team faces every other team once with automatic `BYE` handling for odd team counts.",
      "principle": "Splits entries by newlines, commas, or `;`. Entries containing `/` are treated as fixed pairs; if no entry has `/`, an even number of individuals is paired sequentially. An odd number of teams adds a `BYE` placeholder, and the circle method rotates all slots except slot 0 over $n-1$ rounds under `steps`, `items`, and `chars` budgets.",
      "usage": "Enter one `A/B` team per line (or comma-separated), or an even list of solo names.\n\n```text\nInput:\nA/B\nC/D\nE/F\nG/H\nOutput: 3-round single round-robin schedule\n```",
      "formulas": [
        {
          "tex": "R = 2\\left\\lceil \\frac{m}{2} \\right\\rceil - 1, \\qquad M = \\frac{m(m-1)}{2}",
          "caption": "Rounds R and total matches M for m fixed teams"
        }
      ],
      "tips": [
        "For rotating partners every round instead of fixed pairs, use `d4-americano` or `d2-schedule`.",
        "When the number of fixed teams is odd, one team receives a bye each round."
      ],
      "examples": [
        {
          "in": "A/B\nC/D\nE/F\nG/H",
          "param": "",
          "out": "队伍 (4): A/B, C/D, E/F, G/H\n第 1 轮: A/B vs G/H；C/D vs E/F\n第 2 轮: A/B vs E/F；G/H vs C/D\n第 3 轮: A/B vs C/D；E/F vs G/H",
          "desc": "3 rounds for 4 fixed pairs",
          "run": {
            "dir": "run",
            "params": {},
            "match": "exact"
          }
        }
      ],
      "aka": [
        "fixed-pair round robin",
        "doubles round robin",
        "circle method schedule",
        "partner league generator",
        "tournament pairs",
        "doubles fixture schedule"
      ]
    }
  }
};
