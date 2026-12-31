"""Desktop rename check: data saved by "Car COM Viewer" must still be there in VehBusLens.

Run from the repository root (needs PySide6, and a display or xvfb-run):
    python tests/desktop_migration.py [OLD_VIEWER.html]

1. Under the old application name and profile it opens the old viewer HTML, saves the
   language (localStorage) and a record in IndexedDB, and writes QSettings.
2. app.migrate() copies them to the new name; the new viewer HTML (another file name)
   must show the saved language and read the record.
3. A second run does nothing, existing new settings are never overwritten, the old data
   is left as it was, and a failed copy falls back to the old folder.
Everything runs in Qt's test mode (an isolated folder), never on the real user data.
"""
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from PySide6.QtCore import QEventLoop, QSettings, QStandardPaths, QTimer, QUrl  # noqa: E402
from PySide6.QtWidgets import QApplication  # noqa: E402
from PySide6.QtWebEngineCore import QWebEnginePage, QWebEngineProfile  # noqa: E402

import app as host  # noqa: E402

ORG = "tanauu-migration-test"
results = []


def check(name, ok, detail=""):
    results.append(ok)
    print(("PASS " if ok else "FAIL ") + name + (f": {detail}" if detail else ""), flush=True)


def wait(ms):
    loop = QEventLoop()
    QTimer.singleShot(ms, loop.quit)
    loop.exec()


def run_js(page, code, timeout=8000):
    out, loop = {}, QEventLoop()

    def done(value):
        out["v"] = value
        loop.quit()
    page.runJavaScript(code, 0, done)
    QTimer.singleShot(timeout, loop.quit)
    loop.exec()
    return out.get("v")


def open_page(profile, html_file):
    page = QWebEnginePage(profile)
    loop = QEventLoop()
    page.loadFinished.connect(lambda ok: loop.quit())
    page.setUrl(QUrl.fromLocalFile(str(html_file)))
    QTimer.singleShot(20000, loop.quit)
    loop.exec()
    wait(500)
    return page


def poll(page, code, want, tries=40):
    value = None
    for _ in range(tries):
        value = run_js(page, code)
        if value == want:
            break
        wait(150)
    return value


IDB_PUT = """window.__r = null; new Promise(ok => { const r = indexedDB.open('ccv-migration-test', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('s');
  r.onsuccess = () => { const t = r.result.transaction('s', 'readwrite'); t.objectStore('s').put('kept', 'k');
    t.oncomplete = () => { r.result.close(); ok('stored'); }; }; }).then(v => window.__r = v)"""
IDB_GET = """window.__r = null; new Promise(ok => { const r = indexedDB.open('ccv-migration-test', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('s');
  r.onsuccess = () => { const q = r.result.transaction('s').objectStore('s').get('k');
    q.onsuccess = () => { r.result.close(); ok(q.result || 'missing'); }; }; }).then(v => window.__r = v)"""


def idb(page, code):
    run_js(page, code)
    for _ in range(40):
        value = run_js(page, "window.__r")
        if value:
            return value
        wait(100)
    return None


def main():
    old_html = Path(sys.argv[1]) if len(sys.argv) > 1 else None
    QStandardPaths.setTestModeEnabled(True)
    app = QApplication([])
    app.setOrganizationName(ORG)
    tmp = Path(QStandardPaths.writableLocation(QStandardPaths.StandardLocation.TempLocation)) / "vbl-migration"
    shutil.rmtree(tmp, ignore_errors=True)
    tmp.mkdir(parents=True)
    for name in (host.OLD_APP_NAME, host.APP_NAME):  # start clean
        shutil.rmtree(host.app_data(app, name), ignore_errors=True)
        app.setApplicationName(name)
        QSettings().clear()
        QSettings().sync()
    # The old viewer under another file name (the origin of local files stays file://).
    old_copy = tmp / "Car_COM_Viewer_v2.4.html"
    shutil.copy(old_html or host.VIEWER, old_copy)

    # 1) the old application saves its data
    app.setApplicationName(host.OLD_APP_NAME)
    QSettings().setValue("lastExport", str(tmp))
    QSettings().setValue("geometry", b"old-geometry")
    QSettings().sync()
    old_profile = QWebEngineProfile(host.OLD_PROFILE, app)
    page = open_page(old_profile, old_copy)
    run_js(page, "localStorage.setItem('canla-lang','en'); localStorage.getItem('canla-lang')")
    check("old viewer stored IndexedDB", idb(page, IDB_PUT) == "stored")
    page.deleteLater()
    wait(300)
    del page
    old_profile.deleteLater()
    wait(1500)  # let Chromium write its storage to disk
    old_dir = host.app_data(app, host.OLD_APP_NAME) / "QtWebEngine" / host.OLD_PROFILE
    check("old browser storage exists", old_dir.is_dir(), str(old_dir))
    before = sorted(p.relative_to(old_dir).as_posix() for p in old_dir.rglob("*"))

    # 2) the renamed application migrates and finds everything
    app.setApplicationName(host.APP_NAME)
    storage, report = host.migrate(app)
    check("migration report", "2 settings" in report and "browser storage" in report and storage is None, report)
    s = QSettings()
    s.setFallbacksEnabled(False)
    check("only the application's own settings copied", sorted(k for k in s.allKeys() if not k.startswith("migration/")) == ["geometry", "lastExport"],
          ", ".join(sorted(s.allKeys()))[:200])
    check("settings copied", s.value("lastExport") == str(tmp) and bytes(s.value("geometry")) == b"old-geometry")
    profile = QWebEngineProfile(host.PROFILE, app)
    check("new profile uses the copied folder",
          Path(profile.persistentStoragePath()) == host.app_data(app, host.APP_NAME) / "QtWebEngine" / host.PROFILE,
          profile.persistentStoragePath())
    page = open_page(profile, host.VIEWER)
    check("language kept (localStorage)", poll(page, "localStorage.getItem('canla-lang')", "en") == "en")
    check("English screen after the move", poll(page, "document.querySelector('#bOpen').textContent.includes('Open log')", True) is True)
    check("IndexedDB record kept", idb(page, IDB_GET) == "kept")
    check("window title", run_js(page, "document.title") == "VehBusLens v2.4", run_js(page, "document.title"))
    page.deleteLater()
    wait(300)
    del page
    profile.deleteLater()
    wait(800)

    # 3) no second migration, no overwriting, old data untouched, fallback on failure
    QSettings().setValue("lastExport", "new-folder")
    _, report = host.migrate(app)
    check("second start does not migrate again", report == "already migrated", report)
    check("new settings not overwritten", QSettings().value("lastExport") == "new-folder")
    after = sorted(p.relative_to(old_dir).as_posix() for p in old_dir.rglob("*"))
    check("old data left in place", QSettings(ORG, host.OLD_APP_NAME).value("lastExport") == str(tmp)
          and set(before) <= set(after))

    app.setApplicationName("VehBusLens failure test")
    QSettings().clear()
    real = shutil.copytree

    def broken(*args, **kwargs):
        raise OSError("disk full (test)")
    shutil.copytree = broken
    try:
        storage, report = host.migrate(app)
    finally:
        shutil.copytree = real
    dst = host.app_data(app, app.applicationName()) / "QtWebEngine" / host.PROFILE
    check("failed copy keeps using the old folder", storage == str(old_dir) and not dst.exists()
          and not dst.with_name(dst.name + ".migrating").exists(), report)
    _, again = host.migrate(app)
    check("fallback is remembered", again == "already migrated" and QSettings().value("migration/storage") == str(old_dir))

    print(f"{sum(results)} / {len(results)} checks passed", flush=True)
    return 0 if all(results) else 1


if __name__ == "__main__":
    sys.exit(main())
