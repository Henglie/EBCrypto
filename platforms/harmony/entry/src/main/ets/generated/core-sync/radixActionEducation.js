// Operation-owned descriptions for numeric transformations and check digits.
const aliases = {
  asciiOffset: ['ASCII 偏移', 'ASCII offset', '字符偏移', 'ASCII shift', '全字符凯撒', '全字符偏移', 'ASCII 码偏移', '码位偏移', '字符码平移', 'ASCII 加减', '固定偏移替换', '偏移穷举'],
  radixStringXor: ['进制异或', 'radixStringXor', 'binary numeric XOR', 'octal numeric XOR', 'decimal numeric XOR', '数值串异或', '二进制字符串异或', '八进制字符串异或', '十进制字符串异或', '数值按位异或', 'XOR 操作数', '异或掩码穷举'],
  luhn: ['Luhn', '模 10 校验', 'Luhn algorithm', 'Luhn check digit', '卢恩算法', 'IMEI 校验', '银行卡校验位', 'mod 10 checksum', 'Luhn mod N', 'Luhn 校验码', '十进制校验位', '完整号码校验'],
};
const csvZh = 'CSV 模板包含可直接运行的例子。`direction` 保留 `encode`、`decode` 或 `run` 的调用标识；`param.action` 明确选择操作，显示标签不会改变执行入口。每行独立给出结果或错误。';
const csvEn = 'The CSV template contains an executable example. `direction` retains the execution token `encode`, `decode` or `run`; `param.action` explicitly chooses the operation. Display labels never change the execution entry. Each row has its own result or error.';
export const RADIX_ACTION_EDUCATION = {
  asciiOffset: {
    zh: {
      what: '按指定偏移量平移字符代码，或列出一组候选偏移。指定偏移量是一种简单替换密码，不提供现代保密性。',
      principle: '对 BMP 字符使用 $y=(x+k)\\bmod 65536$；反向使用 $-k$。这不是只在字母表中循环的凯撒变换。实现逐个 Unicode 码点迭代，却读取其首个 UTF-16 代码单元；因此补充平面字符会丢失信息，不能声称 Unicode 全集可逆。穷举只覆盖 `-26..-1` 与 `1..26`，合计 52 项，不含零偏移。',
      usage: '`action=shift` 表示指定偏移，`offset=0` 是恒等操作；`action=brute` 明确枚举 52 项。默认 `action=auto` 保留旧约定：零偏移进入穷举，其余值执行偏移。旧配方与命令行可省略 `action`。\n\n```text\ninput=Hello\naction=shift\noffset=3\nencode -> Khoor\ndecode(Khoor) -> Hello\n```\n\n' + csvZh,
      examples: [{ in: 'Hello', param: 'action=shift, offset=3', out: 'Khoor', run: {dir:'encode',params:{action:'shift',offset:3}} }, { in: 'Hello', param: 'action=shift, offset=0', out: 'Hello', run: {dir:'encode',params:{action:'shift',offset:0}} }],
      tips: ['ASCII 的字母、标点、空白都参与偏移；结果可能包含控制字符。', '零偏移与自动穷举现在可分别选择，不需要用特殊输入触发。', '字符读取和截断规则依据 ECMAScript String.prototype.charCodeAt 与 String.fromCharCode；本操作不是安全加密协议。'], aka:aliases.asciiOffset,
    },
    en: {
      what: 'Shift character codes by a specified offset, or enumerate candidate offsets. A fixed shift is a simple substitution cipher without modern confidentiality.',
      principle: 'For BMP characters use $y=(x+k)\\bmod 65536$ and negate $k$ to reverse it. Unlike alphabetic Caesar shifts, punctuation and other characters participate. The implementation iterates Unicode code points but reads their first UTF-16 code unit, so supplementary-plane characters lose information and are not generally reversible. Enumeration covers `-26..-1` and `1..26`: exactly 52 candidates, excluding zero.',
      usage: '`action=shift` applies the offset, with `offset=0` as the identity. `action=brute` enumerates candidates. The default `action=auto` preserves legacy behavior: zero enumerates and any other offset shifts. Old recipes and CLI calls may omit `action`.\n\n```text\ninput=Hello\naction=shift\noffset=3\nencode -> Khoor\ndecode(Khoor) -> Hello\n```\n\n'+csvEn,
      examples:[{in:'Hello',param:'action=shift, offset=3',out:'Khoor',run:{dir:'encode',params:{action:'shift',offset:3}}},{in:'Hello',param:'action=shift, offset=0',out:'Hello',run:{dir:'encode',params:{action:'shift',offset:0}}}],
      tips:['Offsets apply to letters, punctuation and whitespace, and can produce control characters.','Zero-offset identity and enumeration are explicit independent choices.','Character reading and truncation follow ECMAScript String.prototype.charCodeAt and String.fromCharCode; this is not a secure encryption protocol.'],aka:aliases.asciiOffset,
    },
  },
  radixStringXor: {
    zh: {
      what:'把两组数值按位异或，或按统一数值掩码枚举候选。A 与 B 都是数据操作数；这里不是重复字节密钥的加密协议。',
      principle:'按空白分隔数值，两组长度不同时在左侧补零，再计算 $C_i=A_i\\oplus B_i$。本实现使用 JavaScript 的 32 位有符号 XOR，超出 32 位的数值会截断；负结果的文本格式保留现有行为。二进制输出另按 8 位、16 位分组提供字符视图，八进制只给数值行，十进制另给字符行。原始数字 `0` 是有效操作数，不代表缺失。',
      usage:'`action=xor` 必须给 A、B；`action=ones` 只接受二进制 A，用等宽全 1 掩码；`action=brute` 只接受八/十进制 A，按 `0..limit` 逐个尝试。后两种模式 B 应为空。默认 `action=auto` 保留旧规则：B 非空做 XOR，B 为空时二进制用全 1 掩码，其他进制穷举。旧调用仍支持主输入与 `key`；新界面和 CSV 使用 `field.A`、`field.B`，冲突值会拒绝。\n\n```text\nA=65 66 67\nB=1 2 3\nbase=10\naction=xor\nresult=64 64 64\n```\n\n'+csvZh,
      examples:[{in:'',param:'A=65 66 67, B=1 2 3, base=10, action=xor',out:'【dec】:64 64 64\n\n【str】:@@@',run:{dir:'run',fields:{A:'65 66 67',B:'1 2 3'},params:{base:'10',action:'xor'}}}],
      tips:['每个操作数最多 262144 字符、16384 个数值；穷举和二进制补宽输出均在分配前按 4 MiB 估算上限检查。','进制是数字的表示形式；本操作不对输入文本再次进行 Base64 或字节编码转换。','依据 ECMAScript 按位运算的 ToInt32 规则；整数先按 Number 解析，超过安全整数范围可能已发生舍入。两组操作数不等同于安全密钥协议。'],aka:aliases.radixStringXor,
    },
    en:{
      what:'XOR two sequences of numeric operands, or enumerate a shared numeric mask. A and B have equal status as data; this is not a repeated-byte-key encryption protocol.',
      principle:'Split numbers on whitespace, left-pad the shorter sequence with zeros, then compute $C_i=A_i\\oplus B_i$. JavaScript applies signed 32-bit XOR, truncating larger values; the legacy formatting of negative results is retained. Binary output includes 8-bit and 16-bit character views. Octal emits a numeric row; decimal also includes a character row. A numeric `0` is an operand, not a missing value.',
      usage:'`action=xor` requires A and B. `action=ones` accepts binary A and applies an equal-width all-ones mask. `action=brute` accepts octal or decimal A and tries masks `0..limit`. Leave B empty in the latter two modes. Default `action=auto` preserves the legacy choice: nonempty B means XOR; empty B means all ones for binary or enumeration otherwise. Old primary-input/`key` calls remain supported. New UI and CSV use `field.A` and `field.B`; conflicting values are rejected.\n\n```text\nA=65 66 67\nB=1 2 3\nbase=10\naction=xor\nresult=64 64 64\n```\n\n'+csvEn,
      examples:[{in:'',param:'A=65 66 67, B=1 2 3, base=10, action=xor',out:'【dec】:64 64 64\n\n【str】:@@@',run:{dir:'run',fields:{A:'65 66 67',B:'1 2 3'},params:{base:'10',action:'xor'}}}],
      tips:['Each operand permits up to 262144 characters and 16384 tokens. Enumeration and padded binary output are checked against a conservative 4 MiB budget before allocation.','The radix describes numeric notation; it does not request another Base64 or byte conversion of the text.','Semantics follow ECMAScript bitwise ToInt32 conversion. Parsing through Number may round values outside the safe-integer range. Two operands do not establish a secure key-based protocol.'],aka:aliases.radixStringXor,
    },
  },
  luhn: {
    zh:{
      what:'计算或验证 Luhn 校验位，也可生成偶数进制的 Luhn mod N 计算报告。校验位用于发现录入错误，不提供保密性、签名或身份真实性。',
      principle:'从右向左交替将数字乘 2，乘积按进制拆位后求和。完整号码满足 $\\sum_i f_i(d_i)\\equiv0\\pmod N$；向主体追加一个零占位后，校验位为 $(-S)\\bmod N$。Hans Peter Luhn 的 US2950048A 专利描述了十进制计算思想。模 N 实现只接受 `2..36` 内偶数进制，并不把任意字符表当成受支持字母表。',
      usage:'`action=check` 要求 `radix=10`：encode 给主体求校验位，decode 给完整号码验证。`action=report` 在两个入口都返回 `Checksum`、`Checkdigit` 和追加校验位的号码，包括十进制。默认 `auto` 保留历史行为：十进制计算/校验，其他进制生成报告。十进制旧清洗会去掉非数字；校验通过不代表号码真实存在。\n\n```text\nbody=7992739871\ncheck digit=3\nfull number=79927398713\n```\n\n'+csvZh,
      examples:[{in:'7992739871',param:'action=check, radix=10',out:'3',run:{dir:'encode',params:{action:'check',radix:10}}},{in:'79927398713',param:'action=check, radix=10',out:'合法（Luhn 校验通过）',run:{dir:'decode',params:{action:'check',radix:10}}}],
      tips:['有效校验和不能用于判定账户、银行卡或设备是否真实。','模 N 报告中的 Checksum 是当前输入的和模 N；Checkdigit 是要附加到当前输入的校验位，二者不是同一值。','专利原文：https://patents.google.com/patent/US2950048A/en'],aka:aliases.luhn,
    },
    en:{
      what:'Calculate or validate a Luhn check digit, or produce an even-radix Luhn mod N calculation report. Check digits detect entry errors; they provide no confidentiality, signature or identity authentication.',
      principle:'From right to left, double alternating digits and sum the radix digits of each product. A complete number satisfies $\\sum_i f_i(d_i)\\equiv0\\pmod N$. Append a zero placeholder to the body; the check digit is $(-S)\\bmod N$. Hans Peter Luhn’s patent US2950048A describes the decimal method. This mod N implementation permits even radixes from `2..36`, not arbitrary custom alphabets.',
      usage:'`action=check` requires `radix=10`: encode calculates the check digit for a body; decode validates a complete number. `action=report` returns `Checksum`, `Checkdigit` and the appended string from both entries, including radix 10. Default `auto` keeps the legacy behavior: decimal calculates/validates; other radixes report. Decimal cleaning retains the old removal of nondigits. A valid checksum does not establish a real issued number.\n\n```text\nbody=7992739871\ncheck digit=3\nfull number=79927398713\n```\n\n'+csvEn,
      examples:[{in:'7992739871',param:'action=check, radix=10',out:'3',run:{dir:'encode',params:{action:'check',radix:10}}},{in:'79927398713',param:'action=check, radix=10',out:'合法（Luhn 校验通过）',run:{dir:'decode',params:{action:'check',radix:10}}}],
      tips:['A valid checksum does not prove an account, card or device exists.','Checksum is the sum modulo N for the current input; Checkdigit is the digit to append. They are different quantities.','Original patent: https://patents.google.com/patent/US2950048A/en'],aka:aliases.luhn,
    },
  },
};
