export default {
  "modelTokenizer": {
    "what": "**模型分词器**将文本转换为整数 token ID，并用同一分词器解码。这是模型输入编码，不是加密。本工具仅调用本机已安装的 Python 库与已有词表，菜单中的 **Python · 本地桥** 标记表示需要本地服务；工具箱不内置分词器、词表或模型权重。",
    "principle": "BPE、WordPiece、Unigram 与字节分词采用不同规则。词表、预分词、规范化、普通 added token 和特殊 token 的定义共同决定结果，不能根据品牌或相同 ID 猜兼容性。\n\n字节分词中一个字符可能跨多个 token；必须处理完整序列。某些模型会规范化空白、大小写或 Unicode，也可能不输出控制 token 的拼写，文本往返并不总是无损。",
    "usage": "点击“检测本机分词器环境”，选择 Python 解释器与已有缓存；也可在参数中填写本地模型目录、tokenizer.json、原始 SentencePiece 文件或 tiktoken 编码名。选择编码并输入文本得到 JSON ID；选择解码并输入 ID 得到文本。明细可原样送入解码，但后端、模型和版本必须一致。\n\nTransformers 只读本地缓存，禁止远程自定义代码；tokenizer.json 与原始 SentencePiece 仅表示该文件的裸分词规则，不能冒充模型的专用包装或聊天模板。ByT5 可使用本机 Transformers 的默认类或本地配置。\n\n默认拒绝特殊 token 字样；可选择作为普通文本或识别特殊 ID，不自动加 BOS/EOS。默认使用 Python 库原生解码；严格 UTF-8 仅在已验证完整字节映射的后端可用。原生解码可能替换、忽略无效字节或省略控制 token，明细说明具体后端。\n\n文本限 64 KiB UTF-8、最多 65536 个 ID、JSON 与输出限 1 MiB、明细限4096项、单个词表文件限32 MiB。执行可取消，词表只从本地读取，缺少依赖或缓存会明确报错。",
    "examples": [
      {
        "in": "Hello",
        "param": "source=byt5, model=byt5, encode；需本机Transformers",
        "out": "[75,104,111,111,114]"
      },
      {
        "in": "[75,104,111,111,114]",
        "param": "source=byt5, model=byt5, decode",
        "out": "Hello"
      }
    ],
    "formulas": [
      {
        "tex": "t_i=b_i+3,\\quad b_i\\in\\{0,\\ldots,255\\}",
        "caption": "ByT5 的普通字节 ID 偏移；特殊 ID 另按本机实际配置处理。"
      }
    ],
    "tips": [
      "检测仅检查本机安装元数据与缓存目录；显示版本不代表已验证每个库可导入。实际执行会再确认。",
      "tiktoken 缓存缺失不会触发下载；可在本机环境页查看依赖及安装命令。安装包和模型词表由用户另行管理。",
      "裸文本 token 数量不等于聊天 API 计费；不执行模型推理、聊天模板、图片或音频处理。",
      "WordPiece、规范化模型、原始 SentencePiece 等不保证解码原样恢复文本。原始 ID 序列才是分词结果。",
      "来源：https://github.com/huggingface/transformers · https://github.com/huggingface/tokenizers · https://github.com/google/sentencepiece · https://github.com/openai/tiktoken"
    ],
    "aka": [
      "模型分词器",
      "分词器编解码",
      "tokenizer",
      "token IDs",
      "token ID 编码",
      "BPE tokenizer",
      "WordPiece",
      "Unigram",
      "SentencePiece",
      "ByT5",
      "Transformers tokenizer",
      "DeepSeek tokenizer",
      "tiktoken",
      "o200k_base",
      "token counting",
      "token inspection"
    ]
  }
};
