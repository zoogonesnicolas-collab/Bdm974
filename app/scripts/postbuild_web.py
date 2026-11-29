#!/usr/bin/env python3
"""Rend l'export web installable sur l'écran d'accueil (PWA) et compatible GitHub Pages."""
import json, shutil, sys
from pathlib import Path
from PIL import Image

out = Path(sys.argv[1] if len(sys.argv) > 1 else "dist")
base = sys.argv[2] if len(sys.argv) > 2 else "/bdm974"
root = Path(__file__).resolve().parent.parent
for size in (180, 192, 512):
    Image.open(root / "assets/icon.png").resize((size, size), Image.LANCZOS).save(out / f"icon-{size}.png")
(out / "manifest.webmanifest").write_text(json.dumps({
    "name": "Bord de mer 974", "short_name": "Bord de mer", "lang": "fr", "start_url": base + "/", "scope": base + "/",
    "display": "standalone", "background_color": "#06131F", "theme_color": "#06131F", "orientation": "portrait",
    "icons": [{"src": f"{base}/icon-192.png", "sizes": "192x192", "type": "image/png"},
              {"src": f"{base}/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any maskable"}],
}, ensure_ascii=False))
html = (out / "index.html").read_text()
html = html.replace('<html lang="en">', '<html lang="fr">').replace('httpEquiv=', 'http-equiv=')
html = html.replace('initial-scale=1, shrink-to-fit=no', 'initial-scale=1, viewport-fit=cover')
head = (f'<link rel="manifest" href="{base}/manifest.webmanifest">'
        f'<link rel="apple-touch-icon" href="{base}/icon-180.png">'
        '<meta name="apple-mobile-web-app-capable" content="yes">'
        '<meta name="mobile-web-app-capable" content="yes">'
        '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">'
        '<meta name="apple-mobile-web-app-title" content="Bord de mer">'
        '<meta name="description" content="Vent au bord de l\'eau, spots GPS et prises pour la pêche du bord à La Réunion.">'
        '<style>body{background:#06131F}</style>')
html = html.replace("</head>", head + "</head>", 1)
(out / "index.html").write_text(html)
shutil.copy(out / "index.html", out / "404.html")   # GitHub Pages : les liens directs (/bdm974/spots…) ouvrent l'appli
(out / ".nojekyll").write_text("")                  # sinon GitHub Pages ignore le dossier _expo
print("PWA prête :", out)
