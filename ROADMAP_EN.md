---
title: "EBCrypto v0.2.0 Update Preview & Development Roadmap"
published: 2026-12-30T13:15:00+08:00
updated: 2026-12-30T13:15:00+08:00
description: "EBCrypto v0.2.0 major release roadmap: headless architecture & Shuangchen M3 UI, native HarmonyOS (ArkUI) edition, authoritative bilingual offline HTML manual, real-world CTF capability upgrades, and i18n standardization."
category: 恒烈软件公告
tags:
  - EBCrypto
  - Roadmap
  - Release Preview
  - Open Source
pinned: false
draft: false
comment: true
---

<p align="center">
  <a href="./ROADMAP.md">简体中文</a> · <b>English</b>
</p>

# EBCrypto v0.2.0 Update Preview & Development Roadmap

> **Current Stable Release**: `v0.1.17` | **Target Major Release**: `v0.2.0` (ground-up rebuild)  
> **Release Policy**: **This roadmap anchors release scope and direction only — no fixed release date is promised.** Everything ships only after full real-device and headed-browser verification.

<!-- AUTHOR_NOTE:START -->

## Maintainer's Note

This is our very first public roadmap and development plan, written for the long-awaited `0.2.0` release.

Originally, everything after `0.1.15` was meant to be `0.2.0`. Because the development cycle grew long, we shipped `0.1.16` and `0.1.17` as transitional releases and folded parts of the `0.2.0` work into them. As a result, when we say `0.2.0` is a huge leap over the old architecture, that comparison is really relative to `0.1.15`.

<!-- AUTHOR_NOTE:END -->

---

## 1. Major Changes

> The following are the core architectural and product upgrades for `v0.2.0` over `0.1.x`. All items below are driven directly by the maintainer — please do not open duplicate PRs for them.

### 1. Headless Architecture, Multi-Shell UI Extensions & Shuangchen M3 Design System
- **Status**: `Core landed · Ongoing polish`
- **Scope**:
  - Complete separation between the core computation engine and UI layers (headless architecture), supporting hot-switchable native UI shells (Official Default / Minimal / Geek Dark / Command Shell, etc.) and declarative UI plugin extensions;
  - Roll out the next-generation Shuangchen M3 frameless tonal design language and progressive-disclosure layout, unifying single-operation and recipe editors with real-time calculation (Live Bake) for lightweight operations and one-click handoff to recipes.

### 2. Native HarmonyOS (ArkUI) Edition
- **Status**: `Shared core synced · ArkUI native layer in progress`
- **Scope**:
  - Built directly on top of the existing cross-platform shared core without splitting into a separate repo or rewriting the core language, adding a native HarmonyOS compatibility layer (ArkUI and HarmonyOS system capabilities);
  - Targeted for standalone HarmonyOS packaging and real-device adaptation as a first-class `v0.2.0` distribution.

### 3. New Brand Icon, Project North Star & Full Documentation Refresh
- **Status**: `Waiting for final icon design`
- **Scope**:
  - Replace the legacy application icon, retake outdated screenshots across all documentation, and align public messaging with the current product scope;
  - Formalize the long-term project "North Star" principles and integrate them into both Chinese and English `README` files and introduction articles.

### 4. Authoritative Bilingual Offline User Manual
- **Status**: `Structure finalized · Finalized after features freeze`
- **Scope**:
  - A book-grade **Chinese & English offline user manual** with strictly vetted cryptographic terminology paired with approachable, readable explanations — delivered as a **standalone HTML Wiki** bundled inside every release package so it opens locally with zero external dependencies on any machine capable of running the tool;
  - **Planned Structure**:
    1. Quick Installation & Launch (Windows / macOS / Linux startup guides with GIF walkthroughs);
    2. Core Workflows: Smart Auto-Decode ("One-Click") and Recipe Chains;
    3. Main Interface Tour (ordered from most-used to specialized views, with annotated screenshots and real-world scenarios);
    4. Full Operation Reference (inputs, outputs, parameters, usage examples, dedicated deep-dives for large suites such as StegSolve, and real CTF challenge walkthroughs);
    5. Afterword & Release Metadata.

---

## 2. Core Fixes & Real-World CTF Capability Upgrades

> Every item below is driven by real CTF challenges and automated quality gates. All UI and workflow fixes are accepted **only after real headed-browser manual interaction testing**.

### 1. Real-World Contest Archive Training & Defect Sweep
- **Status**: `In progress`
- **Landed (scheduled to ship with `v0.2.0`)**:
  - Enhanced `zsteg` multi-channel / multi-bit steganography scanning;
  - Broken ZIP recovery (missing Central Directory & missing leading header repair) and bidirectional pseudo-encryption toggle;
  - Non-zero offset trailing-data carving (`trailerCarve`);
  - RSA short-pad lattice attack and natural-language parameter extraction;
  - Many-Time Pad (multi-ciphertext) crib-drag workbench;
  - Audio per-channel / time-slice / narrowband Morse decoding;
  - Automatic PCAP DNS-tunnel domain focus and single-byte CRC repair.
- **Active Focus (from our 500+ cross-contest archive audit)**:
  - Eliminate false positives in ZIP password brute-force (secondary inflate/CRC32 validation) and add WinZip AES-99 decryption support;
  - Add USBPCAP (`LINKTYPE_USBPCAP`) and Bluetooth HCI capture parsing with direct pcap-to-USB-keyboard decoding;
  - Fix RSA / ECC audit parameter parsing edge cases and empty-input false positives, and expand common CTF crypto attacks (`p^q` DFS, `p-q`, unknown-`e` Håstad broadcast, arithmetic-progression ECDSA nonces, PRNG state rewind, etc.);
  - Fix MP3 ID3v2 `COMM` truncation, JPEG SOF0 header parsing, and large-image QR code skipping.

---

## 3. Targeted Optimizations

### 1. Ethnic-Language & Full i18n Standardization Audit
- **Status**: `Scheduled after v0.2.0 core features & zh/en copy freeze`
- **Scope**: Systematically audit ethnic-language terminology (Tibetan, Traditional Mongolian, Uyghur) against current national IT terminology standards (GB/T) and enforce the project's Chinese-base fallback policy alongside full multi-language key coverage.

---

## 4. Open for Community PRs

To prevent duplicated effort and merge conflicts, our collaboration policy is straightforward:

- **All items listed under Sections 1–3** are actively managed by the maintainer — please do not submit duplicate PRs for them;
- **There is currently no pre-cut list of open community tasks.** If you would like to contribute a new standalone encoding/decoding operation, file-format parser, or foreign-language translation update for `v0.2.0`, please open a GitHub Issue first describing the idea and sample inputs/outputs. Once confirmed by the maintainer to avoid overlap, you are welcome to claim it and submit a PR.

---

## 5. Non-Goals for v0.2.0

Setting clear boundaries keeps the core experience sharp. The following are intentionally out of scope for `v0.2.0`:
- Bundling heavy full-disk / memory-image commercial forensics suites;
- Breaking our **local-first, zero-exfiltration** principle (no mandatory cloud compute or online account system);
- Splitting HarmonyOS into a separate, disconnected codebase — we stay committed to one shared core plus a native ArkUI layer.

---

## 6. Tracking & Feedback

- **Repository**: [github.com/Henglie/EBCrypto](https://github.com/Henglie/EBCrypto)
- **Milestone**: [v0.2.0 Milestone](https://github.com/Henglie/EBCrypto/milestone/1)
- **Public Board (Projects)**: [EBCrypto v0.2.0 Roadmap](https://github.com/users/Henglie/projects/1)
- **Chinese Announcement (Blog)**: [恒烈的小窝 · 恒烈软件公告](https://eb.xbdqwq.com/post/ebcrypto-v0-2-0-roadmap/)
- **Feedback & Bug Reports**: Open a GitHub Issue with sample input, expected output, and reproduction steps, or leave a comment on the blog post.
