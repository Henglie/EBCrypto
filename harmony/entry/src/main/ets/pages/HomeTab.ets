/*
 * HomeTab.ets — Native ArkUI Tab 1: Smart Quick-Detect, Search/Category Catalog,
 * Persisted Favorites & Recent Ops, and One-Tap Jump to Op Workbench.
 */

import {
  AlgorithmDescriptor,
  CapabilityId,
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

interface HomeCategoryFilter {
  id: string;
  label: string;
}

const HOME_CATEGORY_FILTERS: HomeCategoryFilter[] = [
  { id: 'all', label: 'All (14)' },
  { id: 'favorites', label: 'Favorites' },
  { id: 'encoding', label: 'Encoding' },
  { id: 'hash', label: 'Hash' },
  { id: 'cipher', label: 'Cipher & Rand' },
  { id: 'media', label: 'Archive & Media' },
  { id: 'blocked', label: 'Classify-Only' },
];

interface QuickDetectPreset {
  id: string;
  label: string;
  sample: string;
}

const QUICK_DETECT_PRESETS: QuickDetectPreset[] = [
  { id: 'b64', label: 'Base64', sample: 'Zm9vYmFy' },
  { id: 'b32', label: 'Base32', sample: 'MZXW6YTBOI======' },
  { id: 'gzip', label: 'GZIP', sample: 'H4sIAAAAAAAAA8tIzcnJBwCGphA2BQAAAA==' },
  { id: 'uuid', label: 'UUID v4', sample: '550e8400-e29b-41d4-a716-446655440000' },
  { id: 'hex64', label: '256-bit Hash', sample: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad' },
];

@Component
export struct HomeTab {
  host: NativeSharedCoreHost = getActiveAlgorithmHost();
  services: PlatformServicesBundle = getActivePlatformServices();
  @Prop isDark: boolean = false;
  @Prop favorites: string[] = [];
  @Prop recentOps: string[] = [];
  onOpenOp: (opId: string, direction: DirectionKind, inputText: string, paramsJson: string) => void = () => {};
  onToggleFavorite: (opId: string) => void = () => {};

  @State detectInput: string = 'Zm9vYmFy';
  @State detectedCandidates: SmartDetectCandidate[] = [];
  @State searchKeyword: string = '';
  @State selectedCategory: string = 'all';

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

  private runQuickDetect(): void {
    this.detectedCandidates = this.host.detectInputCandidates(this.detectInput);
  }

  private isFavorite(opId: string): boolean {
    return this.favorites.includes(opId);
  }

  private matchesFilter(desc: AlgorithmDescriptor): boolean {
    if (this.selectedCategory === 'favorites') {
      if (!this.isFavorite(desc.opId)) {
        return false;
      }
    } else if (this.selectedCategory === 'blocked') {
      if (!desc.classifyOnly) {
        return false;
      }
    } else if (this.selectedCategory !== 'all') {
      if (desc.classifyOnly) {
        return false;
      }
      if (this.selectedCategory === 'encoding' && desc.category !== 'base') {
        return false;
      }
      if (this.selectedCategory === 'hash' && desc.category !== 'hash') {
        return false;
      }
      if (this.selectedCategory === 'cipher' && desc.category !== 'block' && desc.category !== 'radix') {
        return false;
      }
      if (
        this.selectedCategory === 'media' &&
        desc.category !== 'archive' &&
        desc.category !== 'image' &&
        desc.category !== 'audio'
      ) {
        return false;
      }
    }

    const q = this.searchKeyword.trim().toLowerCase();
    if (q.length === 0) {
      return true;
    }
    return (
      desc.opId.toLowerCase().includes(q) ||
      desc.category.toLowerCase().includes(q) ||
      desc.capabilityClass.toLowerCase().includes(q) ||
      desc.sourceModule.toLowerCase().includes(q)
    );
  }

  private getFilteredOps(): AlgorithmDescriptor[] {
    const all = this.host.listDescriptors(true);
    const out: AlgorithmDescriptor[] = [];
    for (let i = 0; i < all.length; i++) {
      if (this.matchesFilter(all[i])) {
        out.push(all[i]);
      }
    }
    return out;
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

  build() {
    Scroll() {
      Column({ space: 12 }) {
        // 1. Smart Quick-Detect Card
        Column({ space: 8 }) {
          Row({ space: 8 }) {
            Text('Smart Quick-Detect')
              .fontSize(15)
              .fontWeight(FontWeight.Bold)
              .fontColor(this.mainText())
              .layoutWeight(1)
            Text('Offline Heuristic')
              .fontSize(11)
              .fontColor('#1D4ED8')
              .backgroundColor('#EFF6FF')
              .padding({ left: 8, right: 8, top: 2, bottom: 2 })
              .borderRadius(6)
          }
          .width('100%')

          TextArea({ placeholder: 'Paste encoded text, hex digest, GZIP/WAV base64, or plain text...', text: this.detectInput })
            .width('100%')
            .height(72)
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
                Row({ space: 8 }) {
                  Text(cand.confidence)
                    .fontSize(10)
                    .fontWeight(FontWeight.Bold)
                    .fontColor('#FFFFFF')
                    .padding({ left: 6, right: 6, top: 2, bottom: 2 })
                    .backgroundColor(this.confidenceBg(cand.confidence))
                    .borderRadius(4)

                  Column({ space: 2 }) {
                    Text(`${cand.opId} · ${cand.direction.toUpperCase()}`)
                      .fontSize(13)
                      .fontWeight(FontWeight.Medium)
                      .fontColor(this.mainText())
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
                .padding(8)
                .backgroundColor(this.bgSubtle())
                .borderRadius(8)
                .border({ width: 1, color: this.borderHex() })
              }, (cand: SmartDetectCandidate, idx: number) => `${cand.opId}_${cand.direction}_${idx}`)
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

        // 2. Persisted Recent Ops Strip (non-sensitive op IDs only)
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

        // 3. Search & Category Filter Catalog
        Column({ space: 8 }) {
          Text('Operations Catalog')
            .fontSize(15)
            .fontWeight(FontWeight.Bold)
            .fontColor(this.mainText())

          TextInput({ placeholder: 'Search opId, category, or source module...', text: this.searchKeyword })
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
              ForEach(HOME_CATEGORY_FILTERS, (cat: HomeCategoryFilter) => {
                Button(cat.label)
                  .fontSize(11)
                  .height(30)
                  .backgroundColor(this.selectedCategory === cat.id ? this.accent() : this.bgSubtle())
                  .fontColor(this.selectedCategory === cat.id ? '#FFFFFF' : this.mainText())
                  .border({ width: 1, color: this.borderHex(), radius: 8 })
                  .onClick(() => {
                    this.selectedCategory = cat.id;
                  })
              }, (cat: HomeCategoryFilter) => cat.id)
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
                    Column({ space: 2 }) {
                      Row({ space: 6 }) {
                        Text(desc.opId)
                          .fontSize(14)
                          .fontWeight(FontWeight.Medium)
                          .fontColor(this.mainText())
                        if (desc.classifyOnly) {
                          Text('CLASSIFY-ONLY')
                            .fontSize(10)
                            .fontColor('#92400E')
                            .backgroundColor('#FEF3C7')
                            .padding({ left: 6, right: 6, top: 2, bottom: 2 })
                            .borderRadius(4)
                        }
                      }
                      Text(`${desc.capabilityClass} · ${this.capabilitySummary(desc.requiredCapabilities)}`)
                        .fontSize(11)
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
            .height(320)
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
