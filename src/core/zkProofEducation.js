// Proof descriptions accompany the implementation and describe its exact profiles.
const schnorr = {
  zh: {
    what:'**Schnorr知识证明**用于证明知道公开点 $A=aG$ 对应的秘密标量a，证明载荷不包含a。这里实现RFC 8235 §3的非交互构造，采用明确的P-256/SHA-256序列化配置，不是Schnorr签名入口。',
    principle:'生成随机非零nonce v，计算 $V=vG$，再由公开转录得到 $c=H(G,V,A,UserID,OtherInfo)$，响应 $r=(v-ac)\\bmod n$。验证检查 $V=rG+cA$。本配置把三个SEC 1压缩点、UTF-8 UserID和OtherInfo分别加4字节大端长度，再串联哈希；RFC本身没有规定唯一传输格式。',
    usage:'生成：主输入UserID，秘密见证a为32字节**大端hex**。nonce留空时从统一随机源产生；手填nonce只用于公开测试复算。下载的statement和proof分别放到验证器的两个输入框；必须核对statement是你原本期望验证的公钥、用户和上下文。\n\n```text\nUserID: Alice\nwitness: 0000000000000000000000000000000000000000000000000000000000000001\nOtherInfo: session-1\n```',
    formulas:[{tex:'A=aG,\\quad V=vG,\\quad r=(v-ac)\\bmod n',caption:'公开statement和proof不包含见证或nonce。'},{tex:'V\\stackrel{?}{=}rG+cA',caption:'上下文改变后挑战也改变。'}],
    examples:[{in:'Alice',param:'a=1；nonce留空',out:'公开陈述JSON和证明JSON（随机证明每次不同）'}],
    tips:['同一nonce跨不同挑战复用会泄露见证；不能把固定nonce用于真实秘密。','RFC 8235是Informational文档，本LP32配置不声称与任意其他实现的字节格式互通。','离散对数秘密不抗量子；这不等同于直接证明任意假statement可被验证器接受。Fiat–Shamir/QROM性质需按具体安全模型讨论。','格式错误抛错，格式合法但不成立返回valid:false。参考RFC 8235 §§3–4及其已核准图示勘误。'],
    aka:['Schnorr零知识证明','Schnorr知识证明','离散对数知识证明','秘密标量知识证明','非交互知识证明','Schnorr NIZK','Schnorr proof','proof of knowledge','Fiat Shamir','RFC 8235','P-256知识证明','Schnorr证明验证']
  },
  en: {
    what:'A **Schnorr proof of knowledge** demonstrates knowledge of the scalar a behind $A=aG$ without including a in the proof. This implements RFC 8235 §3 with an explicit P-256/SHA-256 serialization profile, separate from Schnorr signatures.',
    principle:'Choose a fresh nonzero nonce v and compute $V=vG$, $c=H(G,V,A,UserID,OtherInfo)$ and $r=(v-ac)\\bmod n$. Verify $V=rG+cA$. This LP32 profile prefixes each compressed SEC 1 point and UTF-8 identifier/context with a four-byte big-endian length. The RFC does not mandate one interoperable wire format.',
    usage:'Enter UserID as input and a as a secret 32-byte **big-endian hex** parameter. Blank nonce uses the shared random source; supplied nonces are for public test reproduction. Import the statement and proof into the verifier’s separate fields. Check that the statement is the public key, identity and context you intended to verify.\n\n```text\nUserID: Alice\nwitness: 0000000000000000000000000000000000000000000000000000000000000001\nOtherInfo: session-1\n```',
    formulas:[{tex:'A=aG,\\quad V=vG,\\quad r=(v-ac)\\bmod n',caption:'Neither witness nor nonce is exported.'},{tex:'V\\stackrel{?}{=}rG+cA',caption:'The challenge binds the public context.'}],
    examples:[{in:'Alice',param:'a=1; random nonce',out:'Public statement JSON and proof JSON; randomized proofs differ.'}],
    tips:['Nonce reuse across challenges leaks the witness. Fixed nonces are for public fixtures only.','RFC 8235 is Informational. LP32 is an explicit application profile, not universal wire compatibility.','Discrete-log secrecy is not post-quantum. That alone does not establish acceptance of false statements; Fiat–Shamir and extraction properties require their own model.','Malformed input throws; a well-formed invalid proof returns valid:false. Sources: RFC 8235 §§3–4 and verified diagram errata.'],
    aka:['Schnorr proof','Schnorr NIZK','Schnorr knowledge proof','Discrete logarithm proof','Proof of knowledge','Noninteractive proof','Fiat Shamir transform','RFC 8235','P-256 proof','Schnorr proof generation','Schnorr proof verification','Public key knowledge']
  }
};
const dleq = {
  zh:{
    what:'**DLEQ等离散对数证明**说明同一个秘密 $k$ 满足 $B=kG$ 和全部 $D_i=kC_i$。这里实现 RFC 9497 §§2.2, 4.1–4.5 的全部 5 套官方密码套件（`ristretto255-SHA512`、`decaf448-SHAKE256`、`P256-SHA256`、`P384-SHA384`、`P521-SHA512`）VOPRF 批量证明，默认 `ristretto255-SHA512` 保持 64 字节证明完全向后兼容。它是 VOPRF 使用的证明原语，不是完整 OPRF 客户端或服务器。',
    principle:'先按规范从B、每个C/D及上下文派生权重，组合 $M=\\sum d_iC_i$、$Z=\\sum d_iD_i$。nonce r产生 $T_2=rG$、$T_3=rM$，挑战c绑定完整转录，响应 $s=(r-ck)\\bmod n$。验证重建 $T_2=sG+cB$、$T_3=sM+cZ$ 并重新算挑战。',
    usage:'选择 RFC 9497 密码套件 `suite`，每行输入一个规范公开点 $C$（1–64 行，拒绝单位元）：\n\n- `ristretto255-SHA512`：32B 点 / 32B **小端**标量 / 64B 证明\n- `decaf448-SHAKE256`：56B 点 / 56B **小端**标量 / 112B 证明\n- `P256-SHA256`：33B 压缩 SEC 1 点 / 32B **大端**标量 / 64B 证明\n- `P384-SHA384`：49B 压缩 SEC 1 点 / 48B **大端**标量 / 96B 证明\n- `P521-SHA512`：67B 压缩 SEC 1 点 / 66B **大端**标量 / 132B 证明\n\n结果 `statement` 列出 `profile`/`B`/`C`/`D`，`proof` 为定长 $2 N_s$ 字节 hex；验证器按 `statement.profile` 自动匹配套件，无需私钥 $k$。\n\n```text\ne2f2ae0a6abc4e71a884a961c500515f58e30b6aa582dd8db6a65945e08d2d76\n```',
    formulas:[{tex:'B=kG,\\quad D_i=kC_i',caption:'待证明的公开关系。'},{tex:'s=(r-ck)\\bmod n',caption:'随机r须非零。'}],
    examples:[{in:'一行规范ristretto基点hex',param:'suite=ristretto255-SHA512；k=01后接31字节00；nonce留空',out:'公开statement与64字节proof，可独立验证'}],
    tips:['RFC 9497 已核准勘误 EID 8392 要求 RandomScalar 严格非零；EID 8720 将附录 A 的 EvaluationElement 更正为 EvaluatedElement。','ristretto255/decaf448 使用小端标量，P-256/P-384/P-521 使用大端标量与压缩 SEC 1 点，不可混用。','证明验证通过只说明所给公开关系成立；B的身份、业务授权与期望输入由应用绑定。','本接口不支持 POPRF 上下文，不把透明设置自动称作后量子安全。5 套套件均已逐字节通过 RFC 9497 附录 A.1.2–A.5.2 全部 15 组官方测试向量。'],
    aka:['DLEQ证明','等离散对数证明','批量DLEQ','Chaum Pedersen','Chaum-Pedersen证明','RFC 9497','ristretto255证明','decaf448证明','P-256 DLEQ','P-384 DLEQ','P-521 DLEQ','VOPRF证明','离散对数相等','DLEQ验证','零知识批量证明','等离散对数验证']
  },
  en:{
    what:'A **DLEQ proof** establishes one secret $k$ satisfying $B=kG$ and every $D_i=kC_i$. This implements RFC 9497 §§2.2, 4.1–4.5 batched VOPRF DLEQ across all five official ciphersuites (`ristretto255-SHA512`, `decaf448-SHAKE256`, `P256-SHA256`, `P384-SHA384`, `P521-SHA512`), keeping `ristretto255-SHA512` (64-byte proof) as the backwards-compatible default.',
    principle:'Derive transcript-bound weights and combine $M=\\sum d_iC_i$ and $Z=\\sum d_iD_i$. A fresh r creates $T_2=rG$ and $T_3=rM$. Hash the transcript to c and return $s=(r-ck)\\bmod n$. Verification reconstructs $T_2=sG+cB$ and $T_3=sM+cZ$ and checks the challenge.',
    usage:'Select an RFC 9497 ciphersuite and enter 1–64 canonical public points $C$ (one per line; identity rejected):\n\n- `ristretto255-SHA512`: 32B point / 32B **little-endian** scalar / 64B proof\n- `decaf448-SHAKE256`: 56B point / 56B **little-endian** scalar / 112B proof\n- `P256-SHA256`: 33B compressed SEC 1 point / 32B **big-endian** scalar / 64B proof\n- `P384-SHA384`: 49B compressed SEC 1 point / 48B **big-endian** scalar / 96B proof\n- `P521-SHA512`: 67B compressed SEC 1 point / 66B **big-endian** scalar / 132B proof\n\nVerification automatically resolves the suite from `statement.profile`, without secret $k$.\n\n```text\ne2f2ae0a6abc4e71a884a961c500515f58e30b6aa582dd8db6a65945e08d2d76\n```',
    formulas:[{tex:'B=kG,\\quad D_i=kC_i',caption:'Public equal-discrete-log relation.'},{tex:'s=(r-ck)\\bmod n',caption:'The nonce r must be nonzero.'}],
    examples:[{in:'Canonical ristretto base-point hex',param:'suite=ristretto255-SHA512; k=01 followed by 31 zero bytes; random nonce',out:'Public statement and independently verifiable 64-byte proof'}],
    tips:['Verified RFC 9497 erratum EID 8392 requires nonzero RandomScalar; EID 8720 corrects EvaluationElement to EvaluatedElement in Appendix A.','ristretto255 and decaf448 use little-endian scalars; P-256, P-384, and P-521 use big-endian scalars and compressed SEC 1 points.','Acceptance establishes the supplied public relation; applications must bind B to the intended identity and authorization.','POPRF context is not exposed here. Transparent setup is not itself a post-quantum claim. All 15 official VOPRF vectors across Appendix A.1.2–A.5.2 pass byte-for-byte.'],
    aka:['DLEQ','DLEQ proof','Batched DLEQ','Discrete logarithm equality','Chaum Pedersen proof','RFC 9497','Ristretto255 DLEQ','Decaf448 DLEQ','P-256 DLEQ','P-384 DLEQ','P-521 DLEQ','VOPRF proof','Equal discrete logs','DLEQ verification','Batch knowledge proof','DLEQ proof generation']
  }
};
export const ZK_EDU_ZH={schnorrProof:schnorr.zh,schnorrProofVerify:schnorr.zh,dleqProof:dleq.zh,dleqProofVerify:dleq.zh};
export const ZK_EDU_EN={schnorrProof:schnorr.en,schnorrProofVerify:schnorr.en,dleqProof:dleq.en,dleqProofVerify:dleq.en};
