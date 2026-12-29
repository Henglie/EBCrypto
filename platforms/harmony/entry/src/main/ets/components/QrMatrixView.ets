/*
 * QrMatrixView.ets — Native ArkUI Canvas QR matrix renderer.
 *
 * Renders ISO/IEC 18004 0/1 matrices extracted from single-source synced qrcode.js
 * directly onto an ArkUI CanvasRenderingContext2D with a 4-module quiet zone.
 * Zero DOM / HTMLCanvasElement dependencies.
 */

import { parseQrMatrixOutput, QrMatrixData } from '../contracts/AlgorithmHost';

const QUIET_ZONE_MODULES: number = 4;

@Component
export struct QrMatrixView {
  @Prop @Watch('onQrJsonChanged') qrJson: string = '';
  @Prop canvasSideVp: number = 224;
  @Prop isDark: boolean = false;

  private readonly settings: RenderingContextSettings = new RenderingContextSettings(false);
  private readonly ctx: CanvasRenderingContext2D = new CanvasRenderingContext2D(this.settings);
  private canvasReady: boolean = false;

  private getParsed(): QrMatrixData | null {
    return parseQrMatrixOutput(this.qrJson);
  }

  private onQrJsonChanged(): void {
    if (this.canvasReady) {
      this.drawQrMatrix();
    }
  }

  private drawQrMatrix(): void {
    const data: QrMatrixData | null = this.getParsed();
    const side: number = this.canvasSideVp;
    this.ctx.clearRect(0, 0, side, side);
    this.ctx.fillStyle = '#FFFFFF';
    this.ctx.fillRect(0, 0, side, side);

    if (data === null || data.size <= 0) {
      return;
    }

    const totalModules: number = data.size + QUIET_ZONE_MODULES * 2;
    const cellSize: number = Math.max(1, Math.floor(side / totalModules));
    const drawnSide: number = cellSize * totalModules;
    const offset: number = Math.floor((side - drawnSide) / 2);

    this.ctx.fillStyle = '#000000';
    for (let y = 0; y < data.size; y++) {
      const row: number[] = data.matrix[y];
      if (!row) {
        continue;
      }
      const py: number = offset + (y + QUIET_ZONE_MODULES) * cellSize;
      for (let x = 0; x < data.size; x++) {
        if (row[x] === 1) {
          const px: number = offset + (x + QUIET_ZONE_MODULES) * cellSize;
          this.ctx.fillRect(px, py, cellSize, cellSize);
        }
      }
    }
  }

  private cardBg(): string {
    return this.isDark ? '#1E293B' : '#FFFFFF';
  }

  private mainText(): string {
    return this.isDark ? '#ECEDEE' : '#0F172A';
  }

  private mutedText(): string {
    return this.isDark ? '#94A3B8' : '#475569';
  }

  private borderHex(): string {
    return this.isDark ? '#334155' : '#CBD5E1';
  }

  build() {
    Column({ space: 8 }) {
      if (this.getParsed() !== null) {
        Row({ space: 6 }) {
          Text('Native ArkUI Canvas QR Matrix')
            .fontSize(13)
            .fontWeight(FontWeight.Medium)
            .fontColor(this.mainText())
            .layoutWeight(1)
          Text(`v${this.getParsed()!.version} · ${this.getParsed()!.size}x${this.getParsed()!.size}`)
            .fontSize(11)
            .fontColor('#1D4ED8')
            .backgroundColor('#EFF6FF')
            .padding({ left: 8, right: 8, top: 2, bottom: 2 })
            .borderRadius(6)
        }
        .width('100%')

        Column() {
          Canvas(this.ctx)
            .width(this.canvasSideVp)
            .height(this.canvasSideVp)
            .backgroundColor('#FFFFFF')
            .onReady(() => {
              this.canvasReady = true;
              this.drawQrMatrix();
            })
        }
        .width('100%')
        .padding(8)
        .alignItems(HorizontalAlign.Center)
        .backgroundColor('#FFFFFF')
        .borderRadius(10)
        .border({ width: 1, color: this.borderHex() })

        Text(
          `ISO/IEC 18004 · ECL ${this.getParsed()!.ecl} · Mask ${this.getParsed()!.mask} · ` +
          `Mode ${this.getParsed()!.mode} · Quiet Zone 4 modules · Renderer ${this.getParsed()!.renderer}`
        )
          .fontSize(11)
          .fontColor(this.mutedText())
          .wordBreak(WordBreak.BREAK_ALL)
      } else {
        Text('Invalid or empty QR matrix payload')
          .fontSize(12)
          .fontColor('#DC2626')
      }
    }
    .width('100%')
    .padding(10)
    .backgroundColor(this.cardBg())
    .borderRadius(10)
    .border({ width: 1, color: this.borderHex() })
  }
}
