/*
 * WorkbenchTab.ets — Native ArkUI Tab 2: Full Operation Workbench.
 *
 * Features:
 * - Single-source operation execution across representative ops + classify-only blocked ops
 * - DirectionSwitch (encode / decode / run) + dynamic typed ParamRow editor synced with JSON
 * - Native ArkUI PasteButton security component (API 12+ safe clipboard boundary)
 * - CoreFileKit DocumentViewPicker binary file input (<= 16 MiB)
 * - Native ArkUI Canvas QrMatrixView rendering when qrGen returns a QR matrix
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
import { EmptyState } from '../components/EmptyState';
import { ParamFieldModel, ParamRow } from '../components/ParamRow';
import { QrMatrixView } from '../components/QrMatrixView';

@Component
export struct WorkbenchTab {
  host: NativeSharedCoreHost = getActiveAlgorithmHost();
  services: PlatformServicesBundle = getActivePlatformServices();
  @Prop isDark: boolean = false;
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

  private taskCounter: number = 0;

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
      cancellationToken: token,
      timeoutMs: 10000,
    };

    const result: TaskResult = await this.host.execute(req);
    this.lastResult = result;
    this.executionStatus = result.status;
    this.onOpExecuted(this.selectedOpId);
  }

  private async handleCopyOutput(): Promise<void> {
    if (this.lastResult === null || this.lastResult.outputText.length === 0) {
      this.feedbackNote = 'No output text available to copy.';
      return;
    }
    const res: PlatformOperationResult = await this.services.clipboard.writeClipboard(this.lastResult.outputText);
    this.feedbackNote = res.message;
  }

  private async handlePasteButtonEvent(result: PasteButtonOnClickResult): Promise<void> {
    if (result !== PasteButtonOnClickResult.SUCCESS) {
      this.feedbackNote = 'PasteButton temporary authorization was declined by system security policy.';
      return;
    }
    const check: ClipboardReadResult = await this.services.clipboard.readClipboard();
    this.feedbackNote =
      'PasteButton gesture verified (API 12+ safe boundary; no background pasteboard.getData()). ' +
      `Contract status: ${check.code}.`;
  }

  private async handlePickBinaryFile(): Promise<void> {
    const outcome: FilePickOutcome = await this.services.files.pickBinaryFile(MAX_BINARY_FILE_BYTES);
    if (!outcome.ok) {
      this.feedbackNote = `${outcome.status}: ${outcome.errorMessage}`;
      return;
    }
    let hexPreview: string = '';
    const limit = Math.min(outcome.bytes.byteLength, 4096);
    for (let i = 0; i < limit; i++) {
      const b = outcome.bytes[i];
      hexPreview += (b < 16 ? '0' : '') + b.toString(16);
    }
    this.inputText = hexPreview;
    this.feedbackNote = `Loaded ${outcome.fileName} (${outcome.byteLength} B, ${outcome.mime})`;
  }

  private async handleSaveOutputArtifact(): Promise<void> {
    if (this.lastResult === null || this.lastResult.outputText.length === 0) {
      this.feedbackNote = 'No output artifact to save.';
      return;
    }
    const text = this.lastResult.outputText;
    const outBytes = new Uint8Array(text.length);
    for (let i = 0; i < text.length; i++) {
      outBytes[i] = text.charCodeAt(i) & 0xff;
    }
    const name = this.lastResult.artifacts.length > 0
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

          Text('Output')
            .fontSize(12)
            .fontWeight(FontWeight.Medium)
            .fontColor(this.mainText())

          TextArea({ text: result.outputText })
            .width('100%')
            .height(92)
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
    Scroll() {
      Column({ space: 12 }) {
        // Horizontal Op Switcher
        Scroll() {
          Row({ space: 6 }) {
            ForEach(this.host.listDescriptors(true), (desc: AlgorithmDescriptor) => {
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

        if (this.getCurrentDescriptor() !== null) {
          Column({ space: 10 }) {
            Row({ space: 8 }) {
              Column({ space: 2 }) {
                Text(`Operation: ${this.selectedOpId}`)
                  .fontSize(16)
                  .fontWeight(FontWeight.Bold)
                  .fontColor(this.mainText())
                Text(
                  `${this.getCurrentDescriptor()!.sourceModule} · ` +
                  `Authority: ${this.getCurrentDescriptor()!.authority}`
                )
                  .fontSize(11)
                  .fontColor(this.mutedText())
              }
              .alignItems(HorizontalAlign.Start)
              .layoutWeight(1)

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

            if (this.getCurrentDescriptor()!.adaptationHint.length > 0) {
              Text(`Adaptation Note: ${this.getCurrentDescriptor()!.adaptationHint}`)
                .fontSize(11)
                .fontColor(this.mutedText())
            }

            DirectionSwitch({
              selected: this.currentDirection,
              available: this.getCurrentDescriptor()!.directions,
              isDark: this.isDark,
              onSelect: (dir: DirectionKind) => {
                this.currentDirection = dir;
              },
            })

            Text('Input')
              .fontSize(12)
              .fontWeight(FontWeight.Medium)
              .fontColor(this.mainText())

            TextArea({ placeholder: 'Enter text input or pick binary file (<= 16 MiB)...', text: this.inputText })
              .width('100%')
              .height(84)
              .fontSize(13)
              .fontColor(this.mainText())
              .backgroundColor(this.bgSubtle())
              .borderRadius(8)
              .border({ width: 1, color: this.borderHex() })
              .onChange((val: string) => {
                this.inputText = val;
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

            Divider().color(this.borderHex())

            if (this.lastResult !== null) {
              this.buildResultPanel(this.lastResult)
            } else {
              EmptyState({
                title: `Ready (${this.executionStatus})`,
                hint: `Reference expect: ${this.getCurrentDescriptor()!.sampleExpect}`,
                glyph: '>',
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
      .width('100%')
      .padding(12)
    }
    .width('100%')
    .height('100%')
  }
}
