"""Run the existing offline Rust toolchain with its MSVC environment."""
import os
from pathlib import Path
import subprocess
import sys

root = Path(__file__).resolve().parents[2]
vcvars = Path(os.environ['ProgramFiles']) / 'Microsoft Visual Studio/18/Community/VC/Auxiliary/Build/vcvars64.bat'
assert vcvars.is_file()
result = subprocess.run(f'"{vcvars}" >nul && set', shell=True, capture_output=True, check=True)
env = dict(os.environ)
for line in result.stdout.decode('mbcs', errors='replace').splitlines():
    key, separator, value = line.partition('=')
    if separator and key:
        env[key] = value
env['CARGO_TARGET_DIR'] = str(root / 'platforms/desktop-win/build/desktop-target')
env['TAURI_CONFIG'] = (root / 'platforms/desktop-win/desktop/src-tauri/tauri.app.conf.json').read_text(encoding='utf-8')
command = ['cargo', sys.argv[1] if len(sys.argv) > 1 else 'test', '--manifest-path', str(root / 'platforms/desktop-win/desktop/src-tauri/Cargo.toml'), '--offline', *sys.argv[2:]]
raise SystemExit(subprocess.run(command, cwd=root, env=env).returncode)
