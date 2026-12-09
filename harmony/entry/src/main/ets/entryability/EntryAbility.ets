/*
 * EntryAbility.ets — HarmonyOS Stage-model UIAbility entry point.
 *
 * Binds PlatformServices to UIAbilityContext, mirrors system dark/light color
 * mode changes into AppStorage, and loads the pure ArkUI native multi-tab
 * workbench ('pages/Index'). Releases open file handles and flushes
 * non-sensitive preferences on background/destroy lifecycle transitions.
 */

import { AbilityConstant, Configuration, ConfigurationConstant, UIAbility, Want } from '@kit.AbilityKit';
import { window } from '@kit.ArkUI';
import { hilog } from '@kit.PerformanceAnalysisKit';
import {
  createHarmonyPlatformServices,
  PlatformServicesBundle,
} from '../contracts/PlatformServices';

const LOG_DOMAIN: number = 0x4542;
const LOG_TAG: string = 'EntryAbility';

export default class EntryAbility extends UIAbility {
  private services: PlatformServicesBundle | null = null;

  private syncSystemColorMode(colorMode?: ConfigurationConstant.ColorMode): void {
    const isDark: boolean = colorMode === ConfigurationConstant.ColorMode.COLOR_MODE_DARK;
    AppStorage.setOrCreate<boolean>('systemIsDark', isDark);
  }

  onCreate(want: Want, launchParam: AbilityConstant.LaunchParam): void {
    this.services = createHarmonyPlatformServices(this.context);
    this.services.lifecycle.transition('CREATED');
    this.syncSystemColorMode(this.context.config.colorMode);
    hilog.info(
      LOG_DOMAIN,
      LOG_TAG,
      'EntryAbility onCreate (launchReason=%{public}d, ability=%{public}s)',
      launchParam.launchReason,
      want.abilityName ?? 'EntryAbility'
    );
  }

  onConfigurationUpdate(newConfig: Configuration): void {
    this.syncSystemColorMode(newConfig.colorMode);
    hilog.info(LOG_DOMAIN, LOG_TAG, 'EntryAbility onConfigurationUpdate colorMode=%{public}d', newConfig.colorMode ?? -1);
  }

  onWindowStageCreate(windowStage: window.WindowStage): void {
    hilog.info(LOG_DOMAIN, LOG_TAG, 'EntryAbility onWindowStageCreate');
    windowStage.loadContent('pages/Index', (err) => {
      if (err && err.code) {
        hilog.error(
          LOG_DOMAIN,
          LOG_TAG,
          'Failed to load pages/Index. code=%{public}d message=%{public}s',
          err.code,
          err.message
        );
        return;
      }
      hilog.info(LOG_DOMAIN, LOG_TAG, 'Loaded native ArkUI multi-tab workbench pages/Index');
    });
  }

  onWindowStageDestroy(): void {
    hilog.info(LOG_DOMAIN, LOG_TAG, 'EntryAbility onWindowStageDestroy');
  }

  onForeground(): void {
    if (this.services !== null) {
      this.services.lifecycle.transition('FOREGROUND');
    }
    hilog.info(LOG_DOMAIN, LOG_TAG, 'EntryAbility onForeground');
  }

  onBackground(): void {
    if (this.services !== null) {
      this.services.lifecycle.transition('BACKGROUND');
    }
    hilog.info(LOG_DOMAIN, LOG_TAG, 'EntryAbility onBackground');
  }

  onDestroy(): void {
    if (this.services !== null) {
      this.services.lifecycle.transition('DESTROYED');
    }
    hilog.info(LOG_DOMAIN, LOG_TAG, 'EntryAbility onDestroy');
  }
}
