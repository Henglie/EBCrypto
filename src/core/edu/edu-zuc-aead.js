export default {
  zucGxm: {
    what: 'ZUC-GXM 是 GM/T 0001.4-2024 第6章规定的鉴别式加密机制。基于 ZUC-128 密钥流与 GHASH，同时保护机密性、完整性和数据源；不是无认证的原始 ZUC 流加密。',
    principle: '用独立的 128 位密钥 `K` 与 GHASH 密钥 `H`，为每条消息提供不重复的 128 位 `IV`。先保留 $32\\lceil\\tau/32\\rceil$ 位密钥流作为 tag 掩码，再用其后密钥流加密明文。对 AAD、密文及其各自的64位位长进行 GHASH，取前 $\\tau$ 位与掩码异或得到 tag。解密先验 tag，失败不返回明文。有限域多项式为 $x^{128}+x^7+x^2+x+1$。',
    usage: '主输入接受文本或文件/字节视图。`key`、`h`、`iv` 必填16字节 hex；`aad` 是可空 hex。`tagBits` 单位为位，默认128，范围1..128，建议至少64。`dataBits`/`aadBits` 留空使用全部字节，填写时须与存储字节数一致；MSB-first，最后字节无效低位必须为0。输出 `ct‖tag`，两部分的末字节分别右补0；解密沿用相同位数，可在 `tag` 单独填hex。密钥不自动缓存，不自动生成/派生/复用密钥。',
    examples: [{ in: '', param: 'key=32070e0f39b7b692b4673edc3184a48e; h=27bede74018082da87d4e5b69f18bf66; iv=2923be84e16cd6ae529049f1f1bbe9eb; tagBits=128', out: '5d8a045ac89a681a4bc910380bbadccf', desc: '标准附录 C.2.2：空明文、空 AAD，输出仅含128位tag' }],
    tips: ['依据 GM/T 0001.4-2024 §§5–6、附录C；底层 ZUC-128 依据 GB/T 33133.1-2016。', '同一密钥下 IV 不能重复；H与K必须独立。低于64位tag不宜用于需要高强度鉴别的场景。', 'GXM 不提供 IV 误用抵抗。全部计算本地完成；算法向量通过不等于模块认证或侧信道安全证明。'],
    aka: ['ZUC-GXM', '祖冲之GXM', 'Galois XOR Mode', 'ZUC鉴别式加密', 'ZUC认证加密', 'GM/T 0001.4 GXM', '国密序列认证', 'ZUC GHASH', 'GXM nonce-based AEAD', '祖冲之完整性加密', 'ZUC ciphertext tag', 'GXM附属数据'],
  },
  zucMur: {
    what: 'ZUC-MUR 是 GM/T 0001.4-2024 第7章规定的可抵抗初始向量误用的鉴别式加密机制。它使用独立H/K1/K2，适用于无法保证IV唯一的并发或确定性加密；不是只对密钥流换名称。',
    principle: '先对 AAD、明文及位长做 GHASH 得到 $Y$。计算 $\\mathrm{Tag}=\\mathrm{ZUC}_\\tau(Y\\oplus \\mathrm{IV},K_2)$；将tag右补0至128位，与IV异或后用K1生成明文长度的密钥流，再与明文异或。解密内部暂存明文，重新计算tag并比较，只有成功才返回。GHASH域为 $\\mathrm{GF}(2^{128})$，多项式 $x^{128}+x^7+x^2+x+1$。',
    usage: '`key` 为K1、`key2` 为K2，连同 `h` 和 `iv` 均为必填16字节hex；H/K1/K2必须独立。主输入用文本或原字节，AAD为可空hex。`tagBits` 默认128位、可选1..128位、建议至少64；`dataBits`/`aadBits` 为空时全部位有效，非整字节输入为MSB-first且末尾低位补0。输出 `ct‖tag`，解密可用独立hex `tag`。密钥只在运行内存使用，不自动缓存或从一个参数复制到其他密钥。',
    examples: [{ in: '', param: 'key=32070e0f39b7b692b4673edc3184a48e; key2=27636f4414510d62cc15cfe194ec4f6d; h=27bede74018082da87d4e5b69f18bf66; iv=2923be84e16cd6ae529049f1f1bbe9eb; tagBits=128', out: 'c0016e0772c9983d0fd9fd8c1b012845', desc: '标准附录 C.3.2：空明文、空AAD，仅输出tag' }],
    tips: ['依据 GM/T 0001.4-2024 §§5、7、附录C；底层 ZUC-128 依据 GB/T 33133.1-2016。', '允许IV重复不等于允许复用同一个值充当H/K1/K2。相同参数和明文会产生相同密文，确定性会暴露相等关系。', '认证失败不返回明文；JavaScript尽力清理暂存缓冲不构成可靠内存置零或恒定时间证明。ZUC-256/EEA/EIA是另外的能力。'],
    aka: ['ZUC-MUR', '祖冲之MUR', 'ZUC misuse resistance', 'ZUC误用抵抗', 'GM/T 0001.4 MUR', 'ZUC IV复用加密', 'misuse-resistant AEAD', '祖冲之确定性加密', 'ZUC双工作密钥', 'MUR附属数据', 'ZUC合成向量', 'ZUC MUR鉴别码'],
  },
};
