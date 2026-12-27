"""Refresh the portable release kit using only the public files listed here."""
from pathlib import Path
import re
import html
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]


def build(archive, page_name, prompt, start):
    target = root/'publish'/archive
    page = (target.parent/page_name).read_text(encoding='utf-8')
    short = html.unescape(re.search(r'<p id="shortText">([^<]+)</p>', page)[1])
    assert 'https://deeps-touch.github.io/splat-atlas/'+prompt in short
    files = {'交给AI.txt': short.strip()+'\n'}
    for src, dest in [(prompt, prompt), ('publish/'+start, '使用说明.txt'),
                      ('tools/atlas_pack.py', 'tools/atlas_pack.py')]:
        files[dest] = (root/src).read_text(encoding='utf-8')
    with ZipFile(target, 'w') as z:
        for name, text in files.items():
            info = ZipInfo(name, (1980, 1, 1, 0, 0, 0))
            info.create_system = 0
            info.compress_type = ZIP_DEFLATED
            z.writestr(info, text.encode('utf-8'))
    with ZipFile(target) as z:
        assert z.testzip() is None and z.namelist() == list(files)
        assert all(z.read(f).decode('utf-8') == text for f, text in files.items())
    print('Verified portable kit:', len(files), 'files')

build('atlas-publish.zip', 'index.html', 'PUBLISH.txt', 'start.txt')
build('atlas-docs.zip', 'records.html', 'PUBLISH-DOCS.txt', 'records-start.txt')
