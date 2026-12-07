/*
 * ParamRow.ets — Pure native ArkUI parameter field editor supporting text, number,
 * boolean, and select option schemas from sharedCoreManifest.
 */

export class ParamFieldModel {
  key: string;
  label: string;
  kind: string;
  valueText: string;
  boolValue: boolean;
  options: string[];

  constructor(
    key: string,
    label: string,
    kind: string,
    valueText: string,
    boolValue: boolean,
    options: string[]
  ) {
    this.key = key;
    this.label = label;
    this.kind = kind;
    this.valueText = valueText;
    this.boolValue = boolValue;
    this.options = options;
  }
}

@Component
export struct ParamRow {
  @Prop pKey: string = '';
  @Prop pLabel: string = '';
  @Prop pKind: string = 'text';
  @Prop pValueText: string = '';
  @Prop pBool: boolean = false;
  @Prop pOptions: string[] = [];
  @Prop isDark: boolean = false;
  onTextChange: (key: string, value: string) => void = () => {};
  onBoolChange: (key: string, value: boolean) => void = () => {};

  private mainText(): string {
    return this.isDark ? '#ECEDEE' : '#0F172A';
  }

  private mutedText(): string {
    return this.isDark ? '#94A3B8' : '#64748B';
  }

  private fieldBg(): string {
    return this.isDark ? '#1E293B' : '#F8FAFC';
  }

  private borderHex(): string {
    return this.isDark ? '#334155' : '#CBD5E1';
  }

  private accent(): string {
    return this.isDark ? '#3B82F6' : '#2563EB';
  }

  build() {
    Column({ space: 6 }) {
      Row({ space: 6 }) {
        Text(this.pLabel.length > 0 ? this.pLabel : this.pKey)
          .fontSize(12)
          .fontWeight(FontWeight.Medium)
          .fontColor(this.mainText())
          .layoutWeight(1)
          .maxLines(2)
        Text(`${this.pKey} · ${this.pKind}`)
          .fontSize(10)
          .fontColor(this.mutedText())
      }
      .width('100%')

      if (this.pKind === 'bool') {
        Row({ space: 8 }) {
          Toggle({ type: ToggleType.Switch, isOn: this.pBool })
            .selectedColor(this.accent())
            .onChange((isOn: boolean) => {
              this.onBoolChange(this.pKey, isOn);
            })
          Text(this.pBool ? 'true' : 'false')
            .fontSize(12)
            .fontColor(this.mutedText())
        }
        .width('100%')
      } else if (this.pKind === 'select' && this.pOptions.length > 0) {
        Flex({ wrap: FlexWrap.Wrap }) {
          ForEach(this.pOptions, (opt: string) => {
            Button(opt)
              .fontSize(11)
              .height(28)
              .margin({ right: 6, bottom: 6 })
              .backgroundColor(this.pValueText === opt ? this.accent() : this.fieldBg())
              .fontColor(this.pValueText === opt ? '#FFFFFF' : this.mainText())
              .border({ width: 1, color: this.borderHex(), radius: 6 })
              .onClick(() => {
                this.onTextChange(this.pKey, opt);
              })
          }, (opt: string) => `${this.pKey}_${opt}`)
        }
        .width('100%')
      } else {
        TextInput({
          text: this.pValueText,
          placeholder: this.pKind === 'number' ? 'Enter numeric value' : 'Enter value',
        })
          .type(this.pKind === 'number' ? InputType.Number : InputType.Normal)
          .height(36)
          .fontSize(13)
          .fontColor(this.mainText())
          .backgroundColor(this.fieldBg())
          .border({ width: 1, color: this.borderHex(), radius: 8 })
          .onChange((val: string) => {
            this.onTextChange(this.pKey, val);
          })
      }
    }
    .width('100%')
    .alignItems(HorizontalAlign.Start)
    .padding({ top: 4, bottom: 4 })
  }
}
