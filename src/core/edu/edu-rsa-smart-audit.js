// 科普内容分片：RSA 弱点智能审计与自动攻破（rsaWeaknessAudit）。纯数据，无 import 无副作用。
export default {
  "rsaWeaknessAudit": {
    "what": "RSA 弱点智能审计与自动攻破：把 CTF 题面脚本、Python 赋值/字典/列表、JSON 或 PEM/DER 证书与密钥直接粘贴进来，自动解析参数并按优先级编排 15 类 RSA 弱点检查与可验证攻击，成功即自动解出明文并提取 `flag{...}`。",
    "principle": "算法分三阶段执行：**参数归一化 → 信号推荐 → 有预算的自动攻破与数学验算**。\n\n1. **多格式参数解析**：支持十进制、`0x` 十六进制、裸 hex、Base64、带尾缀 `L`、千分位/下划线及安全幂表达式（如 `2**1024`、`2^512 + 1`），自动识别多组编号变量（`n1/e1/c1`、`n2/e2/c2`）、多段文本与 X.509/PKCS#1/PKCS#8/SPKI/JWK 密钥证书。\n\n2. **多向量攻击编排**：先做位长/奇偶/素性/幂模数审计及已知因子直接解密，再依次尝试多模数 Batch GCD、$dp/dq$ 泄露、共模与广义 $\\gcd(e_1,e_2)>1$ 共模、Håstad 广播、Franklin-Reiter 相关消息多项式 GCD（$\\gcd(x^{e_1}-c_1, (ax+b)^{e_2}-c_2)$）、小 $e$ 开根、素数幂 $n=p^k$ 与小 $\\gcd(e,\\varphi(n))$ 求解（Adleman-Manders-Miller + Hensel 提升 + CRT）、Wiener 连分数（$d < n^{1/4}/3$）、Coppersmith 部分 $p$（已知高位 MSB 或低位 LSB + LLL）及已知前后缀小根攻击，最后在预算内执行 Fermat、Pollard $p-1$ 与确定性 Pollard Rho。\n\n3. **严格验证与安全边界**：每个恢复结果必须通过 $p\\cdot q = n$ 或 $m^e \\equiv c \\pmod n$ 校验；受 `maxMs` 与 `AbortSignal` 预算保护，命中即短路；纯本地确定性计算，无网络外发，无法分解规范生成的 2048+ 位随机强 RSA 模数。",
    "usage": "将题目输出（Python 变量片段、JSON、key:value 或 PEM/DER 证书密钥）直接粘贴到主输入框；`mode` 可选「智能审计并自动攻破」或「仅参数解析与攻击推荐」，`maxMs` 控制最大预算毫秒数，`selectedAttacks` 可用逗号限定要执行的攻击 ID，`outputFormat` 支持人类可读报告或 JSON。",
    "examples": [
      {
        "in": "n = 3233\ne1 = 17\nc1 = 2790\ne2 = 13\nc2 = 1666",
        "param": "mode=audit, maxMs=5000, outputFormat=report",
        "out": "Recovered 2 verified plaintext(s)",
        "desc": "同一模数 n 下互质指数 e1=17, e2=13 加密同一明文 m=65，自动命中 common_modulus 并验算还原",
        "run": {
          "dir": "run",
          "params": {
            "mode": "audit",
            "maxMs": 5000,
            "outputFormat": "report"
          },
          "match": "contains"
        }
      },
      {
        "in": "n = 1000036000099\ne = 3\nc1 = 224755712\nc2 = 225866529\na = 1\nb = 1",
        "param": "mode=audit, selectedAttacks=franklin_reiter",
        "out": "Recovered 2 verified plaintext(s)",
        "desc": "Franklin-Reiter 相关消息攻击：已知 m2 = m1 + 1 且 e=3，多项式 GCD 在 Z_n[x] 直接解出明文",
        "run": {
          "dir": "run",
          "params": {
            "mode": "audit",
            "selectedAttacks": "franklin_reiter",
            "outputFormat": "report"
          },
          "match": "contains"
        }
      }
    ],
    "formulas": [
      {
        "tex": "a e_1 + b e_2 = g = \\gcd(e_1, e_2) \\;\\Rightarrow\\; m^g \\equiv c_1^a c_2^b \\pmod{n}",
        "caption": "共模与广义共模攻击（g=1 时直接还原 m）"
      },
      {
        "tex": "\\gcd\\big(x^{e_1} - c_1,\\; (ax+b)^{e_2} - c_2\\big) \\equiv (x - m_1)\\cdot h(x) \\pmod{n}",
        "caption": "Franklin-Reiter 相关消息多项式 GCD"
      },
      {
        "tex": "n = p^k \\;\\Rightarrow\\; \\varphi(p^k) = p^{k-1}(p-1),\\quad x_{j+1} = \\big(x_j - f(x_j) f'(x_j)^{-1}\\big) \\bmod p^{j+1}",
        "caption": "素数幂模数欧拉函数与 Hensel 提升"
      }
    ],
    "tips": [
      "可直接把整段 Python 打印结果、PEM 公钥与密文 c 混贴在同一输入框里，工具会自动合并同一题目的参数。",
      "若题目泄露了 $p$ 的高位（`pHigh`/`p_high`）或低位（`pLow`/`p_low`），配合 `unknownBits` 可直接触发 Coppersmith 部分因子分解。",
      "遇到 $\\gcd(e, \\varphi(n)) > 1$（例如偶数 $e$ 或故意令 $3 \\mid p-1$）且已给/解出因子时，工具会自动用 Adleman-Manders-Miller 开根合并 CRT。",
      "对于规范生成的 2048 位以上强 RSA 且无结构缺陷的公钥，工具仅给出参数安全告警而不会卡死硬算。"
    ],
    "aka": [
      "RSA智能审计",
      "RSA自动攻破",
      "RSA综合攻击",
      "RSA弱点审计",
      "rsaWeaknessAudit",
      "RSA一把梭",
      "RSA Smart Audit",
      "RSA Auto Attack",
      "Franklin-Reiter",
      "Håstad广播",
      "Batch GCD",
      "Coppersmith部分p",
      "素数幂RSA",
      "RSA CTF solver",
      "RSA parameter audit",
      "不互质e求解"
    ]
  }
};
