"""Start the LifeOS API without activating the virtualenv.

Uses backend/.venv automatically. From the project folder:

    npm run backend

Or double-click start-backend.bat
"""
from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
VENV_PYTHON = ROOT / ".venv" / ("Scripts/python.exe" if os.name == "nt" else "bin/python")


def _running_in_project_venv() -> bool:
    try:
        return Path(sys.prefix).resolve() == (ROOT / ".venv").resolve()
    except OSError:
        return False


def main() -> None:
    if VENV_PYTHON.exists() and not _running_in_project_venv():
        raise SystemExit(
            subprocess.call([str(VENV_PYTHON), str(Path(__file__).resolve()), *sys.argv[1:]])
        )
    if not VENV_PYTHON.exists():
        raise SystemExit(
            "Backend virtualenv is missing.\n"
            "From the backend folder, run:\n"
            "  python -m venv .venv\n"
            "  .venv\\Scripts\\python.exe -m pip install -r requirements.txt"
        )

    os.chdir(ROOT)
    sys.path.insert(0, str(ROOT))

    import uvicorn

    reload = "--no-reload" not in sys.argv
    uvicorn.run("app.main:app", host="127.0.0.1", port=8000, reload=reload)


if __name__ == "__main__":
    main()
