"""Create a local macOS Finder launcher without changing the viewer source."""
import plistlib
import shutil
import sys
from pathlib import Path

source = Path(__file__).resolve().parent
target = Path(sys.argv[1]).resolve() if len(sys.argv)>1 else source / "CarCOMViewer.app"
if sys.platform != 'darwin' or target.suffix != '.app' or target.exists():
    raise SystemExit('Choose a new .app path on macOS')
files = ['app.py','Car_COM_Viewer_v2.3.html','requirements.txt','CarCOMViewer.icns','CarCOMViewer.png']
if not all((source / name).is_file() for name in files):
    raise SystemExit('Run from the extracted python-desktop project')
contents = target / 'Contents'
resources = contents / 'Resources'
resources.mkdir(parents=True)
for name in files + ['LICENSE']:
    shutil.copy2(source / name, resources / name)
with (contents/'Info.plist').open('wb') as f:
    plistlib.dump(dict(CFBundleExecutable='CarCOMViewer', CFBundleName='Car COM Viewer',
        CFBundleDisplayName='Car COM Viewer', CFBundleIdentifier='io.github.tanauu.carcomviewer',
        CFBundlePackageType='APPL', CFBundleVersion='2', CFBundleIconFile='CarCOMViewer.icns', CFBundleShortVersionString='2.3',
        NSHighResolutionCapable=True),f)
exe = contents/'MacOS'/'CarCOMViewer'
exe.parent.mkdir()
exe.write_text('''#!/bin/zsh
cd "${0:A:h}/../Resources" || exit 1
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin"
export PYTHONDONTWRITEBYTECODE=1
if ! command -v uv >/dev/null; then
  /usr/bin/osascript -e 'display alert "Car COM Viewer" message "uv が見つかりません。uv をインストールしてください。"'
  exit 1
fi
if [[ "$1" == "--check-paths" ]]; then
  [[ -f app.py && -f requirements.txt && -f Car_COM_Viewer_v2.3.html ]]
  exit $?
fi
# Keep a launch log: Finder shows nothing when start-up fails.
LOG_DIR="$HOME/Library/Logs/Car COM Viewer"
mkdir -p "$LOG_DIR" && exec >>"$LOG_DIR/launcher.log" 2>&1
echo "== $(date '+%Y-%m-%d %H:%M:%S') ${0:A}"
echo "uv: $(command -v uv) $(uv --version 2>&1)"
uv run --no-project --python 3.12 --with-requirements requirements.txt app.py || {
  /usr/bin/osascript -e 'display alert "Car COM Viewer" message "起動できませんでした。Python 3.12 と uv の環境を確認してください。記録: ~/Library/Logs/Car COM Viewer/launcher.log"'
  exit 1
}
''')
exe.chmod(0o755)
print(target)
