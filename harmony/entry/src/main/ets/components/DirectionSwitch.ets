/*
 * DirectionSwitch.ets — Pure native ArkUI direction switcher (encode / decode / run).
 * Disables unsupported directions so invalid dispatches are prevented at the UI layer.
 */

import { DirectionKind } from '../contracts/AlgorithmHost';

interface DirectionOptionItem {
  id: DirectionKind;
  label: string;
}

const DIRECTION_ITEMS: DirectionOptionItem[] = [
  { id: 'encode', label: 'ENCODE' },
  { id: 'decode', label: 'DECODE' },
  { id: 'run', label: 'RUN' },
];

@Component
export struct DirectionSwitch {
  @Prop selected: DirectionKind = 'encode';
  @Prop available: DirectionKind[] = ['encode', 'decode', 'run'];
  @Prop isDark: boolean = false;
  onSelect: (dir: DirectionKind) => void = () => {};

  private mainText(): string {
    return this.isDark ? '#ECEDEE' : '#0F172A';
  }

  private mutedText(): string {
    return this.isDark ? '#94A3B8' : '#64748B';
  }

  private fieldBg(): string {
    return this.isDark ? '#1E293B' : '#F1F5F9';
  }

  private accent(): string {
    return this.isDark ? '#3B82F6' : '#2563EB';
  }

  private borderHex(): string {
    return this.isDark ? '#334155' : '#CBD5E1';
  }

  private isSupported(dir: DirectionKind): boolean {
    return this.available.includes(dir);
  }

  build() {
    Row({ space: 8 }) {
      ForEach(DIRECTION_ITEMS, (item: DirectionOptionItem) => {
        Button(item.label)
          .fontSize(12)
          .height(34)
          .layoutWeight(1)
          .backgroundColor(this.selected === item.id ? this.accent() : this.fieldBg())
          .fontColor(
            this.selected === item.id
              ? '#FFFFFF'
              : (this.isSupported(item.id) ? this.mainText() : this.mutedText())
          )
          .border({ width: 1, color: this.borderHex(), radius: 8 })
          .enabled(this.isSupported(item.id))
          .opacity(this.isSupported(item.id) ? 1 : 0.4)
          .focusable(true)
          .onClick(() => {
            if (this.isSupported(item.id)) {
              this.onSelect(item.id);
            }
          })
      }, (item: DirectionOptionItem) => item.id)
    }
    .width('100%')
  }
}
