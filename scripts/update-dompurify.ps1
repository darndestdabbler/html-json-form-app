#requires -Version 5.1
<#
.SYNOPSIS
    Refresh the inlined DOMPurify library in renderer/index.html.

.DESCRIPTION
    Downloads a pinned release of DOMPurify (purify.min.js) from the
    official GitHub release, verifies its SHA-256 against the expected
    digest below, and re-inlines it into renderer/index.html between
    the sentinels:

        <!-- BEGIN DOMPurify -->
        <!-- END DOMPurify -->

    Initial inlining happens in session set 6 (sanitized-html). Until
    that set lands, this script is scaffolding: it can download and
    verify, but the inlining target file does not yet contain the
    sentinels. Running with -DryRun (default) exits after verification
    so it can be smoke-tested today.

    Quarterly refresh (or on any DOMPurify security advisory): bump
    the pinned version + SHA below, then re-run this script without
    -DryRun.

.PARAMETER DryRun
    If true (default), download and verify only; do not modify
    renderer/index.html. Set to $false once session set 6 has added
    the sentinel comments.

.EXAMPLE
    pwsh scripts/update-dompurify.ps1

.EXAMPLE
    pwsh scripts/update-dompurify.ps1 -DryRun:$false
#>
[CmdletBinding()]
param(
    [bool]$DryRun = $true
)

$ErrorActionPreference = 'Stop'

# ----------------------------------------------------------------------
# Pinned release. Bump both when refreshing.
# SHA must be set before the first non-dry-run execution; the value
# below is intentionally a placeholder so an accidental run fails loud.
# Session set 6 will pin both values when it first inlines DOMPurify.
# ----------------------------------------------------------------------
$DomPurifyVersion = '3.4.5'
$ExpectedSha256   = '10d5177ae761d2095c7f5225e46803471a46e52a51b238299722791490911eb4'
$DownloadUrl      = "https://github.com/cure53/DOMPurify/releases/download/$DomPurifyVersion/purify.min.js"
$RendererPath     = (Join-Path $PSScriptRoot '..' 'renderer' 'index.html')

$beginSentinel = '<!-- BEGIN DOMPurify -->'
$endSentinel   = '<!-- END DOMPurify -->'

if ($args -contains '--help' -or $args -contains '-h') {
    Get-Help $PSCommandPath -Detailed
    exit 0
}

Write-Host "DOMPurify update — pinned version: $DomPurifyVersion"
Write-Host "Source: $DownloadUrl"

$tempFile = New-TemporaryFile
try {
    Write-Host 'Downloading...'
    Invoke-WebRequest -Uri $DownloadUrl -OutFile $tempFile -UseBasicParsing

    Write-Host 'Verifying SHA-256...'
    $actualSha = (Get-FileHash -Path $tempFile -Algorithm SHA256).Hash.ToLowerInvariant()
    Write-Host "Downloaded SHA-256: $actualSha"

    if ($ExpectedSha256 -eq 'PENDING-SET-6-PIN-BEFORE-FIRST-RUN') {
        Write-Warning ('Expected SHA-256 is the placeholder; pin it before non-dry-run use. ' +
            'Record the value above into $ExpectedSha256 at the top of this script.')
        if (-not $DryRun) {
            throw 'Refusing to inline without a pinned SHA. Aborting.'
        }
    }
    elseif ($actualSha -ne $ExpectedSha256.ToLowerInvariant()) {
        throw "SHA-256 mismatch. Expected $ExpectedSha256, got $actualSha. Aborting."
    }
    else {
        Write-Host 'SHA-256 matches the pinned digest.'
    }

    if ($DryRun) {
        Write-Host '-DryRun was true; not modifying renderer/index.html.'
        exit 0
    }

    if (-not (Test-Path $RendererPath)) {
        throw "Renderer not found at $RendererPath."
    }
    $renderer = Get-Content -Path $RendererPath -Raw
    if (-not ($renderer.Contains($beginSentinel) -and $renderer.Contains($endSentinel))) {
        throw ("Renderer is missing the DOMPurify sentinel comments. " +
            'Session set 6 has not landed yet; add the sentinels first.')
    }

    $payload = Get-Content -Path $tempFile -Raw
    $beginIdx = $renderer.IndexOf($beginSentinel) + $beginSentinel.Length
    $endIdx   = $renderer.IndexOf($endSentinel)
    $newContent = $renderer.Substring(0, $beginIdx) + "`n<script>`n$payload`n</script>`n" + $renderer.Substring($endIdx)
    Set-Content -Path $RendererPath -Value $newContent -Encoding utf8
    Write-Host "Inlined DOMPurify $DomPurifyVersion into $RendererPath."
}
finally {
    if (Test-Path $tempFile) { Remove-Item $tempFile -Force }
}
