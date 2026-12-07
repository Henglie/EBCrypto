/*
 * EntryAbility.ets — HarmonyOS Stage-model UIAbility entry point.
 *
 * Binds PlatformServices to UIAbilityContext and loads the pure ArkUI native
 * workbench page ('pages/Index'). Releases open file handles and flushes
 * non-sensitive preferences on background/destroy lifecycle transitions.
 */

import { AbilityConstant, UIAbility, Want } from '@kit.AbilityKit';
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

  onCreate(want: Want, launchParam: AbilityConstant.LaunchParam): void {
    this.services = createHarmonyPlatformServices(this.context);
    this.services.lifecycle.transition('CREATED');
    hilog.info(
      LOG_DOMAIN,
      LOG_TAG,
      'EntryAbility onCreate (launchReason=%{public}d, ability=%{public}s)',
      launchParam.launchReason,
      want.abilityName ?? 'EntryAbility'
    );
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
