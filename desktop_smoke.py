"""Run python desktop_smoke.py on a desktop or under xvfb-run."""
import json
import time
from pathlib import Path
from tempfile import TemporaryDirectory

from PySide6.QtCore import Qt, QPoint, QStandardPaths
from PySide6.QtTest import QTest
from PySide6.QtWidgets import QApplication
from PySide6.QtWebEngineCore import QWebEnginePage, QWebEngineProfile

from app import ViewerPage, ViewerWindow, VIEWER, TITLE, WINDOWS_APP_ID, windows_app_id

DATA = VIEWER.parent / "testdata"


class TestPage(ViewerPage):
    files = []

    def chooseFiles(self, mode, old_files, accepted):
        files, self.files = self.files, []
        return [str(DATA / f) for f in files]

    def javaScriptConsoleMessage(self, level, message, line, source):
        print(line, message[:200], flush=True)
        super().javaScriptConsoleMessage(level, message, line, source)


class TestWindow(ViewerWindow):
    opened = []

    def destination(self, name):
        return str(out / name)

    def bridge(self, message):
        self.opened.append(message)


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
    js(expr + ".scrollIntoView({block:'nearest'})")
    pos = js("JSON.stringify((r=>[r.x+r.width/2,r.y+r.height/2])(" + expr + ".getBoundingClientRect()))")
    pt = QPoint(*map(int, json.loads(pos)))
    QTest.mouseClick(win.web.focusProxy(), Qt.MouseButton.LeftButton, pos=pt)
    QTest.qWait(100)


def run():
    expect("document.querySelector('#bOpen') && document.readyState==='complete'")
    assert win.windowTitle() == TITLE, win.windowTitle()
    click('#bDbc')
    win.web.page().files = ['graph/many.dbc', 'ethernet/eth.arxml']
    click('#dbAdd')
    expect("Number(document.querySelector('#nDb').textContent)>=2")
    click('#dbClose')
    win.web.page().files = ['graph/many.asc']
    click('#bOpen')
    expect("document.querySelector('#info').innerText.includes('many.asc')")
    wait_for(lambda: win.windowTitle() == f"{TITLE} — many.asc", "window title with the log")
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
    # Log trimming: the visible range of many.asc as a real BLF file, then "Open the folder"
    click('nav [data-t=graph]')
    click('#gTrim')
    click('#trFmt [data-f=blf]')
    click('#trGo')
    wait_for(lambda: list(out.glob('*.blf')), "BLF download")
    blf = next(out.glob('*.blf')).read_bytes()
    assert blf[:4] == b'LOGG' and int.from_bytes(blf[32:36], 'little') == 4800, (blf[:4], blf[32:36])
    click('#trDir')
    wait_for(lambda: win.opened == ['open-folder'], "open-folder request")
    click('#trCont')
    win.web.page().files = ['ethernet/eth.blf']
    click('#bOpen')
    expect("document.querySelector('#info').innerText.includes('eth.blf')")
    click('nav [data-t=eth]')
    click('#eMode [data-m=s]')
    expect("document.querySelector('#xS').innerText.includes('VehicleSpeed')")
    # v2.5: MDF 4 (INCA .mf4) and MDF 3 (.dat): signal list, graph, CSV in the long layout
    for name in ('mdf/drive_sample.mf4', 'mdf/drive_sample.dat'):
        win.web.page().files = [name]
        click('#bOpen')
        expect("document.querySelector('#info').innerText.includes('" + Path(name).name + "')")
        expect("document.querySelector('.tab.on').id==='t-graph' && document.querySelectorAll('#mdList .mdr').length===12")
    worker = js("ccvState().MD.C.worker")
    click('#mdAll')
    click('#mdAdd')
    expect("ccvState().G.ser.length===12")
    for old in out.glob('*.csv'):
        old.unlink()
    click('#bExp')
    click('#menu [data-x=gcsv]')
    js("document.querySelector('#mka input[name=mdr][value=full]').click()")
    click('#mka .dbbox button')
    wait_for(lambda: list(out.glob('*.csv')), "MDF CSV download")
    rows = next(out.glob('*.csv')).read_text(encoding="utf-8-sig").splitlines()
    assert rows[0] == "Time[s],Signal,Value,Unit,ECU" and len(rows) == 18821, (rows[0], len(rows))
    print("PASS: window title, DBC, ARXML, ASC, graph, 4800 CSV rows, trimmed BLF, open folder, BLF and SOME/IP, "
          f"MDF4 and MDF3 (worker={worker}), MDF CSV {len(rows) - 1} rows", flush=True)


if __name__ == "__main__":
    with TemporaryDirectory() as tmp:
        out = Path(tmp)
        app_id = windows_app_id()
        if app_id is not None:
            assert app_id == WINDOWS_APP_ID, app_id
            print(f"PASS: Windows AppUserModelID {app_id}", flush=True)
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
