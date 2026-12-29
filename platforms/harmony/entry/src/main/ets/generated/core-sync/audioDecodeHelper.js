/*
 * audioDecodeHelper.js — 纯前端非 WAV 音频统一转标准单声道 16-bit PCM WAV 适配层。
 *
 * 依据标准：
 *   - Microsoft / IBM RIFF WAVE 格式规范（Multimedia Programming Interface and Data Specifications 1.0，PCM AudioFormat=1）
 *   - W3C Web Audio API（AudioContext / OfflineAudioContext.prototype.decodeAudioData）
 *
 * 设计定位：
 *   - 零 UI / DOM 依赖、零网络外发、纯模块函数，可供音频分析/隐写/频谱/DTMF/SSTV 等算子直接复用。
 *   - 输入若已是合法 RIFF WAVE（isWavBytes），原样返回零拷贝；
 *   - 输入若为 MP3 / OGG / M4A / FLAC / MP4 等浏览器支持的封装音轨，则利用运行环境提供的
 *     AudioContext / webkitAudioContext（或 OfflineAudioContext）在本地解码并混音为单声道 16-bit PCM WAV；
 *   - 在无 Web Audio 上下文的运行环境（如纯 Node.js）中显式抛出清晰提示，绝不静默伪造数据。
 */

const MAX_DECODE_INPUT_BYTES = 128 * 1024 * 1024; // 128 MiB 输入上限保护
const MAX_MONO_WAV_SAMPLES = 64 * 1024 * 1024;    // 64M 样本（128 MiB PCM）上限保护

/**
 * 将 Uint8Array / ArrayBuffer / TypedArray 归一化为 Uint8Array。
 * @param {Uint8Array|ArrayBuffer|ArrayBufferView} src
 * @returns {Uint8Array}
 */
function normalizeBytes(src) {
  if (src instanceof Uint8Array) return src;
  if (src instanceof ArrayBuffer) return new Uint8Array(src);
  if (ArrayBuffer.isView(src)) {
    return new Uint8Array(src.buffer, src.byteOffset, src.byteLength);
  }
  throw new TypeError("音频输入必须是 Uint8Array、ArrayBuffer 或 ArrayBufferView");
}

/**
 * 判断字节序列是否为 RIFF WAVE（WAV）音频头。
 * 依据 RIFF/WAVE 规范：前 4 字节为 "RIFF" (0x52494646)，偏移 8..11 为 "WAVE" (0x57415645)。
 * @param {Uint8Array|ArrayBuffer|ArrayBufferView} bytes
 * @returns {boolean}
 */
export function isWavBytes(bytes) {
  if (!bytes) return false;
  let u8;
  try {
    u8 = normalizeBytes(bytes);
  } catch {
    return false;
  }
  return (
    u8.length >= 12 &&
    u8[0] === 0x52 && u8[1] === 0x49 && u8[2] === 0x46 && u8[3] === 0x46 && // RIFF
    u8[8] === 0x57 && u8[9] === 0x41 && u8[10] === 0x56 && u8[11] === 0x45  // WAVE
  );
}

/**
 * 按魔数识别常见音频/音视频容器类型（辅助诊断用）。
 * @param {Uint8Array|ArrayBuffer|ArrayBufferView} bytes
 * @returns {string} 容器标识（wav/mp3/ogg/flac/mp4/webm/aiff/amr/unknown）
 */
export function detectAudioContainer(bytes) {
  if (!bytes) return "unknown";
  let u8;
  try {
    u8 = normalizeBytes(bytes);
  } catch {
    return "unknown";
  }
  if (isWavBytes(u8)) return "wav";
  if (u8.length >= 3 && u8[0] === 0x49 && u8[1] === 0x44 && u8[2] === 0x33) return "mp3"; // ID3
  if (u8.length >= 2 && u8[0] === 0xff && (u8[1] & 0xe0) === 0xe0) return "mp3";          // MPEG sync
  if (u8.length >= 4 && u8[0] === 0x4f && u8[1] === 0x67 && u8[2] === 0x67 && u8[3] === 0x53) return "ogg"; // OggS
  if (u8.length >= 4 && u8[0] === 0x66 && u8[1] === 0x4c && u8[2] === 0x61 && u8[3] === 0x43) return "flac"; // fLaC
  if (u8.length >= 12 && u8[4] === 0x66 && u8[5] === 0x74 && u8[6] === 0x79 && u8[7] === 0x70) return "mp4"; // ftyp (m4a/mp4)
  if (u8.length >= 4 && u8[0] === 0x1a && u8[1] === 0x45 && u8[2] === 0xdf && u8[3] === 0xa3) return "webm"; // EBML/WebM/Matroska
  if (
    u8.length >= 12 &&
    u8[0] === 0x46 && u8[1] === 0x4f && u8[2] === 0x52 && u8[3] === 0x4d && // FORM
    u8[8] === 0x41 && u8[9] === 0x49 && u8[10] === 0x46 && (u8[11] === 0x46 || u8[11] === 0x43) // AIFF/AIFC
  ) return "aiff";
  if (
    u8.length >= 6 &&
    u8[0] === 0x23 && u8[1] === 0x21 && u8[2] === 0x41 && u8[3] === 0x4d && u8[4] === 0x52 && u8[5] === 0x0a
  ) return "amr";
  return "unknown";
}

/**
 * 将归一化的浮点单声道样本（范围 [-1, 1]）编码为标准 44 字节头 + 16-bit 小端有符号 PCM WAV 字节。
 * @param {Float32Array|Float64Array|ArrayLike<number>} samplesFloat32 单声道样本序列
 * @param {number} [sampleRate=44100] 采样率（Hz，1..384000）
 * @returns {Uint8Array}
 */
export function encodeMonoWav(samplesFloat32, sampleRate = 44100) {
  if (!samplesFloat32 || typeof samplesFloat32.length !== "number") {
    throw new TypeError("encodeMonoWav: samplesFloat32 必须是 Float32Array 或类数组数值序列");
  }
  const sr = Math.floor(Number(sampleRate));
  if (!Number.isFinite(sr) || sr < 1 || sr > 384000) {
    throw new RangeError(`encodeMonoWav: 非法采样率 ${sampleRate}（有效范围 1..384000 Hz）`);
  }
  const numSamples = samplesFloat32.length >>> 0;
  if (numSamples > MAX_MONO_WAV_SAMPLES) {
    throw new RangeError(`encodeMonoWav: 样本数 ${numSamples} 超出安全上限 ${MAX_MONO_WAV_SAMPLES}`);
  }

  const dataByteLength = numSamples * 2;
  const wav = new Uint8Array(44 + dataByteLength);
  const view = new DataView(wav.buffer);

  // RIFF chunk descriptor
  wav[0] = 0x52; wav[1] = 0x49; wav[2] = 0x46; wav[3] = 0x46; // "RIFF"
  view.setUint32(4, 36 + dataByteLength, true);
  wav[8] = 0x57; wav[9] = 0x41; wav[10] = 0x56; wav[11] = 0x45; // "WAVE"

  // fmt sub-chunk (PCM, 16 bytes)
  wav[12] = 0x66; wav[13] = 0x6d; wav[14] = 0x74; wav[15] = 0x20; // "fmt "
  view.setUint32(16, 16, true);     // Subchunk1Size = 16 for PCM
  view.setUint16(20, 1, true);      // AudioFormat = 1 (PCM)
  view.setUint16(22, 1, true);      // NumChannels = 1 (Mono)
  view.setUint32(24, sr, true);     // SampleRate
  view.setUint32(28, sr * 2, true); // ByteRate = SampleRate * NumChannels * BitsPerSample/8
  view.setUint16(32, 2, true);      // BlockAlign = NumChannels * BitsPerSample/8
  view.setUint16(34, 16, true);     // BitsPerSample = 16

  // data sub-chunk
  wav[36] = 0x64; wav[37] = 0x61; wav[38] = 0x74; wav[39] = 0x61; // "data"
  view.setUint32(40, dataByteLength, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const raw = samplesFloat32[i];
    const s = Number.isFinite(raw) ? (raw < -1 ? -1 : raw > 1 ? 1 : raw) : 0;
    const pcm = s < 0 ? Math.max(-32768, Math.round(s * 32768)) : Math.min(32767, Math.round(s * 32767));
    view.setInt16(offset, pcm, true);
    offset += 2;
  }
  return wav;
}

/**
 * 将多声道 AudioBuffer 均权混音为单声道 Float32Array。
 * @param {{ numberOfChannels: number, length: number, getChannelData(ch: number): Float32Array }} audioBuffer
 * @returns {Float32Array}
 */
export function mixAudioBufferToMono(audioBuffer) {
  if (!audioBuffer || typeof audioBuffer.getChannelData !== "function") {
    throw new TypeError("mixAudioBufferToMono: 无效的 AudioBuffer 对象");
  }
  const chCount = Math.max(1, audioBuffer.numberOfChannels | 0);
  const len = audioBuffer.length >>> 0;
  if (len > MAX_MONO_WAV_SAMPLES) {
    throw new RangeError(`音频解码后样本数 ${len} 超出安全上限 ${MAX_MONO_WAV_SAMPLES}`);
  }
  const mono = new Float32Array(len);
  if (chCount === 1) {
    mono.set(audioBuffer.getChannelData(0));
    return mono;
  }
  const inv = 1 / chCount;
  for (let c = 0; c < chCount; c++) {
    const data = audioBuffer.getChannelData(c);
    for (let i = 0; i < len; i++) mono[i] += data[i] * inv;
  }
  return mono;
}

/**
 * 兼容 Promise 与旧式回调的 decodeAudioData 调用封装。
 * @param {object} ctx AudioContext / OfflineAudioContext 实例
 * @param {ArrayBuffer} arrayBuffer 待解码音频副本（调用后可能被浏览器 detach）
 * @returns {Promise<AudioBuffer>}
 */
function decodeWithContext(ctx, arrayBuffer) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const ok = (buf) => { if (!settled) { settled = true; resolve(buf); } };
    const fail = (err) => { if (!settled) { settled = true; reject(err || new Error("decodeAudioData 解码失败")); } };
    try {
      const ret = ctx.decodeAudioData(arrayBuffer, ok, fail);
      if (ret && typeof ret.then === "function") {
        ret.then(ok, fail);
      }
    } catch (err) {
      fail(err);
    }
  });
}

/**
 * 确保返回合法的 WAV 字节：
 * - 若输入已是 RIFF WAVE，原样返回；
 * - 若为非 WAV（如 MP3 / OGG / M4A / FLAC / MP4 音轨），使用浏览器 AudioContext / OfflineAudioContext
 *   本地解码并混音为单声道 16-bit PCM WAV 字节；
 * - 若当前环境无 Web Audio API（如 Node.js CLI），抛出清晰指引错误。
 *
 * @param {Uint8Array|ArrayBuffer|ArrayBufferView} bytes 原始音频字节
 * @param {{ audioContext?: object, sampleRate?: number }} [options] 可选配置（可注入自定义 AudioContext 便于测试）
 * @returns {Promise<Uint8Array>}
 */
export async function ensureWavBytes(bytes, options = {}) {
  const u8 = normalizeBytes(bytes);
  if (u8.length === 0) {
    throw new Error("音频数据为空，无法解码为 WAV");
  }
  if (isWavBytes(u8)) {
    return u8;
  }
  if (u8.length > MAX_DECODE_INPUT_BYTES) {
    throw new RangeError(`音频字节长度 ${u8.length} 超出本地解码安全上限（${MAX_DECODE_INPUT_BYTES} 字节）`);
  }

  const container = detectAudioContainer(u8);
  const injectedCtx = options && options.audioContext ? options.audioContext : null;

  let ctx = injectedCtx;
  let ownsCtx = false;
  if (!ctx) {
    const AudioCtx = globalThis.AudioContext || globalThis.webkitAudioContext;
    const OfflineCtx = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
    if (typeof AudioCtx === "function") {
      try {
        ctx = new AudioCtx();
        ownsCtx = true;
      } catch {
        ctx = null;
      }
    }
    if (!ctx && typeof OfflineCtx === "function") {
      const fallbackRate = Math.floor(Number(options && options.sampleRate)) || 44100;
      ctx = new OfflineCtx(1, 1, fallbackRate);
      ownsCtx = false;
    }
  }

  if (!ctx || typeof ctx.decodeAudioData !== "function") {
    throw new Error(
      `检测到非 WAV 音频（识别容器：${container}），但当前运行环境缺少浏览器 Web Audio API（AudioContext / OfflineAudioContext），` +
      `无法自动转码为 PCM WAV。请在浏览器页面中使用，或先使用音频工具转换为标准 WAV（RIFF/WAVE PCM）后重试。`
    );
  }

  // 复制独立 ArrayBuffer，避免 decodeAudioData detach 调用方底层缓冲区
  const copyBuf = u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength);
  try {
    const audioBuffer = await decodeWithContext(ctx, copyBuf);
    const mono = mixAudioBufferToMono(audioBuffer);
    const outRate = Number.isFinite(audioBuffer.sampleRate) && audioBuffer.sampleRate > 0
      ? Math.round(audioBuffer.sampleRate)
      : (Math.floor(Number(options && options.sampleRate)) || 44100);
    return encodeMonoWav(mono, outRate);
  } catch (err) {
    const msg = err && err.message ? err.message : String(err);
    throw new Error(`浏览器音频解码失败（容器：${container}，无法转为单声道 PCM WAV）：${msg}`);
  } finally {
    if (ownsCtx && ctx && typeof ctx.close === "function") {
      try {
        await ctx.close();
      } catch {
        /* 忽略已关闭上下文异常 */
      }
    }
  }
}

export default {
  isWavBytes,
  detectAudioContainer,
  encodeMonoWav,
  mixAudioBufferToMono,
  ensureWavBytes,
};
