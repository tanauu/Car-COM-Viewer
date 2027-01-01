"""Desktop host for the single-file VehBusLens viewer. Run with python app.py."""
import shutil
import sys
from pathlib import Path

from PySide6.QtCore import QEvent, QSettings, QStandardPaths, QUrl
from PySide6.QtGui import QAction, QDesktopServices, QIcon, QKeySequence
from PySide6.QtWidgets import QApplication, QFileDialog, QMainWindow, QMessageBox
from PySide6.QtWebEngineCore import (
    QWebEngineDownloadRequest, QWebEnginePage, QWebEngineProfile, QWebEngineSettings,
)
from PySide6.QtWebEngineWidgets import QWebEngineView

APP_NAME = "VehBusLens"
TITLE = "VehBusLens v2.5"
VIEWER = Path(__file__).resolve().with_name("VehBusLens_v2.5.html")
ICON = VIEWER.with_name("VehBusLens.png")
PROFILE = "vehbuslens"
WINDOWS_APP_ID = "tanauu.VehBusLens"
# Before v2.4 the product was called Car COM Viewer. Its settings and browser storage
# (databases, workspace, language) are copied once from these places; see migrate().
OLD_APP_NAME, OLD_PROFILE = "Car COM Viewer", "car-com-viewer"
TABS = ("trace", "ext", "stats", "anom", "graph", "diag", "eth")
SUFFIXES = {".csv", ".png", ".asc", ".blf", ".json", ".zip"}


class ViewerPage(QWebEnginePage):
    """Passes the viewer's requests to the window (console messages starting with ccv:)."""
    bridge = None

    def javaScriptConsoleMessage(self, level, message, line, source):
        if message.startswith("ccv:") and self.bridge:
            self.bridge(message[4:])


class ViewerWindow(QMainWindow):
    def __init__(self, profile, page_class=ViewerPage):
        super().__init__()
        self.setWindowTitle(TITLE)
        self.resize(1440, 900)
        self.prefs = QSettings()
        if self.prefs.contains("geometry"):
            self.restoreGeometry(self.prefs.value("geometry"))
        self.web = QWebEngineView(self)
        self.setCentralWidget(self.web)
        page = page_class(profile, self.web)
        page.bridge = self.bridge
        self.web.setPage(page)
        attr = QWebEngineSettings.WebAttribute
        for setting in (attr.LocalContentCanAccessRemoteUrls,
                        attr.LocalContentCanAccessFileUrls,
                        attr.JavascriptCanOpenWindows):
            page.settings().setAttribute(setting, False)
        profile.downloadRequested.connect(self.download)
        self._shortcuts()
        page.loadFinished.connect(self.loaded)
        # The page sets "VehBusLens v2.5" or "VehBusLens v2.5 — drive.asc" (same as the browser).
        page.titleChanged.connect(lambda title: self.setWindowTitle(title or TITLE))
        # Keep the original HTML on disk untouched. No font or CDN requests.
        html = "\n".join(line for line in VIEWER.read_text(encoding="utf-8").splitlines()
                         if not (line.startswith("<link ") and "fonts.google" in line))
        # Tell the page it runs in the desktop app (shows "Open the folder" after a log trim).
        html = html.replace("<head>", "<head><script>window.CCV_DESKTOP=1</script>", 1)
        page.setHtml(html, QUrl.fromLocalFile(str(VIEWER)))

    def _shortcuts(self):
        for index, tab in enumerate(TABS, 1):
            action = QAction(tab, self)
            action.setShortcut(QKeySequence(f"Ctrl+{index}"))
            js = f"document.querySelector('nav [data-t={tab}]').click()"
            action.triggered.connect(lambda checked=False, code=js: self.web.page().runJavaScript(code))
            self.addAction(action)
        for key, delta in (("Ctrl++", .1), ("Ctrl+-", -.1), ("Ctrl+0", 0)):
            action = QAction(key, self)
            action.setShortcut(QKeySequence(key))
            action.triggered.connect(lambda checked=False, d=delta: self.zoom(d))
            self.addAction(action)

    def zoom(self, delta):
        scale = self.web.zoomFactor() + delta if delta else 1
        self.web.setZoomFactor(max(.5, min(2, scale)))

    def loaded(self, ok):
        if not ok:
            self.statusBar().showMessage("Viewer could not be opened.")
            return
        self.web.setFocus()
        self.statusBar().showMessage(f"{TITLE}   •   Trace  1   /   Graph  5   /   Ethernet  7"
                                     "     (Command on Mac, Ctrl elsewhere)", 4500)

    def destination(self, name):
        directory = Path(self.prefs.value("lastExport", str(Path.home())))
        return QFileDialog.getSaveFileName(self, "Save export / 保存先", str(directory / name))[0]

    def download(self, request):
        name = Path(request.suggestedFileName()).name
        if Path(name).suffix.lower() not in SUFFIXES:
            request.cancel()
            return
        target = self.destination(name)
        if not target:
            request.cancel()
            return
        path = Path(target)
        request.setDownloadDirectory(str(path.parent))
        request.setDownloadFileName(path.name)
        self.prefs.setValue("lastExport", str(path.parent))

        def finish(state):
            states = QWebEngineDownloadRequest.DownloadState
            if state == states.DownloadCompleted:
                self.statusBar().showMessage(f"Saved / 保存完了  {path}", 6000)
            elif state == states.DownloadInterrupted:
                self.statusBar().showMessage(request.interruptReasonString())

        request.stateChanged.connect(finish)
        request.accept()

    def bridge(self, message):
        if message == "open-folder":
            folder = Path(self.prefs.value("lastExport", str(Path.home())))
            if folder.is_dir():
                QDesktopServices.openUrl(QUrl.fromLocalFile(str(folder)))

    def closeEvent(self, event):
        self.prefs.setValue("geometry", self.saveGeometry())
        super().closeEvent(event)


def app_data(app, name):
    """Qt's application data folder for the application name (browser storage lives below it)."""
    keep = app.applicationName()
    app.setApplicationName(name)
    try:
        return Path(QStandardPaths.writableLocation(QStandardPaths.StandardLocation.AppDataLocation))
    finally:
        app.setApplicationName(keep)


def migrate(app, old_name=OLD_APP_NAME, old_profile=OLD_PROFILE, new_profile=PROFILE):
    """Copy the settings and browser storage of the old product name once.

    Nothing of the old name is changed or deleted. Settings are copied only when the new
    name has none yet, browser storage only when its new folder does not exist. If copying
    fails, the old folder is used where it is. Returns (storage path or None, report)."""
    # Only the application's own settings: on macOS the fallbacks would add the
    # system-wide defaults (NSGlobalDomain), which must neither be copied nor count as "set".
    new = QSettings()
    new.setFallbacksEnabled(False)
    if new.value("migration/done"):
        return new.value("migration/storage") or None, "already migrated"
    report = []
    old = QSettings(app.organizationName(), old_name)
    old.setFallbacksEnabled(False)
    keys = [k for k in old.allKeys() if not k.startswith("migration/")]
    if keys and not new.allKeys():
        for key in keys:
            new.setValue(key, old.value(key))
        report.append(f"{len(keys)} settings")
    src = app_data(app, old_name) / "QtWebEngine" / old_profile
    dst = app_data(app, app.applicationName()) / "QtWebEngine" / new_profile
    storage = None
    if src.is_dir() and not dst.exists():
        tmp = dst.with_name(dst.name + ".migrating")
        try:
            shutil.rmtree(tmp, ignore_errors=True)
            shutil.copytree(src, tmp)
            tmp.rename(dst)
            report.append("browser storage")
        except OSError as error:
            shutil.rmtree(tmp, ignore_errors=True)
            storage = str(src)          # keep working with the old data where it is
            report.append(f"browser storage copy failed ({error}); using {src}")
    new.setValue("migration/done", old_name)
    new.setValue("migration/storage", storage or "")
    new.sync()
    return storage, ", ".join(report) or "nothing to migrate"


def mac_app_name(name):
    """Show the product name in the macOS menu bar and Dock (the process itself is Python)."""
    if sys.platform != "darwin":
        return
    try:
        import ctypes
        import ctypes.util
        objc = ctypes.cdll.LoadLibrary(ctypes.util.find_library("objc"))
        ctypes.cdll.LoadLibrary(ctypes.util.find_library("Foundation"))
        objc.objc_getClass.restype = objc.sel_registerName.restype = ctypes.c_void_p
        P = ctypes.c_void_p

        def msg(restype, *argtypes):
            return ctypes.CFUNCTYPE(restype, P, P, *argtypes)(("objc_msgSend", objc))
        sel, cls = objc.sel_registerName, objc.objc_getClass
        nsstring = lambda text: msg(P, ctypes.c_char_p)(cls(b"NSString"), sel(b"stringWithUTF8String:"), text.encode())
        # The process name is what the menu bar shows when the bundle names nothing.
        msg(None, P)(msg(P)(cls(b"NSProcessInfo"), sel(b"processInfo")), sel(b"setProcessName:"), nsstring(name))
        info = msg(P)(msg(P)(cls(b"NSBundle"), sel(b"mainBundle")), sel(b"infoDictionary"))
        # Only a mutable dictionary can take the name (an immutable one would raise).
        mutable = cls(b"NSMutableDictionary")
        if not info or not msg(ctypes.c_bool, P)(info, sel(b"isKindOfClass:"), mutable):
            print(f"menu bar name: {name} (process name; the bundle information is read-only)", flush=True)
            return
        for key in ("CFBundleName", "CFBundleDisplayName"):
            msg(None, P, P)(info, sel(b"setObject:forKey:"), nsstring(name), nsstring(key))
        value = msg(P, P)(info, sel(b"objectForKey:"), nsstring("CFBundleName"))
        shown = msg(ctypes.c_char_p)(value, sel(b"UTF8String")) if value else None
        print(f"menu bar name: {shown.decode() if shown else None}", flush=True)
    except Exception as error:  # the name is cosmetic: never stop the start-up for it
        print(f"menu bar name: not set ({error})", file=sys.stderr, flush=True)


def windows_app_id(app_id=WINDOWS_APP_ID):
    """Group the windows under VehBusLens with its own icon on the Windows taskbar. Returns the ID now set."""
    if sys.platform != "win32":
        return None
    import ctypes
    from ctypes import wintypes
    shell = ctypes.windll.shell32
    shell.SetCurrentProcessExplicitAppUserModelID(app_id)
    value = wintypes.LPWSTR()
    if shell.GetCurrentProcessExplicitAppUserModelID(ctypes.byref(value)) != 0:
        return None
    try:
        return value.value
    finally:
        ctypes.windll.ole32.CoTaskMemFree(value)


def main():
    windows_app_id()
    mac_app_name(APP_NAME)
    app = QApplication(sys.argv)
    app.setWindowIcon(QIcon(str(ICON)))
    app.setOrganizationName("tanauu")
    app.setApplicationName(APP_NAME)
    if not VIEWER.is_file():
        QMessageBox.critical(None, APP_NAME, f"Missing file / ファイルがありません\n{VIEWER}")
        return 1
    storage, report = migrate(app)
    print(f"{TITLE}: settings from {OLD_APP_NAME}: {report}", flush=True)
    profile = QWebEngineProfile(PROFILE, app)
    if storage:
        profile.setPersistentStoragePath(storage)
    window = ViewerWindow(profile)
    window.show()
    result = app.exec()
    # Destroy the page before releasing its storage profile.
    window.web.page().deleteLater()
    app.sendPostedEvents(None, QEvent.Type.DeferredDelete)
    return result


if __name__ == "__main__":
    sys.exit(main())
