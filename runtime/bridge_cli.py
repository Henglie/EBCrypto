#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""最薄 CLI 入口：复用 bridge.py 既有反编逻辑，供原生启动器按参数数组调用。

存在理由（MT545P）：原生启动器需要一条「按参数数组启动已检测到的 Python 解释器 + 现有功能入口」
的通道，而 bridge.py 的反编逻辑全部封装在 HTTP handler 内，无法直接作为子进程调用。
本文件只做「参数 → 调既有函数 → 输出 JSON」，**不复制任何实现**。

约定：
  - 正常路径只向 stdout 写**一个** JSON 对象；诊断走 stderr。
  - 退出码：0 = 已产出 JSON（即使 ok:false）；2 = 用法错误；3 = 内部异常。
  - 不新增任何网络行为（零外发）。
  - 载荷走 stdin（避免命令行长度与转义风险）。

用法：
  python bridge_cli.py decompile-env
  python bridge_cli.py decompile --kind pyc|exe|auto [--name <label>]   # 载荷读 stdin
"""
import argparse
import base64
import json
import os
import sys
import tempfile

sys.dont_write_bytecode = True

_RUNTIME_DIR = os.path.dirname(os.path.abspath(__file__))
if _RUNTIME_DIR not in sys.path:
    sys.path.insert(0, _RUNTIME_DIR)

# bridge.py 顶层只有定义，main() 在 __main__ guard 下不执行 → import 无副作用。
import bridge  # noqa: E402

MAX_PAYLOAD = getattr(bridge, "MAX_STDIN", 50 * 1024 * 1024)


def _emit(obj):
    sys.stdout.write(json.dumps(obj, ensure_ascii=False))
    sys.stdout.write("\n")
    sys.stdout.flush()


def cmd_decompile_env(_args):
    _emit(bridge.decompile_env())
    return 0


def cmd_decompile(args):
    raw = sys.stdin.buffer.read(MAX_PAYLOAD + 1)
    if len(raw) > MAX_PAYLOAD:
        _emit({"ok": False, "error": "载荷超过 %d 字节上限" % MAX_PAYLOAD})
        return 0
    if not raw:
        _emit({"ok": False, "error": "stdin 载荷为空"})
        return 0

    kind = (args.kind or "auto").lower()
    if kind not in ("pyc", "exe", "auto"):
        _emit({"ok": False, "error": "kind 只能是 pyc/exe/auto"})
        return 0
    if kind == "auto":
        kind = "exe" if raw[:2] == b"MZ" else "pyc"

    # 复用 bridge 的安全化：非法名退回安全默认名（骨架从宽，安全从严）
    label = bridge._safe_label(args.name, None) or ("input." + kind)

    workdir = tempfile.mkdtemp(prefix="decompile_")
    try:
        if kind == "exe":
            result = bridge._decompile_exe_bytes(raw, workdir, label=label)
        else:
            result = bridge._decompile_pyc_bytes(raw, workdir, label=label)
        result.setdefault("kind", kind)
        _emit(result)
    finally:
        # 与 bridge.py 同一处置：送回收站，失败才回退；绝不 rm -rf
        bridge._recycle_dir(workdir)
    return 0


def main(argv):
    parser = argparse.ArgumentParser(prog="bridge_cli", add_help=True)
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("decompile-env", help="探测反编工具链可用性")
    d = sub.add_parser("decompile", help="反编 pyc/exe（载荷读 stdin）")
    d.add_argument("--kind", default="auto", choices=["pyc", "exe", "auto"])
    d.add_argument("--name", default=None)
    args = parser.parse_args(argv)

    try:
        if args.command == "decompile-env":
            return cmd_decompile_env(args)
        if args.command == "decompile":
            return cmd_decompile(args)
    except Exception as exc:  # 只回错误码，不回显内部异常文本
        sys.stderr.write("bridge_cli: internal error (%s)\n" % type(exc).__name__)
        _emit({"ok": False, "error": "内部错误"})
        return 3
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
