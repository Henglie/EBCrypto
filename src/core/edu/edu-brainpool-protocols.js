const keyAliases = ['ECDSA 密钥生成', 'ECDSA key generation', 'EC key pair', 'Brainpool 密钥', 'Brainpool r1', 'Brainpool t1', 'RFC 5639 keys', 'SEC 1 public key', 'PKCS8 EC private key', 'SPKI EC public key', '椭圆曲线公钥', 'Brainpool PEM'];
const signAliases = ['ECDSA 签名', 'ECDSA signature', 'Brainpool 签名', 'Brainpool ECDSA', 'RFC 6979', '确定性 ECDSA', 'deterministic ECDSA', 'DER signature', '椭圆曲线数字签名', 'ECDSA sign', '签名随机数 k', 'SHA-256 ECDSA'];
const verifyAliases = ['ECDSA 验签', 'ECDSA verification', 'Brainpool 验签', 'Brainpool ECDSA verify', 'SEC 1 compressed point', 'DER ECDSA signature', '椭圆曲线签名校验', '公钥验签', 'ECDSA r s', 'ECDSA verify', '签名篡改检测', '数字签名验证'];
const boundary = 'Brainpool 来自 RFC 5639 §§3–4，七种位宽为 160、192、224、256、320、384、512，每种分别有 r1 与 t1。两种模型的参数和生成元不同，不能只按位数互换公钥。低于 256 位的曲线只用于旧制兼容；这里的 JavaScript 大整数实现没有常数时间保证。曲线或算法出现在菜单里不表示完成标准认证。';

export default {
  ecdsaKeyGen: {
    what: '生成 ECDSA 密钥对。支持原有 secp256k1、P-256、P-384、P-521，以及 RFC 5639 的全部 14 条 Brainpool r1/t1 曲线。',
    principle: '统一随机源通过拒绝采样选取私钥 $1\\le d<n$，公钥为 $Q=[d]G$。`02/03 || X` 是 SEC 1 压缩点，`04 || X || Y` 是非压缩点。命名曲线 PEM 把 RFC 5639 登记的 OID 写入 PKCS#8/SPKI，不能用默认 P-256 OID 代替。\n\n'+boundary,
    usage: '选择 `curve`、公钥表示和输出格式。`report` 给出私钥、公钥及下载文件；`PEM` 给出 PKCS#8 私钥和 SPKI 公钥；历史 `DER` 档返回原始私钥 hex，名称不表示实际 ASN.1 DER。`JWK` 仅适用于已有标准 `crv` 映射的四条曲线；Brainpool 显式拒绝该格式，请使用 PEM 或原始表示。',
    examples: [{in:'',param:'curve=brainpoolP256r1, outputFormat=PEM',out:'PUBLIC KEY 与 PRIVATE KEY 两段 PEM；曲线 OID 为 1.3.36.3.3.2.8.1.1.7',desc:'随机生成时字节不固定；核对 OID 和由私钥推导的公钥。',run:{input:'',params:{curve:'brainpoolP256r1',outputFormat:'PEM'}}}],
    tips:['私钥是敏感输出，不应进入自动草稿、历史或报告缓存。显式下载由用户自行保管。','同一整数 d 配上不同曲线得到不同密钥；签名、验签和 ECDH 必须使用相同曲线。','使用统一随机源的默认系统随机档；可复现实验种子不是生产随机性保证。'],
    aka:keyAliases,
  },
  ecdsaSign: {
    what:'对消息生成 ECDSA 签名，原有四条曲线和 14 条 Brainpool 曲线共 18 条。签名动作与加密不同，输出不会隐藏消息。',
    principle:'令 $e$ 为消息哈希按群阶位宽截断后的整数，取 $1\\le k<n$，计算\n\n$$r=x([k]G)\\bmod n,\\qquad s=k^{-1}(e+rd)\\bmod n.$$\n\n`kMode=rfc6979` 按 RFC 6979 §3.2 用私钥和消息摘要确定生成 k；随机档取统一随机源。输出 DER 签名与 `r;s` 数值，算法不自动执行 low-s 改写。\n\n'+boundary,
    usage:'输入消息或原始字节；在 `d` 输入十进制/`0x` 私钥，或匹配曲线的 PEM。选择 `curve`、`hash` 和 `kMode`。消息编码用输入视图，不能重复编码。结果 `.sig` 是 DER `SEQUENCE {r,s}`。',
    examples:[{in:'sample',param:'curve=brainpoolP256r1, d=1, hash=sha256, kMode=rfc6979',out:'确定的 r、s 和 DER 签名；公钥等于该曲线生成元 G',desc:'d=1 仅为公开可复现实验值。',run:{input:'sample',params:{curve:'brainpoolP256r1',d:'1',hash:'sha256',kMode:'rfc6979'}}}],
    tips:['临时数 k 泄漏会泄漏私钥。当前研究报告显示中间量 k，不能把该报告分享给不可信方。','MD5 与 SHA-1 仅为历史研究保留；现代用途优先使用适当 SHA-2。','RFC 6979 不会修复弱私钥、弱哈希或侧信道问题。'],aka:signAliases,
  },
  ecdsaVerify:{
    what:'对消息、公钥和 ECDSA 签名执行验签。支持原有四条曲线及 14 条 Brainpool，公钥格式与曲线必须匹配。',
    principle:'先验证 $1\\le r,s<n$ 与公钥有效性，再计算\n\n$$w=s^{-1}\\bmod n,\\quad u_1=ew\\bmod n,\\quad u_2=rw\\bmod n,\\quad R=[u_1]G+[u_2]Q.$$\n\n当 $R\\ne\\mathcal O$ 且 $R_x\\bmod n=r$ 时签名成立。合法性是验签结果，不能把成功执行和签名有效混为一个状态。\n\n'+boundary,
    usage:'填入消息、公钥 `pub` 和签名 `sig`。公钥接受 SEC 1 压缩/非压缩 hex、裸 `X || Y` 和匹配曲线的 PEM。签名接受 DER hex 或 `r;s`；哈希算法必须与签名一致。',
    examples:[{in:'sample',param:'curve=brainpoolP256r1, pub=G, sig=1;1, hash=sha256',out:'签名不合法',desc:'合法格式不等于有效签名；此公开负例用于区分结果。',run:{input:'sample',params:{curve:'brainpoolP256r1',pub:'G',sig:'1;1',hash:'sha256'}}}],
    tips:['无穷远点、越界坐标、非曲线点不得作为合法公钥。','使用其它曲线同长度的公钥不是格式转换。','当前界面中的消息、公钥、签名仍沿原参数合同；本曲线补充不宣称已经完成节点多输入适配。'],aka:verifyAliases,
  },
  ecdhP:{
    what:'素数域短 Weierstrass 曲线上的 ECDH 原始共享值计算。支持 secp256k1、P-256、P-384、P-521 和 14 条 Brainpool；X25519/X448 使用各自入口。',
    principle:'双方私钥分别为 $d_A,d_B$，公钥为 $Q_A=[d_A]G$、$Q_B=[d_B]G$。\n\n$$Z=[d_A]Q_B=[d_B]Q_A=[d_A d_B]G.$$\n\n输出共享点的 x 坐标，按素数域宽度的大端字节补齐。RFC 7027 附录 A 提供 Brainpool P256r1/P384r1/P512r1 的独立测试向量；RFC 8734 描述这些曲线在 TLS 1.3 中的协商标识，本工具不因此实现 TLS 握手。\n\n'+boundary,
    usage:'单侧模式填我方私钥 `priv` 与对方公钥 `peerPub`；双侧模式另填 `peerPriv` 复核一致性。私钥必须在 `[1,n−1]`，对方公钥必须是该曲线的有限点。输出是共享秘密原料，实际协议应按自身规范使用 KDF。',
    examples:[{in:'',param:'curve=brainpoolP256r1, priv=1, peerPub=G',out:'共享 x = 8bd2aeb9cb7e57cb2c4b482ffc81b7afb9de27e1e3bd23c23a4453bd9ace3262',desc:'公开最小私钥边界；共享点为生成元 G。',run:{input:'',params:{curve:'brainpoolP256r1',priv:'1',peerPub:'G',mode:'single'}}}],
    tips:['共享秘密不能证明对方身份；身份认证由外层协议完成。','不要把共享点 x 直接当通信密钥；按协议加入 KDF 与上下文。','私钥、双侧演示中的私钥及共享秘密均应作为敏感数据处理。'],
    aka:['ECDH','Brainpool ECDH','RFC 7027','RFC 5639 key agreement','椭圆曲线密钥协商','ECDH shared secret','Brainpool shared point','素数域 ECDH','SEC 1 ECDH','共享点 x 坐标','Diffie Hellman elliptic curve','BrainpoolP384r1 key exchange'],
  },
  ecdsaSigConvert:{
    what:'转换 ECDSA 签名的数值和字节表示。新增 Brainpool 曲线只决定定宽长度，不表示新增 JOSE 签名算法标识。',
    principle:'同一对整数 $(r,s)$ 可以写成文本 `r;s`、DER `SEQUENCE { INTEGER r, INTEGER s }` 或定宽字节 $I2OSP(r,L)\\mathbin{\\|}I2OSP(s,L)$ 的 Base64url，其中 $L=\\lceil bitlen(n)/8\\rceil$。格式转换不执行验签。',
    usage:'选择输入 `from`、输出 `to` 和曲线 `curve`。Brainpool 七种位宽分别使用20/24/28/32/40/48/64字节整数宽度。工具保留旧 `jose` 令牌描述定宽Base64url表示；不能据此宣称已有JWA算法或Brainpool JWK `crv` 注册。',
    examples:[{in:'1;1',param:'from=raw, to=der, curve=brainpoolP384r1',out:'3006020101020101',desc:'DER整数最小编码与曲线位宽无关；这里只转换不验证签名。',run:{input:'1;1',params:{from:'raw',to:'der',curve:'brainpoolP384r1'}}}],
    tips:['前导00用于DER正整数符号位，不是消息填充。','更改格式不改变签名对应的曲线。','定宽r||s与ECDSA恢复ID r||s||v不是同一格式。'],aka:['ECDSA签名格式','ECDSA DER','DER to raw','raw to DER','ECDSA r s','JOSE signature bytes','Base64url signature','Brainpool signature encoding','SEC 1 signature encoding','ASN.1 ECDSA','定宽签名','ECDSA signature conversion'],
  },
  pubFromPriv:{
    what:'由RSA或EC私钥导出公钥。EC支持原有四条曲线及RFC5639 Brainpool；Brainpool公钥使用SPKI PEM导出。',
    principle:'RSA公钥保留 $(n,e)$；EC公钥为 $Q=[d]G$。输入PEM中的曲线OID决定曲线身份。具有受支持标准 `crv` 的曲线可另生成JWK，Brainpool没有该映射时只输出PEM，不能生成缺少crv的伪JWK。',
    usage:'粘贴以 `-----BEGIN PRIVATE KEY-----` 等标签封装的私钥PEM，或私钥JWK。工具读取私钥并推导公钥，核对已有公钥字段；结果只包含公开材料。Brainpool的私钥入口使用PEM，不能伪装成JWK曲线。',
    examples:[{in:'{"kty":"RSA","n":"DKE","e":"EQ","d":"CsE"}',out:'RSA公钥 n=3233、e=17，SPKI PEM和公钥JWK',desc:'公开教科书小整数，只演示公钥提取，不可用于安全通信。',run:{input:'{"kty":"RSA","n":"DKE","e":"EQ","d":"CsE"}',params:{}}}],
    tips:['私钥输入是秘密，不应自动保存或分享。','此操作不生成新私钥，也不会提升原密钥的强度。','Brainpool输出省略不受支持的JWK，保留标准命名曲线PEM。'],aka:['private key to public key','pubFromPriv','PEM public key extraction','SPKI public key','RSA public derivation','EC public derivation','Brainpool public key','openssl pkey pubout','私钥提取公钥','私钥转公钥','PKCS8公钥推导','SEC1公钥推导'],
  },
  ed448KeyGen:{
    what:'独立生成 Ed448 密钥对，或从给定的 57 字节私钥种子推导公钥。Ed448 是 RFC 8032 定义的 EdDSA 参数集，不能与 X448 私钥或坐标表示互换。',
    principle:'RFC 8032 §5.2.5 先展开种子：$h=\\operatorname{SHAKE256}(seed,114)$。取前 57 字节，清低两位、清第57字节、设置第56字节最高位，按小端得到标量 $s$，再计算公钥 $A=[s]B$。\n\n公钥编码是 y 坐标的小端表示与 x 的奇偶位，共 57 字节。末尾的高位含义由 RFC 编码定义，不能随意截短成 56 字节。',
    usage:'`priv` 留空从统一随机源获取 57 字节；给定时须为114个hex数字，可有空白或 `0x` 前缀。分别下载 `ed448-private-seed.bin` 与 `ed448-public-key.bin`。把种子hex交给 Ed448 签名入口，把公钥hex交给验签入口。',
    examples:[{in:'',param:'priv=6c82a562cb808d10d632be89c8513ebf6c929f34ddfa8c9f63c9960ef6e348a3528c8a3fcc2f044e39a3fc5b94492f8f032e7549a20098f95b',out:'public=5fd7449b59b461fd2ce787ec616ad46a1da1342485a70e1f8a0ea75d80e96778edf124769b46c7061bd6783df1e50f6cd1fa1abeafe8256180',desc:'RFC 8032 §7.4 第一个Ed448官方向量。',run:{input:'',params:{priv:'6c82a562cb808d10d632be89c8513ebf6c929f34ddfa8c9f63c9960ef6e348a3528c8a3fcc2f044e39a3fc5b94492f8f032e7549a20098f95b'}}}],
    tips:['此处私钥是随机种子，不是直接填写的曲线标量。','全零57字节种子是可定义的测试输入，但不适合作为私钥生成方法。','大整数内核未承诺常数时间；离线研究与测试结果不等于硬件或密码模块认证。','私钥和含私钥的结构化结果不得自动持久化。'],
    aka:['Ed448 key generation','Ed448 key pair','Ed448 seed','Ed448 public key derivation','Ed448 private seed','Ed448 密钥生成','Ed448 公钥推导','Ed448 私钥种子','RFC 8032 Ed448 keygen','SHAKE256 Ed448 expansion','Goldilocks EdDSA keys','Ed448 57-byte keys'],
  },
};
