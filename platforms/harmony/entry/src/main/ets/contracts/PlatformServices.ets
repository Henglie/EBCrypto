/*
 * PlatformServices.ets — Frozen HarmonyOS platform service boundary contracts and
 * Stage-model @kit.* adapters.
 *
 * Keeps core cryptographic/encoding logic 100% decoupled from HarmonyOS UIAbility,
 * filesystem, pasteboard, preferences, zlib, and OS cryptographic random APIs.
 *
 * Security & API 12+ invariants:
 * - Zero silent network calls; no network service is exposed by default.
 * - Sensitive keys (private keys, passphrases, secrets, raw seeds) are refused by
 *   StorageService and must remain ephemeral in memory.
 * - Direct background pasteboard.getData() is NOT invoked; reading system clipboard
 *   requires an explicit API 12+ PasteButton security-component gesture.
 * - File picker enforces strict file://docs/ URI allowlist, <= 16 MiB binary budget,
 *   deterministic fd cleanup on error/background/destroy, and URI non-leakage to core.
 * - Cross-device system capabilities are guarded explicitly with canIUse(...).
 */

import { common } from '@kit.AbilityKit';
import { preferences } from '@kit.ArkData';
import { BusinessError, pasteboard, zlib } from '@kit.BasicServicesKit';
import { fileIo, picker } from '@kit.CoreFileKit';
import { cryptoFramework } from '@kit.CryptoArchitectureKit';
import { hilog } from '@kit.PerformanceAnalysisKit';

const LOG_DOMAIN: number = 0x4542;
const LOG_TAG: string = 'PlatformServices';
const PREF_STORE_NAME: string = 'ebctf_codebox_preferences';

const SYSCAP_CRYPTO_RAND: string = 'SystemCapability.Security.CryptoFramework.Rand';
const SYSCAP_PASTEBOARD: string = 'SystemCapability.MiscServices.Pasteboard';
const SYSCAP_PREFERENCES: string = 'SystemCapability.DistributedDataManager.Preferences.Core';
const SYSCAP_FILE_IO: string = 'SystemCapability.FileManagement.File.FileIO';
const SYSCAP_USER_FILE_PICKER: string = 'SystemCapability.FileManagement.UserFileService';
const SYSCAP_ZLIB: string = 'SystemCapability.BundleManager.Zlib';

const DOC_URI_PREFIX: string = 'file://docs/';
const KEY_PATTERN: RegExp = /^[A-Za-z0-9._:-]{1,128}$/;

export const MAX_BINARY_FILE_BYTES: number = 16 * 1024 * 1024;
export const MAX_CLIPBOARD_TEXT_BYTES: number = 1024 * 1024;
export const MAX_STORAGE_VALUE_BYTES: number = 256 * 1024;
export const MAX_RECENT_OPS: number = 12;
export const GZIP_WINDOW_BITS: number = 31;
export const ZLIB_WINDOW_BITS: number = 15;
export const DEFLATE_RAW_WINDOW_BITS: number = -15;

export const STORAGE_KEY_FAVORITES: string = 'workbench.favorites';
export const STORAGE_KEY_RECENT_OPS: string = 'workbench.recent_ops';
export const STORAGE_KEY_SAVED_RECIPES: string = 'workbench.saved_recipes';
export const STORAGE_KEY_THEME_MODE: string = 'workbench.theme_mode';

export type LifecycleState = 'CREATED' | 'FOREGROUND' | 'BACKGROUND' | 'DESTROYED';

export type ClipboardReadStatus = 'OK' | 'EMPTY' | 'REQUIRES_PASTE_BUTTON' | 'LIMIT_EXCEEDED' | 'UNSUPPORTED';

export type FilePickStatus = 'OK' | 'CANCELLED' | 'LIMIT_EXCEEDED' | 'URI_NOT_ALLOWED' | 'UNSUPPORTED' | 'ERROR';

export interface PlatformOperationResult {
  ok: boolean;
  message: string;
}

export interface ClipboardReadResult {
  ok: boolean;
  status: ClipboardReadStatus;
  code: string;
  text: string;
  message: string;
}

export interface FileReadResult {
  ok: boolean;
  bytes: Uint8Array;
  byteLength: number;
  errorMessage: string;
}

export interface FileWriteResult {
  ok: boolean;
  savedPath: string;
  byteLength: number;
  errorMessage: string;
}

export interface FilePickOutcome {
  ok: boolean;
  status: FilePickStatus;
  fileName: string;
  mime: string;
  bytes: Uint8Array;
  byteLength: number;
  errorCode: string;
  errorMessage: string;
}

export interface CompressionResult {
  ok: boolean;
  bytes: Uint8Array;
  byteLength: number;
  errorCode: string;
  errorMessage: string;
}

export interface ServiceDiagnosticItem {
  service: string;
  syscap: string;
  available: boolean;
  policyNote: string;
}

export interface PlatformDiagnosticsReport {
  lifecycleState: LifecycleState;
  maxBinaryFileBytes: number;
  clipboardReadPolicy: string;
  storageSecretGuard: boolean;
  wasmRawfileContract: string;
  services: ServiceDiagnosticItem[];
}

export interface ClipboardService {
  isAvailable(): boolean;
  copyText(text: string): Promise<PlatformOperationResult>;
  writeClipboard(text: string): Promise<PlatformOperationResult>;
  readText(): Promise<string>;
  readClipboard(pasteButtonPayload?: string): Promise<ClipboardReadResult>;
}

export interface FileService {
  readonly maxBinaryBytes: number;
  getSandboxCacheDir(): string;
  validateDocumentUri(uri: string): PlatformOperationResult;
  readBytes(filePath: string, maxBytes: number): Promise<FileReadResult>;
  writeBytes(fileName: string, data: Uint8Array): Promise<FileWriteResult>;
  pickBinaryFile(maxBytes?: number): Promise<FilePickOutcome>;
  saveBinaryFile(fileName: string, data: Uint8Array): Promise<FileWriteResult>;
  releaseOpenHandles(): void;
}

export interface StorageService {
  isSensitiveKey(key: string): boolean;
  containsSensitiveContent(rawJson: string): boolean;
  getString(key: string, defaultValue: string): string;
  putString(key: string, value: string): PlatformOperationResult;
  remove(key: string): PlatformOperationResult;
  flush(): Promise<PlatformOperationResult>;
  getFavorites(): string[];
  saveFavorites(opIds: string[]): Promise<PlatformOperationResult>;
  getRecentOpIds(): string[];
  recordRecentOpId(opId: string): Promise<PlatformOperationResult>;
  getSavedRecipesJson(): string;
  saveRecipesJson(recipesJson: string): Promise<PlatformOperationResult>;
  getThemeMode(): string;
  saveThemeMode(mode: string): Promise<PlatformOperationResult>;
}

export interface CryptoRandomService {
  readonly sourceKind: string;
  readonly requiredSysCap: string;
  isAvailable(): boolean;
  nextBytes(length: number): Uint8Array;
  nextBytesAsync(length: number): Promise<Uint8Array>;
}

export interface CompressionService {
  readonly adapterKind: string;
  readonly requiredSysCap: string;
  isAvailable(): boolean;
  gzipCompress(data: Uint8Array): Promise<CompressionResult>;
  gzipDecompress(data: Uint8Array, maxOutputBytes?: number): Promise<CompressionResult>;
  zlibCompress(data: Uint8Array): Promise<CompressionResult>;
  zlibDecompress(data: Uint8Array, maxOutputBytes?: number): Promise<CompressionResult>;
  deflateRawCompress(data: Uint8Array): Promise<CompressionResult>;
  deflateRawDecompress(data: Uint8Array, maxOutputBytes?: number): Promise<CompressionResult>;
}

export type LifecycleObserver = (state: LifecycleState) => void;

export interface LifecycleService {
  getState(): LifecycleState;
  transition(state: LifecycleState): void;
  registerObserver(observer: LifecycleObserver): void;
  unregisterObserver(observer: LifecycleObserver): void;
}

export interface PlatformServicesBundle {
  readonly clipboard: ClipboardService;
  readonly files: FileService;
  readonly storage: StorageService;
  readonly cryptoRandom: CryptoRandomService;
  readonly compression: CompressionService;
  readonly lifecycle: LifecycleService;
}

const SENSITIVE_KEY_MARKERS: string[] = [
  'key',
  'secret',
  'password',
  'passphrase',
  'private',
  'seed',
  'token',
  'mnemonic',
  'privkey',
  'credential',
  'plaintext',
];

function safeCanIUse(syscap: string): boolean {
  try {
    return canIUse(syscap);
  } catch (_err) {
    return false;
  }
}

function checkSensitiveStorageKey(key: string): boolean {
  const lower = key.toLowerCase();
  for (let i = 0; i < SENSITIVE_KEY_MARKERS.length; i++) {
    if (lower.includes(SENSITIVE_KEY_MARKERS[i])) {
      return true;
    }
  }
  return false;
}

const SENSITIVE_FIELD_KEYS: Set<string> = new Set([
  'key',
  'secret',
  'password',
  'passphrase',
  'pwd',
  'pass',
  'iv',
  'nonce',
  'salt',
  'aad',
  'auth',
  'bearer',
  'token',
  'seed',
  'mnemonic',
  'private',
  'privatekey',
  'private_key',
  'privkey',
  'priv',
  'sk',
  'credential',
  'cookie',
  'session',
  'pem',
  'jwk',
  'apikey',
  'api_key',
  'secretkey',
  'secret_key',
  'masterkey',
  'master_key',
  'd',
]);

function isSensitiveParamName(rawKey: string): boolean {
  const norm = rawKey.trim().toLowerCase();
  if (SENSITIVE_FIELD_KEYS.has(norm)) return true;
  const compact = norm.replace(/[-_]/g, '');
  if (SENSITIVE_FIELD_KEYS.has(compact)) return true;
  for (let i = 0; i < SENSITIVE_KEY_MARKERS.length; i++) {
    if (norm.includes(SENSITIVE_KEY_MARKERS[i])) return true;
  }
  return false;
}

function inspectJsonNodeForSecrets(node: Object | null | undefined, depth: number): boolean {
  if (node === null || node === undefined || depth > 12) return false;
  if (typeof node === 'string') {
    const trimmed = node.trim();
    if ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
      try {
        const nested: Object = JSON.parse(trimmed);
        return inspectJsonNodeForSecrets(nested, depth + 1);
      } catch (_e) {
        return hasEscapedSensitiveKeyFallback(trimmed);
      }
    }
    return false;
  }
  if (typeof node !== 'object') return false;
  if (Array.isArray(node)) {
    const arr = node as Object[];
    for (let i = 0; i < arr.length; i++) {
      if (inspectJsonNodeForSecrets(arr[i], depth + 1)) return true;
    }
    return false;
  }
  const entries = Object.entries(node as Record<string, Object>);
  for (let i = 0; i < entries.length; i++) {
    const k = entries[i][0];
    const v = entries[i][1];
    if (isSensitiveParamName(k)) {
      if (typeof v === 'string') {
        if (v.trim().length > 0) return true;
      } else if (v !== null && v !== undefined && v !== false && v !== '') {
        return true;
      }
    }
    if (inspectJsonNodeForSecrets(v, depth + 1)) return true;
  }
  return false;
}

function hasEscapedSensitiveKeyFallback(rawText: string): boolean {
  const unescaped = rawText.replace(/\\"/g, '"').toLowerCase();
  const markers: string[] = [
    '"key"', '"secret"', '"password"', '"passphrase"', '"pwd"', '"iv"',
    '"nonce"', '"salt"', '"privatekey"', '"private_key"', '"privkey"',
    '"seed"', '"mnemonic"', '"token"', '"auth"', '"bearer"', '"apikey"', '"api_key"',
  ];
  for (let i = 0; i < markers.length; i++) {
    if (unescaped.includes(markers[i])) return true;
  }
  return false;
}

function checkSensitiveJsonFields(rawJson: string): boolean {
  if (!rawJson || rawJson.trim().length === 0) return false;
  try {
    const parsed: Object = JSON.parse(rawJson);
    return inspectJsonNodeForSecrets(parsed, 0);
  } catch (_err) {
    // Fail closed if JSON is malformed or double-escaped.
    return hasEscapedSensitiveKeyFallback(rawJson);
  }
}

function utf8ByteLength(text: string): number {
  let bytes: number = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code <= 0x7f) {
      bytes += 1;
    } else if (code <= 0x7ff) {
      bytes += 2;
    } else if (code >= 0xd800 && code <= 0xdbff) {
      bytes += 4;
      i += 1;
    } else {
      bytes += 3;
    }
  }
  return bytes;
}

function sanitizeFileName(rawName: string): string {
  const trimmed = rawName.trim();
  if (trimmed.length === 0 || trimmed === '.' || trimmed === '..') {
    return 'artifact.bin';
  }
  const cleaned = trimmed.replace(/[^a-zA-Z0-9._-]/g, '_');
  if (cleaned.length === 0 || cleaned === '.' || cleaned === '..') {
    return 'artifact.bin';
  }
  return cleaned.length > 200 ? cleaned.substring(0, 200) : cleaned;
}

function inferMimeByName(name: string): string {
  const dot = name.lastIndexOf('.');
  if (dot < 0) {
    return 'application/octet-stream';
  }
  const ext = name.substring(dot + 1).toLowerCase();
  if (ext === 'txt' || ext === 'md' || ext === 'log') {
    return 'text/plain';
  }
  if (ext === 'json') {
    return 'application/json';
  }
  if (ext === 'gz') {
    return 'application/gzip';
  }
  if (ext === 'bz2') {
    return 'application/x-bzip2';
  }
  if (ext === 'zip') {
    return 'application/zip';
  }
  if (ext === 'wav') {
    return 'audio/wav';
  }
  if (ext === 'png') {
    return 'image/png';
  }
  return 'application/octet-stream';
}

function extractDisplayNameFromUri(uri: string): string {
  const slashIdx = uri.lastIndexOf('/');
  const raw = slashIdx >= 0 ? uri.substring(slashIdx + 1) : '';
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch (_err) {
    decoded = raw;
  }
  return sanitizeFileName(decoded);
}

export function validateDocumentUriContract(uri: string): PlatformOperationResult {
  if (uri.length === 0) {
    return { ok: false, message: 'URI_NOT_ALLOWED: empty URI' };
  }
  if (uri.length > 4096) {
    return { ok: false, message: 'URI_NOT_ALLOWED: URI exceeds 4096 chars' };
  }
  if (uri.includes('?') || uri.includes('#') || uri.includes('\\')) {
    return { ok: false, message: 'URI_NOT_ALLOWED: query, fragment, or backslash rejected' };
  }
  if (/[\u0000-\u001f]/.test(uri)) {
    return { ok: false, message: 'URI_NOT_ALLOWED: control characters rejected' };
  }
  const lower = uri.toLowerCase();
  if (!lower.startsWith(DOC_URI_PREFIX)) {
    return { ok: false, message: 'URI_NOT_ALLOWED: only file://docs/ picker URIs are allowed' };
  }
  if (lower.includes('%2e') || lower.includes('%2f') || lower.includes('%5c') || lower.includes('%00')) {
    return { ok: false, message: 'URI_NOT_ALLOWED: encoded traversal sequence rejected' };
  }
  const rel = uri.substring(DOC_URI_PREFIX.length);
  const segments = rel.split('/');
  for (let i = 0; i < segments.length; i++) {
    if (segments[i] === '.' || segments[i] === '..') {
      return { ok: false, message: 'URI_NOT_ALLOWED: relative path traversal segment rejected' };
    }
  }
  return { ok: true, message: 'Document URI allowed' };
}

export class HarmonyClipboardAdapter implements ClipboardService {
  isAvailable(): boolean {
    return safeCanIUse(SYSCAP_PASTEBOARD);
  }

  async writeClipboard(text: string): Promise<PlatformOperationResult> {
    if (!this.isAvailable()) {
      return { ok: false, message: 'Clipboard unavailable: Pasteboard SysCap absent' };
    }
    if (utf8ByteLength(text) > MAX_CLIPBOARD_TEXT_BYTES) {
      return {
        ok: false,
        message: `Clipboard write rejected: text exceeds ${MAX_CLIPBOARD_TEXT_BYTES} byte limit`,
      };
    }
    try {
      const pasteData: pasteboard.PasteData = pasteboard.createData(
        pasteboard.MIMETYPE_TEXT_PLAIN,
        text
      );
      const sysBoard: pasteboard.SystemPasteboard = pasteboard.getSystemPasteboard();
      await sysBoard.setData(pasteData);
      return { ok: true, message: 'Copied to system clipboard' };
    } catch (err) {
      const bizErr = err as BusinessError;
      hilog.warn(LOG_DOMAIN, LOG_TAG, 'Clipboard copy failed: %{public}s', String(bizErr.message));
      return { ok: false, message: `Clipboard copy failed: ${String(bizErr.message)}` };
    }
  }

  async copyText(text: string): Promise<PlatformOperationResult> {
    return this.writeClipboard(text);
  }

  /*
   * API 12+ Security Boundary:
   * Direct background pasteboard.getData() requires restricted READ_PASTEBOARD ACL.
   * Unless payload is explicitly delivered by an ArkUI PasteButton gesture callback,
   * readClipboard deterministically returns REQUIRES_PASTE_BUTTON without touching
   * SystemPasteboard.getData().
   */
  async readClipboard(pasteButtonPayload?: string): Promise<ClipboardReadResult> {
    if (!this.isAvailable()) {
      return {
        ok: false,
        status: 'UNSUPPORTED',
        code: 'PASTEBOARD_UNAVAILABLE',
        text: '',
        message: 'Pasteboard system capability is unavailable on this device.',
      };
    }
    if (pasteButtonPayload === undefined) {
      return {
        ok: false,
        status: 'REQUIRES_PASTE_BUTTON',
        code: 'REQUIRES_PASTE_BUTTON',
        text: '',
        message: 'Direct clipboard reads are disabled on API 12+; tap the ArkUI PasteButton security component to paste safely.',
      };
    }
    if (pasteButtonPayload.length === 0) {
      return {
        ok: false,
        status: 'EMPTY',
        code: 'CLIPBOARD_EMPTY',
        text: '',
        message: 'PasteButton gesture yielded empty clipboard text.',
      };
    }
    if (utf8ByteLength(pasteButtonPayload) > MAX_CLIPBOARD_TEXT_BYTES) {
      return {
        ok: false,
        status: 'LIMIT_EXCEEDED',
        code: 'CLIPBOARD_LIMIT_EXCEEDED',
        text: '',
        message: `Clipboard payload exceeds ${MAX_CLIPBOARD_TEXT_BYTES} byte limit.`,
      };
    }
    return {
      ok: true,
      status: 'OK',
      code: 'OK',
      text: pasteButtonPayload,
      message: 'Clipboard payload accepted via PasteButton security boundary.',
    };
  }

  async readText(): Promise<string> {
    const res: ClipboardReadResult = await this.readClipboard();
    return res.ok ? res.text : '';
  }
}

export class HarmonyFileAdapter implements FileService {
  readonly maxBinaryBytes: number = MAX_BINARY_FILE_BYTES;
  private readonly context: common.UIAbilityContext | null;
  private readonly cacheDir: string;
  private openHandles: fileIo.File[] = [];

  constructor(context?: common.UIAbilityContext) {
    this.context = context ? context : null;
    this.cacheDir = context ? context.cacheDir : '';
  }

  getSandboxCacheDir(): string {
    return this.cacheDir;
  }

  validateDocumentUri(uri: string): PlatformOperationResult {
    return validateDocumentUriContract(uri);
  }

  private trackHandle(handle: fileIo.File): void {
    this.openHandles.push(handle);
  }

  private closeHandle(handle: fileIo.File): void {
    try {
      fileIo.closeSync(handle);
    } catch (_closeErr) {
      // Cleanup path ignores close error to preserve primary outcome.
    }
    const idx = this.openHandles.indexOf(handle);
    if (idx >= 0) {
      this.openHandles.splice(idx, 1);
    }
  }

  releaseOpenHandles(): void {
    for (let i = 0; i < this.openHandles.length; i++) {
      try {
        fileIo.closeSync(this.openHandles[i]);
      } catch (_closeErr) {
        // Best-effort fd cleanup on lifecycle transitions.
      }
    }
    this.openHandles = [];
  }

  async readBytes(filePath: string, maxBytes: number): Promise<FileReadResult> {
    if (!safeCanIUse(SYSCAP_FILE_IO)) {
      return {
        ok: false,
        bytes: new Uint8Array(0),
        byteLength: 0,
        errorMessage: 'FileIO system capability unavailable',
      };
    }
    const effectiveLimit: number = maxBytes > 0 ? Math.min(maxBytes, this.maxBinaryBytes) : this.maxBinaryBytes;
    if (filePath.trim().length === 0) {
      return {
        ok: false,
        bytes: new Uint8Array(0),
        byteLength: 0,
        errorMessage: 'File path is empty',
      };
    }
    let fileHandle: fileIo.File | null = null;
    try {
      fileHandle = fileIo.openSync(filePath, fileIo.OpenMode.READ_ONLY);
      this.trackHandle(fileHandle);
      const stat: fileIo.Stat = fileIo.statSync(fileHandle.fd);
      if (stat.size > effectiveLimit) {
        return {
          ok: false,
          bytes: new Uint8Array(0),
          byteLength: stat.size,
          errorMessage: `File exceeds hard budget (${stat.size} > ${effectiveLimit} bytes)`,
        };
      }
      const buffer: ArrayBuffer = new ArrayBuffer(stat.size);
      const bytesRead: number = stat.size > 0 ? fileIo.readSync(fileHandle.fd, buffer) : 0;
      return {
        ok: true,
        bytes: new Uint8Array(buffer, 0, bytesRead),
        byteLength: bytesRead,
        errorMessage: '',
      };
    } catch (err) {
      const bizErr = err as BusinessError;
      return {
        ok: false,
        bytes: new Uint8Array(0),
        byteLength: 0,
        errorMessage: `File read error: ${String(bizErr.message)}`,
      };
    } finally {
      if (fileHandle !== null) {
        this.closeHandle(fileHandle);
      }
    }
  }

  async writeBytes(fileName: string, data: Uint8Array): Promise<FileWriteResult> {
    if (!safeCanIUse(SYSCAP_FILE_IO)) {
      return {
        ok: false,
        savedPath: '',
        byteLength: 0,
        errorMessage: 'FileIO system capability unavailable',
      };
    }
    if (data.byteLength > this.maxBinaryBytes) {
      return {
        ok: false,
        savedPath: '',
        byteLength: 0,
        errorMessage: `Artifact exceeds hard budget (${data.byteLength} > ${this.maxBinaryBytes} bytes)`,
      };
    }
    if (this.cacheDir.length === 0) {
      return {
        ok: false,
        savedPath: '',
        byteLength: 0,
        errorMessage: 'UIAbilityContext sandbox cacheDir is not bound',
      };
    }
    const targetPath = `${this.cacheDir}/${sanitizeFileName(fileName)}`;
    let fileHandle: fileIo.File | null = null;
    try {
      fileHandle = fileIo.openSync(
        targetPath,
        fileIo.OpenMode.READ_WRITE | fileIo.OpenMode.CREATE | fileIo.OpenMode.TRUNC
      );
      this.trackHandle(fileHandle);
      const copiedBuffer: ArrayBuffer = new ArrayBuffer(data.byteLength);
      const copyView: Uint8Array = new Uint8Array(copiedBuffer);
      copyView.set(data);
      const written: number = fileIo.writeSync(fileHandle.fd, copiedBuffer);
      return {
        ok: true,
        savedPath: targetPath,
        byteLength: written,
        errorMessage: '',
      };
    } catch (err) {
      const bizErr = err as BusinessError;
      return {
        ok: false,
        savedPath: '',
        byteLength: 0,
        errorMessage: `File write error: ${String(bizErr.message)}`,
      };
    } finally {
      if (fileHandle !== null) {
        this.closeHandle(fileHandle);
      }
    }
  }

  async pickBinaryFile(maxBytes: number = MAX_BINARY_FILE_BYTES): Promise<FilePickOutcome> {
    const budget: number = maxBytes > 0 ? Math.min(maxBytes, this.maxBinaryBytes) : this.maxBinaryBytes;
    if (!safeCanIUse(SYSCAP_USER_FILE_PICKER) || !safeCanIUse(SYSCAP_FILE_IO)) {
      return {
        ok: false,
        status: 'UNSUPPORTED',
        fileName: '',
        mime: '',
        bytes: new Uint8Array(0),
        byteLength: 0,
        errorCode: 'FILE_PICKER_UNAVAILABLE',
        errorMessage: 'DocumentViewPicker or FileIO SysCap is unavailable on this host.',
      };
    }
    if (this.context === null) {
      return {
        ok: false,
        status: 'UNSUPPORTED',
        fileName: '',
        mime: '',
        bytes: new Uint8Array(0),
        byteLength: 0,
        errorCode: 'ABILITY_CONTEXT_UNBOUND',
        errorMessage: 'UIAbilityContext is required to launch DocumentViewPicker.',
      };
    }
    try {
      const docPicker = new picker.DocumentViewPicker(this.context);
      const selectOpts = new picker.DocumentSelectOptions();
      selectOpts.maxSelectNumber = 1;
      selectOpts.selectMode = picker.DocumentSelectMode.FILE;
      const uris: string[] = await docPicker.select(selectOpts);
      if (uris.length === 0) {
        return {
          ok: false,
          status: 'CANCELLED',
          fileName: '',
          mime: '',
          bytes: new Uint8Array(0),
          byteLength: 0,
          errorCode: 'USER_CANCELLED',
          errorMessage: 'File selection cancelled by user.',
        };
      }
      const uri: string = uris[0];
      const uriCheck: PlatformOperationResult = this.validateDocumentUri(uri);
      if (!uriCheck.ok) {
        return {
          ok: false,
          status: 'URI_NOT_ALLOWED',
          fileName: '',
          mime: '',
          bytes: new Uint8Array(0),
          byteLength: 0,
          errorCode: 'URI_NOT_ALLOWED',
          errorMessage: uriCheck.message,
        };
      }
      const displayName: string = extractDisplayNameFromUri(uri);
      const readRes: FileReadResult = await this.readBytes(uri, budget);
      if (!readRes.ok) {
        const isBudget = readRes.errorMessage.includes('hard budget');
        return {
          ok: false,
          status: isBudget ? 'LIMIT_EXCEEDED' : 'ERROR',
          fileName: displayName,
          mime: inferMimeByName(displayName),
          bytes: new Uint8Array(0),
          byteLength: readRes.byteLength,
          errorCode: isBudget ? 'FILE_BUDGET_EXCEEDED' : 'FILE_READ_ERROR',
          errorMessage: readRes.errorMessage,
        };
      }
      return {
        ok: true,
        status: 'OK',
        fileName: displayName,
        mime: inferMimeByName(displayName),
        bytes: readRes.bytes,
        byteLength: readRes.byteLength,
        errorCode: '',
        errorMessage: '',
      };
    } catch (err) {
      const bizErr = err as BusinessError;
      return {
        ok: false,
        status: 'ERROR',
        fileName: '',
        mime: '',
        bytes: new Uint8Array(0),
        byteLength: 0,
        errorCode: 'PICKER_ERROR',
        errorMessage: `DocumentViewPicker failed: ${String(bizErr.message)}`,
      };
    }
  }

  async saveBinaryFile(fileName: string, data: Uint8Array): Promise<FileWriteResult> {
    if (data.byteLength > this.maxBinaryBytes) {
      return {
        ok: false,
        savedPath: '',
        byteLength: 0,
        errorMessage: `Artifact exceeds hard budget (${data.byteLength} > ${this.maxBinaryBytes} bytes)`,
      };
    }
    const safeName = sanitizeFileName(fileName);
    if (!safeCanIUse(SYSCAP_USER_FILE_PICKER) || !safeCanIUse(SYSCAP_FILE_IO) || this.context === null) {
      return this.writeBytes(safeName, data);
    }
    let handle: fileIo.File | null = null;
    try {
      const docPicker = new picker.DocumentViewPicker(this.context);
      const saveOpts = new picker.DocumentSaveOptions();
      saveOpts.newFileNames = [safeName];
      const uris: string[] = await docPicker.save(saveOpts);
      if (uris.length === 0) {
        return {
          ok: false,
          savedPath: '',
          byteLength: 0,
          errorMessage: 'File save cancelled by user',
        };
      }
      const uriCheck = this.validateDocumentUri(uris[0]);
      if (!uriCheck.ok) {
        return {
          ok: false,
          savedPath: '',
          byteLength: 0,
          errorMessage: uriCheck.message,
        };
      }
      handle = fileIo.openSync(uris[0], fileIo.OpenMode.WRITE_ONLY | fileIo.OpenMode.TRUNC);
      this.trackHandle(handle);
      const buf = new ArrayBuffer(data.byteLength);
      new Uint8Array(buf).set(data);
      const written = fileIo.writeSync(handle.fd, buf);
      return {
        ok: true,
        savedPath: safeName,
        byteLength: written,
        errorMessage: '',
      };
    } catch (err) {
      const bizErr = err as BusinessError;
      return {
        ok: false,
        savedPath: '',
        byteLength: 0,
        errorMessage: `DocumentViewPicker save error: ${String(bizErr.message)}`,
      };
    } finally {
      if (handle !== null) {
        this.closeHandle(handle);
      }
    }
  }
}

export class HarmonyStorageAdapter implements StorageService {
  private prefStore: preferences.Preferences | null = null;
  private memoryFallback: Map<string, string> = new Map<string, string>();

  constructor(context?: common.UIAbilityContext) {
    if (context && safeCanIUse(SYSCAP_PREFERENCES)) {
      try {
        const opts: preferences.Options = { name: PREF_STORE_NAME };
        this.prefStore = preferences.getPreferencesSync(context, opts);
      } catch (err) {
        const bizErr = err as BusinessError;
        hilog.warn(LOG_DOMAIN, LOG_TAG, 'Preferences init fallback to memory: %{public}s', String(bizErr.message));
        this.prefStore = null;
      }
    }
  }

  isSensitiveKey(key: string): boolean {
    return checkSensitiveStorageKey(key);
  }

  containsSensitiveContent(rawJson: string): boolean {
    return checkSensitiveJsonFields(rawJson);
  }

  getString(key: string, defaultValue: string): string {
    if (!KEY_PATTERN.test(key) || this.isSensitiveKey(key)) {
      return defaultValue;
    }
    if (this.prefStore !== null) {
      try {
        const raw: preferences.ValueType = this.prefStore.getSync(key, defaultValue);
        return typeof raw === 'string' ? raw : defaultValue;
      } catch (_err) {
        return defaultValue;
      }
    }
    const cached = this.memoryFallback.get(key);
    return cached !== undefined ? cached : defaultValue;
  }

  putString(key: string, value: string): PlatformOperationResult {
    if (!KEY_PATTERN.test(key)) {
      return {
        ok: false,
        message: 'Invalid storage key format (allowed: A-Za-z0-9._:-, max 128 chars)',
      };
    }
    if (this.isSensitiveKey(key)) {
      return {
        ok: false,
        message: `Refused to persist sensitive key "${key}" per security policy`,
      };
    }
    if (utf8ByteLength(value) > MAX_STORAGE_VALUE_BYTES) {
      return {
        ok: false,
        message: `Storage value exceeds ${MAX_STORAGE_VALUE_BYTES} byte limit`,
      };
    }
    if (this.prefStore !== null) {
      try {
        this.prefStore.putSync(key, value);
        return { ok: true, message: 'Stored in HarmonyOS preferences' };
      } catch (err) {
        const bizErr = err as BusinessError;
        return { ok: false, message: `Preferences put failed: ${String(bizErr.message)}` };
      }
    }
    this.memoryFallback.set(key, value);
    return { ok: true, message: 'Stored in ephemeral memory store' };
  }

  remove(key: string): PlatformOperationResult {
    if (!KEY_PATTERN.test(key)) {
      return { ok: false, message: 'Invalid storage key format' };
    }
    if (this.prefStore !== null) {
      try {
        this.prefStore.deleteSync(key);
        return { ok: true, message: 'Removed from HarmonyOS preferences' };
      } catch (err) {
        const bizErr = err as BusinessError;
        return { ok: false, message: `Preferences delete failed: ${String(bizErr.message)}` };
      }
    }
    this.memoryFallback.delete(key);
    return { ok: true, message: 'Removed from ephemeral memory store' };
  }

  async flush(): Promise<PlatformOperationResult> {
    if (this.prefStore === null) {
      return { ok: true, message: 'Memory store requires no disk flush' };
    }
    try {
      await this.prefStore.flush();
      return { ok: true, message: 'Preferences flushed' };
    } catch (err) {
      const bizErr = err as BusinessError;
      return { ok: false, message: `Preferences flush failed: ${String(bizErr.message)}` };
    }
  }

  getFavorites(): string[] {
    const raw = this.getString(STORAGE_KEY_FAVORITES, '[]');
    try {
      const parsed: Object = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const out: string[] = [];
        const arr = parsed as string[];
        for (let i = 0; i < arr.length; i++) {
          if (typeof arr[i] === 'string' && arr[i].length > 0 && !out.includes(arr[i])) {
            out.push(arr[i]);
          }
        }
        return out;
      }
    } catch (_err) {
      // Ignore malformed stored favorites list.
    }
    return [];
  }

  async saveFavorites(opIds: string[]): Promise<PlatformOperationResult> {
    const clean: string[] = [];
    for (let i = 0; i < opIds.length; i++) {
      const id = opIds[i].trim();
      if (id.length > 0 && !clean.includes(id)) {
        clean.push(id);
      }
    }
    const putRes = this.putString(STORAGE_KEY_FAVORITES, JSON.stringify(clean));
    if (!putRes.ok) {
      return putRes;
    }
    return this.flush();
  }

  getRecentOpIds(): string[] {
    const raw = this.getString(STORAGE_KEY_RECENT_OPS, '[]');
    try {
      const parsed: Object = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const out: string[] = [];
        const arr = parsed as string[];
        for (let i = 0; i < arr.length && out.length < MAX_RECENT_OPS; i++) {
          if (typeof arr[i] === 'string' && arr[i].length > 0 && !out.includes(arr[i])) {
            out.push(arr[i]);
          }
        }
        return out;
      }
    } catch (_err) {
      // Ignore malformed stored recent op list.
    }
    return [];
  }

  async recordRecentOpId(opId: string): Promise<PlatformOperationResult> {
    const cleanId = opId.trim();
    if (cleanId.length === 0) {
      return { ok: false, message: 'Empty opId cannot be recorded' };
    }
    const existing = this.getRecentOpIds();
    const next: string[] = [cleanId];
    for (let i = 0; i < existing.length && next.length < MAX_RECENT_OPS; i++) {
      if (existing[i] !== cleanId) {
        next.push(existing[i]);
      }
    }
    const putRes = this.putString(STORAGE_KEY_RECENT_OPS, JSON.stringify(next));
    if (!putRes.ok) {
      return putRes;
    }
    return this.flush();
  }

  getSavedRecipesJson(): string {
    return this.getString(STORAGE_KEY_SAVED_RECIPES, '[]');
  }

  async saveRecipesJson(recipesJson: string): Promise<PlatformOperationResult> {
    if (this.containsSensitiveContent(recipesJson)) {
      return {
        ok: false,
        message: 'Refused to persist recipe containing sensitive parameter fields (key/secret/password/token).',
      };
    }
    const putRes = this.putString(STORAGE_KEY_SAVED_RECIPES, recipesJson);
    if (!putRes.ok) {
      return putRes;
    }
    return this.flush();
  }

  getThemeMode(): string {
    const stored = this.getString(STORAGE_KEY_THEME_MODE, 'system');
    if (stored === 'light' || stored === 'dark' || stored === 'system') {
      return stored;
    }
    return 'system';
  }

  async saveThemeMode(mode: string): Promise<PlatformOperationResult> {
    const clean = (mode === 'light' || mode === 'dark') ? mode : 'system';
    const putRes = this.putString(STORAGE_KEY_THEME_MODE, clean);
    if (!putRes.ok) {
      return putRes;
    }
    return this.flush();
  }
}

export class HarmonyCryptoRandomAdapter implements CryptoRandomService {
  readonly sourceKind: string = 'harmony-cryptoFramework-csprng';
  readonly requiredSysCap: string = SYSCAP_CRYPTO_RAND;
  private rng: cryptoFramework.Random | null = null;
  private readonly syscapSupported: boolean;

  constructor() {
    if (canIUse('SystemCapability.Security.CryptoFramework.Rand')) {
      this.syscapSupported = true;
      try {
        this.rng = cryptoFramework.createRandom();
      } catch (_err) {
        this.rng = null;
      }
    } else {
      this.syscapSupported = false;
      this.rng = null;
    }
  }

  isAvailable(): boolean {
    return this.syscapSupported && this.rng !== null;
  }

  nextBytes(length: number): Uint8Array {
    if (length <= 0) {
      return new Uint8Array(0);
    }
    if (canIUse('SystemCapability.Security.CryptoFramework.Rand') && this.rng !== null) {
      try {
        const blob: cryptoFramework.DataBlob = this.rng.generateRandomSync(length);
        return blob.data;
      } catch (err) {
        const bizErr = err as BusinessError;
        throw new Error(`CRYPTO_RANDOM_FAILED: ${String(bizErr.message)}`);
      }
    }
    throw new Error(`CRYPTO_RANDOM_UNAVAILABLE: ${SYSCAP_CRYPTO_RAND} is unavailable`);
  }

  async nextBytesAsync(length: number): Promise<Uint8Array> {
    if (length <= 0) {
      return new Uint8Array(0);
    }
    if (canIUse('SystemCapability.Security.CryptoFramework.Rand') && this.rng !== null) {
      try {
        const blob: cryptoFramework.DataBlob = await this.rng.generateRandom(length);
        return blob.data;
      } catch (err) {
        const bizErr = err as BusinessError;
        throw new Error(`CRYPTO_RANDOM_FAILED: ${String(bizErr.message)}`);
      }
    }
    throw new Error(`CRYPTO_RANDOM_UNAVAILABLE: ${SYSCAP_CRYPTO_RAND} is unavailable`);
  }
}

export class HarmonyZlibAdapter implements CompressionService {
  readonly adapterKind: string = 'harmony-basic-services-zlib';
  readonly requiredSysCap: string = SYSCAP_ZLIB;

  isAvailable(): boolean {
    return safeCanIUse(SYSCAP_ZLIB);
  }

  private async compressWithWindowBits(data: Uint8Array, windowBits: number, label: string): Promise<CompressionResult> {
    if (!safeCanIUse(SYSCAP_ZLIB)) {
      return {
        ok: false,
        bytes: new Uint8Array(0),
        byteLength: 0,
        errorCode: 'ZLIB_SYSCAP_UNAVAILABLE',
        errorMessage: `${SYSCAP_ZLIB} is unavailable on this host.`,
      };
    }
    if (data.byteLength > MAX_BINARY_FILE_BYTES) {
      return {
        ok: false,
        bytes: new Uint8Array(0),
        byteLength: 0,
        errorCode: 'COMPRESSION_BUDGET_EXCEEDED',
        errorMessage: `Input exceeds ${MAX_BINARY_FILE_BYTES} byte compression budget.`,
      };
    }
    let zip: zlib.Zip | null = null;
    let strm: zlib.ZStream | null = null;
    try {
      zip = zlib.createZipSync();
      strm = await zip.getZStream();
      const initStatus: zlib.ReturnStatus = await zip.deflateInit2(
        strm,
        zlib.CompressLevel.COMPRESS_LEVEL_DEFAULT_COMPRESSION,
        zlib.CompressMethod.DEFLATED,
        windowBits,
        zlib.MemLevel.MEM_LEVEL_DEFAULT,
        zlib.CompressStrategy.COMPRESS_STRATEGY_DEFAULT_STRATEGY
      );
      if (initStatus !== zlib.ReturnStatus.OK) {
        return {
          ok: false,
          bytes: new Uint8Array(0),
          byteLength: 0,
          errorCode: 'ZLIB_DEFLATE_INIT_FAILED',
          errorMessage: `zlib.deflateInit2 (${label}) returned status ${initStatus}`,
        };
      }
      const inBuf = new ArrayBuffer(data.byteLength);
      new Uint8Array(inBuf).set(data);
      const bound: number = await zip.deflateBound(strm, data.byteLength);
      const outCap: number = Math.max(bound + 64, 128);
      const outBuf = new ArrayBuffer(outCap);
      strm.nextIn = inBuf;
      strm.availableIn = data.byteLength;
      strm.nextOut = outBuf;
      strm.availableOut = outCap;
      const deflateStatus: zlib.ReturnStatus = await zip.deflate(strm, zlib.CompressFlushMode.FINISH);
      if (deflateStatus !== zlib.ReturnStatus.STREAM_END && deflateStatus !== zlib.ReturnStatus.OK) {
        return {
          ok: false,
          bytes: new Uint8Array(0),
          byteLength: 0,
          errorCode: 'ZLIB_DEFLATE_FAILED',
          errorMessage: `zlib.deflate (${label}) returned status ${deflateStatus}`,
        };
      }
      const produced: number = strm.totalOut !== undefined ? strm.totalOut : (outCap - (strm.availableOut ?? 0));
      const resultBytes = new Uint8Array(outBuf.slice(0, produced));
      return {
        ok: true,
        bytes: resultBytes,
        byteLength: resultBytes.byteLength,
        errorCode: '',
        errorMessage: '',
      };
    } catch (err) {
      const bizErr = err as BusinessError;
      return {
        ok: false,
        bytes: new Uint8Array(0),
        byteLength: 0,
        errorCode: 'ZLIB_DEFLATE_EXCEPTION',
        errorMessage: `HarmonyOS zlib ${label} compress failed: ${String(bizErr.message)}`,
      };
    } finally {
      if (zip !== null && strm !== null) {
        try {
          await zip.deflateEnd(strm);
        } catch (_endErr) {
          // Ignore stream cleanup error.
        }
      }
    }
  }

  private async decompressWithWindowBits(
    data: Uint8Array,
    windowBits: number,
    maxOutputBytes: number,
    label: string
  ): Promise<CompressionResult> {
    if (!safeCanIUse(SYSCAP_ZLIB)) {
      return {
        ok: false,
        bytes: new Uint8Array(0),
        byteLength: 0,
        errorCode: 'ZLIB_SYSCAP_UNAVAILABLE',
        errorMessage: `${SYSCAP_ZLIB} is unavailable on this host.`,
      };
    }
    const outputBudget: number = maxOutputBytes > 0 ? Math.min(maxOutputBytes, MAX_BINARY_FILE_BYTES) : MAX_BINARY_FILE_BYTES;
    let zip: zlib.Zip | null = null;
    let strm: zlib.ZStream | null = null;
    try {
      zip = zlib.createZipSync();
      strm = await zip.getZStream();
      const initStatus: zlib.ReturnStatus = await zip.inflateInit2(strm, windowBits);
      if (initStatus !== zlib.ReturnStatus.OK) {
        return {
          ok: false,
          bytes: new Uint8Array(0),
          byteLength: 0,
          errorCode: 'ZLIB_INFLATE_INIT_FAILED',
          errorMessage: `zlib.inflateInit2 (${label}) returned status ${initStatus}`,
        };
      }
      const inBuf = new ArrayBuffer(data.byteLength);
      new Uint8Array(inBuf).set(data);
      const chunks: Uint8Array[] = [];
      let totalProduced: number = 0;
      const chunkCap: number = Math.min(Math.max(data.byteLength * 4, 4096), 256 * 1024);
      strm.nextIn = inBuf;
      strm.availableIn = data.byteLength;

      let status: zlib.ReturnStatus = zlib.ReturnStatus.OK;
      while (status !== zlib.ReturnStatus.STREAM_END) {
        const outBuf = new ArrayBuffer(chunkCap);
        strm.nextOut = outBuf;
        strm.availableOut = chunkCap;
        status = await zip.inflate(strm, zlib.CompressFlushMode.NO_FLUSH);
        const written: number = chunkCap - (strm.availableOut ?? 0);
        if (written > 0) {
          totalProduced += written;
          if (totalProduced > outputBudget) {
            return {
              ok: false,
              bytes: new Uint8Array(0),
              byteLength: totalProduced,
              errorCode: 'DECOMPRESS_BUDGET_EXCEEDED',
              errorMessage: `Decompressed output exceeds ${outputBudget} byte safety budget.`,
            };
          }
          chunks.push(new Uint8Array(outBuf.slice(0, written)));
        }
        if (status !== zlib.ReturnStatus.OK && status !== zlib.ReturnStatus.STREAM_END) {
          return {
            ok: false,
            bytes: new Uint8Array(0),
            byteLength: 0,
            errorCode: 'ZLIB_INFLATE_FAILED',
            errorMessage: `zlib.inflate (${label}) returned status ${status}`,
          };
        }
        if (written === 0 && (strm.availableIn ?? 0) === 0 && status !== zlib.ReturnStatus.STREAM_END) {
          break;
        }
      }

      const merged = new Uint8Array(totalProduced);
      let offset: number = 0;
      for (let i = 0; i < chunks.length; i++) {
        merged.set(chunks[i], offset);
        offset += chunks[i].byteLength;
      }
      return {
        ok: true,
        bytes: merged,
        byteLength: totalProduced,
        errorCode: '',
        errorMessage: '',
      };
    } catch (err) {
      const bizErr = err as BusinessError;
      return {
        ok: false,
        bytes: new Uint8Array(0),
        byteLength: 0,
        errorCode: 'ZLIB_INFLATE_EXCEPTION',
        errorMessage: `HarmonyOS zlib ${label} decompress failed: ${String(bizErr.message)}`,
      };
    } finally {
      if (zip !== null && strm !== null) {
        try {
          await zip.inflateEnd(strm);
        } catch (_endErr) {
          // Ignore stream cleanup error.
        }
      }
    }
  }

  async gzipCompress(data: Uint8Array): Promise<CompressionResult> {
    return this.compressWithWindowBits(data, GZIP_WINDOW_BITS, 'gzip');
  }

  async gzipDecompress(data: Uint8Array, maxOutputBytes: number = MAX_BINARY_FILE_BYTES): Promise<CompressionResult> {
    if (data.byteLength < 18 || data[0] !== 0x1f || data[1] !== 0x8b) {
      return {
        ok: false,
        bytes: new Uint8Array(0),
        byteLength: 0,
        errorCode: 'INVALID_GZIP_HEADER',
        errorMessage: 'Input is not a valid RFC 1952 GZIP stream (missing 1F 8B header).',
      };
    }
    return this.decompressWithWindowBits(data, GZIP_WINDOW_BITS, maxOutputBytes, 'gzip');
  }

  async zlibCompress(data: Uint8Array): Promise<CompressionResult> {
    return this.compressWithWindowBits(data, ZLIB_WINDOW_BITS, 'zlib');
  }

  async zlibDecompress(data: Uint8Array, maxOutputBytes: number = MAX_BINARY_FILE_BYTES): Promise<CompressionResult> {
    if (data.byteLength < 6) {
      return {
        ok: false,
        bytes: new Uint8Array(0),
        byteLength: 0,
        errorCode: 'INVALID_ZLIB_HEADER',
        errorMessage: 'Input is too short to be a valid RFC 1950 zlib stream.',
      };
    }
    return this.decompressWithWindowBits(data, ZLIB_WINDOW_BITS, maxOutputBytes, 'zlib');
  }

  async deflateRawCompress(data: Uint8Array): Promise<CompressionResult> {
    return this.compressWithWindowBits(data, DEFLATE_RAW_WINDOW_BITS, 'deflate-raw');
  }

  async deflateRawDecompress(data: Uint8Array, maxOutputBytes: number = MAX_BINARY_FILE_BYTES): Promise<CompressionResult> {
    if (data.byteLength === 0) {
      return {
        ok: false,
        bytes: new Uint8Array(0),
        byteLength: 0,
        errorCode: 'EMPTY_DEFLATE_INPUT',
        errorMessage: 'Raw deflate input cannot be empty.',
      };
    }
    return this.decompressWithWindowBits(data, DEFLATE_RAW_WINDOW_BITS, maxOutputBytes, 'deflate-raw');
  }
}

export class HarmonyLifecycleAdapter implements LifecycleService {
  private currentState: LifecycleState = 'CREATED';
  private observers: LifecycleObserver[] = [];

  getState(): LifecycleState {
    return this.currentState;
  }

  transition(state: LifecycleState): void {
    this.currentState = state;
    for (let i = 0; i < this.observers.length; i++) {
      this.observers[i](state);
    }
  }

  registerObserver(observer: LifecycleObserver): void {
    if (!this.observers.includes(observer)) {
      this.observers.push(observer);
    }
  }

  unregisterObserver(observer: LifecycleObserver): void {
    const idx = this.observers.indexOf(observer);
    if (idx >= 0) {
      this.observers.splice(idx, 1);
    }
  }
}

export function collectPlatformDiagnostics(services: PlatformServicesBundle): PlatformDiagnosticsReport {
  const items: ServiceDiagnosticItem[] = [
    {
      service: 'CryptoRandomService',
      syscap: services.cryptoRandom.requiredSysCap,
      available: services.cryptoRandom.isAvailable(),
      policyNote: 'CSPRNG via cryptoFramework; never falls back to Math.random()',
    },
    {
      service: 'ClipboardService',
      syscap: SYSCAP_PASTEBOARD,
      available: services.clipboard.isAvailable(),
      policyNote: 'Write via SystemPasteboard; API 12+ read gated by ArkUI PasteButton',
    },
    {
      service: 'StorageService',
      syscap: SYSCAP_PREFERENCES,
      available: safeCanIUse(SYSCAP_PREFERENCES),
      policyNote: 'Persists favorites/recents/recipes only; refuses key/secret/password fields',
    },
    {
      service: 'FileService',
      syscap: SYSCAP_USER_FILE_PICKER,
      available: safeCanIUse(SYSCAP_USER_FILE_PICKER) && safeCanIUse(SYSCAP_FILE_IO),
      policyNote: 'DocumentViewPicker file://docs/ allowlist + 16 MiB budget + fd cleanup',
    },
    {
      service: 'CompressionService',
      syscap: services.compression.requiredSysCap,
      available: services.compression.isAvailable(),
      policyNote: 'RFC 1952 GZIP via BasicServicesKit zlib (windowBits=31)',
    },
  ];
  return {
    lifecycleState: services.lifecycle.getState(),
    maxBinaryFileBytes: services.files.maxBinaryBytes,
    clipboardReadPolicy: 'PASTE_BUTTON_SECURITY_COMPONENT_ONLY',
    storageSecretGuard: true,
    wasmRawfileContract: 'resources/rawfile/wasm/<module>.wasm (gated by wasm-runtime)',
    services: items,
  };
}

let activeServices: PlatformServicesBundle | null = null;

export function createHarmonyPlatformServices(context?: common.UIAbilityContext): PlatformServicesBundle {
  const filesAdapter = new HarmonyFileAdapter(context);
  const storageAdapter = new HarmonyStorageAdapter(context);
  const lifecycleAdapter = new HarmonyLifecycleAdapter();

  lifecycleAdapter.registerObserver((state: LifecycleState) => {
    if (state === 'BACKGROUND' || state === 'DESTROYED') {
      filesAdapter.releaseOpenHandles();
      storageAdapter.flush();
    }
  });

  const bundle: PlatformServicesBundle = {
    clipboard: new HarmonyClipboardAdapter(),
    files: filesAdapter,
    storage: storageAdapter,
    cryptoRandom: new HarmonyCryptoRandomAdapter(),
    compression: new HarmonyZlibAdapter(),
    lifecycle: lifecycleAdapter,
  };
  activeServices = bundle;
  return bundle;
}

export function getActivePlatformServices(): PlatformServicesBundle {
  if (activeServices === null) {
    return createHarmonyPlatformServices();
  }
  return activeServices;
}
