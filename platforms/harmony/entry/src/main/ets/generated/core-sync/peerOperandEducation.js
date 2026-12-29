// Education data for independent numeric operands.
export const PEER_OPERAND_EDUCATION = {
  "rsaCrt": {
    "zh": {
      "what": "中国剩余定理把一组同余约束合并为模数乘积范围内的解。本入口接收独立的残差列表与模数列表。",
      "principle": "对于两两互质的模数，令 $M=\\prod_i m_i$、$M_i=M/m_i$，则 $x \\equiv \\sum_i r_i M_i(M_i^{-1}\\bmod m_i) \\pmod{M}$。对应位置的残差和模数组成一条约束；列表顺序不可分别改变。\n\n依据：Handbook of Applied Cryptography, Fact 2.120 and Algorithm 2.121\nhttps://cacr.uwaterloo.ca/hac/about/chap2.pdf",
      "usage": "分别在残差和模数两个输入框中粘贴数据；每框允许逗号、空白或换行，也可导入 UTF-8 文本文件。\n\n残差：\n```text\n2\n3\n2\n```\n模数：\n```text\n3\n5\n7\n```\n结果是 `x = 23`。旧两行调用仍可用；命名槽与旧主输入不能同时提供。",
      "tips": [
        "两组列表长度必须相同，模数应两两互质且大于一。",
        "零残差是合法输入；空字段与缺失字段都不能冒充零。",
        "输出包含求解报告与逐项校验；这是同余计算，不是 RSA 加解密。",
        "广播攻击可用 CRT 合并多个互质 RSA 模数下的同一小指数密文，再核是否有精确整数根；CRT 本身不代替该前提检查。"
      ],
      "aka": [
        "中国剩余定理",
        "CRT",
        "Chinese remainder theorem",
        "孙子定理",
        "同余方程组",
        "残差列表",
        "模数列表",
        "CRT 合并",
        "RSA CRT",
        "广播攻击合并",
        "同余约束求解",
        "Chinese remainder"
      ],
      "examples": [
        {
          "in": "",
          "param": "{}",
          "out": "=== 中国剩余定理 CRT ===\n同余方程组:\n  x ≡ 2 (mod 3)\n  x ≡ 3 (mod 5)\n  x ≡ 2 (mod 7)\n\n模数乘积 M = 105\n✓ x = 23\n\n校验:\n  x mod 3 = 2 ✓\n  x mod 5 = 3 ✓\n  x mod 7 = 2 ✓",
          "desc": "独立操作数字段可直接运行",
          "run": {
            "direction": "run",
            "input": "",
            "fields": {
              "residues": "2,3,2",
              "moduli": "3,5,7"
            },
            "params": {}
          }
        }
      ]
    },
    "en": {
      "what": "The Chinese remainder theorem combines congruences. This operation accepts the residue list and modulus list as separate operands.",
      "principle": "For pairwise coprime moduli, let $M=\\prod_i m_i$ and $M_i=M/m_i$. Then $x \\equiv \\sum_i r_i M_i(M_i^{-1}\\bmod m_i) \\pmod{M}$. Each residue is paired with the modulus at the same index.\n\nSource: Handbook of Applied Cryptography, Fact 2.120 and Algorithm 2.121\nhttps://cacr.uwaterloo.ca/hac/about/chap2.pdf",
      "usage": "Enter residues and moduli in their separate fields. Commas, whitespace and newlines are accepted inside each list; UTF-8 text files can be imported.\n\nResidues:\n```text\n2\n3\n2\n```\nModuli:\n```text\n3\n5\n7\n```\nThe result is `x = 23`. Existing two-line calls remain available; do not mix a primary input with named fields.",
      "tips": [
        "Lists must have equal lengths and moduli must be pairwise coprime and greater than one.",
        "An explicit zero residue is valid; empty or missing operands are not zero.",
        "The output is a calculation report, not RSA encryption or decryption.",
        "CRT can combine small-exponent ciphertext congruences under different pairwise coprime RSA moduli; a broadcast attack must still check its message and exact-root prerequisites."
      ],
      "aka": [
        "CRT",
        "Chinese remainder theorem",
        "Chinese remainder",
        "residue list",
        "modulus list",
        "congruence system",
        "CRT recombination",
        "pairwise coprime moduli",
        "RSA CRT",
        "broadcast attack CRT",
        "simultaneous congruences",
        "中国剩余定理"
      ],
      "examples": [
        {
          "in": "",
          "param": "{}",
          "out": "=== 中国剩余定理 CRT ===\n同余方程组:\n  x ≡ 2 (mod 3)\n  x ≡ 3 (mod 5)\n  x ≡ 2 (mod 7)\n\n模数乘积 M = 105\n✓ x = 23\n\n校验:\n  x mod 3 = 2 ✓\n  x mod 5 = 3 ✓\n  x mod 7 = 2 ✓",
          "desc": "Run the independent operand fields",
          "run": {
            "direction": "run",
            "input": "",
            "fields": {
              "residues": "2,3,2",
              "moduli": "3,5,7"
            },
            "params": {}
          }
        }
      ]
    }
  },
  "babaiCvp": {
    "zh": {
      "what": "Babai 最近平面算法在 LLL 归约后的格基上计算目标向量的近似最近格点，返回候选格点与残差。",
      "principle": "从残差 $r=t$ 开始，逆序使用 Gram–Schmidt 正交向量计算 $c_i=\\operatorname{round}(\\langle r,b_i^*\\rangle/\\langle b_i^*,b_i^*\\rangle)$，再更新 $r\\leftarrow r-c_i b_i$；最终 $v=t-r$。正交基用于投影，原基用于更新。\n\n依据：L. Babai, On Lovász’ lattice reduction and the nearest lattice point problem, Combinatorica 6, 1–13 (1986), DOI 10.1007/BF02579403\nhttps://link.springer.com/article/10.1007/BF02579403",
      "usage": "格基框每行一个整数向量；目标框独立填写目标分量。\n\n格基：\n```text\n2 0\n0 3\n```\n目标：\n```text\n3 4\n```\n该例返回 `v = [4, 3]`、残差 `[-1, 1]`。两个框均支持 UTF-8 文件；旧“末行是目标”的输入仍可调用。",
      "tips": [
        "每个基向量与目标的维数必须相同。",
        "结果是近似 CVP 解，不保证全局最近；应检查残差。",
        "线性相关格基会使正交化失效。",
        "目标中换行只是分量间空白，不会被误加入格基。",
        "经典 Babai/LLL 近似保证依赖约化条件；本入口带有限迭代预算，报告候选与残差，不将理论因子当逐输入保证。"
      ],
      "aka": [
        "Babai",
        "最近平面",
        "CVP",
        "closest vector",
        "最近格点",
        "Babai nearest plane",
        "格基",
        "目标向量",
        "Gram Schmidt",
        "LLL CVP",
        "近似最近向量",
        "格上最近点"
      ],
      "examples": [
        {
          "in": "",
          "param": "{}",
          "out": "LLL 归约后 Babai 最近平面：\n目标 t = [3, 4]\n最近格点 v = [4, 3]\n残差 t-v = [-1, 1]",
          "desc": "独立操作数字段可直接运行",
          "run": {
            "direction": "run",
            "input": "",
            "fields": {
              "basis": "2 0\n0 3",
              "target": "3 4"
            },
            "params": {}
          }
        },
        {
          "in": "",
          "param": "",
          "out": "最近格点 v = [-5, 3]",
          "desc": "保留非正交格基的示例",
          "run": {
            "direction": "run",
            "fields": {
              "basis": "3 0\n1 3",
              "target": "-5 2"
            },
            "params": {}
          }
        }
      ]
    },
    "en": {
      "what": "Babai nearest plane computes an approximate closest lattice vector after LLL reduction and reports the resulting vector and residual.",
      "principle": "Start with $r=t$. In reverse basis order compute $c_i=\\operatorname{round}(\\langle r,b_i^*\\rangle/\\langle b_i^*,b_i^*\\rangle)$ and update $r\\leftarrow r-c_i b_i$. Return $v=t-r$. Projection uses the orthogonalized basis while subtraction uses the original basis.\n\nSource: L. Babai, On Lovász’ lattice reduction and the nearest lattice point problem, Combinatorica 6, 1–13 (1986), DOI 10.1007/BF02579403\nhttps://link.springer.com/article/10.1007/BF02579403",
      "usage": "Place one integer basis vector on each line of the basis field, and enter the target in its separate field.\n\nBasis:\n```text\n2 0\n0 3\n```\nTarget:\n```text\n3 4\n```\nThis gives `v = [4, 3]` and residual `[-1, 1]`. Both fields accept UTF-8 files; old last-line-target calls remain supported.",
      "tips": [
        "Basis rows and target must have the same dimension.",
        "This is an approximation, not a guarantee of the global closest vector.",
        "A dependent basis is invalid.",
        "Newlines in the target remain component separators and cannot become extra basis rows.",
        "Classical Babai/LLL approximation guarantees depend on reduction assumptions. This implementation has a bounded reduction loop and reports a candidate and residual, not a per-input approximation-factor certificate."
      ],
      "aka": [
        "Babai",
        "nearest plane",
        "CVP",
        "closest vector",
        "lattice basis",
        "target vector",
        "Gram Schmidt",
        "GSO",
        "LLL CVP",
        "approximate CVP",
        "Babai algorithm",
        "最近平面"
      ],
      "examples": [
        {
          "in": "",
          "param": "{}",
          "out": "LLL 归约后 Babai 最近平面：\n目标 t = [3, 4]\n最近格点 v = [4, 3]\n残差 t-v = [-1, 1]",
          "desc": "Run the independent operand fields",
          "run": {
            "direction": "run",
            "input": "",
            "fields": {
              "basis": "2 0\n0 3",
              "target": "3 4"
            },
            "params": {}
          }
        },
        {
          "in": "",
          "param": "",
          "out": "Nearest lattice vector [-5, 3]",
          "desc": "Nonorthogonal basis example",
          "run": {
            "direction": "run",
            "fields": {
              "basis": "3 0\n1 3",
              "target": "-5 2"
            },
            "params": {}
          }
        }
      ]
    }
  },
  "rsaCommonModulus": {
    "zh": {
      "what": "RSA 共模攻击利用同一模数、同一明文和互质公钥指数对应的两份密文恢复明文整数。",
      "principle": "若 $a e_1+b e_2=1$，且所需模逆存在，则 $m \\equiv c_1^a c_2^b \\pmod{n}$。负指数表示先求密文模逆；两份密文不是算法配置参数。\n\n依据：Handbook of Applied Cryptography, §8.2.2(vi), common modulus attack\nhttps://cacr.uwaterloo.ca/hac/about/chap8.pdf",
      "usage": "在 `c1`、`c2` 独立框填十进制密文；在参数区填共同模数 `n` 与指数 `e1`、`e2`。例如 `n=3233, e1=17, e2=7, c1=2790, c2=1317` 恢复 `m=65`。旧 `params.c1/c2` 仍可调用，CSV 模板只展示独立字段；同时给不一致旧参数与字段会报错。",
      "tips": [
        "两份密文必须来自同一消息、同一模数；仅有相同模数不足以保证成功。",
        "互质指数和所需密文逆元是此方法的前提。",
        "该工具执行给定整数的本地运算，不向任何服务请求解密。"
      ],
      "aka": [
        "RSA 共模攻击",
        "common modulus attack",
        "shared modulus",
        "共模",
        "RSA 同模数",
        "双密文恢复",
        "互质指数",
        "extended Euclidean RSA",
        "Bezout RSA",
        "RSA ciphertext pair",
        "RSA common modulus",
        "共模解密"
      ],
      "examples": [
        {
          "in": "",
          "param": "{\"n\":\"3233\",\"e1\":\"17\",\"e2\":\"7\"}",
          "out": "=== 共模攻击 ===\nn  = 3233\ne1 = 17,  c1 = 2790\ne2 = 7,  c2 = 1317\n\negcd(e1,e2): a = -2, b = 5  (a·e1 + b·e2 = 1)\n✓ m = 65",
          "desc": "独立操作数字段可直接运行",
          "run": {
            "direction": "run",
            "input": "",
            "fields": {
              "c1": "2790",
              "c2": "1317"
            },
            "params": {
              "n": "3233",
              "e1": "17",
              "e2": "7"
            }
          }
        }
      ]
    },
    "en": {
      "what": "The RSA common-modulus attack recovers a message integer from two ciphertexts of the same message under the same modulus and coprime public exponents.",
      "principle": "If $a e_1+b e_2=1$ and the required modular inverses exist, then $m \\equiv c_1^a c_2^b \\pmod{n}$. A negative exponent requires the corresponding ciphertext inverse.\n\nSource: Handbook of Applied Cryptography, §8.2.2(vi), common modulus attack\nhttps://cacr.uwaterloo.ca/hac/about/chap8.pdf",
      "usage": "Enter ciphertexts in the separate `c1` and `c2` fields, with shared `n`, `e1` and `e2` in configuration. The example `n=3233, e1=17, e2=7, c1=2790, c2=1317` recovers `m=65`. Legacy parameter calls remain accepted; new CSV templates show the operand fields only. Conflicting field and legacy parameter values are rejected.",
      "tips": [
        "Both ciphertexts must represent the same message under the same modulus.",
        "Coprime exponents and any needed ciphertext inverses are prerequisites.",
        "This performs local arithmetic on provided values and never queries a decryption service."
      ],
      "aka": [
        "RSA common modulus",
        "common modulus attack",
        "shared modulus",
        "RSA ciphertext pair",
        "coprime exponents",
        "Bezout RSA",
        "extended Euclidean RSA",
        "common n attack",
        "same-message RSA",
        "dual ciphertext recovery",
        "RSA modular inverse",
        "RSA 共模攻击"
      ],
      "examples": [
        {
          "in": "",
          "param": "{\"n\":\"3233\",\"e1\":\"17\",\"e2\":\"7\"}",
          "out": "=== 共模攻击 ===\nn  = 3233\ne1 = 17,  c1 = 2790\ne2 = 7,  c2 = 1317\n\negcd(e1,e2): a = -2, b = 5  (a·e1 + b·e2 = 1)\n✓ m = 65",
          "desc": "Run the independent operand fields",
          "run": {
            "direction": "run",
            "input": "",
            "fields": {
              "c1": "2790",
              "c2": "1317"
            },
            "params": {
              "n": "3233",
              "e1": "17",
              "e2": "7"
            }
          }
        }
      ]
    }
  },
  "ecdsaReuseK": {
    "zh": {
      "what": "ECDSA nonce 重用分析：对同一密钥、同一 nonce 产生的两条响应做模运算，恢复候选私钥与 nonce。",
      "principle": "$k \\equiv (z_1-z_2)(s_1-s_2)^{-1} \\pmod{n}$。随后 $d \\equiv (s_1 k-z_1)r^{-1} \\pmod{n}$。若差值不可逆，不能使用这条恢复公式。\n\n依据：RFC 6979 §2.4, DSA/ECDSA signature-generation equations and nonce requirements\nhttps://www.rfc-editor.org/rfc/rfc6979.html#section-2.4",
      "usage": "按第一条和第二条数据分别填写 `s1`、`z1`、`s2`、`z2` 独立框，可导入 UTF-8 文本文件。曲线/自定义阶、公共 r、公钥 Qx/Qy保留在参数区。整数可用十进制或 `0x` 前缀十六进制；消息摘要框不是任意原消息。旧同名参数调用继续有效，命名字段与不一致旧值同时出现会报错。",
      "tips": [
        "共享 r 是重用 nonce 的线索，但不能单凭共享 r 宣称已经确认同一 nonce。",
        "实现枚举 s 的正负组合；给定公钥可帮助筛选，未给时保留候选歧义。",
        "恢复结果是本地分析输出，不认证未知来源的签名。",
        "自定义阶只参与数论恢复；要验证恢复值对应的公钥，自定义模式另需显式曲线 p/a/Gx/Gy。内置 secp256k1/P-256 可直接校验。"
      ],
      "aka": [
        "ECDSA nonce reuse",
        "ECDSA 重用 k",
        "ECDSA 私钥恢复",
        "ECDSA repeated nonce",
        "ECDSA same nonce",
        "ECDSA signature pair",
        "ECDSA response pair",
        "ECDSA nonce recovery",
        "ECDSA key recovery",
        "ECDSA reused randomness",
        "ECDSA 签名对",
        "ECDSA nonce 重用攻击"
      ],
      "examples": [
        {
          "in": "",
          "param": "{\"curve\":\"custom\",\"n\":\"101\",\"r\":\"7\"}",
          "out": "=== ECDSA nonce(k) 重用攻击 ===\n前提：两条签名使用同一私钥 d 与同一随机数 k（表现为 r1 == r2）\n公式：k = (z1-z2)·(s1-s2)⁻¹ mod n,  d = (s1·k - z1)·r⁻¹ mod n\n\n曲线 = custom\nn  = 101\nr  = 7\nz1 = 13, s1 = 62\nz2 = 23, s2 = 17\n\nk = (z1-z2)·(s1-s2)⁻¹ mod n = 11\nd = (s1·k - z1)·r⁻¹ mod n = 9\nd (hex) = 0x9\n\n提示：ECDSA 的 s 有低-s 规范化歧义。若上面的 d 验证不通过公钥，请尝试以下符号候选，\n      或填入公钥 Qx/Qy（secp256k1/P-256 内置曲线参数）让本工具自动挑选正确组合：\n  (+s1,+s2): d = 9\n  (+s1,-s2): d = 73\n  (-s1,+s2): d = 73\n  (-s1,-s2): d = 9",
          "desc": "独立操作数字段可直接运行",
          "run": {
            "direction": "run",
            "input": "",
            "fields": {
              "s1": "62",
              "z1": "13",
              "s2": "17",
              "z2": "23"
            },
            "params": {
              "curve": "custom",
              "n": "101",
              "r": "7"
            }
          }
        }
      ]
    },
    "en": {
      "what": "ECDSA nonce-reuse analysis recovers candidate key and nonce scalars from two responses made with the same key and nonce.",
      "principle": "$k \\equiv (z_1-z_2)(s_1-s_2)^{-1} \\pmod{n}$. Then $d \\equiv (s_1 k-z_1)r^{-1} \\pmod{n}$. A noninvertible difference prevents this formula from being used.\n\nSource: RFC 6979 §2.4, DSA/ECDSA signature-generation equations and nonce requirements\nhttps://www.rfc-editor.org/rfc/rfc6979.html#section-2.4",
      "usage": "Enter `s1`, `z1`, `s2`, `z2` in their independent fields, grouped by first and second record. Each accepts a UTF-8 text file. Configuration retains curve/custom order, common r and optional public key Qx/Qy. Integers accept decimal or a `0x` prefix; a message-hash operand is not arbitrary message text. Old parameter calls remain valid. A field and conflicting legacy parameter are rejected.",
      "tips": [
        "Shared r is a clue, not by itself proof of identical nonces.",
        "The implementation tries positive and negative s combinations; a supplied public key can filter candidates.",
        "Recovery is local analysis and does not authenticate signatures from an unknown source.",
        "A custom order supports scalar recovery only. Public-key validation for custom mode additionally needs p/a/Gx/Gy; built-in secp256k1/P-256 provide those parameters."
      ],
      "aka": [
        "ECDSA nonce reuse",
        "ECDSA repeated nonce",
        "ECDSA same nonce attack",
        "ECDSA private key recovery",
        "ECDSA signature pair",
        "ECDSA response pair",
        "ECDSA nonce recovery",
        "ECDSA key recovery",
        "ECDSA reused randomness",
        "ECDSA scalar recovery",
        "ECDSA modular analysis",
        "ECDSA 重用 k"
      ],
      "examples": [
        {
          "in": "",
          "param": "{\"curve\":\"custom\",\"n\":\"101\",\"r\":\"7\"}",
          "out": "=== ECDSA nonce(k) 重用攻击 ===\n前提：两条签名使用同一私钥 d 与同一随机数 k（表现为 r1 == r2）\n公式：k = (z1-z2)·(s1-s2)⁻¹ mod n,  d = (s1·k - z1)·r⁻¹ mod n\n\n曲线 = custom\nn  = 101\nr  = 7\nz1 = 13, s1 = 62\nz2 = 23, s2 = 17\n\nk = (z1-z2)·(s1-s2)⁻¹ mod n = 11\nd = (s1·k - z1)·r⁻¹ mod n = 9\nd (hex) = 0x9\n\n提示：ECDSA 的 s 有低-s 规范化歧义。若上面的 d 验证不通过公钥，请尝试以下符号候选，\n      或填入公钥 Qx/Qy（secp256k1/P-256 内置曲线参数）让本工具自动挑选正确组合：\n  (+s1,+s2): d = 9\n  (+s1,-s2): d = 73\n  (-s1,+s2): d = 73\n  (-s1,-s2): d = 9",
          "desc": "Run the independent operand fields",
          "run": {
            "direction": "run",
            "input": "",
            "fields": {
              "s1": "62",
              "z1": "13",
              "s2": "17",
              "z2": "23"
            },
            "params": {
              "curve": "custom",
              "n": "101",
              "r": "7"
            }
          }
        }
      ]
    }
  },
  "dsaReuseK": {
    "zh": {
      "what": "DSA nonce 重用分析：对同一密钥、同一 nonce 产生的两条响应做模运算，恢复候选私钥与 nonce。",
      "principle": "$k \\equiv (z_1-z_2)(s_1-s_2)^{-1} \\pmod{q}$。随后 $x \\equiv (s_1 k-z_1)r^{-1} \\pmod{q}$。若差值不可逆，不能使用这条恢复公式。\n\n依据：RFC 6979 §2.4 and Handbook of Applied Cryptography §11.5.1, DSA equations\nhttps://www.rfc-editor.org/rfc/rfc6979.html#section-2.4",
      "usage": "按第一条和第二条数据分别填写 `s1`、`z1`、`s2`、`z2` 独立框，可导入 UTF-8 文本文件。q、公共 r、hashMode 和可选 p/g/y保留在参数区。`hashMode=int` 表示哈希整数，`sha1` 表示原消息文本（包括空串与换行）；不要把两种含义混用。旧同名参数调用继续有效，命名字段与不一致旧值同时出现会报错。",
      "tips": [
        "共享 r 是重用 nonce 的线索，但不能单凭共享 r 宣称已经确认同一 nonce。",
        "演示小参数只用于理解和复验，不提供生产安全参数保证。",
        "恢复结果是本地分析输出，不认证未知来源的签名。"
      ],
      "aka": [
        "DSA nonce reuse",
        "DSA 重用 k",
        "DSA 私钥恢复",
        "DSA repeated nonce",
        "DSA same nonce",
        "DSA signature pair",
        "DSA response pair",
        "DSA nonce recovery",
        "DSA key recovery",
        "DSA reused randomness",
        "DSA 签名对",
        "DSA nonce 重用攻击"
      ],
      "examples": [
        {
          "in": "",
          "param": "{\"hashMode\":\"int\",\"q\":\"47\",\"r\":\"19\",\"p\":\"283\",\"g\":\"60\",\"y\":\"158\"}",
          "out": "=== DSA 重用 k 攻击（nonce reuse）===\n前提：两条签名使用同一随机数 k（表现为 r1 == r2）\n\nq  = 47\nr  = 19\nz1 = 123, s1 = 1\nz2 = 222, s2 = 17\n\nk = (z1 - z2)·(s1 - s2)⁻¹ mod q = 15\nx = (s1·k - z1)·r⁻¹ mod q = 24\n\n✓ 恢复出 nonce k = 15\n✓ 恢复出私钥 x = 24\n\n校验: g^x mod p = 158  (应 = 公钥 y = 158)  ✓",
          "desc": "独立操作数字段可直接运行",
          "run": {
            "direction": "run",
            "input": "",
            "fields": {
              "s1": "1",
              "z1": "123",
              "s2": "17",
              "z2": "222"
            },
            "params": {
              "hashMode": "int",
              "q": "47",
              "r": "19",
              "p": "283",
              "g": "60",
              "y": "158"
            }
          }
        }
      ]
    },
    "en": {
      "what": "DSA nonce-reuse analysis recovers candidate key and nonce scalars from two responses made with the same key and nonce.",
      "principle": "$k \\equiv (z_1-z_2)(s_1-s_2)^{-1} \\pmod{q}$. Then $x \\equiv (s_1 k-z_1)r^{-1} \\pmod{q}$. A noninvertible difference prevents this formula from being used.\n\nSource: RFC 6979 §2.4 and Handbook of Applied Cryptography §11.5.1, DSA equations\nhttps://www.rfc-editor.org/rfc/rfc6979.html#section-2.4",
      "usage": "Enter `s1`, `z1`, `s2`, `z2` in their independent fields, grouped by first and second record. Each accepts a UTF-8 text file. Configuration retains q, common r, hashMode and optional p/g/y. `hashMode=int` reads hash integers; `sha1` hashes the actual message text, including empty text and newlines. Old parameter calls remain valid. A field and conflicting legacy parameter are rejected.",
      "tips": [
        "Shared r is a clue, not by itself proof of identical nonces.",
        "Small demonstration parameters support reproducibility, not production security.",
        "Recovery is local analysis and does not authenticate signatures from an unknown source."
      ],
      "aka": [
        "DSA nonce reuse",
        "DSA repeated nonce",
        "DSA same nonce attack",
        "DSA private key recovery",
        "DSA signature pair",
        "DSA response pair",
        "DSA nonce recovery",
        "DSA key recovery",
        "DSA reused randomness",
        "DSA scalar recovery",
        "DSA modular analysis",
        "DSA 重用 k"
      ],
      "examples": [
        {
          "in": "",
          "param": "{\"hashMode\":\"int\",\"q\":\"47\",\"r\":\"19\",\"p\":\"283\",\"g\":\"60\",\"y\":\"158\"}",
          "out": "=== DSA 重用 k 攻击（nonce reuse）===\n前提：两条签名使用同一随机数 k（表现为 r1 == r2）\n\nq  = 47\nr  = 19\nz1 = 123, s1 = 1\nz2 = 222, s2 = 17\n\nk = (z1 - z2)·(s1 - s2)⁻¹ mod q = 15\nx = (s1·k - z1)·r⁻¹ mod q = 24\n\n✓ 恢复出 nonce k = 15\n✓ 恢复出私钥 x = 24\n\n校验: g^x mod p = 158  (应 = 公钥 y = 158)  ✓",
          "desc": "Run the independent operand fields",
          "run": {
            "direction": "run",
            "input": "",
            "fields": {
              "s1": "1",
              "z1": "123",
              "s2": "17",
              "z2": "222"
            },
            "params": {
              "hashMode": "int",
              "q": "47",
              "r": "19",
              "p": "283",
              "g": "60",
              "y": "158"
            }
          }
        }
      ]
    }
  },
  "schnorrReuseK": {
    "zh": {
      "what": "Schnorr nonce 重用分析：对同一密钥、同一 nonce 产生的两条响应做模运算，恢复候选私钥与 nonce。",
      "principle": "$d \\equiv (s_1-s_2)(e_1-e_2)^{-1} \\pmod{n}$。随后 $k \\equiv s_1-e_1d \\pmod{n}$。这是当前实现的加号响应约定。\n\n依据：Handbook of Applied Cryptography §11.5.3, Algorithm 11.78, positive-response Schnorr convention\nhttps://cacr.uwaterloo.ca/hac/about/chap11.pdf",
      "usage": "按第一条和第二条数据分别填写 `e1`、`s1`、`e2`、`s2` 独立框，可导入 UTF-8 文本文件。内置 secp256k1 阶保留在参数区。整数可用十进制或 `0x` 前缀十六进制；消息摘要框不是任意原消息。旧同名参数调用继续有效，命名字段与不一致旧值同时出现会报错。",
      "tips": [
        "只有共享同一个 nonce 的两条响应才可用；本入口不实施 BIP340 签名格式转换。",
        "演示小参数只用于理解和复验，不提供生产安全参数保证。",
        "恢复结果是本地分析输出，不认证未知来源的签名。"
      ],
      "aka": [
        "Schnorr nonce reuse",
        "Schnorr 重用 k",
        "Schnorr 私钥恢复",
        "Schnorr repeated nonce",
        "Schnorr same nonce",
        "Schnorr signature pair",
        "Schnorr response pair",
        "Schnorr nonce recovery",
        "Schnorr key recovery",
        "Schnorr reused randomness",
        "Schnorr 签名对",
        "Schnorr nonce 重用攻击"
      ],
      "examples": [
        {
          "in": "",
          "param": "{}",
          "out": "=== Schnorr nonce 重用攻击 ===\n公式：d = (s1 − s2)·(e1 − e2)⁻¹ mod n,  k = (s1 − e1·d) mod n\n\n恢复私钥 d = 0000000000000000000000000000000000000000000000000000000000000005\n恢复 nonce k = 0000000000000000000000000000000000000000000000000000000000000007",
          "desc": "独立操作数字段可直接运行",
          "run": {
            "direction": "run",
            "input": "",
            "fields": {
              "e1": "3",
              "s1": "22",
              "e2": "11",
              "s2": "62"
            },
            "params": {}
          }
        }
      ]
    },
    "en": {
      "what": "Schnorr nonce-reuse analysis recovers candidate key and nonce scalars from two responses made with the same key and nonce.",
      "principle": "$d \\equiv (s_1-s_2)(e_1-e_2)^{-1} \\pmod{n}$. Then $k \\equiv s_1-e_1d \\pmod{n}$, using the positive-response convention implemented here.\n\nSource: Handbook of Applied Cryptography §11.5.3, Algorithm 11.78, positive-response Schnorr convention\nhttps://cacr.uwaterloo.ca/hac/about/chap11.pdf",
      "usage": "Enter `e1`, `s1`, `e2`, `s2` in their independent fields, grouped by first and second record. Each accepts a UTF-8 text file. Configuration retains the built-in secp256k1 order. Integers accept decimal or a `0x` prefix; a message-hash operand is not arbitrary message text. Old parameter calls remain valid. A field and conflicting legacy parameter are rejected.",
      "tips": [
        "The responses must reuse the same nonce; this operation does not convert BIP340 signature formats.",
        "Small demonstration parameters support reproducibility, not production security.",
        "Recovery is local analysis and does not authenticate signatures from an unknown source."
      ],
      "aka": [
        "Schnorr nonce reuse",
        "Schnorr repeated nonce",
        "Schnorr same nonce attack",
        "Schnorr private key recovery",
        "Schnorr signature pair",
        "Schnorr response pair",
        "Schnorr nonce recovery",
        "Schnorr key recovery",
        "Schnorr reused randomness",
        "Schnorr scalar recovery",
        "Schnorr modular analysis",
        "Schnorr 重用 k"
      ],
      "examples": [
        {
          "in": "",
          "param": "{}",
          "out": "=== Schnorr nonce 重用攻击 ===\n公式：d = (s1 − s2)·(e1 − e2)⁻¹ mod n,  k = (s1 − e1·d) mod n\n\n恢复私钥 d = 0000000000000000000000000000000000000000000000000000000000000005\n恢复 nonce k = 0000000000000000000000000000000000000000000000000000000000000007",
          "desc": "Run the independent operand fields",
          "run": {
            "direction": "run",
            "input": "",
            "fields": {
              "e1": "3",
              "s1": "22",
              "e2": "11",
              "s2": "62"
            },
            "params": {}
          }
        }
      ]
    }
  }
};
