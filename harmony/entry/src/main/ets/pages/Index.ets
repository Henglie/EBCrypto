/*
 * Index.ets — Pure declarative ArkUI Stage-model multi-tab workbench shell.
 *
 * Hosts 4 native ArkUI tabs without any embedded browser container:
 * - Tab 0 (Home): Smart quick-detect, category/keyword search, persisted favorites & recents
 * - Tab 1 (Workbench): Full op execution, dynamic params, PasteButton, 16 MiB file picker, QrMatrixView
 * - Tab 2 (Recipe): Multi-step pipeline builder with presets, cancellation, and intermediate timeline
 * - Tab 3 (Platform): Live HostCapabilityProfile switchboard, PlatformServices diagnostics, provenance
 */

import {
  AlgorithmDescriptor,
  DirectionKind,
  getActiveAlgorithmHost,
  HostCapabilityProfile,
  NativeSharedCoreHost,
} from '../contracts/AlgorithmHost';
import {
  getActivePlatformServices,
  PlatformServicesBundle,
} from '../contracts/PlatformServices';
import { DiagnosticsTab } from './DiagnosticsTab';
import { HomeTab } from './HomeTab';
import { RecipeTab } from './RecipeTab';
import { WorkbenchTab } from './WorkbenchTab';

@Entry
@Component
struct Index {
  private readonly services: PlatformServicesBundle = getActivePlatformServices();
  private readonly host: NativeSharedCoreHost = getActiveAlgorithmHost(this.services);
  private readonly tabsController: TabsController = new TabsController();

  @State activeTabIndex: number = 0;
  @State isDark: boolean = false;
  @State quickDrawerOpen: boolean = false;
  @State quickFilterText: string = '';
  @State quickScratchpad: string = '';

  // Shared selection state forwarded into WorkbenchTab.
  @State selectedOpId: string = 'base64';
  @State workbenchDirection: DirectionKind = 'encode';
  @State workbenchInput: string = 'foobar';
  @State workbenchParamsJson: string = '{}';
  @State selectionNonce: number = 0;

  // Persisted non-sensitive workbench metadata (favorites + recent op IDs only).
  @State favorites: string[] = [];
  @State recentOps: string[] = [];

  // Live host capability profile mirrored for DiagnosticsTab switchboard.
  @State capWasm: boolean = false;
  @State capWorker: boolean = false;
  @State capCanvas: boolean = true;
  @State capCryptoRandom: boolean = true;
  @State capPromise: boolean = true;
  @State capBigInt: boolean = true;
  @State capNativeBridge: boolean = false;

  aboutToAppear(): void {
    const initial: HostCapabilityProfile = this.host.getCapabilities();
    this.capWasm = initial.wasmRuntime;
    this.capWorker = initial.workerThread;
    this.capCanvas = initial.canvasImageData;
    this.capCryptoRandom = initial.cryptoRandomSource;
    this.capPromise = initial.promiseScheduler;
    this.capBigInt = initial.bigInt;
    this.capNativeBridge = initial.nativeBridge;

    this.favorites = this.services.storage.getFavorites();
    this.recentOps = this.services.storage.getRecentOpIds();
    this.loadOperationIntoWorkbench('base64', 'encode', 'foobar', '{}', false);
  }

  private bgRoot(): string {
    return this.isDark ? '#0D1117' : '#F6F7FB';
  }

  private bgHeader(): string {
    return this.isDark ? '#161B22' : '#FFFFFF';
  }

  private mainText(): string {
    return this.isDark ? '#ECEDEE' : '#0F172A';
  }

  private mutedText(): string {
    return this.isDark ? '#94A3B8' : '#475569';
  }

  private borderHex(): string {
    return this.isDark ? '#30363D' : '#E2E8F0';
  }

  private loadOperationIntoWorkbench(
    opId: string,
    direction: DirectionKind,
    inputText: string,
    paramsJson: string,
    switchToTab: boolean
  ): void {
    const desc = this.host.getDescriptor(opId);
    if (desc === null) {
      return;
    }
    this.selectedOpId = desc.opId;
    this.workbenchDirection = direction;
    this.workbenchInput = inputText;
    this.workbenchParamsJson = paramsJson.length > 0 ? paramsJson : '{}';
    this.selectionNonce += 1;
    if (switchToTab) {
      this.activeTabIndex = 1;
      this.tabsController.changeIndex(1);
    }
  }

  private handleSelectOpById(opId: string): void {
    const desc = this.host.getDescriptor(opId);
    if (desc === null) {
      return;
    }
    const sampleIn = desc.sampleInput === '(无)' ? '' : desc.sampleInput;
    this.loadOperationIntoWorkbench(desc.opId, desc.sampleDirection, sampleIn, desc.sampleParamsJson, false);
  }

  private async handleToggleFavorite(opId: string): Promise<void> {
    const next: string[] = [];
    let existed = false;
    for (let i = 0; i < this.favorites.length; i++) {
      if (this.favorites[i] === opId) {
        existed = true;
      } else {
        next.push(this.favorites[i]);
      }
    }
    if (!existed) {
      next.push(opId);
    }
    this.favorites = next;
    await this.services.storage.saveFavorites(next);
  }

  private async handleOpExecuted(opId: string): Promise<void> {
    await this.services.storage.recordRecentOpId(opId);
    this.recentOps = this.services.storage.getRecentOpIds();
  }

  private handleCapabilitiesChanged(profile: HostCapabilityProfile): void {
    this.capWasm = profile.wasmRuntime;
    this.capWorker = profile.workerThread;
    this.capCanvas = profile.canvasImageData;
    this.capCryptoRandom = profile.cryptoRandomSource;
    this.capPromise = profile.promiseScheduler;
    this.capBigInt = profile.bigInt;
    this.capNativeBridge = profile.nativeBridge;
    this.host.setCapabilities(profile);
  }

  private getQuickJumpMatches(): AlgorithmDescriptor[] {
    const all = this.host.listDescriptors(true);
    const q = this.quickFilterText.trim().toLowerCase();
    const out: AlgorithmDescriptor[] = [];
    for (let i = 0; i < all.length; i++) {
      if (q.length === 0 || all[i].opId.toLowerCase().includes(q) || all[i].category.toLowerCase().includes(q)) {
        out.push(all[i]);
      }
    }
    return out;
  }

  @Builder
  private buildTabLabel(index: number, title: string) {
    Column({ space: 2 }) {
      Text(title)
        .fontSize(12)
        .fontWeight(this.activeTabIndex === index ? FontWeight.Bold : FontWeight.Normal)
        .fontColor(this.activeTabIndex === index ? '#2563EB' : this.mutedText())
    }
    .width('100%')
    .height('100%')
    .justifyContent(FlexAlign.Center)
  }

  build() {
    Column({ space: 0 }) {
      // 1. Native ArkUI Top Bar
      Column({ space: 6 }) {
        Row({ space: 8 }) {
          Column({ space: 2 }) {
            Text('EBCTF CodeBox · Native ArkUI')
              .fontSize(17)
              .fontWeight(FontWeight.Bold)
              .fontColor(this.mainText())
            Text(
              `Core v${this.host.getProvenance().appVersion} · ` +
              `${this.host.getProvenance().totalRegistryOps} upstream ops · ` +
              `${this.host.getProvenance().syncedCoreFiles.length} synced modules`
            )
              .fontSize(11)
              .fontColor(this.mutedText())
          }
          .alignItems(HorizontalAlign.Start)
          .layoutWeight(1)

          Button(this.quickDrawerOpen ? 'Hide Pad' : 'Quick Pad')
            .fontSize(11)
            .height(28)
            .backgroundColor(this.quickDrawerOpen ? '#2563EB' : (this.isDark ? '#1E293B' : '#E2E8F0'))
            .fontColor(this.quickDrawerOpen ? '#FFFFFF' : this.mainText())
            .onClick(() => {
              this.quickDrawerOpen = !this.quickDrawerOpen;
            })

          Row({ space: 4 }) {
            Text(this.isDark ? 'Dark' : 'Light')
              .fontSize(11)
              .fontColor(this.mutedText())
            Toggle({ type: ToggleType.Switch, isOn: this.isDark })
              .selectedColor('#2563EB')
              .onChange((isOn: boolean) => {
                this.isDark = isOn;
              })
          }
        }
        .width('100%')

        // Optional Ephemeral Quick Jump & Scratchpad Drawer
        if (this.quickDrawerOpen) {
          Column({ space: 6 }) {
            TextInput({ placeholder: 'Quick jump opId...', text: this.quickFilterText })
              .width('100%')
              .height(34)
              .fontSize(12)
              .fontColor(this.mainText())
              .backgroundColor(this.bgRoot())
              .borderRadius(8)
              .onChange((val: string) => {
                this.quickFilterText = val;
              })

            List({ space: 4 }) {
              ForEach(this.getQuickJumpMatches(), (desc: AlgorithmDescriptor) => {
                ListItem() {
                  Row({ space: 8 }) {
                    Text(desc.opId)
                      .fontSize(12)
                      .fontWeight(FontWeight.Medium)
                      .fontColor(this.mainText())
                      .layoutWeight(1)
                    Button('Jump')
                      .fontSize(10)
                      .height(24)
                      .backgroundColor('#2563EB')
                      .fontColor('#FFFFFF')
                      .onClick(() => {
                        const inputToUse = this.quickScratchpad.length > 0
                          ? this.quickScratchpad
                          : (desc.sampleInput === '(无)' ? '' : desc.sampleInput);
                        this.loadOperationIntoWorkbench(
                          desc.opId,
                          desc.sampleDirection,
                          inputToUse,
                          desc.sampleParamsJson,
                          true
                        );
                        this.quickDrawerOpen = false;
                      })
                  }
                  .width('100%')
                  .padding({ left: 8, right: 8, top: 4, bottom: 4 })
                  .backgroundColor(this.bgRoot())
                  .borderRadius(6)
                }
              }, (desc: AlgorithmDescriptor) => desc.opId)
            }
            .width('100%')
            .height(92)

            TextArea({ placeholder: 'Ephemeral scratchpad (never persisted to disk)...', text: this.quickScratchpad })
              .width('100%')
              .height(54)
              .fontSize(12)
              .fontColor(this.mainText())
              .backgroundColor(this.bgRoot())
              .borderRadius(8)
              .onChange((val: string) => {
                this.quickScratchpad = val;
              })
          }
          .width('100%')
          .padding({ top: 6 })
        }
      }
      .width('100%')
      .padding({ left: 12, right: 12, top: 10, bottom: 8 })
      .backgroundColor(this.bgHeader())
      .border({ width: { bottom: 1 }, color: this.borderHex() })

      // 2. Native ArkUI 4-Tab Multi-Screen Workbench
      Tabs({ barPosition: BarPosition.End, index: this.activeTabIndex, controller: this.tabsController }) {
        TabContent() {
          HomeTab({
            host: this.host,
            services: this.services,
            isDark: this.isDark,
            favorites: this.favorites,
            recentOps: this.recentOps,
            onOpenOp: (opId: string, dir: DirectionKind, inputText: string, paramsJson: string) => {
              this.loadOperationIntoWorkbench(opId, dir, inputText, paramsJson, true);
            },
            onToggleFavorite: (opId: string) => {
              this.handleToggleFavorite(opId);
            },
          })
        }
        .tabBar(this.buildTabLabel(0, 'Home'))

        TabContent() {
          WorkbenchTab({
            host: this.host,
            services: this.services,
            isDark: this.isDark,
            selectedOpId: this.selectedOpId,
            externalDirection: this.workbenchDirection,
            externalInput: this.workbenchInput,
            externalParamsJson: this.workbenchParamsJson,
            selectionNonce: this.selectionNonce,
            favorites: this.favorites,
            onSelectOp: (opId: string) => {
              this.handleSelectOpById(opId);
            },
            onToggleFavorite: (opId: string) => {
              this.handleToggleFavorite(opId);
            },
            onOpExecuted: (opId: string) => {
              this.handleOpExecuted(opId);
            },
          })
        }
        .tabBar(this.buildTabLabel(1, 'Workbench'))

        TabContent() {
          RecipeTab({
            host: this.host,
            services: this.services,
            isDark: this.isDark,
          })
        }
        .tabBar(this.buildTabLabel(2, 'Recipe'))

        TabContent() {
          DiagnosticsTab({
            host: this.host,
            services: this.services,
            isDark: this.isDark,
            capWasm: this.capWasm,
            capWorker: this.capWorker,
            capCanvas: this.capCanvas,
            capCryptoRandom: this.capCryptoRandom,
            capPromise: this.capPromise,
            capBigInt: this.capBigInt,
            capNativeBridge: this.capNativeBridge,
            onCapabilitiesChanged: (profile: HostCapabilityProfile) => {
              this.handleCapabilitiesChanged(profile);
            },
          })
        }
        .tabBar(this.buildTabLabel(3, 'Platform'))
      }
      .layoutWeight(1)
      .width('100%')
      .barBackgroundColor(this.bgHeader())
      .onChange((index: number) => {
        this.activeTabIndex = index;
      })
    }
    .width('100%')
    .height('100%')
    .backgroundColor(this.bgRoot())
  }
}
