export default {
  smModuleSelfTest: {
    what: 'Software-level self-test, core module SHA-256 integrity verification, and error-state console for the scoped Chinese commercial cryptography module, aligned to the software logical boundary of GM/T 0028-2024 §§7.2.3, 7.5, and 7.10.',
    principle: 'Maintains a per-realm finite state machine `uninitialized → testing → ready / error` across main thread, Web Worker, and Node CLI/MCP. On first protected SM operation or explicit check, a single-flight pass runs frozen official appendix KATs (SM3, SM4 all 7 modes, ZUC-128/GXM/MUR, SM2 Sign/Verify/Enc/Dec/KEX, SM9 Sign/Verify/Enc/Dec; zero RNG consumption) and verifies exact raw-byte SHA-256 digests of all protected SM core scripts. Any failure locks the module in `error`, blocking all 14 protected SM operations and 4 legacy aliases with stable error codes while leaving non-SM tools unaffected until an explicit `retest` succeeds.',
    usage: 'No main input required. `action=status` runs initial self-test if uninitialized and displays current diagnostics (preserving `error` lockout if previously failed); `action=retest` forces a fresh KAT and integrity verification run. `outputFormat` supports human-readable `report` or machine-readable `json`. No production parameter can disable or bypass the gate.',
    examples: [
      {
        in: '',
        param: 'action=status; outputFormat=report',
        out: 'State: READY (official SM3/SM4/ZUC/SM2/SM9 KATs and core SHA-256 integrity passed)',
        desc: 'Run and inspect SM module power-on self-test and integrity status',
      },
    ],
    tips: [
      'Aligned to GM/T 0028-2024 §§7.2.3, 7.5, 7.10 software logical boundaries only; does NOT establish hardware root of trust, OS isolation, side-channel resistance, or formal GM/T 0028/0039 certification.',
      'Because manifest and scripts live in the same modifiable directory, software integrity detects corruption and local tampering but is not an external signed trust anchor; Service Worker REV is not used as an integrity check.',
      'All KAT vectors use fixed public official test values and never consume or alter the user entropy pool.',
    ],
    aka: [
      'SM module self-test', 'GM/T 0028', 'GMT0028', 'GM/T 0039', 'cryptographic module self-test',
      'KAT self-test', 'known answer test', 'power-on self-test', 'SM integrity check',
      'error state machine', '商密模块自检', '国密自检', '密码模块自检',
    ],
  },
};
