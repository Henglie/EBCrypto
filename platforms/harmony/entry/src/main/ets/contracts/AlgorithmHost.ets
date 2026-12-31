/*
 * AlgorithmHost.ets — Frozen native AlgorithmHost execution contract,
 * capability-gated shared-core host implementation, multi-step recipe pipeline,
 * QR matrix extraction parser, and smart input detector.
 *
 * Invariants:
 * 1. Explicit capability gating runs BEFORE any algorithm invocation.
 *    Missing requiredCapabilities MUST emit SignalKind.UNSUPPORTED with the exact
 *    missing capability identifiers and MUST NOT silently substitute another op.
 * 2. Malformed input or invalid parameters MUST emit SignalKind.ERROR with an
 *    explicit errorCode and errorMessage — never an empty success.
 * 3. Cancellation tokens are checked before and after async dispatch (and between
 *    every recipe step) so cancelled tasks transition deterministically to CANCELLED.
 * 4. Zero hand-copied algorithms: descriptors and runtime dispatch originate solely
 *    from build-time generated single-source artifacts derived from src/core/.
 */

import {
  CATEGORY_SPECS,
  CLASSIFY_ONLY_OP_SPECS,
  GeneratedCategorySpec,
  GeneratedOpSpec,
  GeneratedParamSpec,
  REPRESENTATIVE_OP_SPECS,
  SHARED_CORE_PROVENANCE,
  SharedCoreProvenance,
  SIGNAL_CONTRACT_SPECS,
  SignalContractSpec,
  SYNCED_CATALOG_OP_SPECS,
} from '../generated/sharedCoreManifest';
import {
  bindCompressionProvider,
  bindRandomProvider,
  BridgeCompressionProvider,
  BridgeCompressionResult,
  BridgeDetectCandidate,
  BridgeExecutionOutput,
  executeSyncedCoreOp,
  getBoundOpCount,
  getDetectorOpCount,
  smartAutoDetectAsync,
  smartAutoDetectSync,
} from '../generated/sharedCoreBridge';
import {
  EduCardSpec,
  getEduBilingualCount,
  getEduCard,
  getEduCoverageCount,
} from '../generated/sharedCoreEdu';
import { CompressionResult, getActivePlatformServices, PlatformServicesBundle } from './PlatformServices';

export { EduCardSpec };

export enum CapabilityId {
  WASM_RUNTIME = 'wasm-runtime',
  WORKER_THREAD = 'worker-thread',
  CANVAS_IMAGEDATA = 'canvas-imagedata',
  CRYPTO_RANDOM_SOURCE = 'crypto-random-source',
  PROMISE_SCHEDULER = 'promise-scheduler',
  BIGINT = 'bigint',
  NATIVE_BRIDGE = 'native-bridge',
}

export enum SignalKind {
  NORMAL = 'NORMAL',
  UNSUPPORTED = 'UNSUPPORTED',
  ERROR = 'ERROR',
}

export enum ExecutionStatus {
  IDLE = 'IDLE',
  RUNNING = 'RUNNING',
  COMPLETED = 'COMPLETED',
  UNSUPPORTED = 'UNSUPPORTED',
  ERROR = 'ERROR',
  CANCELLED = 'CANCELLED',
}

export type DirectionKind = 'encode' | 'decode' | 'run';

export interface HostCapabilityProfile {
  wasmRuntime: boolean;
  workerThread: boolean;
  canvasImageData: boolean;
  cryptoRandomSource: boolean;
  promiseScheduler: boolean;
  bigInt: boolean;
  nativeBridge: boolean;
}

export interface AlgorithmParamDescriptor {
  key: string;
  label: string;
  kind: string;
  defaultValue: string;
  options: string[];
}

export interface CategorySummary {
  id: string;
  nameZh: string;
  nameEn: string;
  opCount: number;
}

export interface CapabilityTierSummary {
  tier: string;
  label: string;
  count: number;
  status: string;
  note: string;
}

export interface AlgorithmDescriptor {
  opId: string;
  canonicalId: string;
  category: string;
  nameZh: string;
  nameEn: string;
  descZh: string;
  descEn: string;
  capabilityClass: string;
  capabilityTier: string;
  syncedInBridge: boolean;
  authority: string;
  sourceModule: string;
  sourceSha256: string;
  directions: DirectionKind[];
  requiredCapabilities: CapabilityId[];
  acceptsBytes: boolean;
  requiresBridge: boolean;
  hostRisk: string;
  adaptationHint: string;
  sampleInput: string;
  sampleDirection: DirectionKind;
  sampleParamsJson: string;
  sampleExpect: string;
  classifyOnly: boolean;
  whyNotRun: string;
  deviceTested: boolean;
  paramSpecs: AlgorithmParamDescriptor[];
}

export interface TaskParamEntry {
  key: string;
  value: string;
}

export interface TaskRequest {
  taskId: string;
  opId: string;
  direction: DirectionKind;
  inputText: string;
  paramsJson: string;
  inputBytes?: Uint8Array;
  cancellationToken?: TaskCancellationToken;
  timeoutMs?: number;
}

export interface TaskArtifact {
  name: string;
  mime: string;
  byteLength: number;
  bytes?: Uint8Array;
}

export interface TaskResult {
  taskId: string;
  opId: string;
  signal: SignalKind;
  status: ExecutionStatus;
  outputText: string;
  artifacts: TaskArtifact[];
  missingCapabilities: CapabilityId[];
  errorCode: string;
  errorMessage: string;
  elapsedMs: number;
  hostRuntime: string;
  deviceTested: boolean;
}

export interface RecipeStepSpec {
  stepId: string;
  opId: string;
  direction: DirectionKind;
  paramsJson: string;
}

export interface RecipeStepResult {
  stepIndex: number;
  stepId: string;
  opId: string;
  direction: DirectionKind;
  inputPreview: string;
  taskResult: TaskResult;
}

export interface RecipeExecutionResult {
  recipeId: string;
  signal: SignalKind;
  status: ExecutionStatus;
  finalOutputText: string;
  completedSteps: number;
  totalSteps: number;
  failedStepIndex: number;
  steps: RecipeStepResult[];
  missingCapabilities: CapabilityId[];
  errorCode: string;
  errorMessage: string;
  totalElapsedMs: number;
  hostRuntime: string;
  deviceTested: boolean;
}

export interface QrMatrixData {
  version: number;
  size: number;
  ecl: string;
  mask: number;
  mode: string;
  matrix: number[][];
  renderer: string;
  domCanvasUsed: boolean;
}

export interface SmartDetectCandidate {
  opId: string;
  direction: DirectionKind;
  confidence: string;
  score: number;
  reason: string;
  suggestedParamsJson: string;
  previewText: string;
  chainLabel: string;
  chainOps: string[];
  isMultiLayer: boolean;
}

export interface WasmRawfileContract {
  opId: string;
  rawfilePath: string;
  requiredCapability: CapabilityId;
  status: string;
  note: string;
}

export interface CapabilityCheckResult {
  supported: boolean;
  missingCapabilities: CapabilityId[];
}

export type CancelListener = (reason: string) => void;

export const WASM_RAWFILE_CONTRACTS: WasmRawfileContract[] = [
  {
    opId: 'bzip2Enc',
    rawfilePath: 'resources/rawfile/wasm/bzip2.wasm',
    requiredCapability: CapabilityId.WASM_RUNTIME,
    status: 'GATED_UNTIL_NATIVE_WASM_RUNTIME',
    note: 'Awaiting rawfile WASM instantiation without browser fetch(). Emits UNSUPPORTED while wasm-runtime=false.',
  },
  {
    opId: 'bkcrackAttack',
    rawfilePath: 'resources/rawfile/wasm/bkcrack.wasm',
    requiredCapability: CapabilityId.WASM_RUNTIME,
    status: 'CLASSIFY_ONLY_GATED',
    note: 'Heavy CPU + WASM archive attack; requires wasm-runtime and worker-thread pool.',
  },
  {
    opId: 'asmDisasm',
    rawfilePath: 'resources/rawfile/wasm/keystone_capstone.wasm',
    requiredCapability: CapabilityId.WASM_RUNTIME,
    status: 'CLASSIFY_ONLY_GATED',
    note: 'Assembler/disassembler WASM bundle gated behind wasm-runtime.',
  },
];

export class TaskCancellationToken {
  private cancelled: boolean = false;
  private cancelReason: string = '';
  private listeners: CancelListener[] = [];

  isCancelled(): boolean {
    return this.cancelled;
  }

  reason(): string {
    return this.cancelReason;
  }

  cancel(reason: string = 'Cancelled by caller'): void {
    if (this.cancelled) {
      return;
    }
    this.cancelled = true;
    this.cancelReason = reason;
    for (let i = 0; i < this.listeners.length; i++) {
      this.listeners[i](reason);
    }
  }

  onCancel(listener: CancelListener): void {
    if (this.cancelled) {
      listener(this.cancelReason);
      return;
    }
    this.listeners.push(listener);
  }
}

export interface AlgorithmHost {
  getProvenance(): SharedCoreProvenance;
  getSignalContracts(): SignalContractSpec[];
  getCapabilities(): HostCapabilityProfile;
  setCapabilities(profile: HostCapabilityProfile): void;
  listDescriptors(includeClassifyOnly?: boolean): AlgorithmDescriptor[];
  listCategories(): CategorySummary[];
  getSyncedOpCount(): number;
  getBoundBridgeOpCount(): number;
  getDetectorOpCount(): number;
  getEduCard(opId: string): EduCardSpec | null;
  getEduCoverageCount(): number;
  getEduBilingualCount(): number;
  getTierSummaries(): CapabilityTierSummary[];
  getDescriptor(opId: string): AlgorithmDescriptor | null;
  checkCapabilities(opId: string): CapabilityCheckResult;
  execute(request: TaskRequest): Promise<TaskResult>;
  runRecipe(
    steps: RecipeStepSpec[],
    inputText: string,
    cancellationToken?: TaskCancellationToken,
    recipeId?: string
  ): Promise<RecipeExecutionResult>;
  detectInputCandidates(rawInput: string): SmartDetectCandidate[];
  smartAutoDetect(rawInput: string, maxCandidates?: number): Promise<SmartDetectCandidate[]>;
  cancel(taskId: string): boolean;
}

interface RawQrJsonShape {
  version?: number;
  size?: number;
  ecl?: string;
  mask?: number;
  mode?: string;
  matrix?: number[][];
  renderer?: string;
  domCanvasUsed?: boolean;
}

export function parseQrMatrixOutput(outputText: string): QrMatrixData | null {
  const trimmed = outputText.trim();
  if (!trimmed.startsWith('{')) {
    return null;
  }
  try {
    const parsed: RawQrJsonShape = JSON.parse(trimmed) as RawQrJsonShape;
    if (
      typeof parsed.version !== 'number' ||
      typeof parsed.size !== 'number' ||
      !Array.isArray(parsed.matrix) ||
      parsed.matrix.length !== parsed.size ||
      parsed.size < 21
    ) {
      return null;
    }
    return {
      version: parsed.version,
      size: parsed.size,
      ecl: typeof parsed.ecl === 'string' ? parsed.ecl : 'M',
      mask: typeof parsed.mask === 'number' ? parsed.mask : 0,
      mode: typeof parsed.mode === 'string' ? parsed.mode : 'byte',
      matrix: parsed.matrix,
      renderer: typeof parsed.renderer === 'string' ? parsed.renderer : 'arkui-native-canvas',
      domCanvasUsed: parsed.domCanvasUsed === true,
    };
  } catch (_err) {
    return null;
  }
}

function toCapabilityId(raw: string): CapabilityId | null {
  switch (raw) {
    case 'wasm-runtime':
      return CapabilityId.WASM_RUNTIME;
    case 'worker-thread':
      return CapabilityId.WORKER_THREAD;
    case 'canvas-imagedata':
      return CapabilityId.CANVAS_IMAGEDATA;
    case 'crypto-random-source':
      return CapabilityId.CRYPTO_RANDOM_SOURCE;
    case 'promise-scheduler':
      return CapabilityId.PROMISE_SCHEDULER;
    case 'bigint':
      return CapabilityId.BIGINT;
    case 'native-bridge':
      return CapabilityId.NATIVE_BRIDGE;
    default:
      return null;
  }
}

function toDirectionKind(raw: string): DirectionKind {
  if (raw === 'encode' || raw === 'decode' || raw === 'run') {
    return raw;
  }
  return 'run';
}

function copyParamSpecs(rawSpecs: GeneratedParamSpec[]): AlgorithmParamDescriptor[] {
  const out: AlgorithmParamDescriptor[] = [];
  for (let i = 0; i < rawSpecs.length; i++) {
    const p = rawSpecs[i];
    out.push({
      key: p.key,
      label: p.label,
      kind: p.kind,
      defaultValue: p.defaultValue,
      options: p.options.slice(),
    });
  }
  return out;
}

function toDescriptor(spec: GeneratedOpSpec): AlgorithmDescriptor {
  const dirs: DirectionKind[] = [];
  for (let i = 0; i < spec.directions.length; i++) {
    dirs.push(toDirectionKind(spec.directions[i]));
  }
  const caps: CapabilityId[] = [];
  for (let i = 0; i < spec.requiredCapabilities.length; i++) {
    const cap = toCapabilityId(spec.requiredCapabilities[i]);
    if (cap !== null) {
      caps.push(cap);
    }
  }
  if (spec.requiresBridge && !caps.includes(CapabilityId.NATIVE_BRIDGE)) {
    caps.push(CapabilityId.NATIVE_BRIDGE);
  }
  return {
    opId: spec.opId,
    canonicalId: spec.canonicalId,
    category: spec.category,
    nameZh: spec.nameZh,
    nameEn: spec.nameEn,
    descZh: spec.descZh,
    descEn: spec.descEn,
    capabilityClass: spec.capabilityClass,
    capabilityTier: spec.capabilityTier,
    syncedInBridge: spec.syncedInBridge,
    authority: spec.authority,
    sourceModule: spec.sourceModule,
    sourceSha256: spec.sourceSha256,
    directions: dirs,
    requiredCapabilities: caps,
    acceptsBytes: spec.acceptsBytes,
    requiresBridge: spec.requiresBridge,
    hostRisk: spec.hostRisk,
    adaptationHint: spec.adaptationHint,
    sampleInput: spec.sampleInput,
    sampleDirection: toDirectionKind(spec.sampleDirection),
    sampleParamsJson: spec.sampleParamsJson,
    sampleExpect: spec.sampleExpect,
    classifyOnly: spec.classifyOnly,
    whyNotRun: spec.whyNotRun,
    deviceTested: false,
    paramSpecs: copyParamSpecs(spec.paramSpecs),
  };
}

function previewText(text: string): string {
  if (text.length <= 64) {
    return text;
  }
  return `${text.substring(0, 61)}...`;
}

export function createDefaultHarmonyCapabilityProfile(services: PlatformServicesBundle): HostCapabilityProfile {
  return {
    // Honest HarmonyOS Stage-model host defaults:
    // - wasmRuntime & workerThread stay false until rawfile WASM / TaskPool adapters are wired
    // - canvasImageData is true because native ArkUI Canvas QrMatrixView renders QR matrices directly
    wasmRuntime: false,
    workerThread: false,
    canvasImageData: true,
    cryptoRandomSource: services.cryptoRandom.isAvailable(),
    promiseScheduler: true,
    bigInt: true,
    nativeBridge: false,
  };
}

export class NativeSharedCoreHost implements AlgorithmHost {
  private readonly services: PlatformServicesBundle;
  private capabilities: HostCapabilityProfile;
  private readonly descriptors: AlgorithmDescriptor[] = [];
  private readonly descriptorMap: Map<string, AlgorithmDescriptor> = new Map<string, AlgorithmDescriptor>();
  private readonly activeTokens: Map<string, TaskCancellationToken> = new Map<string, TaskCancellationToken>();

  constructor(services: PlatformServicesBundle, initialCapabilities?: HostCapabilityProfile) {
    this.services = services;
    this.capabilities = initialCapabilities
      ? initialCapabilities
      : createDefaultHarmonyCapabilityProfile(services);

    for (let i = 0; i < REPRESENTATIVE_OP_SPECS.length; i++) {
      const desc = toDescriptor(REPRESENTATIVE_OP_SPECS[i]);
      if (!this.descriptorMap.has(desc.opId)) {
        this.descriptors.push(desc);
        this.descriptorMap.set(desc.opId, desc);
      }
    }
    for (let i = 0; i < SYNCED_CATALOG_OP_SPECS.length; i++) {
      const desc = toDescriptor(SYNCED_CATALOG_OP_SPECS[i]);
      if (!this.descriptorMap.has(desc.opId)) {
        this.descriptors.push(desc);
        this.descriptorMap.set(desc.opId, desc);
      }
    }
    for (let i = 0; i < CLASSIFY_ONLY_OP_SPECS.length; i++) {
      const desc = toDescriptor(CLASSIFY_ONLY_OP_SPECS[i]);
      if (!this.descriptorMap.has(desc.opId)) {
        this.descriptors.push(desc);
        this.descriptorMap.set(desc.opId, desc);
      }
    }

    this.syncPlatformBindings();
  }

  private toBridgeCompressionResult(r: CompressionResult): BridgeCompressionResult {
    return {
      ok: r.ok,
      bytes: r.bytes,
      byteLength: r.byteLength,
      errorCode: r.errorCode,
      errorMessage: r.errorMessage,
    };
  }

  private syncPlatformBindings(): void {
    if (this.capabilities.cryptoRandomSource && this.services.cryptoRandom.isAvailable()) {
      bindRandomProvider((len: number): Uint8Array => this.services.cryptoRandom.nextBytes(len));
    } else {
      bindRandomProvider(null);
    }

    if (this.services.compression.isAvailable()) {
      const compressionSvc = this.services.compression;
      const provider: BridgeCompressionProvider = {
        gzipCompress: async (data: Uint8Array): Promise<BridgeCompressionResult> => {
          return this.toBridgeCompressionResult(await compressionSvc.gzipCompress(data));
        },
        gzipDecompress: async (data: Uint8Array, maxOutputBytes?: number): Promise<BridgeCompressionResult> => {
          return this.toBridgeCompressionResult(await compressionSvc.gzipDecompress(data, maxOutputBytes));
        },
        zlibCompress: async (data: Uint8Array): Promise<BridgeCompressionResult> => {
          return this.toBridgeCompressionResult(await compressionSvc.zlibCompress(data));
        },
        zlibDecompress: async (data: Uint8Array, maxOutputBytes?: number): Promise<BridgeCompressionResult> => {
          return this.toBridgeCompressionResult(await compressionSvc.zlibDecompress(data, maxOutputBytes));
        },
        deflateRawCompress: async (data: Uint8Array): Promise<BridgeCompressionResult> => {
          return this.toBridgeCompressionResult(await compressionSvc.deflateRawCompress(data));
        },
        deflateRawDecompress: async (data: Uint8Array, maxOutputBytes?: number): Promise<BridgeCompressionResult> => {
          return this.toBridgeCompressionResult(await compressionSvc.deflateRawDecompress(data, maxOutputBytes));
        },
      };
      bindCompressionProvider(provider);
    } else {
      bindCompressionProvider(null);
    }
  }

  private hasCapability(cap: CapabilityId): boolean {
    switch (cap) {
      case CapabilityId.WASM_RUNTIME:
        return this.capabilities.wasmRuntime;
      case CapabilityId.WORKER_THREAD:
        return this.capabilities.workerThread;
      case CapabilityId.CANVAS_IMAGEDATA:
        return this.capabilities.canvasImageData;
      case CapabilityId.CRYPTO_RANDOM_SOURCE:
        return this.capabilities.cryptoRandomSource;
      case CapabilityId.PROMISE_SCHEDULER:
        return this.capabilities.promiseScheduler;
      case CapabilityId.BIGINT:
        return this.capabilities.bigInt;
      case CapabilityId.NATIVE_BRIDGE:
        return this.capabilities.nativeBridge;
      default:
        return false;
    }
  }

  getProvenance(): SharedCoreProvenance {
    return SHARED_CORE_PROVENANCE;
  }

  getSignalContracts(): SignalContractSpec[] {
    return SIGNAL_CONTRACT_SPECS;
  }

  getCapabilities(): HostCapabilityProfile {
    return {
      wasmRuntime: this.capabilities.wasmRuntime,
      workerThread: this.capabilities.workerThread,
      canvasImageData: this.capabilities.canvasImageData,
      cryptoRandomSource: this.capabilities.cryptoRandomSource,
      promiseScheduler: this.capabilities.promiseScheduler,
      bigInt: this.capabilities.bigInt,
      nativeBridge: this.capabilities.nativeBridge,
    };
  }

  setCapabilities(profile: HostCapabilityProfile): void {
    this.capabilities = {
      wasmRuntime: profile.wasmRuntime,
      workerThread: profile.workerThread,
      canvasImageData: profile.canvasImageData,
      cryptoRandomSource: profile.cryptoRandomSource,
      promiseScheduler: profile.promiseScheduler,
      bigInt: profile.bigInt,
      nativeBridge: profile.nativeBridge,
    };
    this.syncPlatformBindings();
  }

  listDescriptors(includeClassifyOnly: boolean = true): AlgorithmDescriptor[] {
    if (includeClassifyOnly) {
      return this.descriptors.slice();
    }
    const out: AlgorithmDescriptor[] = [];
    for (let i = 0; i < this.descriptors.length; i++) {
      if (!this.descriptors[i].classifyOnly) {
        out.push(this.descriptors[i]);
      }
    }
    return out;
  }

  listCategories(): CategorySummary[] {
    const out: CategorySummary[] = [];
    for (let i = 0; i < CATEGORY_SPECS.length; i++) {
      const c: GeneratedCategorySpec = CATEGORY_SPECS[i];
      out.push({
        id: c.id,
        nameZh: c.nameZh,
        nameEn: c.nameEn,
        opCount: c.opCount,
      });
    }
    return out;
  }

  getSyncedOpCount(): number {
    return SYNCED_CATALOG_OP_SPECS.length;
  }

  getBoundBridgeOpCount(): number {
    return getBoundOpCount();
  }

  getDetectorOpCount(): number {
    return getDetectorOpCount();
  }

  getEduCard(opId: string): EduCardSpec | null {
    return getEduCard(opId);
  }

  getEduCoverageCount(): number {
    return getEduCoverageCount();
  }

  getEduBilingualCount(): number {
    return getEduBilingualCount();
  }

  getTierSummaries(): CapabilityTierSummary[] {
    let pureJs = 0;
    let platformAdapter = 0;
    let wasmGated = 0;
    let workerGated = 0;
    let bridgeGated = 0;
    for (let i = 0; i < this.descriptors.length; i++) {
      const tier = this.descriptors[i].capabilityTier;
      if (tier === 'native-pure-js') {
        pureJs += 1;
      } else if (tier === 'native-platform-adapter') {
        platformAdapter += 1;
      } else if (tier === 'gated-wasm') {
        wasmGated += 1;
      } else if (tier === 'gated-worker') {
        workerGated += 1;
      } else if (tier === 'gated-bridge') {
        bridgeGated += 1;
      }
    }
    return [
      {
        tier: 'native-pure-js',
        label: 'Pure-JS Single-Source Core',
        count: pureJs,
        status: 'ACTIVE',
        note: 'Synced verbatim from src/core/ (zero DOM, zero WebView, zero Node builtins).',
      },
      {
        tier: 'native-platform-adapter',
        label: 'HarmonyOS Platform Adapter',
        count: platformAdapter,
        status: 'ACTIVE',
        note: 'Backed by @kit.BasicServicesKit zlib (gzip/zlib/deflate) and native ArkUI Canvas (qrGen).',
      },
      {
        tier: 'gated-wasm',
        label: 'WASM Rawfile Modules',
        count: wasmGated,
        status: 'GATED (UNSUPPORTED)',
        note: 'bzip2Enc / bkcrackAttack / asmDisasm require wasm-runtime; emits explicit UNSUPPORTED.',
      },
      {
        tier: 'gated-worker',
        label: 'Worker-Pool Heavy Compute',
        count: workerGated,
        status: 'GATED (UNSUPPORTED)',
        note: 'zipBrute requires worker-thread pool; blocked honestly until TaskPool integration.',
      },
      {
        tier: 'gated-bridge',
        label: 'Desktop Native Bridge',
        count: bridgeGated,
        status: 'GATED (UNSUPPORTED)',
        note: 'jphswinLaunch requires desktop external binary bridge; permanently blocked on mobile sandbox.',
      },
    ];
  }

  getDescriptor(opId: string): AlgorithmDescriptor | null {
    const found = this.descriptorMap.get(opId);
    return found !== undefined ? found : null;
  }

  checkCapabilities(opId: string): CapabilityCheckResult {
    const desc = this.getDescriptor(opId);
    if (desc === null) {
      return { supported: false, missingCapabilities: [] };
    }
    const missing: CapabilityId[] = [];
    for (let i = 0; i < desc.requiredCapabilities.length; i++) {
      const req = desc.requiredCapabilities[i];
      if (!this.hasCapability(req)) {
        missing.push(req);
      }
    }
    return {
      supported: missing.length === 0,
      missingCapabilities: missing,
    };
  }

  cancel(taskId: string): boolean {
    const token = this.activeTokens.get(taskId);
    if (token !== undefined) {
      token.cancel(`Task ${taskId} cancelled by host`);
      this.activeTokens.delete(taskId);
      return true;
    }
    return false;
  }

  private mapDetectCandidates(raw: BridgeDetectCandidate[]): SmartDetectCandidate[] {
    const out: SmartDetectCandidate[] = [];
    for (let i = 0; i < raw.length; i++) {
      const c = raw[i];
      out.push({
        opId: c.opId,
        direction: toDirectionKind(c.direction),
        confidence: c.confidence,
        score: c.score,
        reason: c.reason,
        suggestedParamsJson: c.suggestedParamsJson,
        previewText: c.previewText,
        chainLabel: c.chainLabel,
        chainOps: c.chainOps.slice(),
        isMultiLayer: c.isMultiLayer,
      });
    }
    return out;
  }

  detectInputCandidates(rawInput: string): SmartDetectCandidate[] {
    this.syncPlatformBindings();
    const raw: BridgeDetectCandidate[] = smartAutoDetectSync(rawInput, 10);
    return this.mapDetectCandidates(raw);
  }

  async smartAutoDetect(rawInput: string, maxCandidates: number = 10): Promise<SmartDetectCandidate[]> {
    this.syncPlatformBindings();
    const raw: BridgeDetectCandidate[] = await smartAutoDetectAsync(rawInput, maxCandidates);
    return this.mapDetectCandidates(raw);
  }

  async execute(request: TaskRequest): Promise<TaskResult> {
    const startMs: number = Date.now();
    const token: TaskCancellationToken = request.cancellationToken
      ? request.cancellationToken
      : new TaskCancellationToken();

    if (token.isCancelled()) {
      return {
        taskId: request.taskId,
        opId: request.opId,
        signal: SignalKind.ERROR,
        status: ExecutionStatus.CANCELLED,
        outputText: '',
        artifacts: [],
        missingCapabilities: [],
        errorCode: 'TASK_CANCELLED',
        errorMessage: token.reason().length > 0 ? token.reason() : 'Task cancelled prior to dispatch',
        elapsedMs: Date.now() - startMs,
        hostRuntime: 'arkts-stage-shared-core',
        deviceTested: false,
      };
    }

    const desc = this.getDescriptor(request.opId);
    if (desc === null) {
      return {
        taskId: request.taskId,
        opId: request.opId,
        signal: SignalKind.ERROR,
        status: ExecutionStatus.ERROR,
        outputText: '',
        artifacts: [],
        missingCapabilities: [],
        errorCode: 'UNKNOWN_OPERATION',
        errorMessage: `Operation "${request.opId}" is not registered in sharedCoreManifest`,
        elapsedMs: Date.now() - startMs,
        hostRuntime: 'arkts-stage-shared-core',
        deviceTested: false,
      };
    }

    // Strict capability gating BEFORE dispatch — never silently substitute another op.
    const capCheck: CapabilityCheckResult = this.checkCapabilities(desc.opId);
    if (!capCheck.supported) {
      const missingText = capCheck.missingCapabilities.join(', ');
      return {
        taskId: request.taskId,
        opId: desc.opId,
        signal: SignalKind.UNSUPPORTED,
        status: ExecutionStatus.UNSUPPORTED,
        outputText: '',
        artifacts: [],
        missingCapabilities: capCheck.missingCapabilities,
        errorCode: 'MISSING_HOST_CAPABILITY',
        errorMessage: `Required capability unavailable on host: ${missingText}. No fallback executed.`,
        elapsedMs: Date.now() - startMs,
        hostRuntime: 'arkts-stage-shared-core',
        deviceTested: false,
      };
    }

    if (desc.classifyOnly) {
      return {
        taskId: request.taskId,
        opId: desc.opId,
        signal: SignalKind.UNSUPPORTED,
        status: ExecutionStatus.UNSUPPORTED,
        outputText: '',
        artifacts: [],
        missingCapabilities: desc.requiredCapabilities.slice(),
        errorCode: 'CLASSIFY_ONLY_OPERATION',
        errorMessage: desc.whyNotRun.length > 0
          ? desc.whyNotRun
          : `Operation "${desc.opId}" is classified as unsupported on this native host`,
        elapsedMs: Date.now() - startMs,
        hostRuntime: 'arkts-stage-shared-core',
        deviceTested: false,
      };
    }

    this.activeTokens.set(request.taskId, token);
    try {
      this.syncPlatformBindings();
      const raw: BridgeExecutionOutput = await executeSyncedCoreOp(
        desc.opId,
        request.direction,
        request.inputText,
        request.paramsJson,
        request.inputBytes
      );

      if (token.isCancelled()) {
        return {
          taskId: request.taskId,
          opId: desc.opId,
          signal: SignalKind.ERROR,
          status: ExecutionStatus.CANCELLED,
          outputText: '',
          artifacts: [],
          missingCapabilities: [],
          errorCode: 'TASK_CANCELLED',
          errorMessage: token.reason().length > 0 ? token.reason() : 'Task cancelled during execution',
          elapsedMs: Date.now() - startMs,
          hostRuntime: 'arkts-stage-shared-core',
          deviceTested: false,
        };
      }

      if (!raw.ok) {
        return {
          taskId: request.taskId,
          opId: desc.opId,
          signal: SignalKind.ERROR,
          status: ExecutionStatus.ERROR,
          outputText: '',
          artifacts: [],
          missingCapabilities: [],
          errorCode: raw.errorCode.length > 0 ? raw.errorCode : 'EXECUTION_FAILED',
          errorMessage: raw.errorMessage.length > 0 ? raw.errorMessage : 'Shared-core execution failed',
          elapsedMs: Date.now() - startMs,
          hostRuntime: 'arkts-stage-shared-core',
          deviceTested: false,
        };
      }

      const artifacts: TaskArtifact[] = [];
      if (raw.artifactName.length > 0 || raw.artifactByteLength > 0 || (raw.artifactBytes && raw.artifactBytes.byteLength > 0)) {
        const rawBytes = raw.artifactBytes instanceof Uint8Array && raw.artifactBytes.byteLength > 0
          ? raw.artifactBytes
          : undefined;
        artifacts.push({
          name: raw.artifactName.length > 0 ? raw.artifactName : `${desc.opId}.bin`,
          mime: raw.artifactMime.length > 0 ? raw.artifactMime : 'application/octet-stream',
          byteLength: rawBytes ? rawBytes.byteLength : raw.artifactByteLength,
          bytes: rawBytes,
        });
      }

      return {
        taskId: request.taskId,
        opId: desc.opId,
        signal: SignalKind.NORMAL,
        status: ExecutionStatus.COMPLETED,
        outputText: raw.outputText,
        artifacts,
        missingCapabilities: [],
        errorCode: '',
        errorMessage: '',
        elapsedMs: Date.now() - startMs,
        hostRuntime: 'arkts-stage-shared-core',
        deviceTested: false,
      };
    } catch (err) {
      return {
        taskId: request.taskId,
        opId: desc.opId,
        signal: SignalKind.ERROR,
        status: ExecutionStatus.ERROR,
        outputText: '',
        artifacts: [],
        missingCapabilities: [],
        errorCode: 'UNEXPECTED_HOST_EXCEPTION',
        errorMessage: String(err),
        elapsedMs: Date.now() - startMs,
        hostRuntime: 'arkts-stage-shared-core',
        deviceTested: false,
      };
    } finally {
      this.activeTokens.delete(request.taskId);
    }
  }

  async runRecipe(
    steps: RecipeStepSpec[],
    inputText: string,
    cancellationToken?: TaskCancellationToken,
    recipeId: string = 'recipe-run'
  ): Promise<RecipeExecutionResult> {
    const startMs: number = Date.now();
    const token: TaskCancellationToken = cancellationToken ? cancellationToken : new TaskCancellationToken();

    if (steps.length === 0) {
      return {
        recipeId,
        signal: SignalKind.ERROR,
        status: ExecutionStatus.ERROR,
        finalOutputText: '',
        completedSteps: 0,
        totalSteps: 0,
        failedStepIndex: -1,
        steps: [],
        missingCapabilities: [],
        errorCode: 'EMPTY_RECIPE',
        errorMessage: 'Recipe pipeline must contain at least one step.',
        totalElapsedMs: Date.now() - startMs,
        hostRuntime: 'arkts-stage-shared-core',
        deviceTested: false,
      };
    }

    this.activeTokens.set(recipeId, token);
    const stepResults: RecipeStepResult[] = [];
    let currentInput: string = inputText;

    try {
      for (let i = 0; i < steps.length; i++) {
        const step: RecipeStepSpec = steps[i];
        if (token.isCancelled()) {
          return {
            recipeId,
            signal: SignalKind.ERROR,
            status: ExecutionStatus.CANCELLED,
            finalOutputText: '',
            completedSteps: i,
            totalSteps: steps.length,
            failedStepIndex: i,
            steps: stepResults,
            missingCapabilities: [],
            errorCode: 'TASK_CANCELLED',
            errorMessage: token.reason().length > 0
              ? token.reason()
              : `Recipe cancelled before step ${i + 1} (${step.opId})`,
            totalElapsedMs: Date.now() - startMs,
            hostRuntime: 'arkts-stage-shared-core',
            deviceTested: false,
          };
        }

        const stepRes: TaskResult = await this.execute({
          taskId: `${recipeId}-step-${i + 1}`,
          opId: step.opId,
          direction: step.direction,
          inputText: currentInput,
          paramsJson: step.paramsJson,
          cancellationToken: token,
        });

        stepResults.push({
          stepIndex: i,
          stepId: step.stepId,
          opId: step.opId,
          direction: step.direction,
          inputPreview: previewText(currentInput),
          taskResult: stepRes,
        });

        if (stepRes.status === ExecutionStatus.CANCELLED || token.isCancelled()) {
          return {
            recipeId,
            signal: SignalKind.ERROR,
            status: ExecutionStatus.CANCELLED,
            finalOutputText: '',
            completedSteps: i,
            totalSteps: steps.length,
            failedStepIndex: i,
            steps: stepResults,
            missingCapabilities: [],
            errorCode: 'TASK_CANCELLED',
            errorMessage: stepRes.errorMessage.length > 0 ? stepRes.errorMessage : 'Recipe cancelled during execution',
            totalElapsedMs: Date.now() - startMs,
            hostRuntime: 'arkts-stage-shared-core',
            deviceTested: false,
          };
        }

        if (stepRes.signal === SignalKind.UNSUPPORTED) {
          return {
            recipeId,
            signal: SignalKind.UNSUPPORTED,
            status: ExecutionStatus.UNSUPPORTED,
            finalOutputText: '',
            completedSteps: i,
            totalSteps: steps.length,
            failedStepIndex: i,
            steps: stepResults,
            missingCapabilities: stepRes.missingCapabilities.slice(),
            errorCode: stepRes.errorCode,
            errorMessage: `Step ${i + 1} (${step.opId}) unsupported: ${stepRes.errorMessage}`,
            totalElapsedMs: Date.now() - startMs,
            hostRuntime: 'arkts-stage-shared-core',
            deviceTested: false,
          };
        }

        if (stepRes.signal === SignalKind.ERROR) {
          return {
            recipeId,
            signal: SignalKind.ERROR,
            status: ExecutionStatus.ERROR,
            finalOutputText: '',
            completedSteps: i,
            totalSteps: steps.length,
            failedStepIndex: i,
            steps: stepResults,
            missingCapabilities: [],
            errorCode: stepRes.errorCode,
            errorMessage: `Step ${i + 1} (${step.opId}) failed: ${stepRes.errorMessage}`,
            totalElapsedMs: Date.now() - startMs,
            hostRuntime: 'arkts-stage-shared-core',
            deviceTested: false,
          };
        }

        currentInput = stepRes.outputText;
      }

      return {
        recipeId,
        signal: SignalKind.NORMAL,
        status: ExecutionStatus.COMPLETED,
        finalOutputText: currentInput,
        completedSteps: steps.length,
        totalSteps: steps.length,
        failedStepIndex: -1,
        steps: stepResults,
        missingCapabilities: [],
        errorCode: '',
        errorMessage: '',
        totalElapsedMs: Date.now() - startMs,
        hostRuntime: 'arkts-stage-shared-core',
        deviceTested: false,
      };
    } finally {
      this.activeTokens.delete(recipeId);
    }
  }
}

let activeAlgorithmHost: NativeSharedCoreHost | null = null;

export function getActiveAlgorithmHost(services?: PlatformServicesBundle): NativeSharedCoreHost {
  if (activeAlgorithmHost === null) {
    const boundServices: PlatformServicesBundle = services ? services : getActivePlatformServices();
    activeAlgorithmHost = new NativeSharedCoreHost(boundServices);
  }
  return activeAlgorithmHost;
}
