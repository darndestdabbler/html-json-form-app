# Create .venv in the repo root and install AI router dependencies.
#
# Usage (from repo root):
#   powershell -ExecutionPolicy Bypass -File scripts\setup-venv.ps1
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Set-Location $repoRoot

$venvPath = Join-Path $repoRoot '.venv'
if (-not (Test-Path $venvPath)) {
    Write-Host "Creating virtual environment at $venvPath"
    python -m venv .venv
} else {
    Write-Host "Reusing existing virtual environment at $venvPath"
}

$py = Join-Path $venvPath 'Scripts\python.exe'
if (-not (Test-Path $py)) {
    $py = Join-Path $venvPath 'bin/python'
}
if (-not (Test-Path $py)) {
    throw "Could not locate python inside .venv"
}

& $py -m pip install --upgrade pip
& $py -m pip install -r (Join-Path $repoRoot 'ai-router\requirements.txt')

Write-Host ''
Write-Host 'Virtual environment ready.'
Write-Host 'Activate with:'
Write-Host '  .venv\Scripts\Activate.ps1'
