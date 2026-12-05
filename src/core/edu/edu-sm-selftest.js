export default {
  smModuleSelfTest: {
    what: '限定商密计算模块的软件级自检、核心文件 SHA-256 完整性核验与错误状态机控制台，参考 GM/T 0028-2024《密码模块安全要求》第 7.2.3、7.5 与 7.10 节软件逻辑边界。',
    principle: '模块在每个运行域（主线程、Web Worker、Node CLI/MCP）维护独立有限状态机 `uninitialized → testing → ready / error`：首次调用受保护商密操作或触发本工具时，以单飞机制执行全部冻结官方附录 KAT（SM3、SM4 七模式、ZUC-128/GXM/MUR、SM2 签验/加解密/密钥交换、SM9 签验/加解密，零随机源消耗）并逐字节校验全部受保护核心脚本的 SHA-256 摘要。任一项失败即转入 `error` 状态，立即阻断全部 14 个受保护商密操作及 4 个兼容别名并抛出稳定错误码，非商密工具不受影响；仅当显式执行 `retest` 全部通过后才恢复 `ready`。',
    usage: '无需填写主输入。`action` 默认 `status`（若尚未初始化则运行首次自检并展示当前状态；若已处于 `error` 则展示失败诊断而保持阻断）；选择 `retest` 强制重新执行全部 KAT 与文件完整性核验。`outputFormat` 可选 `report` 或机器可读 `json`。生产环境不提供任何关闭或绕过门禁的参数。',
    examples: [
      {
        in: '',
        param: 'action=status; outputFormat=report',
        out: '模块状态：READY（SM3/SM4/ZUC/SM2/SM9 官方 KAT 与核心文件 SHA-256 核验通过）',
        desc: '执行并查看商密模块上电自检与软件完整性状态',
      },
    ],
    tips: [
      '依据 GM/T 0028-2024 §§7.2.3、7.5、7.10 软件逻辑边界；不替代物理安全、侧信道防护、操作系统隔离、外部宿主代码签名或权威检测机构（GM/T 0039）认证。',
      '清单文件与源码同处可修改目录时，软件完整性可防意外损坏与局部篡改，但不构成外部硬件信任根；Service Worker REV 不作为完整性证明。',
      '所有 KAT 向量均为公开固定官方测试值，自检不消耗用户熵池，也不修改全局随机源模式。',
    ],
    aka: [
      '商密模块自检', 'GM/T 0028', 'GMT0028', 'GM/T 0039', '密码模块自检',
      'KAT自检', '已知答案测试', '国密自检', '商密完整性校验', '错误状态机',
      'SM module self-test', 'power-on self-test', 'POST', 'sm2 sm3 sm4 sm9 zuc selftest',
    ],
  },
};
