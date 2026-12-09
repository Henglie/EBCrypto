/*
 * Index.ets — Pure declarative ArkUI Stage-model responsive multi-tab workbench shell.
 *
 * Hosts 4 native ArkUI tabs without any embedded browser container, adapting across
 * HarmonyOS multi-device breakpoints (Compact phone / Medium foldable / Expanded tablet/2-in-1)
 * and following system dark/light color resources with optional user override:
 * - Tab 0 (Home): Smart auto-detect with live decode previews, bilingual full-catalog search/filter, favorites & recents
 * - Tab 1 (Workbench): 830+ synced pure-JS ops, native bilingual Edu Sheet, dynamic params, PasteButton, 16 MiB file picker, QrMatrixView
 * - Tab 2 (Recipe): Full-catalog multi-step pipeline builder with presets, cancellation, and timeline
 * - Tab 3 (Platform): Live HostCapabilityProfile switchboard, PlatformServices SysCap diagnostics, SHA-256 provenance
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

function computeBreakpoint(widthVp: number): string {
  if (widthVp >= 840) {
    return 'expanded';
  }
  if (widthVp >= 600) {
    return 'medium';
  }
  return 'compact';
}

@Entry
@Component
struct Index {
  private readonly services: PlatformServicesBundle = getActivePlatformServices();
  private readonly host: NativeSharedCoreHost = getActiveAlgorithmHost(this.services);
  private readonly tabsController: TabsController = new TabsController();

  @StorageProp('systemIsDark') @Watch('onSystemColorModeChanged') systemIsDark: boolean = false;

  @State activeTabIndex: number = 0;
  @State isDark: boolean = false;
  @State themeMode: string = 'system';
  @State windowWidthVp: number = 360;
  @State breakpoint: string = 'compact';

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

    const savedTheme: string = this.services.storage.getThemeMode();
    this.themeMode = savedTheme;
    this.isDark = savedTheme === 'dark' ? true : (savedTheme === 'light' ? false : this.systemIsDark);

    this.favorites = this.services.storage.getFavorites();
    this.recentOps = this.services.storage.getRecentOpIds();
    this.loadOperationIntoWorkbench('base64', 'encode', 'foobar', '{}', false);
  }

  private onSystemColorModeChanged(): void {
    if (this.themeMode === 'system') {
      this.isDark = this.systemIsDark;
    }
  }

  private bgRoot(): ResourceColor {
    return this.themeMode === 'system' ? $r('app.color.surface_root') : (this.isDark ? '#0D1117' : '#F6F7FB');
  }

  private bgHeader(): ResourceColor {
    return this.themeMode === 'system' ? $r('app.color.surface_panel') : (this.isDark ? '#161B22' : '#FFFFFF');
  }

  private mainText(): ResourceColor {
    return this.themeMode === 'system' ? $r('app.color.text_primary') : (this.isDark ? '#ECEDEE' : '#0F172A');
  }

  private mutedText(): ResourceColor {
    return this.themeMode === 'system' ? $r('app.color.text_muted') : (this.isDark ? '#94A3B8' : '#475569');
  }

  private borderHex(): ResourceColor {
    return this.themeMode === 'system' ? $r('app.color.border_default') : (this.isDark ? '#30363D' : '#E2E8F0');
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
    for (let i = 0; i < all.length && out.length < 30; i++) {
      const d = all[i];
      if (
        q.length === 0 ||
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
              `${this.host.getSyncedOpCount()} native ops · ` +
              `${this.host.getProvenance().syncedCoreFiles.length} synced modules · ` +
              `${this.breakpoint}`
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
                this.themeMode = isOn ? 'dark' : 'light';
                this.services.storage.saveThemeMode(this.themeMode);
              })
          }
        }
        .width('100%')

        // Optional Ephemeral Quick Jump & Scratchpad Drawer
        if (this.quickDrawerOpen) {
          Column({ space: 6 }) {
            TextInput({ placeholder: 'Quick jump opId, Chinese/English name, or category...', text: this.quickFilterText })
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
                    Text(desc.nameZh.length > 0 && desc.nameZh !== desc.opId ? `${desc.nameZh} (${desc.opId})` : desc.opId)
                      .fontSize(12)
                      .fontWeight(FontWeight.Medium)
                      .fontColor(this.mainText())
                      .maxLines(1)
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
            .height(104)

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

      // 2. Native ArkUI 4-Tab Responsive Workbench (Bottom Bar on Compact/Medium, Side Rail on Expanded)
      Tabs({
        barPosition: this.breakpoint === 'expanded' ? BarPosition.Start : BarPosition.End,
        index: this.activeTabIndex,
        controller: this.tabsController,
      }) {
        TabContent() {
          HomeTab({
            host: this.host,
            services: this.services,
            isDark: this.isDark,
            breakpoint: this.breakpoint,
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
            breakpoint: this.breakpoint,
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
            breakpoint: this.breakpoint,
          })
        }
        .tabBar(this.buildTabLabel(2, 'Recipe'))

        TabContent() {
          DiagnosticsTab({
            host: this.host,
            services: this.services,
            isDark: this.isDark,
            breakpoint: this.breakpoint,
            windowWidthVp: this.windowWidthVp,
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
      .vertical(this.breakpoint === 'expanded')
      .barWidth(this.breakpoint === 'expanded' ? 96 : '100%')
      .barHeight(this.breakpoint === 'expanded' ? '100%' : 52)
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
    .onAreaChange((_oldArea: Area, newArea: Area) => {
      const w: number = Number(newArea.width);
      if (!Number.isNaN(w) && w > 0) {
        this.windowWidthVp = w;
        this.breakpoint = computeBreakpoint(w);
      }
    })
  }
}
