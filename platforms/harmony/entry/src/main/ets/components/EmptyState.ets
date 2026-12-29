/*
 * EmptyState.ets — Reusable native ArkUI empty-state card.
 */

@Component
export struct EmptyState {
  @Prop title: string = 'Nothing here yet';
  @Prop hint: string = '';
  @Prop glyph: string = '*';
  @Prop isDark: boolean = false;

  private mainText(): string {
    return this.isDark ? '#ECEDEE' : '#0F172A';
  }

  private mutedText(): string {
    return this.isDark ? '#94A3B8' : '#64748B';
  }

  private borderHex(): string {
    return this.isDark ? '#334155' : '#CBD5E1';
  }

  build() {
    Column({ space: 6 }) {
      Text(this.glyph)
        .fontSize(26)
        .fontColor(this.mutedText())
      Text(this.title)
        .fontSize(14)
        .fontWeight(FontWeight.Medium)
        .fontColor(this.mainText())
      if (this.hint.length > 0) {
        Text(this.hint)
          .fontSize(12)
          .fontColor(this.mutedText())
          .textAlign(TextAlign.Center)
          .wordBreak(WordBreak.BREAK_ALL)
      }
    }
    .width('100%')
    .padding(18)
    .border({ width: 1, color: this.borderHex(), radius: 10, style: BorderStyle.Dashed })
    .alignItems(HorizontalAlign.Center)
  }
}
