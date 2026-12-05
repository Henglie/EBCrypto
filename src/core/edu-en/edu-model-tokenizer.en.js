export default {
  "modelTokenizer": {
    "what": "A **model tokenizer** converts text to integer token IDs and decodes IDs with the same tokenizer. This is encoding, not encryption. **Python · local bridge** marks this operation as a local Python integration. No tokenizer library, vocabulary or model weights are bundled.",
    "principle": "BPE, WordPiece, Unigram and byte tokenization use different rules. Vocabulary, pre-tokenization, normalization, ordinary added tokens and special-token definitions determine the result. A brand name or matching integer IDs do not prove compatibility.\n\nA character can span multiple byte tokens. Decode the complete sequence. Native tokenizers may normalize whitespace, case or Unicode and may omit control-token spellings, so arbitrary text round trips are not necessarily lossless.",
    "usage": "Inspect the local tokenizer environment, select Python and an existing cached model, or enter a local model directory, tokenizer.json, raw SentencePiece file or tiktoken encoding name. Encode text to a JSON ID array; decode IDs to text. A details report can be decoded when its source, model and revision match.\n\nTransformers reads local assets only with remote code disabled. Raw tokenizer.json and SentencePiece interfaces do not imply model-specific wrappers or chat templates. ByT5 can use the installed Transformers class defaults or local configuration.\n\nSpecial-token text is rejected by default; literal and recognize policies are explicit. No BOS/EOS is automatically inserted. Default decoding follows the installed library. Strict UTF-8 is available only for verified complete byte mappings. Native decoding may replace or ignore invalid bytes or omit controls; backend details identify this behavior.\n\nLimits: 64 KiB UTF-8 text, 65536 IDs, 1 MiB JSON/output, 4096 detailed tokens and 32 MiB per vocabulary file. Jobs are cancellable. Missing dependencies or cached vocabularies produce an explicit error without downloading assets.",
    "examples": [
      {
        "in": "Hello",
        "param": "source=byt5, model=byt5, encode; local Transformers required",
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
        "caption": "ByT5 ordinary byte IDs. Special IDs follow the installed configuration."
      }
    ],
    "tips": [
      "Inspection reads installation metadata and local cache directories. A reported version is not proof that every library imports or executes successfully.",
      "A missing tiktoken cache never triggers a download. Manage local libraries and vocabulary files separately.",
      "Bare-text token counts are not API billing counts. Model inference, chat templates, images and audio are excluded.",
      "WordPiece, normalizing tokenizers and raw SentencePiece do not guarantee exact text reconstruction. JSON IDs are the token result.",
      "Sources: https://github.com/huggingface/transformers · https://github.com/huggingface/tokenizers · https://github.com/google/sentencepiece · https://github.com/openai/tiktoken"
    ],
    "aka": [
      "model tokenizer",
      "tokenizer",
      "token IDs",
      "token ID encoding",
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
      "token inspection",
      "vocabulary IDs"
    ]
  }
};
