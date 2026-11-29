"""Rebuild the isolated registration draft ZIP from pinned Git objects."""

import hashlib
import json
import subprocess
import sys
from pathlib import Path
from zipfile import ZIP_STORED, ZipFile, ZipInfo

SOURCE = "c50b2eafa66a0de36b643efdb0c263828c6d60e1"
SOURCE_FILES = (
    "assets/css/styles-base-20260915.css",
    "assets/css/styles.css",
    "assets/images/bessemer-qr.svg",
    "assets/images/footer-raise-reign-reach.png",
    "assets/images/king-kind-cover.svg",
    "assets/images/lockliel-powered-logo.webp",
    "assets/images/logo-gold.png",
    "assets/images/sowgo-go-qr.svg",
    "assets/js/champion-life-auth.js",
    "assets/js/site.js",
    "bessemer/index.html",
    "huntsville/es/index.html",
    "huntsville/index.html",
)
ROOT = Path(__file__).resolve().parents[3]

INDEX = """<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Registration frontend acceptance</title>
<h1>Registration frontend acceptance</h1>
<p>Inspect the city pages and language links. Registration storage is disabled on this draft.</p>
<ul>
<li><a href="/bessemer/">Bessemer</a></li>
<li><a href="/huntsville/">Huntsville (English)</a></li>
<li><a href="/huntsville/es/" lang="es">Huntsville (Español)</a></li>
</ul>
</html>
"""

HEADERS = """/*
  X-Robots-Tag: noindex, nofollow
  X-Content-Type-Options: nosniff
  Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'
/assets/js/supabase-config.js
  Cache-Control: no-store
"""


def build(output):
    files = {
        name: subprocess.check_output(
            ["git", "show", f"{SOURCE}:{name}"], cwd=ROOT,
        )
        for name in SOURCE_FILES
    }
    files.update({
        "_headers": HEADERS.encode(),
        "assets/js/supabase-config.js": b"window.CHAMPION_LIFE_SUPABASE = null;\n",
        "index.html": INDEX.encode(),
        "robots.txt": b"User-agent: *\nDisallow: /\n",
    })
    production_markers = (
        b"exdocjbmylgxssanymjk.supabase.co",
        b"sb_publishable_",
        b"sb_secret_",
    )
    for name, data in files.items():
        if any(marker in data for marker in production_markers):
            raise ValueError(f"Unexpected backend address or credential in {name}")
    manifest = {
        "repository": "eaglevisiondigital/championlife",
        "source": SOURCE,
        "scope": "city frontend rendering; storage disabled",
        "files": {
            name: hashlib.sha256(data).hexdigest()
            for name, data in sorted(files.items())
        },
    }
    files["source-manifest.json"] = (
        json.dumps(manifest, indent=2, sort_keys=True) + "\n"
    ).encode()
    with ZipFile(output, "w", compression=ZIP_STORED) as archive:
        for name, data in sorted(files.items()):
            entry = ZipInfo(name, date_time=(1980, 1, 1, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, data)
    print(f"{hashlib.sha256(output.read_bytes()).hexdigest()}  {output.name}")


if __name__ == "__main__":
    build(Path(sys.argv[1]) if len(sys.argv) > 1 else Path("global-propel-registration-draft.zip"))
