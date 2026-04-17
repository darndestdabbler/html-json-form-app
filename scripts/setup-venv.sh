#!/usr/bin/env bash
# Create .venv in the repo root and install AI router dependencies.
#
# Usage (from repo root):
#   bash scripts/setup-venv.sh
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "${REPO_ROOT}"

if [ ! -d ".venv" ]; then
    echo "Creating virtual environment at ${REPO_ROOT}/.venv"
    python -m venv .venv
else
    echo "Reusing existing virtual environment at ${REPO_ROOT}/.venv"
fi

if [ -x ".venv/Scripts/python.exe" ]; then
    PY=".venv/Scripts/python.exe"
elif [ -x ".venv/bin/python" ]; then
    PY=".venv/bin/python"
else
    echo "Could not locate python inside .venv" >&2
    exit 1
fi

"${PY}" -m pip install --upgrade pip
"${PY}" -m pip install -r ai-router/requirements.txt

echo
echo "Virtual environment ready."
echo "Activate with:"
echo "  Windows (bash):   source .venv/Scripts/activate"
echo "  Unix/macOS:       source .venv/bin/activate"
