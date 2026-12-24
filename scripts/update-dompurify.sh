#!/usr/bin/env bash
# Refresh the inlined DOMPurify library in renderer/index.html.
#
# Downloads a pinned release of DOMPurify (purify.min.js) from the
# official GitHub release, verifies its SHA-256 against the expected
# digest below, and re-inlines it into renderer/index.html between
# the sentinels:
#
#     <!-- BEGIN DOMPurify -->
#     <!-- END DOMPurify -->
#
# Initial inlining happens in session set 6 (sanitized-html). Until
# that set lands, this script is scaffolding: it can download and
# verify, but the inlining target file does not yet contain the
# sentinels. Running with --dry-run (default) exits after verification
# so it can be smoke-tested today.
#
# Quarterly refresh (or on any DOMPurify security advisory): bump the
# pinned version + SHA below, then re-run without --dry-run.
#
# Usage:
#   scripts/update-dompurify.sh                  # dry run (verify only)
#   scripts/update-dompurify.sh --apply          # download, verify, inline
#   scripts/update-dompurify.sh --help

set -euo pipefail

# ---------------------------------------------------------------------
# Pinned release. Bump both when refreshing.
# SHA must be set before the first --apply execution; the value below
# is intentionally a placeholder so an accidental run fails loud.
# Session set 6 will pin both values when it first inlines DOMPurify.
# ---------------------------------------------------------------------
DOMPURIFY_VERSION='3.4.5'
EXPECTED_SHA256='10d5177ae761d2095c7f5225e46803471a46e52a51b238299722791490911eb4'
DOWNLOAD_URL="https://github.com/cure53/DOMPurify/releases/download/${DOMPURIFY_VERSION}/purify.min.js"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RENDERER_PATH="${SCRIPT_DIR}/../renderer/index.html"

BEGIN_SENTINEL='<!-- BEGIN DOMPurify -->'
END_SENTINEL='<!-- END DOMPurify -->'

DRY_RUN=true

usage() {
  sed -n '2,/^$/p' "$0" | sed 's/^# \{0,1\}//'
  exit 0
}

for arg in "$@"; do
  case "$arg" in
    --help|-h) usage ;;
    --apply)   DRY_RUN=false ;;
    --dry-run) DRY_RUN=true ;;
    *)
      echo "Unknown argument: $arg" >&2
      exit 2
      ;;
  esac
done

echo "DOMPurify update — pinned version: ${DOMPURIFY_VERSION}"
echo "Source: ${DOWNLOAD_URL}"

tmp_file="$(mktemp)"
trap 'rm -f "$tmp_file"' EXIT

echo 'Downloading...'
if command -v curl >/dev/null 2>&1; then
  curl -sSLf "${DOWNLOAD_URL}" -o "${tmp_file}"
elif command -v wget >/dev/null 2>&1; then
  wget -q "${DOWNLOAD_URL}" -O "${tmp_file}"
else
  echo 'Neither curl nor wget is available.' >&2
  exit 1
fi

echo 'Verifying SHA-256...'
if command -v sha256sum >/dev/null 2>&1; then
  actual_sha="$(sha256sum "${tmp_file}" | awk '{print $1}')"
elif command -v shasum >/dev/null 2>&1; then
  actual_sha="$(shasum -a 256 "${tmp_file}" | awk '{print $1}')"
else
  echo 'No SHA-256 tool available (need sha256sum or shasum).' >&2
  exit 1
fi
echo "Downloaded SHA-256: ${actual_sha}"

if [ "${EXPECTED_SHA256}" = 'PENDING-SET-6-PIN-BEFORE-FIRST-RUN' ]; then
  echo 'WARNING: expected SHA-256 is the placeholder; pin it before --apply.' >&2
  echo "Record the value above into EXPECTED_SHA256 at the top of this script." >&2
  if [ "${DRY_RUN}" = 'false' ]; then
    echo 'Refusing to inline without a pinned SHA. Aborting.' >&2
    exit 1
  fi
elif [ "${actual_sha}" != "${EXPECTED_SHA256}" ]; then
  echo "SHA-256 mismatch. Expected ${EXPECTED_SHA256}, got ${actual_sha}. Aborting." >&2
  exit 1
else
  echo 'SHA-256 matches the pinned digest.'
fi

if [ "${DRY_RUN}" = 'true' ]; then
  echo '--dry-run was set (default); not modifying renderer/index.html.'
  exit 0
fi

if [ ! -f "${RENDERER_PATH}" ]; then
  echo "Renderer not found at ${RENDERER_PATH}." >&2
  exit 1
fi

if ! grep -qF "${BEGIN_SENTINEL}" "${RENDERER_PATH}" || \
   ! grep -qF "${END_SENTINEL}" "${RENDERER_PATH}"; then
  echo 'Renderer is missing the DOMPurify sentinel comments.' >&2
  echo 'Session set 6 has not landed yet; add the sentinels first.' >&2
  exit 1
fi

# Replace content strictly between the sentinels.
awk -v begin="${BEGIN_SENTINEL}" -v end="${END_SENTINEL}" -v payload_file="${tmp_file}" '
  BEGIN { inside = 0 }
  $0 ~ begin {
    print
    print "<script>"
    while ((getline line < payload_file) > 0) print line
    close(payload_file)
    print "</script>"
    inside = 1
    next
  }
  $0 ~ end {
    print
    inside = 0
    next
  }
  inside == 0 { print }
' "${RENDERER_PATH}" > "${RENDERER_PATH}.tmp"
mv "${RENDERER_PATH}.tmp" "${RENDERER_PATH}"

echo "Inlined DOMPurify ${DOMPURIFY_VERSION} into ${RENDERER_PATH}."
