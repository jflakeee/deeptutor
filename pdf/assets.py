"""Copy only public, pinned runtime assets. Never scan user directories."""
from pathlib import Path
import shutil
root = Path(__file__).resolve().parent
deps = root / 'node_modules'
target = root / 'assets'
target.mkdir(exist_ok=True)
def copy(src, dest=None):
    shutil.copyfile(deps / src, target / (dest or Path(src).name))
for f in ('pdf.min.mjs', 'pdf.worker.min.mjs'):
    copy('pdfjs-dist/build/'+f)
for d in ('cmaps', 'standard_fonts', 'wasm'):
    shutil.copytree(deps / 'pdfjs-dist' / d, target / d, dirs_exist_ok=True)
copy('pdfjs-dist/LICENSE','PDFJS-LICENSE.txt')
copy('tesseract.js/LICENSE.md','TESSERACT-LICENSE.txt')
copy('tesseract.js-core/LICENSE','TESSERACT-CORE-LICENSE.txt')
for f in ('tesseract.min.js','worker.min.js'):
    copy('tesseract.js/dist/'+f)
    copy('tesseract.js/dist/'+f+'.LICENSE.txt')
for f in ('tesseract-core-lstm.wasm.js','tesseract-core-simd-lstm.wasm.js'):
    copy('tesseract.js-core/'+f)
for lang in ('kor','eng'):
    copy(f'@tesseract.js-data/{lang}/4.0.0_best_int/{lang}.traineddata.gz')
    copy(f'@tesseract.js-data/{lang}/package.json', f'{lang}-package.json')
