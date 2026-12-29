/*
 * HomeTab.ets — Native ArkUI Tab 1: Smart Quick-Detect, Bilingual Full-Catalog
 * Search & Category Filter, Persisted Favorites & Recents, and Live Coverage Stats.
 */

import {
  AlgorithmDescriptor,
  CapabilityId,
  CategorySummary,
  DirectionKind,
  getActiveAlgorithmHost,
  NativeSharedCoreHost,
  SmartDetectCandidate,
} from '../contracts/AlgorithmHost';
import {
  getActivePlatformServices,
  PlatformServicesBundle,
} from '../contracts/PlatformServices';
import { EmptyState } from '../components/EmptyState';

interface HomeCategoryChip {
  id: string;
  label: string;
}

interface QuickDetectPreset {
  id: string;
  label: string;
  sample: string;
}

const QUICK_DETECT_PRESETS: QuickDetectPreset[] = [
  { id: 'b64', label: 'Base64', sample: 'ZmxhZ3toYXJtb255X25hdGl2ZX0=' },
  { id: 'b64url2', label: '2-Layer B64→URL', sample: 'ZmxhZyU3QnR3b19sYXllcl9oYXJtb255JTdE' },
  { id: 'hex2b64', label: '2-Layer Hex→B64', sample: '5a6d78685a33746f5a586866596a59305832397266513d3d' },
  { id: 'b32', label: 'Base32', sample: 'MZXW6YTBOI======' },
  { id: 'jwt', label: 'JWT', sample: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJlYmN0ZiJ9.demo' },
  { id: 'gzip', label: 'GZIP', sample: 'H4sIAAAAAAAAA8tIzcnJBwCGphA2BQAAAA==' },
  { id: 'morse', label: 'Morse', sample: '.... . .-.. .-.. ---' },
  { id: 'rot13', label: 'ROT13', sample: 'synt{ebg13_unrezbal}' },
  { id: 'uuid', label: 'UUID v4', sample: '550e8400-e29b-41d4-a716-446655440000' },
  { id: 'bech32', label: 'Bech32', sample: 'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4' },
];

const GM_OP_PREFIXES: string[] = ['sm2', 'sm3', 'sm4', 'sm9', 'zuc'];

@Component
export struct HomeTab {
  host: NativeSharedCoreHost = getActiveAlgorithmHost();
  services: PlatformServicesBundle = getActivePlatformServices();
  @Prop isDark: boolean = false;
  @Prop breakpoint: string = 'compact';
  @Prop favorites: string[] = [];
  @Prop recentOps: string[] = [];
  onOpenOp: (opId: string, direction: DirectionKind, inputText: string, paramsJson: string) => void = () => {};
  onToggleFavorite: (opId: string) => void = () => {};

  @State detectInput: string = 'ZmxhZ3toYXJtb255X25hdGl2ZX0=';
  @State detectedCandidates: SmartDetectCandidate[] = [];
  @State detectBusy: boolean = false;
  @State searchKeyword: string = '';
  @State selectedCategory: string = 'all';

  private detectNonce: number = 0;

  aboutToAppear(): void {
    this.runQuickDetect();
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

  private isWide(): boolean {
    return this.breakpoint === 'expanded' || this.breakpoint === 'medium';
  }

  private runQuickDetect(): void {
    const snap: string = this.detectInput;
    this.detectedCandidates = this.host.detectInputCandidates(snap);
    this.detectNonce += 1;
    const reqNonce: number = this.detectNonce;
    if (snap.trim().length === 0) {
      this.detectBusy = false;
      return;
    }
    this.detectBusy = true;
    this.host.smartAutoDetect(snap, 8).then((res: SmartDetectCandidate[]) => {
      if (reqNonce === this.detectNonce) {
        this.detectedCandidates = res;
        this.detectBusy = false;
      }
    }).catch(() => {
      if (reqNonce === this.detectNonce) {
        this.detectBusy = false;
      }
    });
  }

  private isFavorite(opId: string): boolean {
    return this.favorites.includes(opId);
  }

  private isGmOp(opId: string): boolean {
    const low = opId.toLowerCase();
    for (let i = 0; i < GM_OP_PREFIXES.length; i++) {
      if (low.startsWith(GM_OP_PREFIXES[i])) {
        return true;
      }
    }
    return false;
  }

  private buildCategoryChips(): HomeCategoryChip[] {
    const allCount: number = this.host.listDescriptors(true).length;
    const chips: HomeCategoryChip[] = [
      { id: 'all', label: `All (${allCount})` },
      { id: 'favorites', label: `★ Favorites (${this.favorites.length})` },
      { id: 'gm', label: 'GM 国密' },
    ];
    const cats: CategorySummary[] = this.host.listCategories();
    for (let i = 0; i < cats.length; i++) {
      const c = cats[i];
      chips.push({
        id: `cat:${c.id}`,
        label: `${c.nameZh} (${c.opCount})`,
      });
    }
    chips.push({ id: 'blocked', label: 'Gated / Classify-Only' });
    return chips;
  }

  private matchesFilter(desc: AlgorithmDescriptor): boolean {
    if (this.selectedCategory === 'favorites') {
      if (!this.isFavorite(desc.opId)) {
        return false;
      }
    } else if (this.selectedCategory === 'blocked') {
      if (!desc.classifyOnly && desc.syncedInBridge) {
        return false;
      }
    } else if (this.selectedCategory === 'gm') {
      if (!this.isGmOp(desc.opId)) {
        return false;
      }
    } else if (this.selectedCategory.startsWith('cat:')) {
      const targetCat = this.selectedCategory.substring(4);
      if (desc.classifyOnly || desc.category !== targetCat) {
        return false;
      }
    }

    const q = this.searchKeyword.trim().toLowerCase();
    if (q.length === 0) {
      return true;
    }
    return (
      desc.opId.toLowerCase().includes(q) ||
      desc.nameZh.toLowerCase().includes(q) ||
      desc.nameEn.toLowerCase().includes(q) ||
      desc.descZh.toLowerCase().includes(q) ||
      desc.descEn.toLowerCase().includes(q) ||
      desc.category.toLowerCase().includes(q) ||
      desc.sourceModule.toLowerCase().includes(q)
    );
  }

  private getFilteredOps(): AlgorithmDescriptor[] {
    const all = this.host.listDescriptors(true);
    const favMatches: AlgorithmDescriptor[] = [];
    const regularMatches: AlgorithmDescriptor[] = [];
    for (let i = 0; i < all.length; i++) {
      const desc = all[i];
      if (!this.matchesFilter(desc)) {
        continue;
      }
      if (this.isFavorite(desc.opId)) {
        favMatches.push(desc);
      } else {
        regularMatches.push(desc);
      }
    }
    return favMatches.concat(regularMatches);
  }

  private capabilitySummary(caps: CapabilityId[]): string {
    return caps.length === 0 ? 'pure-js' : caps.join(' · ');
  }

  private confidenceBg(level: string): string {
    if (level === 'HIGH') {
      return '#16794B';
    }
    if (level === 'MEDIUM') {
      return '#B26A00';
    }
    return '#2563EB';
  }

  private tierBadgeLabel(desc: AlgorithmDescriptor): string {
    if (desc.classifyOnly) {
      return 'CLASSIFY-ONLY';
    }
    if (!desc.syncedInBridge) {
      return 'WASM-GATED';
    }
    if (desc.capabilityTier === 'native-platform-adapter') {
      return 'PLATFORM';
    }
    return 'PURE-JS';
  }

  private tierBadgeBg(desc: AlgorithmDescriptor): string {
    if (desc.classifyOnly || !desc.syncedInBridge) {
      return '#FEF3C7';
    }
    if (desc.capabilityTier === 'native-platform-adapter') {
      return '#DBEAFE';
    }
    return '#DCFCE7';
  }

  private tierBadgeText(desc: AlgorithmDescriptor): string {
    if (desc.classifyOnly || !desc.syncedInBridge) {
      return '#92400E';
    }
    if (desc.capabilityTier === 'native-platform-adapter') {
      return '#1E40AF';
    }
    return '#166534';
  }

  @Builder
  private buildStatTile(value: string, label: string) {
    Column({ space: 2 }) {
      Text(value)
        .fontSize(17)
        .fontWeight(FontWeight.Bold)
        .fontColor(this.accent())
      Text(label)
        .fontSize(10)
        .fontColor(this.mutedText())
        .maxLines(1)
    }
    .layoutWeight(1)
    .padding({ left: 8, right: 8, top: 8, bottom: 8 })
    .backgroundColor(this.bgSubtle())
    .borderRadius(8)
    .border({ width: 1, color: this.borderHex() })
  }

  build() {
    Scroll() {
      Column({ space: 12 }) {
        // 1. Live Coverage Metrics Strip
        Row({ space: 8 }) {
          this.buildStatTile(`${this.host.getSyncedOpCount()}`, 'Synced Ops')
          this.buildStatTile(`${this.host.listCategories().length}`, 'Categories')
          this.buildStatTile(`${this.host.getEduBilingualCount()}`, 'Bilingual Edu')
          this.buildStatTile(`${this.host.getDetectorOpCount()}`, 'Detectors')
        }
        .width('100%')

        // 2. Smart Auto-Detect & Live Decode Preview Card
        Column({ space: 8 }) {
          Row({ space: 8 }) {
            Text('Smart Auto-Detect')
              .fontSize(15)
              .fontWeight(FontWeight.Bold)
              .fontColor(this.mainText())
              .layoutWeight(1)
            Text(this.detectBusy ? 'Decoding Preview...' : `${this.host.getDetectorOpCount()} Pure-JS Detectors`)
              .fontSize(11)
              .fontColor('#1D4ED8')
              .backgroundColor('#EFF6FF')
              .padding({ left: 8, right: 8, top: 2, bottom: 2 })
              .borderRadius(6)
          }
          .width('100%')

          TextArea({ placeholder: 'Paste encoded text, 2-layer payload, JWT, ROT13, Morse, GZIP/WAV, Bech32, or plain text...', text: this.detectInput })
            .width('100%')
            .height(68)
            .fontSize(13)
            .fontColor(this.mainText())
            .backgroundColor(this.bgSubtle())
            .borderRadius(8)
            .border({ width: 1, color: this.borderHex() })
            .onChange((val: string) => {
              this.detectInput = val;
              this.runQuickDetect();
            })

          Scroll() {
            Row({ space: 6 }) {
              ForEach(QUICK_DETECT_PRESETS, (preset: QuickDetectPreset) => {
                Button(preset.label)
                  .fontSize(11)
                  .height(26)
                  .backgroundColor(this.bgSubtle())
                  .fontColor(this.mainText())
                  .border({ width: 1, color: this.borderHex(), radius: 6 })
                  .onClick(() => {
                    this.detectInput = preset.sample;
                    this.runQuickDetect();
                  })
              }, (preset: QuickDetectPreset) => preset.id)
            }
          }
          .scrollable(ScrollDirection.Horizontal)
          .width('100%')

          if (this.detectedCandidates.length > 0) {
            Column({ space: 6 }) {
              ForEach(this.detectedCandidates, (cand: SmartDetectCandidate, idx: number) => {
                Column({ space: 6 }) {
                  Row({ space: 8 }) {
                    Text(`${cand.confidence} ${cand.score}`)
                      .fontSize(10)
                      .fontWeight(FontWeight.Bold)
                      .fontColor('#FFFFFF')
                      .padding({ left: 6, right: 6, top: 2, bottom: 2 })
                      .backgroundColor(this.confidenceBg(cand.confidence))
                      .borderRadius(4)

                    if (cand.isMultiLayer) {
                      Text('2-LAYER')
                        .fontSize(9)
                        .fontWeight(FontWeight.Bold)
                        .fontColor('#FFFFFF')
                        .padding({ left: 5, right: 5, top: 2, bottom: 2 })
                        .backgroundColor('#7C3AED')
                        .borderRadius(4)
                    }

                    Column({ space: 2 }) {
                      Text(`${cand.chainLabel} · ${cand.direction.toUpperCase()}`)
                        .fontSize(13)
                        .fontWeight(FontWeight.Medium)
                        .fontColor(this.mainText())
                        .maxLines(1)
                      Text(cand.reason)
                        .fontSize(11)
                        .fontColor(this.mutedText())
                        .maxLines(2)
                    }
                    .alignItems(HorizontalAlign.Start)
                    .layoutWeight(1)

                    Button('Open')
                      .fontSize(11)
                      .height(28)
                      .backgroundColor(this.accent())
                      .fontColor('#FFFFFF')
                      .onClick(() => {
                        this.onOpenOp(cand.opId, cand.direction, this.detectInput, cand.suggestedParamsJson);
                      })
                  }
                  .width('100%')

                  if (cand.previewText.length > 0) {
                    Text(`Preview → ${cand.previewText}`)
                      .fontSize(11)
                      .fontColor(this.isDark ? '#86EFAC' : '#166534')
                      .backgroundColor(this.isDark ? '#0D2A1E' : '#F0FDF4')
                      .padding({ left: 8, right: 8, top: 5, bottom: 5 })
                      .borderRadius(6)
                      .width('100%')
                      .maxLines(2)
                      .wordBreak(WordBreak.BREAK_ALL)
                  }
                }
                .width('100%')
                .alignItems(HorizontalAlign.Start)
                .padding(8)
                .backgroundColor(this.bgSubtle())
                .borderRadius(8)
                .border({ width: 1, color: this.borderHex() })
                .onClick(() => {
                  this.onOpenOp(cand.opId, cand.direction, this.detectInput, cand.suggestedParamsJson);
                })
              }, (cand: SmartDetectCandidate, idx: number) => `${cand.chainLabel}_${cand.direction}_${idx}`)
            }
            .width('100%')
          } else {
            EmptyState({
              title: 'No Input to Inspect',
              hint: 'Enter text or tap a sample chip above to identify matching codecs.',
              glyph: '?',
              isDark: this.isDark,
            })
          }
        }
        .width('100%')
        .padding(12)
        .backgroundColor(this.bgPanel())
        .borderRadius(12)
        .border({ width: 1, color: this.borderHex() })

        // 3. Persisted Recent Ops Strip (non-sensitive op IDs only)
        if (this.recentOps.length > 0) {
          Column({ space: 6 }) {
            Text('Recent Operations (Non-Sensitive IDs Persisted)')
              .fontSize(12)
              .fontWeight(FontWeight.Medium)
              .fontColor(this.mutedText())
            Scroll() {
              Row({ space: 6 }) {
                ForEach(this.recentOps, (opId: string) => {
                  Button(opId)
                    .fontSize(11)
                    .height(28)
                    .backgroundColor(this.bgSubtle())
                    .fontColor(this.mainText())
                    .border({ width: 1, color: this.borderHex(), radius: 8 })
                    .onClick(() => {
                      const desc = this.host.getDescriptor(opId);
                      if (desc !== null) {
                        const sampleIn = desc.sampleInput === '(无)' ? '' : desc.sampleInput;
                        this.onOpenOp(desc.opId, desc.sampleDirection, sampleIn, desc.sampleParamsJson);
                      }
                    })
                }, (opId: string) => opId)
              }
            }
            .scrollable(ScrollDirection.Horizontal)
            .width('100%')
          }
          .width('100%')
          .alignItems(HorizontalAlign.Start)
          .padding(10)
          .backgroundColor(this.bgPanel())
          .borderRadius(10)
          .border({ width: 1, color: this.borderHex() })
        }

        // 4. Bilingual Search & Live Category Filter Catalog
        Column({ space: 8 }) {
          Row({ space: 8 }) {
            Text('Operations Catalog')
              .fontSize(15)
              .fontWeight(FontWeight.Bold)
              .fontColor(this.mainText())
              .layoutWeight(1)
            Text(`Showing ${this.getFilteredOps().length} / ${this.host.listDescriptors(true).length}`)
              .fontSize(11)
              .fontColor(this.mutedText())
          }
          .width('100%')

          TextInput({ placeholder: 'Search Chinese/English name, opId, category, or module...', text: this.searchKeyword })
            .width('100%')
            .height(38)
            .fontSize(13)
            .fontColor(this.mainText())
            .backgroundColor(this.bgSubtle())
            .borderRadius(8)
            .border({ width: 1, color: this.borderHex() })
            .onChange((val: string) => {
              this.searchKeyword = val;
            })

          Scroll() {
            Row({ space: 6 }) {
              ForEach(this.buildCategoryChips(), (cat: HomeCategoryChip) => {
                Button(cat.label)
                  .fontSize(11)
                  .height(30)
                  .backgroundColor(this.selectedCategory === cat.id ? this.accent() : this.bgSubtle())
                  .fontColor(this.selectedCategory === cat.id ? '#FFFFFF' : this.mainText())
                  .border({ width: 1, color: this.borderHex(), radius: 8 })
                  .onClick(() => {
                    this.selectedCategory = cat.id;
                  })
              }, (cat: HomeCategoryChip) => `${cat.id}_${cat.label}`)
            }
          }
          .scrollable(ScrollDirection.Horizontal)
          .width('100%')

          if (this.getFilteredOps().length === 0) {
            EmptyState({
              title: 'No Matching Operations',
              hint: 'Clear search keyword or switch category filter.',
              glyph: '0',
              isDark: this.isDark,
            })
          } else {
            List({ space: 6 }) {
              ForEach(this.getFilteredOps(), (desc: AlgorithmDescriptor) => {
                ListItem() {
                  Row({ space: 8 }) {
                    Column({ space: 3 }) {
                      Row({ space: 6 }) {
                        Text(desc.nameZh.length > 0 && desc.nameZh !== desc.opId ? `${desc.nameZh} (${desc.opId})` : desc.opId)
                          .fontSize(13)
                          .fontWeight(FontWeight.Medium)
                          .fontColor(this.mainText())
                          .maxLines(1)
                          .layoutWeight(1)
                        Text(this.tierBadgeLabel(desc))
                          .fontSize(9)
                          .fontWeight(FontWeight.Bold)
                          .fontColor(this.tierBadgeText(desc))
                          .backgroundColor(this.tierBadgeBg(desc))
                          .padding({ left: 6, right: 6, top: 2, bottom: 2 })
                          .borderRadius(4)
                      }
                      .width('100%')

                      if (desc.descZh.length > 0 || desc.descEn.length > 0) {
                        Text(desc.descZh.length > 0 ? desc.descZh : desc.descEn)
                          .fontSize(11)
                          .fontColor(this.mutedText())
                          .maxLines(2)
                      }

                      Text(`${desc.category} · ${desc.directions.join('/')} · ${this.capabilitySummary(desc.requiredCapabilities)}`)
                        .fontSize(10)
                        .fontColor(this.mutedText())
                    }
                    .alignItems(HorizontalAlign.Start)
                    .layoutWeight(1)
                    .onClick(() => {
                      const sampleIn = desc.sampleInput === '(无)' ? '' : desc.sampleInput;
                      this.onOpenOp(desc.opId, desc.sampleDirection, sampleIn, desc.sampleParamsJson);
                    })

                    Button(this.isFavorite(desc.opId) ? '★' : '☆')
                      .fontSize(14)
                      .height(30)
                      .width(36)
                      .backgroundColor(this.isFavorite(desc.opId) ? '#FEF3C7' : this.bgSubtle())
                      .fontColor(this.isFavorite(desc.opId) ? '#B45309' : this.mutedText())
                      .border({ width: 1, color: this.borderHex(), radius: 6 })
                      .onClick(() => {
                        this.onToggleFavorite(desc.opId);
                      })

                    Button('Run')
                      .fontSize(11)
                      .height(30)
                      .backgroundColor(this.accent())
                      .fontColor('#FFFFFF')
                      .onClick(() => {
                        const sampleIn = desc.sampleInput === '(无)' ? '' : desc.sampleInput;
                        this.onOpenOp(desc.opId, desc.sampleDirection, sampleIn, desc.sampleParamsJson);
                      })
                  }
                  .width('100%')
                  .padding(10)
                  .backgroundColor(this.bgSubtle())
                  .borderRadius(8)
                  .border({ width: 1, color: this.borderHex() })
                }
              }, (desc: AlgorithmDescriptor) => desc.opId)
            }
            .width('100%')
            .height(this.isWide() ? 420 : 340)
          }
        }
        .width('100%')
        .alignItems(HorizontalAlign.Start)
        .padding(12)
        .backgroundColor(this.bgPanel())
        .borderRadius(12)
        .border({ width: 1, color: this.borderHex() })
      }
      .width('100%')
      .padding(12)
    }
    .width('100%')
    .height('100%')
  }
}
