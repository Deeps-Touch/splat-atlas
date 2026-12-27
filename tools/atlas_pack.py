"""Local-only helpers for Splat Atlas. No network, credentials or publishing."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import sys
import tempfile
from datetime import datetime
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED, BadZipFile

SKIP = re.compile(r'^(?:[._].*|node_modules|site-packages|vendor|venv|libs?|bin|site|tools|cache|logs?|dependencies|data|datasets?|features?|images[_0-9]*|input|site-packages|third.party|__pycache__|renders?|frames?|masks?|'
                  r'checkpoints?|snapshots?|training|colmap|sparse|views|temp|tmp|src|raw|素材|原片|原始素材|'
                  r'训练|缓存|中间文件|训练快照|预览帧|原始视频|.+素材|.+素材库)$', re.I)
FINAL = re.compile(r'成品|交付|导出|发布版|最终版|^(?:finals?|exports?|deliver(?:y|ables)?|release(?:s|-\w+)?)$', re.I)
MODEL = {'.ply', '.sog', '.splat', '.glb', '.ksplat', '.spz', '.gltf'}
MEDIA = MODEL | {'.mp4', '.jpg', '.png', '.jpeg', '.webp', '.txt', '.md', '.zip'}
TEMP = re.compile(r'(^|[._-])(draft|preview|tmp|test|proxy|checkpoint)([._-]|$)|临时|草稿|预览|未完成', re.I)
SAFE_ID = re.compile('[a-z0-9][a-z0-9_-]*')
SEP = '─' * 26


def output(**data):
    print(json.dumps(data, ensure_ascii=False))


def load(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))


def check(condition, message):
    if not condition:
        raise ValueError(message)


def linked(path):
    return path.is_symlink() or getattr(path, 'is_junction', lambda: False)() or bool(
        getattr(path.lstat(), 'st_file_attributes', 0) & 0x400)


def walk(root, depth, notes):
    def problem(error):
        notes.add(type(error).__name__)
    for folder, dirs, files in os.walk(root, onerror=problem, followlinks=False):
        here = Path(folder)
        keep = []
        if len(here.relative_to(root).parts) < depth:
            for name in sorted(dirs):
                try:
                    if not SKIP.fullmatch(name) and not linked(here/name):
                        keep.append(name)
                except OSError as exc:
                    problem(exc)
        elif dirs:
            notes.add('depth-limit')
        dirs[:] = keep
        for name in sorted(files):
            p = here/name
            if name.startswith(('.', '~')) or p.suffix.lower() not in MEDIA:
                continue
            try:
                if not linked(p) and p.is_file() and p.stat().st_size:
                    yield p
            except OSError as exc:
                problem(exc)


def scan(args):
    notes, groups = set(), {}

    def visit(root, d, final, depth):
        if not final and FINAL.search(d.name):
            final = d
        try:
            with os.scandir(d) as handle:
                entries = sorted(handle, key=lambda v: v.name)
        except OSError as exc:
            notes.add(type(exc).__name__)
            return
        for e in entries:
            try:
                if e.is_symlink() or e.name.startswith(('.', '~')):
                    continue
                if e.is_dir(follow_symlinks=False):
                    if SKIP.fullmatch(e.name):
                        continue
                    if getattr(e.stat(follow_symlinks=False), 'st_file_attributes', 0) & 0x400:
                        continue
                    if depth < args.depth:
                        visit(root, d/e.name, final, depth+1)
                    else:
                        notes.add('depth-limit')
                    continue
                ext = os.path.splitext(e.name)[1].lower()
                if ext not in MODEL and ext != '.mp4':
                    continue
                if not final and (ext == '.mp4' or depth > 2):
                    continue
                if TEMP.search(e.name) or not e.is_file(follow_symlinks=False):
                    continue
                stat = e.stat(follow_symlinks=False)
                if not stat.st_size or getattr(stat, 'st_file_attributes', 0) & 0x400:
                    continue
                rec = groups.setdefault((root, final or d),
                                        dict(explicit=bool(final), models=0, videos=0, mtime=0))
                rec['models' if ext in MODEL else 'videos'] += 1
                rec['mtime'] = max(rec['mtime'], stat.st_mtime)
            except OSError as exc:
                notes.add(type(exc).__name__)

    for folder in args.roots:
        root = folder.resolve(strict=True)
        check(root.is_dir() and root != root.parent, 'Choose a project library, not an entire drive')
        visit(root, root, None, 0)
    ranked = sorted(groups.items(), key=lambda x: (x[1]['explicit'], x[1]['mtime']), reverse=True)
    for (root, d), row in ranked[:args.limit]:
        output(library=root.name, relative=d.relative_to(root).as_posix(),
               modified=datetime.fromtimestamp(row.pop('mtime')).isoformat(timespec='seconds'), **row)
    output(candidates=len(groups), warnings=sorted(notes), automatic_selection=False)


def sha(p):
    h = hashlib.sha256()
    before = p.stat()
    with p.open('rb') as f:
        for block in iter(lambda: f.read(1024 * 1024), b''):
            h.update(block)
    after = p.stat()
    check((before.st_size, before.st_mtime_ns) == (after.st_size, after.st_mtime_ns),
          'A file changed during comparison. Retry after export finishes.')
    return h.hexdigest()


def release_assets(data):
    for row in data if isinstance(data, list) else [data]:
        check(isinstance(row, dict), 'Expected GitHub release or asset JSON')
        if 'assets' in row:
            for a in row['assets']:
                yield a, row.get('draft', False)
        else:
            check('name' in row and 'size' in row, 'Missing release asset fields')
            yield row, False


def compare(args):
    root = args.folder.resolve(strict=True)
    check(root.is_dir() and root != root.parent, 'Select one completed project directory')
    notes, known, pending, names = set(), {}, set(), set()
    def remember(digest, size, ref, draft=False):
        known.setdefault((size, digest), []).append(dict(match=ref, draft=draft))
    for f in args.assets:
        for a, draft in release_assets(load(f)):
            n, size = a['name'], int(a['size'])
            names.add(n.casefold())
            digest = str(a.get('digest') or '').lower()
            if a.get('state') == 'uploaded' and re.fullmatch('sha256:[0-9a-f]{64}', digest):
                remember(digest[7:], size, 'asset/' + n, draft)
            else:
                pending.add(size)
                notes.add('missing-digest-or-incomplete')
    if not args.assets:
        notes.add('no-release-list')
    files = list(walk(root, args.depth, notes))
    sizes = {p.stat().st_size for p in files}
    site = args.site.resolve(strict=True)
    cat = load(site/'catalog.json')['items']
    for item in cat:
        for key in ('src', 'lite', 'cover', 'preview', 'thumbnail', 'sky'):
            v = item.get(key)
            if isinstance(v, str) and v.startswith('media/') and not (site/v).is_file():
                notes.add('incomplete-site-checkout')
    for sub in ('media', 'records'):
        tree = site/sub
        check(tree.resolve().parent == site and not linked(tree), 'Invalid site directory')
        for p in walk(tree, 12, notes):
            names.add(p.name.casefold())
            size = p.stat().st_size
            if size in sizes:
                remember(sha(p), size, p.relative_to(site).as_posix())
    seen, counts = {}, {}
    for p in files:
        rel = p.relative_to(root).as_posix()
        size = p.stat().st_size
        digest = sha(p)
        matches = known.get((size, digest), [])
        if digest in seen:
            status = 'local-copy'
        elif matches:
            status = 'draft-match' if all(m['draft'] for m in matches) else 'exact-match'
        elif p.name.casefold() in names or size in pending:
            status = 'needs-review'
        else:
            status = 'no-known-match'
        counts[status] = counts.get(status, 0) + 1
        output(file=rel, bytes=size, sha256=digest, status=status,
               matches=matches, duplicate_of=seen.get(digest))
        seen.setdefault(digest, rel)
    output(counts=counts, warnings=sorted(notes), automatic_upload=False)


def review(text):
    # Heuristics only. A human or agent must still inspect the proposed public text.
    flags = r'github[_]pat_[\w]+|gh[pousr]_[\w]{15,}|-----BEGIN .{0,24}PRIVATE KEY|'
    flags += r'Bearer\s+[\w.-]{10,}|(?:token|password|api[_-]?key|密钥|密码|令牌)\s*[:=：]\s*\S{6,}|'
    flags += r'(?<![a-z])[a-z]:[\\/](?!/)|\\\\[^\\\s]+\\|/(?:Users|home)/[^/\s]+/|'
    flags += r'https?://[^/\s]+@|[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?<!\d)1[3-9]\d{9}(?!\d)'
    check(not re.search(flags, text, re.I), 'Review possible sensitive data before packaging')


def matches_zip(path, entries):
    if not path.exists():
        return False
    try:
        with ZipFile(path) as z:
            return (not z.comment and z.namelist() == list(entries)
                    and all(not i.extra and not i.comment and i.file_size == len(entries[i.filename])
                            and z.read(i) == entries[i.filename] for i in z.infolist()))
    except (BadZipFile, RuntimeError):
        return False


def pack(args):
    pid = args.project
    check(SAFE_ID.fullmatch(pid), 'Invalid project id')
    site = args.site.resolve(strict=True)
    base = site/'records'
    check(not linked(base) and not linked(base/pid), 'Refusing linked directory')
    prefix = 'export const projects = '
    source = (base/'index.js').read_text(encoding='utf-8-sig').strip()
    check(source.startswith(prefix) and source.endswith(';'), 'Unexpected index format')
    groups = json.loads(source[len(prefix):-1])
    choices = [g for g in groups if g['id'] == pid]
    check(len(choices) == 1, 'Missing or duplicate project')
    group = choices[0]
    review(json.dumps(group, ensure_ascii=False))
    output_file = base/(pid+'.zip')
    check(group['zip'] == 'records/'+pid+'.zip' and not output_file.is_symlink(), 'Invalid ZIP target')
    works = [item['id'] for item in load(site/'catalog.json')['items']]
    check(len(set(works)) == len(works), 'Duplicate work id')
    entries, ids, files = {}, {}, set()
    for index, doc in enumerate(group['docs'], 1):
        key = doc['id']
        check(SAFE_ID.fullmatch(key) and key not in ids, 'Invalid or duplicate document id')
        ids[key] = doc['kind']
        check(doc['kind'] in ('prompt', 'chat', 'history', 'report'), 'Incorrect document kind')
        path = doc['file']
        check(re.fullmatch('records/'+re.escape(pid)+r'/[a-zA-Z0-9_-]+\.txt', path)
              and path.casefold() not in files, 'Unsafe or duplicate TXT path')
        files.add(path.casefold())
        check(not linked(site/path), 'Linked TXT')
        name = doc['name']
        check(name.endswith('.txt') and not re.search(r'[<>:"/\\|?*\x00-\x1f]', name), 'Unsafe download name')
        b = (site/path).read_bytes()
        text = b.decode('utf-8-sig').replace('\r\n', '\n')
        review(text)
        head, divider, body = text.partition('\n'+SEP+'\n')
        check(divider and len(head.strip().splitlines()) >= 2 and body.strip(), 'Invalid TXT structure')
        check(len(body.strip()) == doc['chars'], 'Wrong text length for '+key)
        entries[f'{index:02} {name}'] = b
    check(entries and (group['works'] or group.get('standalone') is True), 'Missing works or documents')
    check('project-'+pid not in works, 'Project URL collides with a work id')
    for work in group['works']:
        check(work['id'] in works and ids.get(work['prompt']) == 'prompt', 'Broken work / prompt link')
    if matches_zip(output_file, entries):
        output(project=pid, documents=len(entries), status='unchanged')
        return
    check(not args.check, 'ZIP missing or out of date')
    with tempfile.NamedTemporaryFile(dir=base, prefix='.atlas-', suffix='.tmp', delete=False) as t:
        tmp = Path(t.name)
    try:
        with ZipFile(tmp, 'w') as z:
            for name, data in entries.items():
                info = ZipInfo(name, (1980, 1, 1, 0, 0, 0))
                info.create_system = 0
                info.compress_type = ZIP_DEFLATED
                z.writestr(info, data)
        check(matches_zip(tmp, entries), 'ZIP verification failed')
        os.replace(tmp, output_file)
        output(project=pid, documents=len(entries), status='packed')
    finally:
        tmp.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    cli = parser.add_subparsers(dest='cmd', required=True)
    s = cli.add_parser('scan', help='List possible final exports, no automatic selection')
    s.add_argument('roots', type=Path, nargs='+')
    s.add_argument('--limit', type=int, default=15)
    c = cli.add_parser('compare', help='Compare a selected export to a local site and saved release JSON')
    c.add_argument('folder', type=Path)
    c.add_argument('--assets', type=Path, nargs='+', default=[])
    p = cli.add_parser('pack', help='Build one project text archive after review')
    p.add_argument('project')
    p.add_argument('--check', action='store_true', help='Verify only, write nothing')
    for task in (s, c):
        task.add_argument('--depth', type=int, default=6)
    for task in (c, p):
        task.add_argument('--site', type=Path, default=Path('.'))
    args = parser.parse_args()
    try:
        dict(scan=scan, compare=compare, pack=pack)[args.cmd](args)
    except (ValueError, KeyError, OSError, BadZipFile) as exc:
        parser.exit(1, 'Check failed: '+str(exc)+'\n')


if __name__ == '__main__':
    main()
