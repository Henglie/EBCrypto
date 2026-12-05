# Model tokenizer

**Text / transport encoding → Model tokenizer** is a regular encoding/decoding workbench backed by the local Python bridge. Its **Python · local bridge** menu tag identifies this dependency. It accepts parameters, returns actual text or JSON token IDs, supports detailed output and participates in linear recipes. It does not launch a separate GUI.

No tokenizer library, vocabulary or model weights are included in the application or its offline packs. Click **Inspect local tokenizer environment** to inspect installed Python environments and existing caches, or use **Local environment tools** to view dependency metadata and installation commands. Nothing is installed or downloaded by detection or execution, and startup does not run tokenizer detection.

| Backend | Selection | Scope |
|---|---|---|
| Transformers | Existing cached model and revision, or local directory | Installed tokenizer wrapper; local files only; remote code disabled |
| tokenizers | Local tokenizer.json file | Raw backend without a model wrapper, automatic BOS/EOS, padding or truncation |
| tiktoken | Encoding name | Installed encoding implementation plus existing validated cache |
| SentencePiece | Local raw .model file | Native raw model; not a model-specific or ChatGLM wrapper |
| ByT5 | byt5 or local configuration directory | Installed Transformers class defaults or local configuration |

Select an interpreter or use automatic selection, select a backend and model, then encode or decode. Model names do not prove compatibility; use the same local assets and configuration for both directions. Own detailed reports include source/model/revision and can be passed back to decode. Mismatched reports are rejected.

Built-in name suggestions include DeepSeek, Qwen, Kimi, GLM and other recorded model repositories, plus tiktoken encodings. Choosing a name fills editable parameters; it neither downloads a vocabulary nor claims that its required local assets or custom wrapper are available. Model names and local paths can also be entered manually.

Special-token text is rejected by default. Literal and recognize policies are explicit, no BOS/EOS tokens are added automatically, and decoding can skip actual special tokens. Ordinary added tokens remain ordinary. Unsupported policies return an explicit error.

Default decoding follows the installed library. Normalization, unknown tokens, control tokens, spacing and invalid-byte behavior may differ between libraries. Strict UTF-8 is supported only for backends with a verified complete byte representation; unsupported strict decoding is rejected. Native ByT5 may ignore malformed bytes, and native SentencePiece has its own replacement behavior. Token IDs, rather than arbitrary reconstructed text, are the exact tokenizer output. Token counts do not estimate API billing or include chat templates, images or audio.

Limits are 64 KiB UTF-8 text, 65536 IDs, 1 MiB JSON/output, 4096 detailed tokens and 32 MiB per asset file. Invalid or nonexistent IDs are rejected. Jobs run in a separate local Python process with cancellation and a bounded execution time; repeated requests reuse a single loaded tokenizer. Detection uses the same isolated package-path rules as execution, and reports metadata separately from actual successful execution.

The browser uses the fixed loopback bridge at 127.0.0.1:8181. The Python launcher and native launcher expose the same tokenizer detect/start/job/cancel protocol. Python is located only when this capability is explicitly requested. A static deployment without the local bridge can display the workbench but cannot execute it.

A missing dependency or cached vocabulary produces an error with no implicit network fallback. Installed custom remote Python is never loaded from a model repository. This adapter supports the declared local interfaces; it is not a claim that all model versions, custom wrappers or every installed library version have been tested.
