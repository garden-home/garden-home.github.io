#!/usr/bin/env python3
"""Measures what the unit tests detect: introduces one error at a time in a temporary copy of the code.

    python3 scripts/mutate.py            all the logic and services: a few minutes
    python3 scripts/mutate.py model      one module: less than a minute

Needs Node.js. The project files are never changed.
An error that no test detects shows a missing check, unless it has no real effect.
"""
import os
import queue
import re
import shutil
import subprocess
import sys
import tempfile
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MODULES = ('text', 'days', 'records', 'planning', 'format', 'model', 'calendar', 'merge', 'store', 'sync', 'syncer', 'guides', 'people', 'filter')
TESTS = sorted(path.name.removesuffix('.test.js') for path in (ROOT / 'tests').glob('*.test.js'))
WORKERS = min(4, os.cpu_count() or 1)
ERRORS = [
    (r'===', '!=='), (r'!==', '==='), (r' < ', ' <= '), (r' <= ', ' < '), (r' > ', ' >= '), (r' >= ', ' > '),
    (r' && ', ' || '), (r' \|\| ', ' && '), (r' \+ 1', ' - 1'), (r'\?\?', '&&'), (r'if \(!', 'if ('),
    (r'\btrue\b', 'false'), (r'\bfalse\b', 'true'),
    (r'^(\s+)(stamp|erase|notify|keep)\(.*\);$', r'\1;'),  # forgotten call
    (r'^(\s+)if \(.*\) (throw|return|fail).*;$', r'\1;'),  # forgotten check
]


def mutants(module):
    for number, line in enumerate((ROOT / f'app/js/{module}.js').read_text().split('\n')):
        if line.strip().startswith(('//', '*', '/*', 'import')):
            continue
        for pattern, replacement in ERRORS:
            for found in re.finditer(pattern, line):
                yield module, number, line, line[:found.start()] + found.expand(replacement) + line[found.end():]


@contextmanager
def copies():
    """One copy of the project for each worker."""
    with tempfile.TemporaryDirectory(prefix='garden-home-mutant-') as parent:
        free = queue.Queue()
        for n in range(WORKERS):
            folder = Path(parent) / str(n)
            shutil.copytree(ROOT / 'app', folder / 'app')
            shutil.copytree(ROOT / 'tests', folder / 'tests', ignore=shutil.ignore_patterns('e2e'))
            shutil.copytree(ROOT / 'docs', folder / 'docs')
            shutil.copy(ROOT / 'package.json', folder)
            free.put(folder)
        yield free


def fails(folder):
    try:
        return subprocess.run(['node', 'tests/all.js', *TESTS], cwd=folder, capture_output=True, timeout=20).returncode != 0
    except subprocess.TimeoutExpired:
        return True


def detected(mutant, free):
    module, number, _, changed = mutant
    folder = free.get()
    path = folder / f'app/js/{module}.js'
    source = path.read_text()
    try:
        lines = source.split('\n')
        lines[number] = changed
        path.write_text('\n'.join(lines))
        return fails(folder)
    finally:
        path.write_text(source)
        free.put(folder)


if __name__ == '__main__':
    chosen = sys.argv[1:] or MODULES
    if unknown := set(chosen) - set(MODULES):
        sys.exit(f'Unknown module: {", ".join(sorted(unknown))}. Choose from {", ".join(MODULES)}.')
    todo = [mutant for module in chosen for mutant in mutants(module)]
    with copies() as free, ThreadPoolExecutor(WORKERS) as pool:
        # Without any error, the tests must pass in the copies too: otherwise every error would seem detected.
        if fails(free.queue[0]):
            sys.exit('The tests must pass first, including in a copy of the project.')
        results = list(zip(todo, pool.map(lambda mutant: detected(mutant, free), todo)))
    for (module, number, line, changed), found in results:
        if not found:
            print(f'app/js/{module}.js:{number + 1}\n  - {line.strip()}\n  + {changed.strip()}')
    total, caught = (Counter(m[0] for m, found in results if found or everything) for everything in (True, False))
    for module in chosen:
        print(f'{module}: {caught[module]} of {total[module]} errors detected')
    print(f'Total: {sum(caught.values())} of {len(results)}')
