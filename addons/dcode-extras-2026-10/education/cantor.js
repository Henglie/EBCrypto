/** Permutation ranking uses factoradic place values; the two representations
 * share a conversion action and retain the existing rank/unrank interface. */
const exampleRank = '排列 [3,1,2] 的 Cantor 序数（0 起）= 4\n即字典序第 5 个排列';
const exampleUnrank = '8 元素字典序第 2021（0 起）个排列 = [1,4,7,8,2,6,5,3]';
const rankFormula = 'r=\\sum_{i=0}^{n-1}c_i(n-1-i)!';
const countFormula = 'c_i=\\#\\{j>i:a_j<a_i\\}';
const domainFormula = '0\\le r<n!,\\qquad 0\\le c_i\\le n-1-i';
export const CANTOR_EDUCATION = {
  zh: {
    what: '本工具使用阶乘权值，在一个无重复整数排列与它从 0 开始的字典序号之间转换。这里常称“康托展开”，具体功能是排列排名 `rank` 和逆排名 `unrank`。dCode 的 Expansion de Cantor 页面只把自然数写成阶乘之和；本工具把同一数制用于排列，不能把两个入口当作完全相同的功能。',
    principle: '从左到右，统计每个元素右侧比它小的元素个数 $c_i$，乘以对应阶乘权值后求和。逆排名则依次从尚未使用的有序元素中取第 $c_i$ 个元素。\n\n本工具逆排名固定使用集合 $\\{1,2,\\ldots,n\\}$。正向允许任意互异安全整数，只保留相对大小，因此逆排名会得到规范化编号，不能恢复原标签。\n\n来源：Genitrini 与 Pépin，Lexicographic Unranking of Combinations Revisited（2021），§2.1、Algorithm 1：https://doi.org/10.3390/a14030097 。论文以 0..n−1 标号；本工具以 1..n 标号，序号仍从 0 起。原站阶乘展开定义：https://www.dcode.fr/expansion-cantor 。',
    usage: '1. `mode` 留空或填 `rank`：主输入或 `v` 填空格/逗号分隔的排列。非空 `v` 优先于主输入。\n2. `mode=unrank`：填 `n,k`，其中 `n` 是元素数，`k` 为从 0 开始的字典序号。\n3. 旧调用兼容：`mode` 去除两端空白后等于 `rank` 才排名；其他非空值仍按逆排名处理。建议明确使用 `rank` 或 `unrank`。\n\n```text\nmode=rank\n3 1 2\n→ r=4\n\nmode=unrank\n8,2021\n→ 1 4 7 8 2 6 5 3\n```',
    formulas: [{ caption: '排列序号', tex: rankFormula }, { caption: '右侧较小元素数', tex: countFormula }, { caption: '合法范围', tex: domainFormula }],
    examples: [
      { in: '3 1 2', param: 'v=, mode=rank', out: exampleRank, desc: '三元素字典序第 5 个排列（序号 4）', run: { params: { v: '', mode: 'rank' }, match: 'exact' } },
      { in: '8,2021', param: 'v=, mode=unrank', out: exampleUnrank, desc: '论文 §2.1 向量，标签整体加 1', run: { params: { v: '', mode: 'unrank' }, match: 'exact' } },
    ],
    tips: [
      '这是一种表示转换，没有密钥、加密或保密性。单个排列是一个输入对象；`mode` 是配置，逆排名的 n,k 构成同一个排名请求。',
      '正向请使用互异的安全整数（绝对值不超过 $2^{53}-1$）。现有解析器尚未拒绝重复元素或全部不安全整数，越出该域的数值不能当作有效排列序号。',
      '逆排名要求 $n \\ge 1$、$0 \\le k < n!$。序号用 `BigInt` 计算，但输入元素使用 JavaScript `Number`；输出长度、计算步数和大数工作量受现有预算限制。',
    ],
    aka: ['Cantor expansion', '康托展开', '康托逆展开', '排列排名', '排列逆排名', '排列序号转换', '字典序序号', '阶乘数制排列', 'Lehmer code', '莱默码', 'factoradic permutation ranking', 'lexicographic permutation unranking'],
  },
  en: {
    what: 'This tool converts a permutation of distinct integers to and from its zero-based lexicographic rank using factorial place values. The entry provides permutation ranking and unranking, often called Cantor expansion. The dCode Expansion de Cantor page expands a natural number as a sum of factorials; this tool applies that numeral system to permutations, so the two entries have different interfaces and scope.',
    principle: 'For each element, count the smaller elements to its right, multiply that count $c_i$ by the corresponding factorial weight, and add the products. Unranking repeatedly selects element $c_i$ from the sorted unused elements.\n\nUnranking uses the fixed set $\\{1,2,\\ldots,n\\}$. Ranking accepts distinct safe integers and retains their relative order. Unranking therefore returns canonical labels and does not recover arbitrary original labels.\n\nSource: Genitrini and Pépin, Lexicographic Unranking of Combinations Revisited (2021), Section 2.1, Algorithm 1: https://doi.org/10.3390/a14030097 . The paper uses labels 0..n−1; this tool uses labels 1..n while keeping zero-based ranks. The original factorial expansion page is https://www.dcode.fr/expansion-cantor .',
    usage: '1. Leave `mode` empty or use `rank`: enter a space- or comma-separated permutation in the main input or `v`. A nonempty `v` takes precedence.\n2. Set `mode=unrank`: enter `n,k`, where `n` is the number of elements and `k` is the zero-based rank.\n3. Legacy calls retain their behavior: after trimming, `rank` selects ranking; every other nonempty mode selects unranking. Use the explicit values `rank` and `unrank` for new calls.\n\n```text\nmode=rank\n3 1 2\n→ r=4\n\nmode=unrank\n8,2021\n→ 1 4 7 8 2 6 5 3\n```',
    formulas: [{ caption: 'Permutation rank', tex: rankFormula }, { caption: 'Smaller elements to the right', tex: countFormula }, { caption: 'Valid domain', tex: domainFormula }],
    examples: [
      { in: '3 1 2', param: 'v=, mode=rank', out: exampleRank, desc: 'The fifth permutation has zero-based rank 4', run: { params: { v: '', mode: 'rank' }, match: 'exact' } },
      { in: '8,2021', param: 'v=, mode=unrank', out: exampleUnrank, desc: 'Section 2.1 paper vector with each label increased by 1', run: { params: { v: '', mode: 'unrank' }, match: 'exact' } },
    ],
    tips: [
      'This is representation conversion without a key, encryption, or confidentiality. A permutation is one input object; mode is configuration and n,k together form one unranking request.',
      'Use distinct safe integers with absolute value at most $2^{53}-1$. The existing parser does not yet reject duplicates or every unsafe integer; results outside this domain are not valid permutation-rank evidence.',
      'Unranking requires $n \\ge 1$ and $0 \\le k < n!$. Ranks use `BigInt`, whereas permutation elements use JavaScript `Number`. Existing budgets limit output size, computation steps, and big-integer work.',
    ],
    aka: ['Cantor expansion', 'inverse Cantor expansion', 'permutation ranking', 'permutation unranking', 'lexicographic rank', 'factorial number system', 'factoradic', 'Lehmer code', 'inversion vector', 'permutation rank conversion', 'lexicographic permutation unranking', 'rank to permutation'],
  },
};
