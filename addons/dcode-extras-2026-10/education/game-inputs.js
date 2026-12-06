// Optional bilingual educational data owned by these game operations.
export default {
  "game-sudoku": {
    zh: {
      what: "标准盒式数独求解器。支持 4×4、6×6、9×9 和 12×12，分别采用 2×2、2×3、3×3、3×4 的宫。",
      principle: "每行、每列和每个宫都要恰好包含数字 `1…N`。求解器从候选最少的空格开始回溯，找出一个完整盘面；本地实现不枚举全部解，也不证明唯一性。\n\n现代数独以 Number Place 之名流行，后来由日本 Nikoli 推广。名称、图案和尺寸可以变化，但这里仅实现上述四种标准矩形宫规则。",
      usage: "在棋盘中逐格填写已知数字，未知格留空。12 阶可以输入 `10/11/12` 或 `A/B/C`；调用算法时统一序列化为 `A/B/C`，不会将多位数粘连。方向键移动焦点，`Ctrl+Enter` 求解。\n\n“载入示例”填入一个接近完成的有效盘面。“导入或查看文本”保留旧格式：每行 N 个符号，`0`、`_`、`.` 表示空格；也可在导入时使用完整的单行符号串，或每行 N 个空格分隔的数值。旧脚本调用仍使用逐行符号文本：\n\n```text\n.234\n3.12\n23.1\n412.\n```",
      formulas: [{ tex: 'x_{r,c}\\in\\{1,\\ldots,N\\}', caption: '完成后的每格取值范围；编辑器以 0 表示未知，不把 0 作为答案数字。' }, { tex: '\\{x_{r,1},\\ldots,x_{r,N}\\}=\\{1,\\ldots,N\\}', caption: '每行必须各取一次；列与宫有同样的唯一性约束。' }],
      examples: [{ in: '.234\n3.12\n23.1\n412.', out: '1234\n3412\n2341\n4123', desc: '4×4 标准宫数独；输出另附搜索节点数。', run: { dir: 'run', match: 'contains' } }],
      tips: ["已有数字互相冲突会在编辑器中提示；这不是求解器搜索超限。", "原站还提供唯一性、逐步解法、对角线及其他额外约束。本地入口目前只返回标准宫规则的一个解，搜索预算为 300 万节点。", "来源：[数独规则与交互说明](https://www.dcode.fr/solveur-sudoku)、[4×4](https://www.dcode.fr/solveur-sudoku-4x4)、[6×6](https://www.dcode.fr/solveur-sudoku-6x6)、[12×12](https://www.dcode.fr/solveur-sudoku-12x12)。"],
      aka: ['Sudoku', 'Number Place', 'Sudoku solver', 'Sudokids', 'Mini Sudoku', 'Sudozen', 'Sudoku 4x4', 'Sudoku 6x6', 'Sudoku 9x9', 'Sudoku 12x12', '数独', '数独求解器']
    },
    en: {
      what: 'A standard box Sudoku solver for 4×4, 6×6, 9×9 and 12×12 boards, using 2×2, 2×3, 3×3 and 3×4 boxes respectively.',
      principle: 'Each row, column and box contains every value from `1…N` exactly once. The solver backtracks from a cell with the fewest candidates and returns one completed board. This implementation does not enumerate all solutions or establish uniqueness.\n\nModern Sudoku became popular as Number Place and was later promoted in Japan by Nikoli. This operation implements the four standard rectangular-box layouts listed above.',
      usage: 'Enter the given values in individual cells and leave unknown cells empty. A 12×12 board accepts `10/11/12` or `A/B/C`; the adapter serializes them as `A/B/C` to keep cell boundaries unambiguous. Arrow keys move focus and `Ctrl+Enter` solves.\n\nLoad example inserts a nearly complete valid puzzle. Import or view text accepts the old row format, a complete compact symbol string, or N space-separated values per row. `0`, `_` and `.` mean an unknown cell. Direct scripts keep the row-symbol format:\n\n```text\n.234\n3.12\n23.1\n412.\n```',
      formulas: [{ tex: 'x_{r,c}\\in\\{1,\\ldots,N\\}', caption: 'Values in a completed cell. The editor uses 0 only for an unknown cell.' }, { tex: '\\{x_{r,1},\\ldots,x_{r,N}\\}=\\{1,\\ldots,N\\}', caption: 'Each row uses every value once; the same constraint applies to columns and boxes.' }],
      examples: [{ in: '.234\n3.12\n23.1\n412.', out: '1234\n3412\n2341\n4123', desc: 'A standard 4×4 example. The result also reports the search-node count.', run: { dir: 'run', match: 'contains' } }],
      tips: ['Conflicting givens are reported before solving; a conflict is different from reaching the search budget.', 'The source site also offers uniqueness checks, solution steps, diagonal constraints and other variants. This local entry returns one standard-box solution with a three-million-node budget.', 'Sources: [Sudoku rules and interaction](https://www.dcode.fr/solveur-sudoku), [4×4](https://www.dcode.fr/solveur-sudoku-4x4), [6×6](https://www.dcode.fr/solveur-sudoku-6x6), [12×12](https://www.dcode.fr/solveur-sudoku-12x12).'],
      aka: ['Sudoku', 'Number Place', 'Sudoku solver', 'Sudokids', 'Mini Sudoku', 'Sudozen', 'Sudoku 4x4', 'Sudoku 6x6', 'Sudoku 9x9', 'Sudoku 12x12', '数独', '数独求解器']
    }
  },
  "game-lightsout": {
    zh: {
      what: '标准两态 Lights Out 点灯求解器，支持 2×2 到 10×10 方形盘面，目标为全部熄灭。',
      principle: '按一次格子会翻转本格和上下左右四个邻格，边界外没有格子。`1` 是亮，`0` 是灭；同一位置按两次抵消，点击顺序不影响最终状态。\n\n把每种点击的影响写成二进制矩阵后，在 $\\mathbb{F}_2$ 上做高斯消元。本地实现把自由变量设为零，给出一个可行点击方案；有自由变量时不保证点击次数最少。',
      usage: '“编辑盘面”时点击只切换一个格子的亮灭，便于照题面录入。“试玩”时点击按十字规则翻转五格，可实际玩游戏。方向键移动焦点，空格键点击当前格，`Ctrl+Enter` 求解。\n\n旧文本输入仍是每行一串 `0/1`：\n\n```text\n010\n111\n010\n```\n\n输出中的 `1` 表示应点击的位置，`0` 表示无需点击；输出格子不是求解后的亮灭状态。',
      formulas: [{ tex: 'A\\mathbf{x}\\equiv\\mathbf{b}\\pmod{2}', caption: 'b 是初始灯阵；A 的每列描述一次点击的影响；x 是需要点击的位置。' }, { tex: '\\mathbf{b}+A\\mathbf{x}\\equiv\\mathbf{0}\\pmod{2}', caption: '把输出点击方案应用到初始盘面后，应全部熄灭。' }],
      examples: [{ in: '010\n111\n010', out: '000\n010\n000\n共点击 1 次', desc: '只点中心一次即可熄灭全部五盏灯。', run: { dir: 'run', match: 'exact' } }],
      tips: ['全 0 盘面是合法的已完成状态，不是缺少输入。', '有些盘面无解。原站支持矩形、多态和自定义邻域，本地入口仅支持两态方阵与固定十字邻域。', '存在自由变量时，输出是自由变量置零的一个可行解，不保证点击次数最少。', '来源：[Lights Out 规则、矩阵解法与变体](https://www.dcode.fr/solveur-lights-out)。'],
      aka: ['Lights Out', 'Lights Out solver', 'Flip Tiles', 'Light toggle puzzle', 'Lights Out 3x3', 'Lights Out 4x4', 'Lights Out 5x5', '点灯游戏', '关灯游戏', '灭灯游戏', '点灯求解器', '翻灯谜题']
    },
    en: {
      what: 'A standard two-state Lights Out solver for square boards from 2×2 to 10×10. The target is all lights off.',
      principle: 'A press toggles its own cell and the four orthogonal neighbours. Cells outside the board do not exist. `1` means on and `0` means off. Pressing twice cancels, and the order of presses does not affect the final state.\n\nThe solver performs Gaussian elimination over $\\mathbb{F}_2$. It sets free variables to zero and returns one valid click pattern; it does not minimize the number of presses when several solutions exist.',
      usage: 'In Edit board, clicking toggles only that cell so that you can enter a puzzle. In Play, clicking uses the five-cell cross rule. Arrow keys move focus, Space presses the selected cell, and `Ctrl+Enter` solves.\n\nThe old text format is still one binary row per line:\n\n```text\n010\n111\n010\n```\n\nA `1` in the result marks a cell to press. The result is a click pattern, not the final light state.',
      formulas: [{ tex: 'A\\mathbf{x}\\equiv\\mathbf{b}\\pmod{2}', caption: 'b is the starting board, each column of A is one press effect, and x marks the cells to press.' }, { tex: '\\mathbf{b}+A\\mathbf{x}\\equiv\\mathbf{0}\\pmod{2}', caption: 'Applying the returned pattern to the starting board turns every light off.' }],
      examples: [{ in: '010\n111\n010', out: '000\n010\n000\n共点击 1 次', desc: 'Press the centre once. The current algorithm keeps its Chinese count line in both interface languages.', run: { dir: 'run', match: 'exact' } }],
      tips: ['An all-zero board is a valid solved state, not missing input.', 'Some boards have no solution. The source site also supports rectangles, more than two states and custom neighbourhoods; this local entry implements only binary square boards and the fixed cross.', 'With free variables, the result is one valid solution with those variables set to zero, not a certified minimum-press solution.', 'Source: [Lights Out rules, matrix solution and variants](https://www.dcode.fr/solveur-lights-out).'],
      aka: ['Lights Out', 'Lights Out solver', 'Flip Tiles', 'Light toggle puzzle', 'Lights Out 3x3', 'Lights Out 4x4', 'Lights Out 5x5', '点灯游戏', '关灯游戏', '灭灯游戏', '点灯求解器', '翻灯谜题']
    }
  },
  "game-taquin": {
    zh: {
      what: '数字滑块拼图求解器：3×3 为八数码，4×4 为十五数码，5×5 为二十四数码。每盘恰好有一个空格。',
      principle: '数字方块只能与上下左右相邻的空格交换。这里的固定目标是按行排列 `1…N²−1`，空格在右下角。求解器先检查排列奇偶性，再用曼哈顿距离引导 IDA* 搜索。\n\n盘面可解并不代表预算内一定能找到路径。搜索有节点预算和 80 步深度上限；5×5 难题尤其可能超限。',
      usage: '在“编辑盘面”逐格填写全部数字，`0` 表示唯一空格；不能重复数字，也不能缺格。“试玩”时点击与空格相邻的数字即可移动。输出列出的数字依次点击，便可沿求解路径还原。\n\n文本导入和旧脚本格式保留空格分隔整数，10、11 等数值各占一个格；行间也可使用 `/`，`_` 可表示空格。4×4 示例：\n\n```text\n1 2 3 4\n5 6 7 8\n9 10 11 12\n13 14 0 15\n```',
      formulas: [{ tex: 'h=\\sum_{v\\ne 0}\\left(|r_v-r_v^*|+|c_v-c_v^*|\\right)', caption: '曼哈顿距离是每个数字与其目标位置的行、列距离之和，不计算空格。' }, { tex: 'N\\text{ 为偶数}:\\quad (I+R)\\bmod 2=1', caption: 'I 是忽略空格的逆序数，R 是空格自底向上数的行号；奇数边长时要求 I 为偶数。此条件针对右下角为空的按行递增目标。' }],
      examples: [{ in: '1 2 3 4\n5 6 7 8\n9 10 11 12\n13 14 0 15', param: 'size=4, budget=10000', out: '15\n共 1 步', desc: '点击数字 15 一次；结果另附搜索节点数。', run: { dir: 'run', params: { size: '4', budget: '10000' }, match: 'contains' } }],
      tips: ['尺寸参数 `0` 是自动识别；棋盘控件始终提供完整的 3×3、4×4 或 5×5 数据。', '原站还支持矩形、其他目标顺序和自定义目标。本地入口目前只支持方形与按行递增目标。', '“清空棋盘”会留下待填写格，不能把它们全部当作空格 0。恢复到标准目标请使用“还原棋盘”。', '来源：[滑块拼图规则与搜索方法](https://www.dcode.fr/solveur-taquin)、[3×3](https://www.dcode.fr/solveur-taquin-3x3)、[4×4](https://www.dcode.fr/solveur-taquin-4x4)、[5×5](https://www.dcode.fr/solveur-taquin-5x5)。'],
      aka: ['Taquin', 'Sliding puzzle', 'N-puzzle', '8-puzzle', 'Eight puzzle', '15-puzzle', 'Fifteen puzzle', '24-puzzle', '数字华容道', '八数码', '十五数码', '二十四数码']
    },
    en: {
      what: 'A numbered sliding-puzzle solver: the 3×3 eight puzzle, 4×4 fifteen puzzle and 5×5 twenty-four puzzle, each with exactly one empty cell.',
      principle: 'A tile moves only by swapping with an orthogonally adjacent empty cell. This entry uses a fixed goal: `1…N²−1` in row order, followed by the empty cell at the bottom right. It checks permutation parity, then uses IDA* with Manhattan distance.\n\nA solvable position may still exceed the node budget or the 80-move depth limit. Difficult 5×5 positions are especially demanding.',
      usage: 'In Edit board, enter every tile once; `0` is the only empty tile. Duplicates and missing cells are rejected. In Play, click a tile next to the empty cell to move it. The output lists the numbered tiles to click in order.\n\nText import and old scripts use space-separated integers. Multi-digit values such as 10 and 11 remain individual cells. `/` may separate rows and `_` may denote the empty tile. A 4×4 example:\n\n```text\n1 2 3 4\n5 6 7 8\n9 10 11 12\n13 14 0 15\n```',
      formulas: [{ tex: 'h=\\sum_{v\\ne 0}\\left(|r_v-r_v^*|+|c_v-c_v^*|\\right)', caption: 'Manhattan distance sums each numbered tile’s row and column distance from its goal, excluding the empty cell.' }, { tex: 'N\\text{ even}:\\quad (I+R)\\bmod 2=1', caption: 'I counts inversions without the empty tile; R counts its row from the bottom. For odd N, I must be even. These conditions assume the row-ascending goal with the blank at bottom right.' }],
      examples: [{ in: '1 2 3 4\n5 6 7 8\n9 10 11 12\n13 14 0 15', param: 'size=4, budget=10000', out: '15\n共 1 步', desc: 'Click tile 15 once. The current solver retains Chinese report text and also includes a search-node count.', run: { dir: 'run', params: { size: '4', budget: '10000' }, match: 'contains' } }],
      tips: ['A size parameter of `0` means automatic detection. The board editor always supplies a complete 3×3, 4×4 or 5×5 position.', 'The source site also supports rectangles and other or custom target orders. This local operation currently supports only square boards with the row-ascending goal.', 'Clear board leaves cells waiting for input; it does not turn every cell into a zero tile. Use Reset puzzle for the solved goal.', 'Sources: [Sliding-puzzle rules and search](https://www.dcode.fr/solveur-taquin), [3×3](https://www.dcode.fr/solveur-taquin-3x3), [4×4](https://www.dcode.fr/solveur-taquin-4x4), [5×5](https://www.dcode.fr/solveur-taquin-5x5).'],
      aka: ['Taquin', 'Sliding puzzle', 'N-puzzle', '8-puzzle', 'Eight puzzle', '15-puzzle', 'Fifteen puzzle', '24-puzzle', '数字华容道', '八数码', '十五数码', '二十四数码']
    }
  }
};
