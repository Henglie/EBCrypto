export default {
  zh: {
    what: 'Takuzu（又称 Binairo、Binary Puzzle）是填 0/1 的逻辑谜题。普通规则使用偶数边长方阵，本地支持 2、4、6、8、10 阶；未知格和数字 0 是不同状态。',
    principle: '每行和每列的 0、1 数量必须相等；水平方向和竖直方向都不能出现连续三个相同数字；完成后的任意两行不能相同，任意两列也不能相同。\n\n求解器按给定格生成满足约束的候选行，再进行有界搜索。找到两个解即报告多解，找到一个且穷尽搜索才报告唯一解；搜索超过 200 万个节点时明确报超限。没有对角线规则，也不把未知格当作 0。',
    usage: '点击每个格子按“空白 → 0 → 1 → 空白”循环，录入题面的已知数字。可用方向键定位，再按空格或回车点击；`Ctrl+Enter` 求解。\n\n旧文本和程序调用保留：每行一个二进制串，用 `.` 或 `_` 表示未知；数字 `0` 是已知值。\n\n```text\n.011\n0110\n1100\n1001\n```\n\n上例只缺第一个格子，答案为 0。棋盘验证数量超额、三连、完整重复行列；无效导入保留原棋盘。',
    formulas: [{ tex: '\\sum_{c=1}^{N}x_{r,c}=N/2,\\qquad \\sum_{r=1}^{N}x_{r,c}=N/2', caption: '完成时每行与每列有一半格子为1，另一半为0。' }, { tex: 'x_i+x_{i+1}+x_{i+2}\\in\\{1,2\\}', caption: '每个完整的水平或垂直连续三格都不能全0或全1。' }],
    examples: [{ in: '.011\n0110\n1100\n1001', out: '唯一解：\n0011\n0110\n1100\n1001', desc: '第一个格子必须填0，其余给定格保持不变。', run: { dir: 'run', match: 'exact' } }],
    tips: ['未知是空白、`.` 或 `_`；它既不是0，也不是第三个可填入的数字。', '普通规则不能用于奇数边长，因为0/1无法平分。原站提到的奇数、三维、自定义符号等变体不在本地支持范围。', '“无解”和“搜索预算耗尽”不同；不要把预算失败解释成数学上无解。', '来源：[Takuzu 定义、三条约束、逐格求解器与变体](https://www.dcode.fr/solveur-takuzu)。本地保留2..10偶数方阵和现有计算报告。'],
    aka: ['Takuzu','Binairo','Binary Puzzle','Takuzu solver','Binairo solver','Binary logic puzzle','二进制谜题','二元数独','二元逻辑方阵','Takuzu求解','Binairo求解','0/1棋盘'],
  },
  en: {
    what: 'Takuzu, also called Binairo or Binary Puzzle, is a logic puzzle using 0 and 1. The standard game uses an even square size; this entry supports 2, 4, 6, 8 and 10. An unknown cell is distinct from a known zero.',
    principle: 'Every row and column must contain equal counts of 0 and 1. No horizontal or vertical sequence may contain three equal adjacent digits. Completed rows must be distinct from each other, and completed columns must also be distinct.\n\nThe existing solver builds candidate rows consistent with givens and performs bounded search. It reports multiple solutions after finding two. It calls a solution unique only after completing the search for a second one. More than two million search nodes produces an explicit budget error. There is no diagonal rule.',
    usage: 'Click cells to cycle blank → 0 → 1 → blank. Arrow keys move focus; Space or Enter clicks a focused cell, and `Ctrl+Enter` solves.\n\nText imports and existing calls use one row per line. `.` and `_` mean unknown; `0` is a known digit.\n\n```text\n.011\n0110\n1100\n1001\n```\n\nThe missing value is 0. The editor rejects excess counts, triples and repeated completed rows or columns, while a failed import preserves the previous board.',
    formulas: [{ tex: '\\sum_{c=1}^{N}x_{r,c}=N/2,\\qquad \\sum_{r=1}^{N}x_{r,c}=N/2', caption: 'Every completed row and column contains half ones and half zeros.' }, { tex: 'x_i+x_{i+1}+x_{i+2}\\in\\{1,2\\}', caption: 'A completed horizontal or vertical triple cannot be all zero or all one.' }],
    examples: [{ in: '.011\n0110\n1100\n1001', out: '唯一解：\n0011\n0110\n1100\n1001', desc: 'The first cell must be zero; all givens stay fixed. The computational heading currently remains Chinese.', run: { dir: 'run', match: 'exact' } }],
    tips: ['Blank, . and _ denote an unknown, not zero and not a third symbol in the solution.', 'Odd sizes cannot satisfy equal zero/one counts. Odd, three-dimensional and custom-symbol variants mentioned by the source are outside the local scope.', 'No solution and budget exceeded are distinct outcomes; the latter does not prove unsatisfiability.', 'Source: [Takuzu rules, cell-grid solver and variants](https://www.dcode.fr/solveur-takuzu).'],
    aka: ['Takuzu','Binairo','Binary Puzzle','Takuzu solver','Binairo solver','Binary logic puzzle','binary grid','two-symbol puzzle','二进制谜题','二元数独','Takuzu求解','0/1棋盘'],
  },
};
