"""Entry point for the Windows GUI bundle."""
import runpy
import sys
import traceback
from contextlib import redirect_stdout, redirect_stderr

from app import main

if __name__ == "__main__":
    if sys.argv[1:] == ["--smoke-test"]:
        with open("desktop-test.log", "x", encoding="utf-8") as log:
            with redirect_stdout(log), redirect_stderr(log):
                try:
                    runpy.run_module("desktop_smoke", run_name="__main__")
                except Exception:
                    traceback.print_exc()
                    sys.exit(1)
    else:
        sys.exit(main())
