#!/usr/bin/env python3
"""Valida a sintaxe dos ficheiros .sql da raiz do projeto.

Usa a gramática real do PostgreSQL (libpg_query) através da biblioteca pglast.
Nota: valida o nível dos statements; o corpo PL/pgSQL das funções é tratado
como string pelo parser.

Uso:
    pip install pglast
    python3 scripts/check_sql.py
"""
import glob
import os
import sys

try:
    import pglast
except ImportError:  # pragma: no cover
    sys.exit("pglast não instalado — corra: pip install pglast")

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
paths = sorted(glob.glob(os.path.join(root, "*.sql")))

if not paths:
    sys.exit("nenhum ficheiro .sql encontrado")

failed = False
for path in paths:
    name = os.path.basename(path)
    try:
        with open(path, encoding="utf-8") as handle:
            statements = pglast.parse_sql(handle.read())
        print(f"{name}: OK ({len(statements)} statements)")
    except Exception as exc:  # noqa: BLE001 - qualquer erro de parse conta
        failed = True
        print(f"{name}: ERRO -> {exc}")

sys.exit(1 if failed else 0)
