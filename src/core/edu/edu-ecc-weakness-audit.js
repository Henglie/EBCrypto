export default {
  eccWeaknessAudit: {
    what: "面向 SM2 与 NIST/SECG 椭圆曲线的统一弱点审计与私钥/明文恢复工作台，支持公钥自动提取、攻击向量实时推荐与 8 类密码学攻击自动诊断。",
    principle: "ECDSA 与 SM2 签名虽然都基于椭圆曲线群（支持 sm2p256v1、P-224、P-256、P-384、P-521、secp256k1），但签名方程与密文容器结构截然不同。本工具统一提取公钥点（支持 02/03 压缩、04 非压缩、裸 x||y、Base64、SPKI PEM 与 X.509 PEM/DER 证书）后，按已填入参数实时评估向量就绪度，并对每一条恢复出的私钥 d、协同份额 d2、签名随机数 k 或加密明文执行椭圆曲线基点乘或 SM3 C3 认证复核。\n\n签名侧覆盖：ECDSA 与 SM2 的 nonce 复用（含低-s 规范化符号翻转自动试探与 SM2 r1-e1 ≡ r2-e2 判别）、SM2 省略 r 的 eess_d 直接求解、仿射关联 nonce k2 = a·k1 + b（linear_k_d）、已知 k 反解 d（rsk_d）、已知 d 反解 k（rsd_k），以及 SM2 两方协同签名的 k3=k2 泄露与 rsd1_d2 份额拆分。加密侧覆盖 ASN.1 DER / raw SM2 密文结构诊断及带步数预算与 AbortSignal 的有界弱随机数 k 增量搜索。",
    usage: "将参数直接填入右侧对应参数框，或把 JSON 参数对象 / PEM 公钥 / X.509 证书 / SM2 密文直接粘入主输入框。curve 选 auto 时将从公钥 OID、点长度及密文特征自动推断曲线；mode 选 recommend 仅输出向量优先级推荐而不执行搜索，选 auto 则按顺序诊断全部适用向量（同一秘密已在前序向量验证恢复后自动标 skipped_recovered）。sm2_weak_k_brute 支持设置起点 startK 与搜索步数上限 maxKRange（默认 100000），可防止无界耗时。",
    examples: [
      {
        in: "",
        param: "mode=rrss_d; curve=p256; P-256 低-s 规范化复用 k 签名对（含压缩公钥交叉验证）",
        out: "519b423d715f8b581f4fa8ee59f4771a5b44c8130b4e3eacca54a56dba72b229",
        desc: "ECDSA P-256 nonce 复用（sig2 已做 low-s 规范化），恢复并验证 [d]G == P",
        run: {
          dir: "run",
          params: {
            mode: "rrss_d",
            curve: "p256",
            pubkey: "024457211338ab21c1139c5002f9c95fe4fd46fce4de16986fb8ae4f968cd4d505",
            r1: "8a386d5860becf4c322ac14b515d14e43a762954c31c789711f2b38d3100eeed",
            s1: "99522e0c63b1b634f1702f923c620bcd4035c56e4b50eca32fd50d583af09b75",
            z1: "a59a87d8123c28864a05aa614f332b01995c4bf20e391f3ee529df9cba1d0c5c",
            r2: "8a386d5860becf4c322ac14b515d14e43a762954c31c789711f2b38d3100eeed",
            s2: "74a446e22947126268e3712d1d19992b10803897984e0a94e132f68077cbe773",
            z2: "eb1d35f10a9e5b58c0d16e071b39d70658e42f16a7b922697da372fab2d3b69c",
          },
          match: "contains",
        },
      },
      {
        in: "",
        param: "mode=eess_d; curve=sm2p256v1; 省略 r1/r2 仅凭 (e1,s1,e2,s2) 恢复 SM2 私钥",
        out: "3945208f7b213123acf663123f7f13a9f14d1f4d5b7c2b3a19b2b4e5e6f70819",
        desc: "SM2 缺省 r 的固定随机数攻击（r1 - r2 ≡ e1 - e2 消去 r），经压缩公钥核验通过",
        run: {
          dir: "run",
          params: {
            mode: "eess_d",
            curve: "sm2p256v1",
            pubkey: "039097793008970ba03556ffc30ac845b9af5c4df93254bbb3a0fd4bfa1669c664",
            s1: "63ff8327d2d9e4eb456a8794765bbb256ab81905d8c6251b3b8444ef1efe7df2",
            z1: "94416e788bc73f5e0730c6fb979ea4b3b6c9153a08648e8251fc03a108f1f793",
            s2: "6eb79673bc87a5994d3a3c7312c3c1517641e85c872f498c5761fd9297de35df",
            z2: "d981da9210c5f42839d81908b9c7b2a0aff19cb363326645effc8cd2ed5a3e74",
          },
          match: "contains",
        },
      },
      {
        in: "0432c4ae2c1f1981195f9904466a39c9948fe30bbff2660be1715a4589334c74c7bc3736a2f4f6779c59bdcee36b692153d0a9877cc62a474002df32e52139f0a087bb200f264b5435060ccbed5478586d31da50c344cb23746ee8c81369b016617cfc3ff7145f8576562b29fc7461f195ac19",
        param: "mode=sm2_weak_k_brute; curve=sm2p256v1; startK=1; maxKRange=100; 含公钥",
        out: "flag{sm2_weak_k_1}",
        desc: "SM2 弱加密随机数 k 增量搜索（命中 k=1 并自动验算 C3 恢复明文）",
        run: {
          dir: "run",
          params: {
            mode: "sm2_weak_k_brute",
            curve: "sm2p256v1",
            pubkey: "049097793008970ba03556ffc30ac845b9af5c4df93254bbb3a0fd4bfa1669c664360658c569c815fc896c3bd78e530d56ff5cd2df04ea5f701a14cbf685d761ef",
            startK: "1",
            maxKRange: 100,
          },
          match: "contains",
        },
      },
    ],
    formulas: [
      {
        tex: "k \\equiv (z_1 - z_2)(s_1 - s_2)^{-1} \\pmod n,\\quad d \\equiv (s_1 k - z_1) r^{-1} \\pmod n",
        caption: "ECDSA nonce 复用（rrss_d，FIPS 186-5）；规范化场景需同时试探 s_i 与 n - s_i",
      },
      {
        tex: "r_1 - e_1 \\equiv r_2 - e_2 \\pmod n,\\quad d \\equiv (s_2 - s_1)(s_1 - s_2 + r_1 - r_2)^{-1} \\pmod n",
        caption: "SM2 nonce 复用（rrss_d，GB/T 32918.2-2016 §6.1）",
      },
      {
        tex: "d \\equiv (s_2 - s_1)(s_1 - s_2 + e_1 - e_2)^{-1} \\pmod n",
        caption: "SM2 省略 r 固定 k 攻击（eess_d）：利用 r_1 - r_2 ≡ e_1 - e_2 (mod n) 直接消去 r",
      },
      {
        tex: "d_{\\mathrm{ECDSA}} \\equiv (a s_2 z_1 - s_1 z_2 + b s_1 s_2)(s_1 r_2 - a s_2 r_1)^{-1} \\pmod n,\\quad d_{\\mathrm{SM2}} \\equiv (s_2 - a s_1 - b)\\bigl(a(r_1 + s_1) - r_2 - s_2\\bigr)^{-1} \\pmod n",
        caption: "仿射关联随机数 k_2 = a k_1 + b（linear_k_d）统一方程（模 n 乘法逆元）",
      },
      {
        tex: "d_{\\mathrm{ECDSA}} \\equiv (s k - z) r^{-1} \\pmod n,\\quad d_{\\mathrm{SM2}} \\equiv (k - s)(s + r)^{-1} \\pmod n",
        caption: "已知随机数 k 恢复私钥 d（rsk_d）",
      },
      {
        tex: "k_{\\mathrm{ECDSA}} \\equiv (z + r d) s^{-1} \\pmod n,\\quad k_{\\mathrm{SM2}} \\equiv s(1 + d) + r d \\pmod n",
        caption: "已知私钥 d 恢复随机数 k（rsd_k）",
      },
      {
        tex: "s_2 \\equiv d_2^{-1} k_3,\\; s_3 \\equiv d_2^{-1}(r + k_2) \\pmod n,\\; k_3 = k_2 \\implies d_2 \\equiv r (s_3 - s_2)^{-1} \\pmod n,\\quad d \\equiv d_1 d_2 - 1 \\pmod n",
        caption: "SM2 两方协同签名攻击：变体 A（k3 = k2）与变体 B（d_1 与完整私钥反解 d_2）",
      },
      {
        tex: "Q_{k+1} = Q_k + G,\\quad Q_k \\stackrel{?}{=} C_1 \\implies M = C_2 \\oplus \\mathrm{KDF}(x([k]P) \\parallel y([k]P)),\\ C_3 \\stackrel{?}{=} \\mathrm{SM3}(x_2 \\parallel M \\parallel y_2)",
        caption: "SM2 弱加密 k 增量搜索（sm2_weak_k_brute，GB/T 32918.4 / GM/T 0009-2023）",
      },
    ],
    tips: [
      "ECDSA 实际签发库常执行 low-s 规范化（将 s > n/2 替换为 n - s）；若仅代原始 s 值会解出错误结果，工具会自动枚举 ±s1 / ±s2 并以 [k]G.x ≡ r 及公钥点校验锁定唯一正解。",
      "SM2 复用 k 时两次签名的 r 并不相等（r1 - e1 ≡ r2 - e2 (mod n)）；切勿把 ECDSA 的 r1 == r2 判据直接套用于 SM2。",
      "NIST P-224 素域满足 p ≡ 1 (mod 4)，无法使用简便幂模公式 (p+1)/4 开平方；压缩公钥 02/03 解压必须采用 Tonelli–Shanks 通用域开方。",
      "依据标准：GB/T 32918.2/4/5-2016、GM/T 0009-2023、FIPS 186-5、SEC 1 v2、RFC 5280 / RFC 5480。",
    ],
    aka: [
      "ECC 弱点审计",
      "ECC weakness audit",
      "ECDSA nonce reuse",
      "SM2 nonce reuse",
      "ECDSA 随机数复用",
      "affine nonce attack",
      "仿射关联随机数",
      "linear k attack",
      "eess_d",
      "rrss_d",
      "rsk_d",
      "rsd_k",
      "SM2 协同签名攻击",
      "SM2 collaborative signing attack",
      "SM2 weak k brute force",
      "SM2 密文结构诊断",
    ],
  },
};
