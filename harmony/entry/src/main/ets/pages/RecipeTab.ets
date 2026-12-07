/*
 * RecipeTab.ets — Native ArkUI Tab 3: Multi-Step Recipe Pipeline Builder.
 *
 * Features:
 * - Preset chains: Base64 -> SHA-256, Base32 -> SM3, AES-128-ECB -> Base64, GZIP Roundtrip
 * - Add / remove / reorder (Up/Down) / cycle op & direction / edit per-step JSON params
 * - Cooperative TaskCancellationToken checked before and after every step
 * - Live step-by-step intermediate results timeline + structured ERROR/UNSUPPORTED/CANCELLED propagation
 * - Non-sensitive recipe persistence via StorageService (hard-refuses secrets/keys)
 */

import {
  DirectionKind,
  ExecutionStatus,
  getActiveAlgorithmHost,
  NativeSharedCoreHost,
  RecipeExecutionResult,
  RecipeStepResult,
  RecipeStepSpec,
  SignalKind,
  TaskCancellationToken,
} from '../contracts/AlgorithmHost';
import {
  getActivePlatformServices,
  PlatformOperationResult,
  PlatformServicesBundle,
} from '../contracts/PlatformServices';
import { EmptyState } from '../components/EmptyState';

interface RecipePresetSpec {
  id: string;
  label: string;
  sampleInput: string;
  steps: RecipeStepSpec[];
}

const RECIPE_OP_CYCLE: string[] = [
  'base64',
  'base32',
  'sha256',
  'sm3',
  'aes',
  'gzipCodec',
  'qrGen',
  'dtmfWav',
  'bzip2Enc',
];

const RECIPE_PRESETS: RecipePresetSpec[] = [
  {
    id: 'b64-sha256',
    label: 'Base64 → SHA-256',
    sampleInput: 'foobar',
    steps: [
      { stepId: 's1', opId: 'base64', direction: 'encode', paramsJson: '{}' },
      { stepId: 's2', opId: 'sha256', direction: 'run', paramsJson: '{}' },
    ],
  },
  {
    id: 'b32-sm3',
    label: 'Base32 → SM3',
    sampleInput: 'foobar',
    steps: [
      { stepId: 's1', opId: 'base32', direction: 'encode', paramsJson: '{}' },
      { stepId: 's2', opId: 'sm3', direction: 'run', paramsJson: '{}' },
    ],
  },
  {
    id: 'aes-b64',
    label: 'AES-128-ECB → Base64',
    sampleInput: 'hello world 1234',
    steps: [
      {
        stepId: 's1',
        opId: 'aes',
        direction: 'encode',
        paramsJson: '{"key":"0123456789abcdef","keyEnc":"utf8","mode":"ECB","padding":"none","outEnc":"hex"}',
      },
      { stepId: 's2', opId: 'base64', direction: 'encode', paramsJson: '{}' },
    ],
  },
  {
    id: 'gzip-rt',
    label: 'GZIP Roundtrip',
    sampleInput: 'HarmonyOS native recipe pipeline',
    steps: [
      { stepId: 's1', opId: 'gzipCodec', direction: 'encode', paramsJson: '{}' },
      { stepId: 's2', opId: 'gzipCodec', direction: 'decode', paramsJson: '{}' },
    ],
  },
];

@Component
export struct RecipeTab {
  host: NativeSharedCoreHost = getActiveAlgorithmHost();
  services: PlatformServicesBundle = getActivePlatformServices();
  @Prop isDark: boolean = false;

  @State pipelineInput: string = 'foobar';
  @State steps: RecipeStepSpec[] = [];
  @State lastRun: RecipeExecutionResult | null = null;
  @State isRunning: boolean = false;
  @State feedbackNote: string = '';

  private stepSeq: number = 10;
  private runSeq: number = 0;
  private activeToken: TaskCancellationToken | null = null;

  aboutToAppear(): void {
    this.loadPreset(RECIPE_PRESETS[0]);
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

  private cloneStep(s: RecipeStepSpec, newId?: string): RecipeStepSpec {
    return {
      stepId: newId ? newId : s.stepId,
      opId: s.opId,
      direction: s.direction,
      paramsJson: s.paramsJson,
    };
  }

  private loadPreset(preset: RecipePresetSpec): void {
    this.pipelineInput = preset.sampleInput;
    const copied: RecipeStepSpec[] = [];
    for (let i = 0; i < preset.steps.length; i++) {
      this.stepSeq += 1;
      copied.push(this.cloneStep(preset.steps[i], `step-${this.stepSeq}`));
    }
    this.steps = copied;
    this.lastRun = null;
    this.feedbackNote = `Loaded preset: ${preset.label}`;
  }

  private addStep(): void {
    this.stepSeq += 1;
    const next = this.steps.slice();
    next.push({
      stepId: `step-${this.stepSeq}`,
      opId: 'base64',
      direction: 'encode',
      paramsJson: '{}',
    });
    this.steps = next;
  }

  private removeStep(index: number): void {
    if (index < 0 || index >= this.steps.length) {
      return;
    }
    const next: RecipeStepSpec[] = [];
    for (let i = 0; i < this.steps.length; i++) {
      if (i !== index) {
        next.push(this.steps[i]);
      }
    }
    this.steps = next;
  }

  private moveStep(index: number, delta: number): void {
    const target = index + delta;
    if (index < 0 || index >= this.steps.length || target < 0 || target >= this.steps.length) {
      return;
    }
    const next = this.steps.slice();
    const tmp = next[index];
    next[index] = next[target];
    next[target] = tmp;
    this.steps = next;
  }

  private cycleStepOp(index: number): void {
    if (index < 0 || index >= this.steps.length) {
      return;
    }
    const cur = this.steps[index];
    const pos = RECIPE_OP_CYCLE.indexOf(cur.opId);
    const nextOpId = RECIPE_OP_CYCLE[(pos + 1) % RECIPE_OP_CYCLE.length];
    const desc = this.host.getDescriptor(nextOpId);
    const nextDir: DirectionKind = desc !== null ? desc.sampleDirection : 'run';
    const nextParams: string = desc !== null ? desc.sampleParamsJson : '{}';
    const next = this.steps.slice();
    next[index] = {
      stepId: cur.stepId,
      opId: nextOpId,
      direction: nextDir,
      paramsJson: nextParams,
    };
    this.steps = next;
  }

  private cycleStepDirection(index: number): void {
    if (index < 0 || index >= this.steps.length) {
      return;
    }
    const cur = this.steps[index];
    const desc = this.host.getDescriptor(cur.opId);
    const dirs: DirectionKind[] = desc !== null && desc.directions.length > 0
      ? desc.directions
      : ['encode', 'decode', 'run'];
    const pos = dirs.indexOf(cur.direction);
    const nextDir = dirs[(pos + 1) % dirs.length];
    const next = this.steps.slice();
    next[index] = {
      stepId: cur.stepId,
      opId: cur.opId,
      direction: nextDir,
      paramsJson: cur.paramsJson,
    };
    this.steps = next;
  }

  private updateStepParams(index: number, val: string): void {
    if (index < 0 || index >= this.steps.length) {
      return;
    }
    const cur = this.steps[index];
    const next = this.steps.slice();
    next[index] = {
      stepId: cur.stepId,
      opId: cur.opId,
      direction: cur.direction,
      paramsJson: val,
    };
    this.steps = next;
  }

  private async runPipeline(simulateCancel: boolean): Promise<void> {
    this.runSeq += 1;
    const recipeId = `recipe-${this.runSeq}`;
    const token = new TaskCancellationToken();
    if (simulateCancel) {
      token.cancel('Cancelled by user via Recipe Cancel control');
    }
    this.activeToken = token;
    this.isRunning = true;
    this.feedbackNote = '';
    try {
      const res: RecipeExecutionResult = await this.host.runRecipe(
        this.steps,
        this.pipelineInput,
        token,
        recipeId
      );
      this.lastRun = res;
    } finally {
      this.isRunning = false;
      this.activeToken = null;
    }
  }

  private cancelActivePipeline(): void {
    if (this.activeToken !== null) {
      this.activeToken.cancel('Cancelled mid-pipeline by user');
      this.feedbackNote = 'Cancellation signal dispatched.';
    } else {
      this.runPipeline(true);
    }
  }

  private async saveCurrentRecipe(): Promise<void> {
    const payload = JSON.stringify(this.steps);
    const res: PlatformOperationResult = await this.services.storage.saveRecipesJson(payload);
    this.feedbackNote = res.message;
  }

  private loadSavedRecipe(): void {
    const raw = this.services.storage.getSavedRecipesJson();
    try {
      const parsed: Object = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const loaded = parsed as RecipeStepSpec[];
        const clean: RecipeStepSpec[] = [];
        for (let i = 0; i < loaded.length; i++) {
          this.stepSeq += 1;
          clean.push({
            stepId: `step-${this.stepSeq}`,
            opId: loaded[i].opId,
            direction: loaded[i].direction,
            paramsJson: loaded[i].paramsJson,
          });
        }
        this.steps = clean;
        this.feedbackNote = `Loaded ${clean.length} saved recipe steps.`;
        return;
      }
    } catch (_err) {
      // Ignore malformed stored recipe payload.
    }
    this.feedbackNote = 'No saved non-sensitive recipe found in Preferences.';
  }

  private async copyFinalOutput(): Promise<void> {
    if (this.lastRun === null || this.lastRun.finalOutputText.length === 0) {
      this.feedbackNote = 'No pipeline output to copy.';
      return;
    }
    const res = await this.services.clipboard.writeClipboard(this.lastRun.finalOutputText);
    this.feedbackNote = res.message;
  }

  private statusColor(status: ExecutionStatus, signal: SignalKind): string {
    if (status === ExecutionStatus.COMPLETED && signal === SignalKind.NORMAL) {
      return '#16794B';
    }
    if (signal === SignalKind.UNSUPPORTED) {
      return '#B26A00';
    }
    return '#C62828';
  }

  build() {
    Scroll() {
      Column({ space: 12 }) {
        // 1. Preset Chains Card
        Column({ space: 8 }) {
          Text('Multi-Step Recipe Presets')
            .fontSize(15)
            .fontWeight(FontWeight.Bold)
            .fontColor(this.mainText())

          Scroll() {
            Row({ space: 6 }) {
              ForEach(RECIPE_PRESETS, (preset: RecipePresetSpec) => {
                Button(preset.label)
                  .fontSize(11)
                  .height(30)
                  .backgroundColor(this.bgSubtle())
                  .fontColor(this.mainText())
                  .border({ width: 1, color: this.borderHex(), radius: 8 })
                  .onClick(() => {
                    this.loadPreset(preset);
                  })
              }, (preset: RecipePresetSpec) => preset.id)
            }
          }
          .scrollable(ScrollDirection.Horizontal)
          .width('100%')

          Text('Pipeline Input')
            .fontSize(12)
            .fontWeight(FontWeight.Medium)
            .fontColor(this.mainText())

          TextArea({ placeholder: 'Input passed to Step 1...', text: this.pipelineInput })
            .width('100%')
            .height(68)
            .fontSize(13)
            .fontColor(this.mainText())
            .backgroundColor(this.bgSubtle())
            .borderRadius(8)
            .border({ width: 1, color: this.borderHex() })
            .onChange((val: string) => {
              this.pipelineInput = val;
            })
        }
        .width('100%')
        .alignItems(HorizontalAlign.Start)
        .padding(12)
        .backgroundColor(this.bgPanel())
        .borderRadius(12)
        .border({ width: 1, color: this.borderHex() })

        // 2. Editable Steps Card
        Column({ space: 8 }) {
          Row({ space: 8 }) {
            Text(`Pipeline Steps (${this.steps.length})`)
              .fontSize(14)
              .fontWeight(FontWeight.Bold)
              .fontColor(this.mainText())
              .layoutWeight(1)
            Button('+ Add Step')
              .fontSize(11)
              .height(28)
              .backgroundColor(this.accent())
              .fontColor('#FFFFFF')
              .onClick(() => {
                this.addStep();
              })
          }
          .width('100%')

          if (this.steps.length === 0) {
            EmptyState({
              title: 'Empty Recipe Pipeline',
              hint: 'Add steps or choose a preset above to chain operations.',
              glyph: '+',
              isDark: this.isDark,
            })
          } else {
            ForEach(this.steps, (step: RecipeStepSpec, index: number) => {
              Column({ space: 6 }) {
                Row({ space: 6 }) {
                  Text(`#${index + 1}`)
                    .fontSize(12)
                    .fontWeight(FontWeight.Bold)
                    .fontColor(this.accent())
                    .width(26)

                  Button(step.opId)
                    .fontSize(12)
                    .height(30)
                    .layoutWeight(1)
                    .backgroundColor(this.bgPanel())
                    .fontColor(this.mainText())
                    .border({ width: 1, color: this.borderHex(), radius: 6 })
                    .onClick(() => {
                      this.cycleStepOp(index);
                    })

                  Button(step.direction.toUpperCase())
                    .fontSize(11)
                    .height(30)
                    .backgroundColor('#0F766E')
                    .fontColor('#FFFFFF')
                    .onClick(() => {
                      this.cycleStepDirection(index);
                    })

                  Button('↑')
                    .fontSize(11)
                    .height(30)
                    .width(30)
                    .backgroundColor(this.bgPanel())
                    .fontColor(this.mainText())
                    .border({ width: 1, color: this.borderHex(), radius: 6 })
                    .enabled(index > 0)
                    .onClick(() => {
                      this.moveStep(index, -1);
                    })

                  Button('↓')
                    .fontSize(11)
                    .height(30)
                    .width(30)
                    .backgroundColor(this.bgPanel())
                    .fontColor(this.mainText())
                    .border({ width: 1, color: this.borderHex(), radius: 6 })
                    .enabled(index < this.steps.length - 1)
                    .onClick(() => {
                      this.moveStep(index, 1);
                    })

                  Button('✕')
                    .fontSize(11)
                    .height(30)
                    .width(30)
                    .backgroundColor('#FEE2E2')
                    .fontColor('#991B1B')
                    .onClick(() => {
                      this.removeStep(index);
                    })
                }
                .width('100%')

                TextInput({ placeholder: '{}', text: step.paramsJson })
                  .width('100%')
                  .height(34)
                  .fontSize(11)
                  .fontColor(this.mainText())
                  .backgroundColor(this.bgPanel())
                  .borderRadius(6)
                  .border({ width: 1, color: this.borderHex() })
                  .onChange((val: string) => {
                    this.updateStepParams(index, val);
                  })
              }
              .width('100%')
              .padding(8)
              .backgroundColor(this.bgSubtle())
              .borderRadius(8)
              .border({ width: 1, color: this.borderHex() })
            }, (step: RecipeStepSpec) => step.stepId)
          }

          Row({ space: 6 }) {
            Button(this.isRunning ? 'Running...' : 'Run Pipeline')
              .fontSize(12)
              .height(36)
              .layoutWeight(1)
              .backgroundColor(this.accent())
              .fontColor('#FFFFFF')
              .enabled(!this.isRunning)
              .onClick(() => {
                this.runPipeline(false);
              })

            Button('Cancel')
              .fontSize(12)
              .height(36)
              .backgroundColor('#64748B')
              .fontColor('#FFFFFF')
              .onClick(() => {
                this.cancelActivePipeline();
              })

            Button('Save')
              .fontSize(11)
              .height(36)
              .backgroundColor(this.bgSubtle())
              .fontColor(this.mainText())
              .border({ width: 1, color: this.borderHex(), radius: 8 })
              .onClick(() => {
                this.saveCurrentRecipe();
              })

            Button('Load')
              .fontSize(11)
              .height(36)
              .backgroundColor(this.bgSubtle())
              .fontColor(this.mainText())
              .border({ width: 1, color: this.borderHex(), radius: 8 })
              .onClick(() => {
                this.loadSavedRecipe();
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
        .padding(12)
        .backgroundColor(this.bgPanel())
        .borderRadius(12)
        .border({ width: 1, color: this.borderHex() })

        // 3. Step-by-Step Intermediate Results & Final Output
        if (this.lastRun !== null) {
          Column({ space: 8 }) {
            Row({ space: 8 }) {
              Text(`${this.lastRun.signal} · ${this.lastRun.status}`)
                .fontSize(12)
                .fontWeight(FontWeight.Bold)
                .fontColor('#FFFFFF')
                .padding({ left: 8, right: 8, top: 4, bottom: 4 })
                .backgroundColor(this.statusColor(this.lastRun.status, this.lastRun.signal))
                .borderRadius(6)
              Text(
                `${this.lastRun.completedSteps}/${this.lastRun.totalSteps} steps · ` +
                `${this.lastRun.totalElapsedMs} ms`
              )
                .fontSize(11)
                .fontColor(this.mutedText())
            }
            .width('100%')

            if (this.lastRun.status === ExecutionStatus.COMPLETED) {
              TextArea({ text: this.lastRun.finalOutputText })
                .width('100%')
                .height(80)
                .fontSize(12)
                .fontColor(this.mainText())
                .backgroundColor(this.bgSubtle())
                .borderRadius(8)
                .enabled(false)

              Button('Copy Final Output')
                .fontSize(12)
                .height(32)
                .backgroundColor(this.accent())
                .fontColor('#FFFFFF')
                .onClick(() => {
                  this.copyFinalOutput();
                })
            } else {
              Text(`${this.lastRun.errorCode}: ${this.lastRun.errorMessage}`)
                .fontSize(12)
                .fontColor('#DC2626')
                .wordBreak(WordBreak.BREAK_ALL)
            }

            Divider().color(this.borderHex())

            Text('Step-by-Step Intermediate Outputs')
              .fontSize(12)
              .fontWeight(FontWeight.Medium)
              .fontColor(this.mainText())

            ForEach(this.lastRun.steps, (sr: RecipeStepResult) => {
              Column({ space: 4 }) {
                Row({ space: 6 }) {
                  Text(`Step ${sr.stepIndex + 1}: ${sr.opId} (${sr.direction})`)
                    .fontSize(12)
                    .fontWeight(FontWeight.Medium)
                    .fontColor(this.mainText())
                    .layoutWeight(1)
                  Text(`${sr.taskResult.status} · ${sr.taskResult.elapsedMs}ms`)
                    .fontSize(10)
                    .fontColor('#FFFFFF')
                    .padding({ left: 6, right: 6, top: 2, bottom: 2 })
                    .backgroundColor(this.statusColor(sr.taskResult.status, sr.taskResult.signal))
                    .borderRadius(4)
                }
                .width('100%')

                Text(
                  sr.taskResult.status === ExecutionStatus.COMPLETED
                    ? `Out: ${sr.taskResult.outputText}`
                    : `${sr.taskResult.errorCode}: ${sr.taskResult.errorMessage}`
                )
                  .fontSize(11)
                  .fontColor(this.mutedText())
                  .maxLines(3)
                  .wordBreak(WordBreak.BREAK_ALL)
              }
              .width('100%')
              .padding(8)
              .backgroundColor(this.bgSubtle())
              .borderRadius(8)
              .border({ width: 1, color: this.borderHex() })
            }, (sr: RecipeStepResult) => `${sr.stepId}_${sr.stepIndex}`)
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
