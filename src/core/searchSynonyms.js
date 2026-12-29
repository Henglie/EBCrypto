/*
 * searchSynonyms.js — 搜索语义同义词（只改检索，不改 op 名）。
 *
 * 目标（恒烈 2026-10-22）：搜「图像 / 图片 / 照片 / 截图」任意一个都能找到另一类；
 * 视频、音频、文本、编码、加密、哈希、压缩、隐写等同理。
 *
 * 两组数据：
 *   anchors —— 强特征词：op 名称/描述里出现它，才把整组别名注入该 op 的检索别名；
 *   words   —— 组内全部词（含 anchors + 弱别名 + 英文/简繁）。
 * 这样「片段」这种弱词只参与查询扩展，不会因为某条字符串描述含「片段」就误判成视频 op。
 */

const GROUPS = [
  {
    key: "image",
    anchors: ["图像", "图片", "照片", "截图", "image", "photo", "picture", "screenshot"],
    words: ["图像", "图片", "照片", "截图", "截屏", "相册", "圖像", "圖片", "照片", "截圖", "相冊", "image", "photo", "picture", "screenshot", "img", "pic"],
  },
  {
    key: "video",
    anchors: ["视频", "影片", "录像", "短片", "video", "movie", "clip", "film"],
    words: ["视频", "影片", "短片", "录像", "片段", "视频片段", "影像", "影视", "視頻", "錄像", "video", "movie", "clip", "film", "footage"],
  },
  {
    key: "audio",
    anchors: ["音频", "声音", "音乐", "录音", "语音", "audio", "sound", "music", "voice"],
    words: ["音频", "声音", "音乐", "录音", "语音", "音頻", "錄音", "audio", "sound", "music", "voice", "recording"],
  },
  {
    key: "text",
    anchors: ["文本", "文字", "字符串", "text", "string"],
    words: ["文本", "文字", "字符串", "字串", "纯文本", "純文本", "text", "string", "txt"],
  },
  {
    key: "encode",
    anchors: ["编码", "转码", "encode", "encoding", "transcode"],
    words: ["编码", "转码", "编码转换", "編碼", "轉碼", "encode", "encoding", "transcode", "convert"],
  },
  {
    key: "decode",
    anchors: ["解码", "译码", "decode"],
    words: ["解码", "还原", "反解", "译码", "解碼", "還原", "decode"],
  },
  {
    key: "code",
    anchors: ["代码", "源码", "脚本", "source", "script"],
    words: ["代码", "源码", "源代码", "脚本", "代碼", "源碼", "source", "script"],
  },
  {
    key: "encrypt",
    anchors: ["加密", "密码学", "加解密", "密文", "cipher", "encrypt", "crypto"],
    words: ["加密", "密码", "密码学", "加解密", "密文", "密碼", "密碼學", "cipher", "ciphertext", "encrypt", "crypto"],
  },
  {
    key: "decrypt",
    anchors: ["解密", "破译", "decrypt", "decipher"],
    words: ["解密", "破译", "破解", "解譯", "decrypt", "decipher", "crack"],
  },
  {
    key: "password",
    anchors: ["口令", "password", "pwd"],
    words: ["口令", "密码", "password", "pwd", "解压密码", "压缩包密码", "登录密码"],
  },
  {
    key: "hash",
    anchors: ["哈希", "摘要", "散列", "hash", "digest"],
    words: ["哈希", "摘要", "散列", "杂凑", "雜湊", "hash", "digest"],
  },
  {
    key: "compress",
    anchors: ["压缩", "解压", "归档", "compress", "zip", "archive"],
    words: ["压缩", "解压", "解压缩", "压缩包", "打包", "归档", "壓縮", "解壓", "歸檔", "compress", "decompress", "zip", "unzip", "archive"],
  },
  {
    key: "stego",
    anchors: ["隐写", "藏密", "水印", "stego", "steganography", "watermark"],
    words: ["隐写", "隐写术", "藏密", "信息隐藏", "水印", "盲水印", "隱寫", "隱寫術", "stego", "steganography", "watermark"],
  },
  {
    key: "qr",
    anchors: ["二维码", "条码", "qr", "barcode"],
    words: ["二维码", "条码", "条形码", "二维条码", "二維碼", "條碼", "qr", "qrcode", "barcode"],
  },
  {
    key: "radix",
    anchors: ["进制", "基数", "数制", "radix"],
    words: ["进制", "基数", "进位制", "数制", "進制", "基數", "radix", "base"],
  },
  {
    key: "key",
    anchors: ["密钥", "秘钥", "私钥", "公钥", "key"],
    words: ["密钥", "秘钥", "私钥", "公钥", "密鑰", "私鑰", "公鑰", "key", "private key"],
  },
  {
    key: "analysis",
    anchors: ["分析", "识别", "检测", "解析", "扫描", "analyze", "detect", "identify", "scan"],
    words: ["分析", "识别", "检测", "解析", "扫描", "检查", "識別", "檢測", "analyze", "detect", "identify", "scan"],
  },
  {
    key: "forensic",
    anchors: ["取证", "流量", "数据包", "pcap", "forensic", "traffic"],
    words: ["取证", "流量", "流量分析", "数据包", "抓包", "包分析", "取證", "數據包", "pcap", "forensic", "traffic"],
  },
  {
    key: "tryAll",
    anchors: ["尝试所有", "一键尝试", "try-all", "try all", "cryptotryall"],
    words: ["尝试所有", "一键尝试", "一把梭", "密码试解", "嘗試所有", "一鍵嘗試", "try-all", "try all", "tryall", "cryptotryall"],
  },
  {
    key: "base64Stego",
    anchors: ["base64 隐写", "base64steg", "padding 比特隐写", "base64 steganography"],
    words: ["base64隐写", "base64 隐写", "b64隐写", "base64steg", "b64steg", "base64 padding隐写", "填充位隐写", "Base64 隱寫", "base64 stego", "base64 steganography"],
  },
  {
    key: "animatedImage",
    anchors: ["gif 多帧提取", "gifFrames", "stegsolve", "frame browser", "apng", "动图"],
    words: ["动图", "动图分析", "动图分帧", "多帧提取", "分帧", "帧提取", "帧浏览", "gif分帧", "gif帧", "apng", "apng分帧", "動態圖片", "動圖", "animated png", "animated gif", "gif frames", "frame browser"],
  },
  {
    key: "zsteg",
    anchors: ["lsb 深度扫描", "lsbDeep", "隐写检测", "stegoDetect", "zsteg"],
    words: ["zsteg", "zstegscan", "lsb深度扫描", "lsb扫描", "位平面扫描", "png隐写", "png文本块", "png text", "lsb隐写检测", "bitplane scan", "lsb deep scan"],
  },
  {
    key: "progressiveCaesar",
    anchors: ["凯撒密码", "凯撒/rot", "caesar", "递增/递减凯撒"],
    words: ["递增凯撒", "递减凯撒", "变异凯撒", "步长凯撒", "渐进凯撒", "凯撒位移", "凯撒爆破", "遞增凱撒", "progressive caesar", "incremental caesar", "variable shift caesar", "caesar brute"],
  },
  {
    key: "binaryAscii",
    anchors: ["字符↔进制ascii", "asciiRadix", "二进制支持 7/8 位", "char ↔ radix ascii"],
    words: ["二进制", "二进制转文本", "二进制转字符", "二进制ascii", "01串", "比特流", "二進制", "binary", "binary to text", "binary to ascii", "bits to text", "bitstring"],
  },
  {
    key: "zipPseudoEncrypt",
    anchors: ["zip 伪加密", "zipRepair", "伪加密", "fake-encryption"],
    words: ["伪加密", "zip伪加密", "压缩包伪加密", "假加密", "加密位修复", "zip修复", "偽加密", "pseudo encryption", "zip pseudo encryption", "fake encryption", "zip repair"],
  },
  {
    key: "fileCarve",
    anchors: ["文件附加数据剥离", "trailerCarve", "文件雕刻", "foremostCarve", "binwalk", "foremost"],
    words: ["binwalk", "foremost", "文件雕刻", "文件分离", "尾挂", "尾部附加", "尾部剥离", "内嵌文件", "图种", "iend尾挂", "檔案雕刻", "file carving", "trailer carve", "embedded files"],
  },
  {
    key: "ecbPenguin",
    anchors: ["ecbVisualize", "ecb 块频可视化", "ecb 企鹅", "blockModeAudit", "分组密码模式证伪审计"],
    words: ["ecb企鹅", "ecb企鹅检测", "ecb可视化", "ecb块频", "ecb图像", "aes-ecb可视化", "块重复检测", "ECB企鵝", "ecb penguin", "ecb visualizer", "ecb block frequency", "ecb detect"],
  },
  {
    key: "spectrogram",
    anchors: ["音频频谱图", "spectrogram", "短时傅里叶变换", "stft"],
    words: ["频谱", "频谱图", "声谱图", "语谱图", "音频频谱", "音频藏字", "时频图", "stft", "fft频谱", "頻譜", "頻譜圖", "spectrogram", "audio spectrogram", "waterfall", "audacity"],
  },
  {
    key: "crcErrorFix",
    anchors: ["crc 校验和", "通用 crc", "crc32", "crcChecksum", "crcGeneric", "crc32Reverse"],
    words: ["crc纠错", "crc修复", "crc单字节", "crc损坏定位", "crc碰撞", "crc爆破", "crc反推", "crc校验", "CRC糾錯", "crc error fix", "crc correction", "crc single byte", "crc brute", "crc reverse"],
  },
  {
    key: "shamir",
    anchors: ["秘密共享", "secret sharing", "shamir 秘密", "shamir secret", "lagrange interpolation"],
    words: ["shamir", "秘密共享", "门限共享", "阈值共享", "拉格朗日插值", "素数域shamir", "gf(p)", "秘密分享", "shamir secret sharing", "sss", "threshold scheme", "lagrange interpolation"],
  },
  {
    key: "miscTriage",
    anchors: ["miscTriage", "多文件体检", "综合体检", "一键体检", "multi-file triage"],
    words: ["多文件体检", "综合体检", "一键体检", "misc体检", "综合分析", "批量体检", "文件体检", "递归取证", "多檔案體檢", "misc triage", "multi-file triage", "auto triage", "file triage workbench"],
  },
  {
    key: "codebook",
    anchors: ["codebookMap", "码本对照", "已知明文码本", "sm4EcbCodebook", "codebook"],
    words: ["码本", "码本替换", "已知明文码本", "明密文对照", "字典映射", "块查表", "碼本", "codebook", "codebook map", "codebook substitution", "known-plaintext codebook", "ecb codebook"],
  },
  {
    key: "mp3Frame",
    anchors: ["mp3FrameAnalyze", "mp3 帧位", "mp3stego", "mp3 frame"],
    words: ["mp3帧位", "mp3隐写", "mp3帧头", "mp3私有位", "mp3填充位", "mp3边信息", "mp3尾挂", "id3v2", "xing", "lame", "MP3幀位", "mp3 frame stego", "mp3 header bits", "mp3 private bit", "mp3 padding bit", "mp3 ancillary"],
  },
  {
    key: "batchFileTools",
    anchors: ["batchFreqMatrix", "batchCarveConcat", "频率矩阵", "批量尾部剥离", "batch frequency", "batch carve"],
    words: ["频率矩阵", "多文件频率", "批量频率", "首字母拼接", "批量剥离", "尾部拼接", "批量拼接", "碎片重组", "頻率矩陣", "batch frequency matrix", "batch carve concat", "multi-file trailer merge"],
  },
  {
    key: "hajimiCipher",
    anchors: ["hajimiCipher", "哈基密文", "哈基密语", "哈基密密语", "哈基密钥", "哈吉米语"],
    words: ["哈基密文", "哈基密语", "哈基密密语", "哈基密钥", "哈基密语加密器", "哈基米真加密", "哈吉米语", "曼波加密", "哈基米aead", "哈基米chacha20", "哈基米x25519", "hajimi cipher", "hajimi aead", "hajimi whisper", "hajimi key exchange"],
  },
];

const WORD_INDEX = new Map();
for (const g of GROUPS) {
  for (const w of new Set(g.words)) {
    const k = w.toLowerCase();
    const list = WORD_INDEX.get(k);
    if (list) { if (!list.includes(g)) list.push(g); }
    else WORD_INDEX.set(k, [g]);
  }
}

/** 查询词 → 同组全部词（原词保留）。单字符/未收录词原样返回。 */
export function synonymsOf(term) {
  const t = String(term == null ? "" : term).trim().toLowerCase();
  if (!t || t.length < 2) return [t];
  const groups = WORD_INDEX.get(t);
  if (!groups || !groups.length) return [t];
  const out = new Set([t]);
  for (const g of groups) for (const w of g.words) out.add(w);
  return [...out];
}

const WORD_ANCHOR_GROUPS = new Map();
const SPECIAL_WORD_ANCHORS = [];
const PLAIN_ANCHOR_MAP = new Map();

for (let gi = 0; gi < GROUPS.length; gi++) {
  for (const raw of GROUPS[gi].anchors) {
    const a = String(raw || "").toLowerCase();
    if (!a) continue;
    // Pure ASCII alphanumeric/hyphen anchors require word boundaries so "apng" never matches "pcapng"
    if (/^[a-z0-9]+$/.test(a)) {
      let list = WORD_ANCHOR_GROUPS.get(a);
      if (!list) { list = []; WORD_ANCHOR_GROUPS.set(a, list); }
      if (!list.includes(gi)) list.push(gi);
    } else if (/^[a-z0-9_-]+$/.test(a)) {
      const esc = a.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      SPECIAL_WORD_ANCHORS.push({ text: a, re: new RegExp(`(?:^|[^a-z0-9])${esc}(?:$|[^a-z0-9])`), gi });
    } else {
      let list = PLAIN_ANCHOR_MAP.get(a);
      if (!list) { list = []; PLAIN_ANCHOR_MAP.set(a, list); }
      if (!list.includes(gi)) list.push(gi);
    }
  }
}

// Precompute longest-first plain anchor alternation + substring closure so a single RegExp scan is exact.
const PLAIN_ANCHORS_SORTED = [...PLAIN_ANCHOR_MAP.keys()].sort((a, b) => b.length - a.length);
const PLAIN_CLOSURE = new Map();
for (const a of PLAIN_ANCHORS_SORTED) {
  const gs = new Set();
  for (const [b, list] of PLAIN_ANCHOR_MAP) {
    if (a.includes(b)) for (const gi of list) gs.add(gi);
  }
  PLAIN_CLOSURE.set(a, [...gs]);
}
const PLAIN_ANCHOR_RE = PLAIN_ANCHORS_SORTED.length
  ? new RegExp(PLAIN_ANCHORS_SORTED.map((a) => a.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "g")
  : null;
const ASCII_TOKEN_RE = /[a-z0-9]+/g;

/** 按 op 名称/描述/原别名里的强特征词，把同组别名注入检索别名（不改 op 名）。 */
export function expandAliases(text, baseAka = []) {
  const hay = String(text == null ? "" : text).toLowerCase();
  const matched = new Uint8Array(GROUPS.length);
  let hitCount = 0;

  // 1. Single pass for all pure alphanumeric ASCII word anchors
  ASCII_TOKEN_RE.lastIndex = 0;
  let m;
  while ((m = ASCII_TOKEN_RE.exec(hay)) !== null) {
    const gs = WORD_ANCHOR_GROUPS.get(m[0]);
    if (gs) {
      for (let i = 0; i < gs.length; i++) {
        const gi = gs[i];
        if (!matched[gi]) { matched[gi] = 1; hitCount++; }
      }
    }
  }

  // 2. Rare hyphen/underscore ASCII word anchors
  for (let i = 0; i < SPECIAL_WORD_ANCHORS.length; i++) {
    const sw = SPECIAL_WORD_ANCHORS[i];
    if (!matched[sw.gi] && hay.indexOf(sw.text) !== -1 && sw.re.test(hay)) {
      matched[sw.gi] = 1;
      hitCount++;
    }
  }

  // 3. Single pass for all Chinese / multi-word plain anchors (with overlap advance)
  if (PLAIN_ANCHOR_RE) {
    PLAIN_ANCHOR_RE.lastIndex = 0;
    while ((m = PLAIN_ANCHOR_RE.exec(hay)) !== null) {
      const gs = PLAIN_CLOSURE.get(m[0]);
      if (gs) {
        for (let i = 0; i < gs.length; i++) {
          const gi = gs[i];
          if (!matched[gi]) { matched[gi] = 1; hitCount++; }
        }
      }
      if (m[0].length > 1) PLAIN_ANCHOR_RE.lastIndex = m.index + 1;
    }
  }

  if (!hitCount) return [...new Set(baseAka)];
  const out = new Set(baseAka);
  for (let gi = 0; gi < GROUPS.length; gi++) {
    if (!matched[gi]) continue;
    const words = GROUPS[gi].words;
    for (let j = 0; j < words.length; j++) out.add(words[j]);
  }
  return [...out];
}

export { GROUPS as SYNONYM_GROUPS };

export default { synonymsOf, expandAliases, SYNONYM_GROUPS: GROUPS };
