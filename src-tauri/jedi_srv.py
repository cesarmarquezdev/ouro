"""Autocompletado de Ouro: proceso fijo (jedi tarda en importar). Una línea JSON {code,line,col} -> una línea JSON."""
import json, sys
import jedi

jedi.Script("import os\nos.").complete(2, 3)  # calienta la caché
for linea in sys.stdin:
    try:
        r = json.loads(linea)
        out = [[c.name, c.type] for c in jedi.Script(r["code"]).complete(r["line"], r["col"])][:200]
    except Exception:
        out = []
    print(json.dumps(out), flush=True)
