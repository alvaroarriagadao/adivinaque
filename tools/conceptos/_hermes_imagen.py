"""Pide UNA imagen con la cuenta de ChatGPT conectada en Hermes.

Lo ejecuta generar.py con el Python de Hermes. Recibe el prompt por stdin y
responde un JSON en la última línea de stdout.
"""
import json
import os
import re
import sys
from pathlib import Path

RAIZ = Path.home() / ".hermes" / "hermes-agent"
sys.path.insert(0, str(RAIZ))
sys._hermes_pin_default_home = True
import hermes_bootstrap  # noqa: E402,F401  (prepara las dependencias de Hermes)

if not os.environ.get("HERMES_HOME"):
    from hermes_constants import get_default_hermes_root

    os.environ["HERMES_HOME"] = str(get_default_hermes_root())

import importlib  # noqa: E402

plugin = importlib.import_module("plugins.image_gen.openai-codex")
r = plugin.OpenAICodexImageGenProvider().generate(sys.stdin.read(), "square")

error = str(r.get("error") or "")
tipo = r.get("error_type") or ""
if not r.get("success") and tipo != "auth_required":
    if re.search(r"HTTP 401|HTTP 403", error):
        tipo = "auth_required"
    elif re.search(r"HTTP 429|usage.?limit|quota|rate.?limit", error, re.I):
        tipo = "limite"
print("\n" + json.dumps({
    "ok": bool(r.get("success")), "imagen": r.get("image"), "error": error, "tipo": tipo,
    "calidad": r.get("reported_quality"), "tamano": r.get("pixel_size"),
}))
