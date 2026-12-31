"""Run python desktop_smoke.py on a desktop or under xvfb-run."""
import json
import time
from pathlib import Path
from tempfile import TemporaryDirectory

from PySide6.QtCore import Qt, QPoint, QStandardPaths
from PySide6.QtTest import QTest
from PySide6.QtWidgets import QApplication
from PySide6.QtWebEngineCore import QWebEnginePage, QWebEngineProfile

from app import ViewerWindow, VIEWER

DATA = VIEWER.parent / "testdata"


class TestPage(QWebEnginePage):
    files = []

    def chooseFiles(self, mode, old_files, accepted):
        files, self.files = self.files, []
        return [str(DATA / f) for f in files]

    def javaScriptConsoleMessage(self, level, message, line, source):
        print(line, message[:200], flush=True)


class TestWindow(ViewerWindow):
    def destination(self, name):
        return str(out / name)


def wait_for(condition, label):
    start = time.monotonic()
    while time.monotonic() - start < 15:
        if condition():
            return
        QTest.qWait(40)
    raise AssertionError(label)


def js(code):
    results = []
    win.web.page().runJavaScript(code, results.append)
    wait_for(lambda: results, code)
    return results[0]


def expect(code):
    wait_for(lambda: js("Boolean(" + code + ")"), code)


def click(selector):
    expr = "document.querySelector(" + json.dumps(selector) + ")"
    expect(expr + "?.offsetWidth")
    pos = js("JSON.stringify((r=>[r.x+r.width/2,r.y+r.height/2])(" + expr + ".getBoundingClientRect()))")
    pt = QPoint(*map(int, json.loads(pos)))
    QTest.mouseClick(win.web.focusProxy(), Qt.MouseButton.LeftButton, pos=pt)
    QTest.qWait(100)


def run():
    expect("document.querySelector('#bOpen') && document.readyState==='complete'")
    click('#bDbc')
    win.web.page().files = ['graph/many.dbc', 'ethernet/eth.arxml']
    click('#dbAdd')
    expect("Number(document.querySelector('#nDb').textContent)>=2")
    click('#dbClose')
    win.web.page().files = ['graph/many.asc']
    click('#bOpen')
    expect("document.querySelector('#info').innerText.includes('many.asc')")
    click('nav [data-t=graph]')
    js("document.querySelector('#gFind').value='VehSpeed';document.querySelector('#gFind').dispatchEvent(new Event('input'))")
    click('#gHits .gh')
    expect("document.querySelector('#gList').innerText.includes('VehSpeed')")
    js("document.querySelector('#gFind').blur()")
    win.grab().save(str(out / "desktop.png"))
    click('nav [data-t=trace]')
    expect("document.querySelector('#trace .vrw')")
    click('#bExp')
    click('#menu [data-x=csv]')
    wait_for(lambda: list(out.glob('*.csv')), "CSV download")
    csv = next(out.glob('*.csv')).read_text(encoding="utf-8-sig")
    assert len(csv.splitlines()) == 4801, len(csv.splitlines())
    win.web.page().files = ['ethernet/eth.blf']
    click('#bOpen')
    expect("document.querySelector('#info').innerText.includes('eth.blf')")
    click('nav [data-t=eth]')
    click('#eMode [data-m=s]')
    expect("document.querySelector('#xS').innerText.includes('VehicleSpeed')")
    print("PASS: DBC, ARXML, ASC, graph, 4800 CSV rows, BLF and SOME/IP", flush=True)


if __name__ == "__main__":
    with TemporaryDirectory() as tmp:
        out = Path(tmp)
        app = QApplication([])
        QStandardPaths.setTestModeEnabled(True)
        app.setOrganizationName("tanauu")
        app.setApplicationName("ViewerTest")
        profile = QWebEngineProfile(app)
        win = TestWindow(profile, TestPage)
        win.show()
        try:
            run()
            Path("desktop-test.png").write_bytes((out / "desktop.png").read_bytes())
        finally:
            win.close()
            win.deleteLater()
            QTest.qWait(150)
