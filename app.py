"""Desktop host for the single-file Car COM Viewer. Run with python app.py."""
import sys
from pathlib import Path

from PySide6.QtCore import QEvent, QSettings, QUrl
from PySide6.QtGui import QAction, QDesktopServices, QIcon, QKeySequence
from PySide6.QtWidgets import QApplication, QFileDialog, QMainWindow, QMessageBox
from PySide6.QtWebEngineCore import (
    QWebEngineDownloadRequest, QWebEnginePage, QWebEngineProfile, QWebEngineSettings,
)
from PySide6.QtWebEngineWidgets import QWebEngineView

VIEWER = Path(__file__).resolve().with_name("Car_COM_Viewer_v2.4.html")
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
        self.setWindowTitle("Car COM Viewer  ·  Desktop")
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
        self.statusBar().showMessage("Car COM Viewer   •   Trace  1   /   Graph  5   /   Ethernet  7"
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


def main():
    if sys.platform == "win32":
        import ctypes
        ctypes.windll.shell32.SetCurrentProcessExplicitAppUserModelID("tanauu.CarCOMViewer")
    app = QApplication(sys.argv)
    app.setWindowIcon(QIcon(str(VIEWER.with_name("CarCOMViewer.png"))))
    app.setOrganizationName("tanauu")
    app.setApplicationName("Car COM Viewer")
    if not VIEWER.is_file():
        QMessageBox.critical(None, "Car COM Viewer", f"Missing file / ファイルがありません\n{VIEWER}")
        return 1
    profile = QWebEngineProfile("car-com-viewer", app)
    window = ViewerWindow(profile)
    window.show()
    result = app.exec()
    # Destroy the page before releasing its storage profile.
    window.web.page().deleteLater()
    app.sendPostedEvents(None, QEvent.Type.DeferredDelete)
    return result


if __name__ == "__main__":
    sys.exit(main())
