import { SLH_EXAMPLE } from './edu-slhdsa-examples.js';
// FIPS 205 (2024-08-13), https://doi.org/10.6028/NIST.FIPS.205
// Pure SLH-DSA external interface (Algorithms 21, 22 and 24); HashSLH-DSA is separate.
const sizes = '两种哈希族 `SHA2`、`SHAKE` 各有以下六档，单位均为字节：\n\n' +
  '- `128s`：公钥32、私钥64、签名7856；`128f`：公钥32、私钥64、签名17088。\n' +
  '- `192s`：公钥48、私钥96、签名16224；`192f`：公钥48、私钥96、签名35664。\n' +
  '- `256s`：公钥64、私钥128、签名29792；`256f`：公钥64、私钥128、签名49856。\n\n' +
  '`s` 优先较小签名，`f` 优先较快签名；同一位宽的两种哈希族不能混用密钥或签名。';
const boundaries = '128/192/256档对应FIPS205类别1/3/5。该标准依赖哈希安全假设，不依赖格问题；这不表示绝对安全、模块认证或侧信道安全。本实现是软件研究工具，未声明常数时间或抗故障注入认证。';
const defaults = '旧短名 `128s`、`128f`、`192s`、`256s` 保持表示SHA2，默认仍为 `128s`；显式 `SLH-DSA-SHAKE-…` 与界面 `SHAKE-…` 选择真正的SHAKE族。';

export default {
  slhdsaKeyGen: {
    what:'SLH-DSA无状态哈希签名的密钥生成，覆盖FIPS205规定的SHA2/SHAKE共12个参数集；沿用SPHINCS+的简单哈希构造，但不能把所有SPHINCS+变体当作FIPS205。',
    principle:'FIPS205算法18接收三个独立的 $n$ 字节种子，算法21负责随机产生它们。令\n\n$$PK=PK.seed\\mathbin{\\|}PK.root,\\qquad SK=SK.seed\\mathbin{\\|}SK.prf\\mathbin{\\|}PK.seed\\mathbin{\\|}PK.root.$$\n\n`PK.root` 来自最高层XMSS子树，公钥共 $2n$ 字节，私钥共 $4n$ 字节，输入种子共 $3n$ 字节。FORS、WOTS+与多层Merkle树共用FIPS205定义的地址域分隔；SHA2使用22字节压缩地址，SHAKE使用32字节完整地址。\n\n'+sizes,
    usage:'选择 `set` 后运行。`seed` 留空从统一随机源取48/72/96字节；固定hex种子仅用于复现实验。两个下载文件分别包含公钥和私钥的hex文本，末尾换行不是密钥的一部分。\n\n'+defaults+'\n\n可运行公开测试输入：\n\n```text\nset = SHAKE-128f\nseed = 000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000\n```',
    examples:[{in:'',param:'set=SHAKE-128f, seed=00×48B',out:'pk为32字节，sk为64字节；同一固定种子可复现。',desc:'全部零仅为公开测试种子，不能作为实际私钥。',run:{input:'',params:{set:'SHAKE-128f',seed:'00'.repeat(48)}}}],
    tips:[boundaries,"标准出处：[NIST FIPS 205 官方PDF（2024-08-13）](https://nvlpubs.nist.gov/nistpubs/FIPS/NIST.FIPS.205.pdf)。参数见Table 2，纯接口见算法21/22/24，哈希实例见§11。",'SK.seed与SK.prf都是秘密。结果文本、私钥附件和自动结果缓存均须按敏感策略处理；只在用户明确选择时下载。','公钥中PK.seed虽然源于随机数，但属于公开材料。不要因为名称含seed而混淆公私范围。','这里只实现无状态SLH-DSA；XMSS/LMS的状态密钥管理是另一个接口。'],
    aka:['SLH-DSA','SLH-DSA key generation','SLH-DSA-SHA2','SLH-DSA-SHAKE','FIPS 205 keygen','无状态哈希签名密钥','stateless hash signature keys','SPHINCS+ simple keygen','SLH-DSA-128s','SLH-DSA-128f','SLH-DSA-192f','SLH-DSA-256f','SLH-DSA私钥','SLH-DSA公钥'],
  },
  slhdsaSign: {
    what:'使用私钥、消息、上下文与可选 `preHash` 生成纯 SLH-DSA（FIPS 205 算法 22）或预哈希 HashSLH-DSA（算法 23）签名，支持全部 12 个标准参数集。',
    principle:'外部纯签名先构造带域分隔的消息\n\n$$M^\\prime=\\mathtt{00}\\mathbin{\\|}I2OSP(|ctx|,1)\\mathbin{\\|}ctx\\mathbin{\\|}M.$$\n\n当 `preHash` 为 `SHA-256` / `SHA-512` / `SHAKE128`（32 B）/ `SHAKE256`（64 B）时，算法 23 改用预哈希域分隔帧：\n\n$$M^\\prime = \\mathtt{01} \\mathbin{\\|} \\mathrm{I2OSP}(|\\mathrm{ctx}|, 1) \\mathbin{\\|} \\mathrm{ctx} \\mathbin{\\|} \\mathrm{OID}_{\\mathrm{DER}} \\mathbin{\\|} \\mathrm{PH}(M).$$\n\n默认 `preHash = none` 保持纯模式与旧行为完全一致。算法19先计算 $R=PRF_{msg}(SK.prf,opt\\_rand,M^\\prime)$，再由 $H_{msg}(R,PK.seed,PK.root,M^\\prime)$ 选择FORS叶子及超树位置。SHA2的PRFmsg使用HMAC-SHA256或HMAC-SHA512；SHAKE使用SHAKE256，不使用HMAC。\n\n$$SIG=R\\mathbin{\\|}SIG_{FORS}\\mathbin{\\|}SIG_{HT},\\qquad |SIG|=n+(a+1)kn+d(2n+3+h/d)n.$$\n\n例如128f的 $n=16,a=6,k=33,h=66,d=22$，FORS为3696字节，每层WOTS为560字节、认证路径48字节，合计17088字节。\n\n'+sizes,
    usage:'消息放在主输入或上传文件；文本按UTF-8，hex/base64由统一输入视图转换为原始字节。填 `sk`、`set` 和 `ctx`。默认 `rndMode=hedged`：`rnd` 留空随机取n字节，也可显式输入n字节hex；`rndMode=det` 使用 `PK.seed` 并忽略 `rnd`，同钥同文同上下文可复现。\n\n`ctx` 限0至255个UTF-8字节，不是255个字符。消息至2MiB直接执行，超过2MiB须明确确认，16MiB为本工具硬上限；这些是资源限制，不是标准的消息上限。签名结果同时提供完整hex和原始 `.sig` 文件。\n\n'+defaults,
    examples:[{in:SLH_EXAMPLE.message,param:'set=SHAKE-128f；公开全零种子对应私钥；rndMode=det',out:'17088字节签名；SHA-256 = '+SLH_EXAMPLE.signatureSha256,desc:'公开测试私钥，不得用于实际数据；签名已由独立实现验签。',run:{in:SLH_EXAMPLE.message,params:{set:SLH_EXAMPLE.set,sk:SLH_EXAMPLE.secretKeyHex,ctx:'',rndMode:'det'}}}],
    tips:[boundaries,"标准出处：[NIST FIPS 205 官方PDF（2024-08-13）](https://nvlpubs.nist.gov/nistpubs/FIPS/NIST.FIPS.205.pdf)。参数见Table 2，纯接口见算法21/22/24，预哈希接口见算法23/25，哈希实例见§11。",'s档运算可能持续数秒至数十秒；默认系统随机档在独立计算线程中显式运行并可取消。改变参数不会自动重复签名。','签名随机数rnd与ECDSA nonce不是同一种风险模型。固定rnd适合复现，不应据此取消私钥保护。','纯模式（`0x00`）与 HashSLH-DSA（`0x01` + 11 字节 DER OID）彼此严格域分隔，签验两侧 `preHash` 与 `ctx`（0–255 字节）须完全一致；跨模式或更换摘要算法必判不合法。'],
    aka:['SLH-DSA signing','SLH-DSA签名','SLH-DSA-SHAKE sign','SLH-DSA-SHA2 sign','FIPS 205 Algorithm 22','FIPS 205 Algorithm 23','HashSLH-DSA','HashSLH-DSA sign','FORS signature','WOTS+ hypertree signature','无状态哈希签名','stateless hash signing','SPHINCS+ simple signature','SLH-DSA deterministic sign','SLH-DSA hedged sign','SLH-DSA context','SLH-DSA signature file'],
  },
  slhdsaVerify: {
    what:'按 FIPS 205 算法 24（纯 SLH-DSA）或算法 25（HashSLH-DSA 预哈希）验证签名。输入消息、公钥、签名、上下文与 `preHash`，重算 FORS 和超树根并与公钥比较；支持全部 12 参数集。',
    principle:'先核公钥长度为 $2n$、签名为所选参数的固定长度、上下文不超过255字节，然后计算与签名端相同的 $M^\\prime$、摘要和树索引。从签名恢复FORS公钥，再逐层恢复WOTS公钥和认证路径：\n\n$$PK.root\\stackrel{?}{=}HT.pkFromSig(SIG_{HT},FORS.pkFromSig(SIG_{FORS},H_{msg}),PK.seed).$$\n\nSHA2和SHAKE的地址与哈希实例必须匹配，即使公钥与签名长度相同也不能互换。有效性结果与程序执行成功是两个概念；验签得到不合法也应明确显示该结果。\n\n'+sizes,
    usage:'选择完整 `set`，消息使用与签名时相同的原始字节；将公钥hex填 `pk`，完整签名hex填 `sig`，上下文 `ctx` 逐字节一致。错误长度直接判不合法；错误hex格式报错。消息使用与签名相同的2MiB软、16MiB硬资源策略。\n\n验证步骤：\n\n1. 用密钥生成获得对应公钥。\n2. 将签名文件按hex原样读入 `sig`。\n3. 使用相同消息、上下文和参数集执行验签。\n4. 修改消息或签名任一位，应变为不合法。',
    examples:[{in:SLH_EXAMPLE.message,param:'set=SHAKE-128f；公开样本公钥及完整签名',out:'长度17088/17088字节，签名合法。',desc:'填入并运行会带入真实完整签名，不是省略号占位。',run:{in:SLH_EXAMPLE.message,params:{set:SLH_EXAMPLE.set,pk:SLH_EXAMPLE.publicKeyHex,sig:SLH_EXAMPLE.signatureHex,ctx:''}}},{in:'sample2',param:'沿用sample的公钥与签名',out:'签名不合法。',desc:'改变消息的负例。',run:{in:'sample2',params:{set:SLH_EXAMPLE.set,pk:SLH_EXAMPLE.publicKeyHex,sig:SLH_EXAMPLE.signatureHex,ctx:''}}}],
    tips:[boundaries,"标准出处：[NIST FIPS 205 官方PDF（2024-08-13）](https://nvlpubs.nist.gov/nistpubs/FIPS/NIST.FIPS.205.pdf)。参数见Table 2，纯接口见算法21/22/24，预哈希接口见算法23/25，哈希实例见§11。",'验签不需要私钥或种子；把秘密材料提供给验证端不是正常协议。','基于哈希不等于无需安全更新。源码实现、随机源、故障和运行环境仍需独立审查。','纯模式（`0x00`）与 HashSLH-DSA（`0x01` + 11 字节 DER OID）彼此严格域分隔，签验两侧 `preHash` 与 `ctx`（0–255 字节）须完全一致；跨模式或更换摘要算法必判不合法。'],
    aka:['SLH-DSA verification','SLH-DSA验签','SLH-DSA-SHAKE verify','SLH-DSA-SHA2 verify','FIPS 205 Algorithm 24','FIPS 205 Algorithm 25','HashSLH-DSA verify','FORS verification','WOTS+ authentication path','哈希树签名校验','stateless hash verification','SLH-DSA signature validation','SPHINCS+ simple verify','SLH-DSA message tampering','SLH-DSA public key','SLH-DSA verifier'],
  },
};
