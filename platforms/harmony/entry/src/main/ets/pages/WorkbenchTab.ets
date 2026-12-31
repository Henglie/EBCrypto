/*
 * WorkbenchTab.ets — Native ArkUI Tab 2: Full Operation Workbench.
 *
 * Features:
 * - Single-source operation execution across all 830+ synced pure-JS ops + gated ops
 * - Native bilingual Edu Sheet (Overview / Principle / Usage / Security Boundary / Example)
 * - Instant searchable op switcher + DirectionSwitch + dynamic typed ParamRow editor
 * - Input & output live character/UTF-8 byte counters + Swap Output -> Input
 * - Native ArkUI PasteButton security component + TextArea.onPaste (API 12+ safe boundary,
 *   zero restricted background pasteboard.getData() calls)
 * - CoreFileKit DocumentViewPicker binary file import/export (<= 16 MiB)
 * - Native ArkUI Canvas QrMatrixView rendering when qrGen returns a QR matrix
 * - Responsive dual-pane layout on Expanded widths (tablet / 2-in-1 / unfolded)
 * - Explicit UNSUPPORTED, ERROR, and CANCELLED state cards (never empty success)
 */

import {
  AlgorithmDescriptor,
  AlgorithmParamDescriptor,
  DirectionKind,
  ExecutionStatus,
  getActiveAlgorithmHost,
  NativeSharedCoreHost,
  parseQrMatrixOutput,
  SignalKind,
  TaskCancellationToken,
  TaskRequest,
  TaskResult,
} from '../contracts/AlgorithmHost';
import {
  ClipboardReadResult,
  FilePickOutcome,
  FileWriteResult,
  getActivePlatformServices,
  MAX_BINARY_FILE_BYTES,
  PlatformOperationResult,
  PlatformServicesBundle,
} from '../contracts/PlatformServices';
import { DirectionSwitch } from '../components/DirectionSwitch';
import { EduSheetModal } from '../components/EduSheetModal';
import { EmptyState } from '../components/EmptyState';
import { ParamFieldModel, ParamRow } from '../components/ParamRow';
import { QrMatrixView } from '../components/QrMatrixView';

const BASE64_ALPHABET: string = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function encodeUtf8Bytes(text: string): Uint8Array {
  const out: number[] = [];
  for (let i = 0; i < text.length; i++) {
    let code: number = text.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff && i + 1 < text.length) {
      const lo: number = text.charCodeAt(i + 1);
      if (lo >= 0xdc00 && lo <= 0xdfff) {
        code = ((code - 0xd800) << 10) + (lo - 0xdc00) + 0x10000;
        i += 1;
      }
    }
    if (code <= 0x7f) {
      out.push(code);
    } else if (code <= 0x7ff) {
      out.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code <= 0xffff) {
      out.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    } else {
      out.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 0x3f),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f)
      );
    }
  }
  return new Uint8Array(out);
}

export function decodeBase64Bytes(raw: string): Uint8Array | null {
  const compact: string = raw.replace(/[\t\n\f\r ]+/g, '');
  if (compact.length === 0) {
    return new Uint8Array(0);
  }
  if (compact.length % 4 === 1) {
    return null;
  }
  const normalized: string = compact.replace(/-/g, '+').replace(/_/g, '/');
  const padMatch = normalized.match(/=+$/);
  const padLen: number = padMatch ? padMatch[0].length : 0;
  if (padLen > 2) {
    return null;
  }
  const clean: string = padLen > 0 ? normalized.substring(0, normalized.length - padLen) : normalized;
  if (clean.includes('=')) {
    return null;
  }
  const out: number[] = [];
  let bits: number = 0;
  let bitLen: number = 0;
  for (let i = 0; i < clean.length; i++) {
    const idx: number = BASE64_ALPHABET.indexOf(clean.charAt(i));
    if (idx < 0) {
      return null;
    }
    bits = (bits << 6) | idx;
    bitLen += 6;
    if (bitLen >= 8) {
      bitLen -= 8;
      out.push((bits >> bitLen) & 0xff);
    }
  }
  return new Uint8Array(out);
}

export function decodeHexBytes(raw: string): Uint8Array | null {
  const compact: string = raw.replace(/\s+/g, '');
  if (compact.length === 0 || compact.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(compact)) {
    return null;
  }
  const out: Uint8Array = new Uint8Array(compact.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(compact.substring(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function isBinaryArtifactMime(mime: string): boolean {
  const lower: string = mime.trim().toLowerCase();
  if (lower.length === 0) {
    return false;
  }
  return !lower.startsWith('text/') && lower !== 'application/json';
}

export function encodeArtifactPayloadBytes(
  outputText: string,
  artifactMime: string,
  expectedByteLength: number
): Uint8Array | null {
  if (isBinaryArtifactMime(artifactMime)) {
    const compact: string = outputText.replace(/\s+/g, '');
    if (
      artifactMime.trim().toLowerCase() === 'application/octet-stream' &&
      expectedByteLength > 0 &&
      compact.length === expectedByteLength * 2 &&
      /^[0-9a-fA-F]+$/.test(compact)
    ) {
      const hexBytes: Uint8Array | null = decodeHexBytes(compact);
      if (hexBytes !== null) {
        return hexBytes;
      }
    }
    return decodeBase64Bytes(outputText);
  }
  return encodeUtf8Bytes(outputText);
}

function countUtf8Bytes(text: string): number {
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

@Component
export struct WorkbenchTab {
  host: NativeSharedCoreHost = getActiveAlgorithmHost();
  services: PlatformServicesBundle = getActivePlatformServices();
  @Prop isDark: boolean = false;
  @Prop breakpoint: string = 'compact';
  @Prop selectedOpId: string = 'base64';
  @Prop externalDirection: DirectionKind = 'encode';
  @Prop externalInput: string = 'foobar';
  @Prop externalParamsJson: string = '{}';
  @Prop @Watch('onSelectionChanged') selectionNonce: number = 0;
  @Prop favorites: string[] = [];

  onSelectOp: (opId: string) => void = () => {};
  onToggleFavorite: (opId: string) => void = () => {};
  onOpExecuted: (opId: string) => void = () => {};

  @State currentDirection: DirectionKind = 'encode';
  @State inputText: string = 'foobar';
  @State paramsJson: string = '{}';
  @State paramFields: ParamFieldModel[] = [];
  @State executionStatus: ExecutionStatus = ExecutionStatus.IDLE;
  @State lastResult: TaskResult | null = null;
  @State feedbackNote: string = '';
  @State switcherQuery: string = '';
  @State eduSheetOpen: boolean = false;

  private taskCounter: number = 0;
  private pendingBinaryBytes: Uint8Array | null = null;
  private pendingBinaryName: string = '';

  aboutToAppear(): void {
    this.syncFromExternalProps();
  }

  private onSelectionChanged(): void {
    this.syncFromExternalProps();
  }

  private syncFromExternalProps(): void {
    const desc = this.host.getDescriptor(this.selectedOpId);
    if (desc === null) {
      return;
    }
    this.currentDirection = desc.directions.includes(this.externalDirection)
      ? this.externalDirection
      : desc.sampleDirection;
    this.inputText = this.externalInput;
    this.paramsJson = this.externalParamsJson.length > 0 ? this.externalParamsJson : '{}';
    this.rebuildParamFields(desc, this.paramsJson);
    this.executionStatus = ExecutionStatus.IDLE;
    this.lastResult = null;
    this.feedbackNote = '';
  }

  private getQuickSwitcherOps(): AlgorithmDescriptor[] {
    const all = this.host.listDescriptors(true);
    const q = this.switcherQuery.trim().toLowerCase();
    const out: AlgorithmDescriptor[] = [];
    const current = this.getCurrentDescriptor();
    if (q.length === 0) {
      if (current !== null) {
        out.push(current);
      }
      for (let i = 0; i < all.length && out.length < 24; i++) {
        const d = all[i];
        if (current !== null && d.opId === current.opId) {
          continue;
        }
        if (this.favorites.includes(d.opId) || (current !== null && d.category === current.category)) {
          out.push(d);
        }
      }
      for (let i = 0; i < all.length && out.length < 24; i++) {
        const d = all[i];
        let exists = false;
        for (let j = 0; j < out.length; j++) {
          if (out[j].opId === d.opId) {
            exists = true;
            break;
          }
        }
        if (!exists) {
          out.push(d);
        }
      }
      return out;
    }

    for (let i = 0; i < all.length && out.length < 32; i++) {
      const d = all[i];
      if (
        d.opId.toLowerCase().includes(q) ||
        d.nameZh.toLowerCase().includes(q) ||
        d.nameEn.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q)
      ) {
        out.push(d);
      }
    }
    return out;
  }

  private rebuildParamFields(desc: AlgorithmDescriptor, rawJson: string): void {
    const overrides: Map<string, string> = new Map<string, string>();
    const boolOverrides: Map<string, boolean> = new Map<string, boolean>();
    try {
      const parsed: Object = JSON.parse(rawJson);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const keys = Object.keys(parsed);
        const rec = parsed as Record<string, Object>;
        for (let i = 0; i < keys.length; i++) {
          const k = keys[i];
          const v = rec[k];
          if (typeof v === 'boolean') {
            boolOverrides.set(k, v);
          } else if (v !== undefined && v !== null) {
            overrides.set(k, String(v));
          }
        }
      }
    } catch (_err) {
      // Malformed JSON stays editable in the raw JSON input.
    }

    const models: ParamFieldModel[] = [];
    for (let i = 0; i < desc.paramSpecs.length; i++) {
      const p: AlgorithmParamDescriptor = desc.paramSpecs[i];
      const valText = overrides.has(p.key) ? (overrides.get(p.key) ?? '') : p.defaultValue;
      const boolVal = boolOverrides.has(p.key)
        ? (boolOverrides.get(p.key) ?? false)
        : (p.defaultValue === 'true');
      models.push(new ParamFieldModel(p.key, p.label, p.kind, valText, boolVal, p.options.slice()));
    }
    this.paramFields = models;
  }

  private serializeParamFields(): void {
    const out: Record<string, string | number | boolean> = {};
    for (let i = 0; i < this.paramFields.length; i++) {
      const f = this.paramFields[i];
      if (f.kind === 'bool') {
        out[f.key] = f.boolValue;
      } else if (f.kind === 'number') {
        const parsedNum = Number(f.valueText);
        out[f.key] = Number.isNaN(parsedNum) ? 0 : parsedNum;
      } else {
        out[f.key] = f.valueText;
      }
    }
    this.paramsJson = JSON.stringify(out);
  }

  private updateParamText(key: string, value: string): void {
    const next: ParamFieldModel[] = [];
    for (let i = 0; i < this.paramFields.length; i++) {
      const m = this.paramFields[i];
      if (m.key === key) {
        next.push(new ParamFieldModel(m.key, m.label, m.kind, value, m.boolValue, m.options));
      } else {
        next.push(m);
      }
    }
    this.paramFields = next;
    this.serializeParamFields();
  }

  private updateParamBool(key: string, value: boolean): void {
    const next: ParamFieldModel[] = [];
    for (let i = 0; i < this.paramFields.length; i++) {
      const m = this.paramFields[i];
      if (m.key === key) {
        next.push(new ParamFieldModel(m.key, m.label, m.kind, m.valueText, value, m.options));
      } else {
        next.push(m);
      }
    }
    this.paramFields = next;
    this.serializeParamFields();
  }

  private getCurrentDescriptor(): AlgorithmDescriptor | null {
    return this.host.getDescriptor(this.selectedOpId);
  }

  private loadVectorSample(): void {
    const desc = this.getCurrentDescriptor();
    if (desc === null) {
      return;
    }
    this.currentDirection = desc.sampleDirection;
    this.inputText = desc.sampleInput === '(无)' ? '' : desc.sampleInput;
    this.paramsJson = desc.sampleParamsJson;
    this.rebuildParamFields(desc, this.paramsJson);
    this.executionStatus = ExecutionStatus.IDLE;
    this.lastResult = null;
    this.feedbackNote = 'Loaded canonical test vector.';
  }

  private loadErrorCase(): void {
    if (this.selectedOpId === 'base64') {
      this.currentDirection = 'decode';
      this.inputText = '!!!NON_ALPHABET!!!';
      this.paramsJson = '{"strictMode":true}';
    } else if (this.selectedOpId === 'aes') {
      this.currentDirection = 'encode';
      this.inputText = 'hello world 1234';
      this.paramsJson = '{"key":"","mode":"ECB"}';
    } else if (this.selectedOpId === 'sha256') {
      this.currentDirection = 'run';
      this.inputText = '';
      this.paramsJson = '{"requireNonEmpty":true}';
    } else {
      this.paramsJson = '{malformed-json';
    }
    this.feedbackNote = 'Loaded negative error test input.';
  }

  private async runOperation(simulateCancel: boolean): Promise<void> {
    this.taskCounter += 1;
    const taskId = `wb-task-${this.taskCounter}`;
    const token = new TaskCancellationToken();
    if (simulateCancel) {
      token.cancel('Cancelled by user via Workbench Cancel button');
    }

    this.executionStatus = ExecutionStatus.RUNNING;
    this.feedbackNote = '';

    const req: TaskRequest = {
      taskId,
      opId: this.selectedOpId,
      direction: this.currentDirection,
      inputText: this.inputText,
      paramsJson: this.paramsJson,
      inputBytes: this.pendingBinaryBytes !== null ? this.pendingBinaryBytes : undefined,
      cancellationToken: token,
      timeoutMs: 10000,
    };

    const result: TaskResult = await this.host.execute(req);
    this.lastResult = result;
    this.executionStatus = result.status;
    this.onOpExecuted(this.selectedOpId);
  }

  private swapOutputToInput(): void {
    if (this.lastResult === null || this.lastResult.outputText.length === 0) {
      this.feedbackNote = 'No output available to swap into input.';
      return;
    }
    this.inputText = this.lastResult.outputText;
    const desc = this.getCurrentDescriptor();
    if (desc !== null && desc.directions.includes('encode') && desc.directions.includes('decode')) {
      this.currentDirection = this.currentDirection === 'encode' ? 'decode' : 'encode';
    }
    this.feedbackNote = 'Moved output into input buffer for roundtrip verification.';
  }

  private async handleCopyOutput(): Promise<void> {
    if (this.lastResult === null || this.lastResult.outputText.length === 0) {
      this.feedbackNote = 'No output text available to copy.';
      return;
    }
    const res: PlatformOperationResult = await this.services.clipboard.writeClipboard(this.lastResult.outputText);
    this.feedbackNote = res.message;
  }

  private async handleTextAreaPaste(pastedText: string): Promise<void> {
    const check: ClipboardReadResult = await this.services.clipboard.readClipboard(pastedText);
    if (check.ok) {
      this.feedbackNote = `Accepted ${check.text.length} pasted chars via native TextArea paste boundary.`;
    } else {
      this.feedbackNote = check.message;
    }
  }

  private async handlePasteButtonEvent(result: PasteButtonOnClickResult): Promise<void> {
    if (result !== PasteButtonOnClickResult.SUCCESS) {
      this.feedbackNote = 'PasteButton temporary authorization was declined by system security policy.';
      return;
    }
    const check: ClipboardReadResult = await this.services.clipboard.readClipboard();
    this.feedbackNote =
      'PasteButton API 12+ authorization verified (zero restricted background reads). ' +
      `Use Input field paste menu or PasteButton gesture; contract=${check.code}.`;
  }

  private async handlePickBinaryFile(): Promise<void> {
    const outcome: FilePickOutcome = await this.services.files.pickBinaryFile(MAX_BINARY_FILE_BYTES);
    if (!outcome.ok) {
      this.feedbackNote = `${outcome.status}: ${outcome.errorMessage}`;
      return;
    }
    // Preserve full binary bytes in memory (up to MAX_BINARY_FILE_BYTES) instead of silently truncating at 4 KiB.
    this.pendingBinaryBytes = outcome.bytes;
    this.pendingBinaryName = outcome.fileName;
    const desc = this.getCurrentDescriptor();
    const acceptsRaw = desc !== null && desc.acceptsBytes;
    if (acceptsRaw) {
      const previewLimit = Math.min(outcome.bytes.byteLength, 4096);
      let hexPreview: string = '';
      for (let i = 0; i < previewLimit; i++) {
        const b = outcome.bytes[i];
        hexPreview += (b < 16 ? '0' : '') + b.toString(16);
      }
      this.inputText = hexPreview;
      this.feedbackNote = outcome.byteLength > 4096
        ? `Loaded full binary ${outcome.fileName} (${outcome.byteLength} B, ${outcome.mime}; preview displays first 4096 B hex)`
        : `Loaded ${outcome.fileName} (${outcome.byteLength} B, ${outcome.mime})`;
    } else {
      let fullHex: string = '';
      for (let i = 0; i < outcome.bytes.byteLength; i++) {
        const b = outcome.bytes[i];
        fullHex += (b < 16 ? '0' : '') + b.toString(16);
      }
      this.inputText = fullHex;
      this.feedbackNote = `Loaded full ${outcome.fileName} (${outcome.byteLength} B, ${outcome.mime})`;
    }
  }

  private async handleSaveOutputArtifact(): Promise<void> {
    if (this.lastResult === null) {
      this.feedbackNote = 'No output artifact to save.';
      return;
    }
    const hasArtifact: boolean = this.lastResult.artifacts.length > 0;
    const directBytes: Uint8Array | undefined = hasArtifact ? this.lastResult.artifacts[0].bytes : undefined;
    let outBytes: Uint8Array | null = null;
    if (directBytes instanceof Uint8Array && directBytes.byteLength > 0) {
      outBytes = directBytes;
    } else if (this.lastResult.outputText.length > 0) {
      const artifactMime: string = hasArtifact ? this.lastResult.artifacts[0].mime : '';
      const expectedLen: number = hasArtifact ? this.lastResult.artifacts[0].byteLength : 0;
      outBytes = encodeArtifactPayloadBytes(
        this.lastResult.outputText,
        artifactMime,
        expectedLen
      );
    }
    if (outBytes === null) {
      this.feedbackNote = 'Failed to decode binary artifact payload before saving.';
      return;
    }
    const name: string = hasArtifact
      ? this.lastResult.artifacts[0].name
      : `${this.selectedOpId}_output.txt`;
    const saveRes: FileWriteResult = await this.services.files.saveBinaryFile(name, outBytes);
    this.feedbackNote = saveRes.ok
      ? `Saved ${saveRes.byteLength} B -> ${saveRes.savedPath}`
      : saveRes.errorMessage;
  }

  private bgPanel(): string {
    return this.isDark ? '#161B22' : '#FFFFFF';
  }

  private bgSubtle(): string {
    return this.isDark ? '#1E293B' : '#F8FAFC';
  }

  private mainText(): string {
    return this.isDark ? '#ECEDEE' : '#0F172A';
  }

  private mutedText(): string {
    return this.isDark ? '#94A3B8' : '#475569';
  }

  private borderHex(): string {
    return this.isDark ? '#334155' : '#E2E8F0';
  }

  private accent(): string {
    return this.isDark ? '#3B82F6' : '#2563EB';
  }

  private badgeColor(result: TaskResult): string {
    if (result.status === ExecutionStatus.COMPLETED && result.signal === SignalKind.NORMAL) {
      return '#16794B';
    }
    if (result.signal === SignalKind.UNSUPPORTED) {
      return '#B26A00';
    }
    return '#C62828';
  }

  @Builder
  private buildInputAndParamsPane(desc: AlgorithmDescriptor) {
    Column({ space: 10 }) {
      Row({ space: 8 }) {
        Column({ space: 2 }) {
          Text(desc.nameZh.length > 0 && desc.nameZh !== desc.opId ? `${desc.nameZh} · ${desc.opId}` : desc.opId)
            .fontSize(16)
            .fontWeight(FontWeight.Bold)
            .fontColor(this.mainText())
          Text(
            `${desc.sourceModule} · ${desc.capabilityTier} · ` +
            `${desc.sourceSha256.length > 0 ? desc.sourceSha256.substring(0, 10) : 'gated'}`
          )
            .fontSize(11)
            .fontColor(this.mutedText())
        }
        .alignItems(HorizontalAlign.Start)
        .layoutWeight(1)

        Button('算法说明 / Info')
          .fontSize(11)
          .height(30)
          .backgroundColor(this.isDark ? '#1E3A5F' : '#EFF6FF')
          .fontColor(this.isDark ? '#93C5FD' : '#1D4ED8')
          .border({ width: 1, color: this.isDark ? '#2563EB' : '#BFDBFE', radius: 8 })
          .onClick(() => {
            this.eduSheetOpen = true;
          })

        Button(this.favorites.includes(this.selectedOpId) ? '★ Fav' : '☆ Fav')
          .fontSize(11)
          .height(30)
          .backgroundColor(this.favorites.includes(this.selectedOpId) ? '#FEF3C7' : this.bgSubtle())
          .fontColor(this.favorites.includes(this.selectedOpId) ? '#B45309' : this.mainText())
          .border({ width: 1, color: this.borderHex(), radius: 8 })
          .onClick(() => {
            this.onToggleFavorite(this.selectedOpId);
          })
      }
      .width('100%')

      if (desc.descZh.length > 0 || desc.descEn.length > 0) {
        Text(desc.descZh.length > 0 ? desc.descZh : desc.descEn)
          .fontSize(11)
          .fontColor(this.mutedText())
      }

      if (desc.adaptationHint.length > 0) {
        Text(`Runtime Contract: ${desc.adaptationHint}`)
          .fontSize(10)
          .fontColor(this.mutedText())
      }

      DirectionSwitch({
        selected: this.currentDirection,
        available: desc.directions,
        isDark: this.isDark,
        onSelect: (dir: DirectionKind) => {
          this.currentDirection = dir;
        },
      })

      Row({ space: 8 }) {
        Text('Input')
          .fontSize(12)
          .fontWeight(FontWeight.Medium)
          .fontColor(this.mainText())
          .layoutWeight(1)
        Text(`${this.inputText.length} chars · ${countUtf8Bytes(this.inputText)} bytes`)
          .fontSize(10)
          .fontColor(this.mutedText())
      }
      .width('100%')

      TextArea({ placeholder: 'Enter text input or pick binary file (<= 16 MiB)...', text: this.inputText })
        .width('100%')
        .height(92)
        .fontSize(13)
        .fontColor(this.mainText())
        .backgroundColor(this.bgSubtle())
        .borderRadius(8)
        .border({ width: 1, color: this.borderHex() })
        .onChange((val: string) => {
          this.inputText = val;
        })
        .onPaste((value: string) => {
          this.handleTextAreaPaste(value);
        })

      // API 12+ PasteButton Security Component & File Picker Row
      Row({ space: 8 }) {
        PasteButton({
          icon: PasteIconStyle.LINES,
          text: PasteDescription.PASTE,
          buttonType: ButtonType.Capsule,
        })
          .height(32)
          .onClick((_event: ClickEvent, result: PasteButtonOnClickResult) => {
            this.handlePasteButtonEvent(result);
          })

        Button('Pick File (<=16M)')
          .fontSize(11)
          .height(32)
          .backgroundColor(this.bgSubtle())
          .fontColor(this.mainText())
          .border({ width: 1, color: this.borderHex(), radius: 8 })
          .onClick(() => {
            this.handlePickBinaryFile();
          })

        Button('Clear')
          .fontSize(11)
          .height(32)
          .backgroundColor(this.bgSubtle())
          .fontColor(this.mutedText())
          .border({ width: 1, color: this.borderHex(), radius: 8 })
          .onClick(() => {
            this.inputText = '';
            this.lastResult = null;
            this.executionStatus = ExecutionStatus.IDLE;
            this.feedbackNote = '';
          })
      }
      .width('100%')

      Text('PasteButton-safe policy: direct clipboard reads return REQUIRES_PASTE_BUTTON on API 12+.')
        .fontSize(10)
        .fontColor(this.mutedText())

      if (this.paramFields.length > 0) {
        Column({ space: 4 }) {
          Text(`Dynamic Parameters (${this.paramFields.length})`)
            .fontSize(12)
            .fontWeight(FontWeight.Medium)
            .fontColor(this.mainText())
          ForEach(this.paramFields, (field: ParamFieldModel) => {
            ParamRow({
              pKey: field.key,
              pLabel: field.label,
              pKind: field.kind,
              pValueText: field.valueText,
              pBool: field.boolValue,
              pOptions: field.options,
              isDark: this.isDark,
              onTextChange: (k: string, v: string) => {
                this.updateParamText(k, v);
              },
              onBoolChange: (k: string, v: boolean) => {
                this.updateParamBool(k, v);
              },
            })
          }, (field: ParamFieldModel) => `${this.selectedOpId}_${field.key}`)
        }
        .width('100%')
        .padding(8)
        .backgroundColor(this.bgSubtle())
        .borderRadius(8)
        .border({ width: 1, color: this.borderHex() })
      }

      Text('Raw Parameters JSON')
        .fontSize(12)
        .fontWeight(FontWeight.Medium)
        .fontColor(this.mainText())

      TextInput({ placeholder: '{}', text: this.paramsJson })
        .width('100%')
        .height(38)
        .fontSize(12)
        .fontColor(this.mainText())
        .backgroundColor(this.bgSubtle())
        .borderRadius(8)
        .border({ width: 1, color: this.borderHex() })
        .onChange((val: string) => {
          this.paramsJson = val;
        })

      Row({ space: 6 }) {
        Button('Execute')
          .fontSize(12)
          .height(36)
          .layoutWeight(1)
          .backgroundColor(this.accent())
          .fontColor('#FFFFFF')
          .onClick(() => {
            this.runOperation(false);
          })

        Button('Vector')
          .fontSize(12)
          .height(36)
          .backgroundColor('#0F766E')
          .fontColor('#FFFFFF')
          .onClick(() => {
            this.loadVectorSample();
          })

        Button('Error')
          .fontSize(12)
          .height(36)
          .backgroundColor('#DC2626')
          .fontColor('#FFFFFF')
          .onClick(() => {
            this.loadErrorCase();
          })

        Button('Cancel')
          .fontSize(12)
          .height(36)
          .backgroundColor('#64748B')
          .fontColor('#FFFFFF')
          .onClick(() => {
            this.runOperation(true);
          })
      }
      .width('100%')

      if (this.feedbackNote.length > 0) {
        Text(this.feedbackNote)
          .fontSize(11)
          .fontColor('#1D4ED8')
          .wordBreak(WordBreak.BREAK_ALL)
      }
    }
    .width('100%')
    .alignItems(HorizontalAlign.Start)
  }

  @Builder
  private buildResultPanel(result: TaskResult) {
    Column({ space: 8 }) {
      Row({ space: 8 }) {
        Text(`${result.signal} · ${result.status}`)
          .fontSize(12)
          .fontWeight(FontWeight.Bold)
          .fontColor('#FFFFFF')
          .padding({ left: 10, right: 10, top: 4, bottom: 4 })
          .backgroundColor(this.badgeColor(result))
          .borderRadius(6)
        Text(`${result.elapsedMs} ms · ${result.hostRuntime}`)
          .fontSize(11)
          .fontColor(this.mutedText())
      }
      .width('100%')

      if (result.signal === SignalKind.UNSUPPORTED) {
        Column({ space: 6 }) {
          Text('Explicit Capability Gate — Execution Blocked (No Silent Fallback)')
            .fontSize(13)
            .fontWeight(FontWeight.Bold)
            .fontColor('#92400E')
          Text(`Missing capabilities: ${result.missingCapabilities.join(', ')}`)
            .fontSize(12)
            .fontColor('#78350F')
          Text(result.errorMessage)
            .fontSize(12)
            .fontColor('#78350F')
        }
        .width('100%')
        .padding(12)
        .backgroundColor('#FFFBEB')
        .borderRadius(10)
        .border({ width: 1, color: '#F59E0B' })
      } else if (result.signal === SignalKind.ERROR) {
        Column({ space: 6 }) {
          Text(result.status === ExecutionStatus.CANCELLED ? 'Task Cancelled' : 'Execution Error')
            .fontSize(13)
            .fontWeight(FontWeight.Bold)
            .fontColor('#991B1B')
          Text(`Code: ${result.errorCode}`)
            .fontSize(12)
            .fontColor('#7F1D1D')
          Text(result.errorMessage)
            .fontSize(12)
            .fontColor('#7F1D1D')
            .wordBreak(WordBreak.BREAK_ALL)
        }
        .width('100%')
        .padding(12)
        .backgroundColor('#FEF2F2')
        .borderRadius(10)
        .border({ width: 1, color: '#EF4444' })
      } else {
        Column({ space: 8 }) {
          if (parseQrMatrixOutput(result.outputText) !== null) {
            QrMatrixView({
              qrJson: result.outputText,
              canvasSideVp: 224,
              isDark: this.isDark,
            })
          }

          Row({ space: 8 }) {
            Text('Output')
              .fontSize(12)
              .fontWeight(FontWeight.Medium)
              .fontColor(this.mainText())
              .layoutWeight(1)
            Text(`${result.outputText.length} chars · ${countUtf8Bytes(result.outputText)} bytes`)
              .fontSize(10)
              .fontColor(this.mutedText())
          }
          .width('100%')

          TextArea({ text: result.outputText })
            .width('100%')
            .height(this.breakpoint === 'expanded' ? 180 : 108)
            .fontSize(12)
            .fontColor(this.mainText())
            .backgroundColor(this.bgPanel())
            .borderRadius(8)
            .enabled(false)

          if (result.artifacts.length > 0) {
            Text(
              `Artifact: ${result.artifacts[0].name} ` +
              `(${result.artifacts[0].mime}, ${result.artifacts[0].byteLength} bytes)`
            )
              .fontSize(11)
              .fontColor('#1D4ED8')
          }

          Row({ space: 8 }) {
            Button('Copy Output')
              .fontSize(12)
              .height(32)
              .backgroundColor(this.accent())
              .fontColor('#FFFFFF')
              .onClick(() => {
                this.handleCopyOutput();
              })
            Button('Swap → Input')
              .fontSize(12)
              .height(32)
              .backgroundColor('#0F766E')
              .fontColor('#FFFFFF')
              .onClick(() => {
                this.swapOutputToInput();
              })
            Button('Save Artifact')
              .fontSize(12)
              .height(32)
              .backgroundColor(this.bgSubtle())
              .fontColor(this.mainText())
              .border({ width: 1, color: this.borderHex(), radius: 8 })
              .onClick(() => {
                this.handleSaveOutputArtifact();
              })
          }
        }
        .width('100%')
        .padding(12)
        .backgroundColor(this.isDark ? '#0D2A1E' : '#F0FDF4')
        .borderRadius(10)
        .border({ width: 1, color: '#22C55E' })
      }
    }
    .width('100%')
  }

  build() {
    Stack({ alignContent: Alignment.TopStart }) {
      Scroll() {
        Column({ space: 12 }) {
          // Searchable Op Switcher Bar (handles all synced pure-JS ops smoothly)
          Column({ space: 6 }) {
            TextInput({ placeholder: `Switch op across ${this.host.listDescriptors(true).length} descriptors...`, text: this.switcherQuery })
              .width('100%')
              .height(34)
              .fontSize(12)
              .fontColor(this.mainText())
              .backgroundColor(this.bgPanel())
              .borderRadius(8)
              .border({ width: 1, color: this.borderHex() })
              .onChange((val: string) => {
                this.switcherQuery = val;
              })

            Scroll() {
              Row({ space: 6 }) {
                ForEach(this.getQuickSwitcherOps(), (desc: AlgorithmDescriptor) => {
                  Button(desc.opId)
                    .fontSize(11)
                    .height(30)
                    .backgroundColor(this.selectedOpId === desc.opId ? this.accent() : this.bgPanel())
                    .fontColor(this.selectedOpId === desc.opId ? '#FFFFFF' : this.mainText())
                    .border({ width: 1, color: this.borderHex(), radius: 8 })
                    .onClick(() => {
                      this.onSelectOp(desc.opId);
                    })
                }, (desc: AlgorithmDescriptor) => desc.opId)
              }
            }
            .scrollable(ScrollDirection.Horizontal)
            .width('100%')
          }
          .width('100%')

          if (this.getCurrentDescriptor() !== null) {
            if (this.breakpoint === 'expanded') {
              Row({ space: 12 }) {
                Column() {
                  this.buildInputAndParamsPane(this.getCurrentDescriptor()!)
                }
                .layoutWeight(1)
                .padding(12)
                .backgroundColor(this.bgPanel())
                .borderRadius(12)
                .border({ width: 1, color: this.borderHex() })

                Column({ space: 10 }) {
                  Text('Execution Result & Artifacts')
                    .fontSize(15)
                    .fontWeight(FontWeight.Bold)
                    .fontColor(this.mainText())
                  if (this.lastResult !== null) {
                    this.buildResultPanel(this.lastResult)
                  } else {
                    EmptyState({
                      title: `Ready (${this.executionStatus})`,
                      hint: `Reference expect: ${this.getCurrentDescriptor()!.sampleExpect}`,
                      glyph: '▶',
                      isDark: this.isDark,
                    })
                  }
                }
                .layoutWeight(1)
                .alignItems(HorizontalAlign.Start)
                .padding(12)
                .backgroundColor(this.bgPanel())
                .borderRadius(12)
                .border({ width: 1, color: this.borderHex() })
              }
              .width('100%')
              .alignItems(VerticalAlign.Top)
            } else {
              Column({ space: 10 }) {
                this.buildInputAndParamsPane(this.getCurrentDescriptor()!)
                Divider().color(this.borderHex())
                if (this.lastResult !== null) {
                  this.buildResultPanel(this.lastResult)
                } else {
                  EmptyState({
                    title: `Ready (${this.executionStatus})`,
                    hint: `Reference expect: ${this.getCurrentDescriptor()!.sampleExpect}`,
                    glyph: '▶',
                    isDark: this.isDark,
                  })
                }
              }
              .width('100%')
              .alignItems(HorizontalAlign.Start)
              .padding(12)
              .backgroundColor(this.bgPanel())
              .borderRadius(12)
              .border({ width: 1, color: this.borderHex() })
            }
          }
        }
        .width('100%')
        .padding(12)
      }
      .width('100%')
      .height('100%')

      if (this.eduSheetOpen && this.getCurrentDescriptor() !== null) {
        EduSheetModal({
          isDark: this.isDark,
          breakpoint: this.breakpoint,
          descriptor: this.getCurrentDescriptor(),
          eduCard: this.host.getEduCard(this.selectedOpId),
          onClose: () => {
            this.eduSheetOpen = false;
          },
          onLoadSample: () => {
            this.loadVectorSample();
          },
        })
      }
    }
    .width('100%')
    .height('100%')
  }
}
