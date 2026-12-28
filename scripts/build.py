"""Build the single-file dashboard. Public Markdown only."""
from pathlib import Path
import json
import sys

ROOT = Path(__file__).resolve().parents[1]
SOURCES = ['rag/search.js', 'memory/review.js', 'calendar/events.js',
           'visualization/frame.js', 'video/lesson.js',
           'pdf/extract.js', 'pdf/storage.js', 'pdf/backup.js',
           'pdf/reader.js', 'pdf/movie.js', 'dashboard/app.js', 'dashboard/tools.js']

def read(path):
    return (ROOT / path).read_text(encoding='utf-8')

def build():
    docs = [{'name': str(p.relative_to(ROOT).as_posix()), 'body': read(p)}
            for p in sorted((ROOT/'knowledge').rglob('*.md')) if not p.is_symlink()]
    html = read('dashboard/layout.html').replace('/* STYLE */', read('dashboard/style.css') + read('pdf/reader.css'))
    html = html.replace('/* CODE */', '\n'.join(map(read, SOURCES)))
    return html.replace('/* DOCS */', json.dumps(docs, ensure_ascii=False).replace('<', r'\u003c'))

if __name__ == '__main__':
    file = ROOT/'index.html'
    if '--check' in sys.argv:
        if read(file) != build():
            sys.exit('Stale index.html: run python scripts/build.py')
    else:
        file.write_bytes(build().encode())
