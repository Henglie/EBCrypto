/*
 * EduSheetModal.ets — Pure declarative ArkUI native bilingual Algorithm Info / Edu Sheet.
 *
 * Displays concise authoritative plain-text summaries extracted read-only from
 * src/core/edu/ and src/core/edu-en/ (Overview, Principle, Usage, Security Boundary, Example)
 * with ZH / EN / Dual switching — zero WebView, zero HTML injection surface.
 */

import { AlgorithmDescriptor, EduCardSpec } from '../contracts/AlgorithmHost';

@Component
export struct EduSheetModal {
  @Prop isDark: boolean = false;
  @Prop breakpoint: string = 'compact';
  descriptor: AlgorithmDescriptor | null = null;
  eduCard: EduCardSpec | null = null;
  onClose: () => void = () => {};
  onLoadSample: () => void = () => {};

  @State langMode: string = 'dual';

  private bgSheet(): string {
    return this.isDark ? '#161B22' : '#FFFFFF';
  }

  private bgCard(): string {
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

  private showZh(): boolean {
    return this.langMode === 'zh' || this.langMode === 'dual';
  }

  private showEn(): boolean {
    return this.langMode === 'en' || this.langMode === 'dual';
  }

  @Builder
  private buildSection(titleZh: string, titleEn: string, bodyZh: string, bodyEn: string, highlightWarn: boolean) {
    if ((this.showZh() && bodyZh.length > 0) || (this.showEn() && bodyEn.length > 0)) {
      Column({ space: 6 }) {
        Text(this.langMode === 'en' ? titleEn : (this.langMode === 'zh' ? titleZh : `${titleZh} / ${titleEn}`))
          .fontSize(12)
          .fontWeight(FontWeight.Bold)
          .fontColor(highlightWarn ? (this.isDark ? '#FBBF24' : '#92400E') : this.accent())

        if (this.showZh() && bodyZh.length > 0) {
          Text(bodyZh)
            .fontSize(12)
            .lineHeight(18)
            .fontColor(highlightWarn ? (this.isDark ? '#FDE68A' : '#78350F') : this.mainText())
            .wordBreak(WordBreak.BREAK_WORD)
        }

        if (this.showEn() && bodyEn.length > 0) {
          Text(bodyEn)
            .fontSize(11)
            .lineHeight(17)
            .fontColor(highlightWarn ? (this.isDark ? '#FCD34D' : '#92400E') : this.mutedText())
            .wordBreak(WordBreak.BREAK_WORD)
        }
      }
      .width('100%')
      .alignItems(HorizontalAlign.Start)
      .padding(10)
      .backgroundColor(highlightWarn ? (this.isDark ? '#2B2111' : '#FFFBEB') : this.bgCard())
      .borderRadius(10)
      .border({ width: 1, color: highlightWarn ? '#F59E0B' : this.borderHex() })
    }
  }

  @Builder
  private buildLangChip(mode: string, label: string) {
    Button(label)
      .fontSize(11)
      .height(26)
      .backgroundColor(this.langMode === mode ? this.accent() : this.bgCard())
      .fontColor(this.langMode === mode ? '#FFFFFF' : this.mainText())
      .border({ width: 1, color: this.borderHex(), radius: 6 })
      .onClick(() => {
        this.langMode = mode;
      })
  }

  build() {
    Stack({ alignContent: Alignment.Center }) {
      // Dim backdrop scrim
      Column()
        .width('100%')
        .height('100%')
        .backgroundColor('#80000000')
        .onClick(() => {
          this.onClose();
        })

      // Native ArkUI Sheet Container
      Column({ space: 10 }) {
        // Header Row
        Row({ space: 8 }) {
          Column({ space: 2 }) {
            Text(
              this.descriptor !== null && this.descriptor.nameZh.length > 0
                ? `${this.descriptor.nameZh} · ${this.descriptor.opId}`
                : (this.eduCard !== null ? this.eduCard.opId : 'Algorithm Info')
            )
              .fontSize(16)
              .fontWeight(FontWeight.Bold)
              .fontColor(this.mainText())
              .maxLines(2)

            if (this.descriptor !== null) {
              Text(
                `${this.descriptor.nameEn} · ${this.descriptor.category} · ` +
                `${this.descriptor.sourceModule}`
              )
                .fontSize(11)
                .fontColor(this.mutedText())
                .maxLines(2)
            }
          }
          .alignItems(HorizontalAlign.Start)
          .layoutWeight(1)

          Button('Close')
            .fontSize(11)
            .height(28)
            .backgroundColor(this.bgCard())
            .fontColor(this.mainText())
            .border({ width: 1, color: this.borderHex(), radius: 8 })
            .onClick(() => {
              this.onClose();
            })
        }
        .width('100%')

        // Language Mode Switcher Row
        Row({ space: 6 }) {
          this.buildLangChip('dual', '双语 Dual')
          this.buildLangChip('zh', '中文 ZH')
          this.buildLangChip('en', 'English EN')
          Blank()
          if (this.eduCard !== null) {
            Text(this.eduCard.hasEn ? 'ZH + EN' : 'ZH')
              .fontSize(10)
              .fontWeight(FontWeight.Bold)
              .fontColor('#166534')
              .backgroundColor('#DCFCE7')
              .padding({ left: 6, right: 6, top: 2, bottom: 2 })
              .borderRadius(4)
          }
        }
        .width('100%')

        Divider().color(this.borderHex())

        // Scrollable Structured Plain-Text Content
        Scroll() {
          Column({ space: 10 }) {
            if (this.eduCard !== null) {
              this.buildSection('简介', 'Overview', this.eduCard.whatZh, this.eduCard.whatEn, false)
              this.buildSection('核心原理', 'Mechanism & Principle', this.eduCard.principleZh, this.eduCard.principleEn, false)
              this.buildSection('用法说明', 'Usage Guide', this.eduCard.usageZh, this.eduCard.usageEn, false)
              this.buildSection('安全边界与提示', 'Security Boundary & Notes', this.eduCard.securityZh, this.eduCard.securityEn, true)

              if (this.eduCard.example.length > 0) {
                Column({ space: 4 }) {
                  Text(this.langMode === 'en' ? 'Example' : (this.langMode === 'zh' ? '代表示例' : '代表示例 / Example'))
                    .fontSize(12)
                    .fontWeight(FontWeight.Bold)
                    .fontColor(this.accent())
                  Text(this.eduCard.example)
                    .fontSize(11)
                    .lineHeight(17)
                    .fontColor(this.mainText())
                    .wordBreak(WordBreak.BREAK_ALL)
                }
                .width('100%')
                .alignItems(HorizontalAlign.Start)
                .padding(10)
                .backgroundColor(this.bgCard())
                .borderRadius(10)
                .border({ width: 1, color: this.borderHex() })
              }
            } else {
              Text('No educational summary available for this operation.')
                .fontSize(12)
                .fontColor(this.mutedText())
            }

            Text('Single-source offline educational metadata rendered as pure native ArkUI Text (zero HTML, zero browser view).')
              .fontSize(10)
              .fontColor(this.mutedText())
          }
          .width('100%')
          .alignItems(HorizontalAlign.Start)
        }
        .width('100%')
        .constraintSize({ maxHeight: this.breakpoint === 'expanded' ? 460 : 380 })

        // Footer Action Row
        Row({ space: 8 }) {
          Button('Load Sample Vector')
            .fontSize(12)
            .height(34)
            .layoutWeight(1)
            .backgroundColor('#0F766E')
            .fontColor('#FFFFFF')
            .onClick(() => {
              this.onLoadSample();
              this.onClose();
            })
          Button('Done')
            .fontSize(12)
            .height(34)
            .backgroundColor(this.accent())
            .fontColor('#FFFFFF')
            .onClick(() => {
              this.onClose();
            })
        }
        .width('100%')
      }
      .width(this.breakpoint === 'expanded' ? '72%' : '92%')
      .constraintSize({ maxWidth: 640 })
      .padding(14)
      .backgroundColor(this.bgSheet())
      .borderRadius(14)
      .border({ width: 1, color: this.borderHex() })
    }
    .width('100%')
    .height('100%')
  }
}
