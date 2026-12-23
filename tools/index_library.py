"""Build a portable media folder for the local atlas. Never uploads files."""
import argparse, json, hashlib, shutil, subprocess
from datetime import datetime
from pathlib import Path
from PIL import Image, ImageOps

def gps(exif):
    try:
        geo=exif.get_ifd(34853)
        def angle(key):
            deg,minute,second=map(float,geo[key]);sign=-1 if geo[key-1] in ('S','W',b'S',b'W') else 1
            return round(sign*(deg+minute/60+second/3600),5)
        return [angle(2),angle(4)]
    except (KeyError,ValueError,TypeError,ZeroDivisionError):return None

def photo(source,target,limit):
    with Image.open(source) as image:
        exif=image.getexif();location=gps(exif);date=exif.get(306,'')[:10].replace(':','-')
        image=ImageOps.exif_transpose(image).convert('RGB');image.thumbnail((limit,limit),Image.Resampling.LANCZOS)
        image.info.clear();image.save(target,'WEBP',quality=87)
        image.thumbnail((640,640),Image.Resampling.LANCZOS);image.save(target.with_name('thumb.webp'),'WEBP',quality=82)
        return location,date

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source',type=Path);parser.add_argument('dest',type=Path)
    parser.add_argument('--gps',action='store_true',help='Read GPS from photo EXIF into the local catalog')
    parser.add_argument('--paths',action='store_true',help='Record original paths for private use only')
    parser.add_argument('--ffmpeg',default=shutil.which('ffmpeg'));args=parser.parse_args()
    source=args.source.resolve();dest=args.dest.resolve()
    if not source.is_dir() or source==dest or source in dest.parents or dest in source.parents:parser.error('Use separate input and output folders')
    dest.mkdir(parents=True,exist_ok=True);items=[];failures=[]
    formats={'.jpg':'photo','.jpeg':'photo','.png':'photo','.webp':'photo','.mp4':'video','.webm':'video','.ply':'splat','.splat':'splat','.spz':'splat','.ksplat':'splat','.url':'link'}
    for path in sorted(source.rglob('*')):
        suffix=path.suffix.lower();kind=formats.get(suffix)
        if not kind or not path.is_file() or path.is_symlink() or path.stem.endswith(('.cover','.preview')):continue
        try:
            meta=path.with_suffix(path.suffix+'.json');extra=json.loads(meta.read_text(encoding='utf-8-sig')) if meta.exists() else {}
            code=hashlib.sha256(path.relative_to(source).as_posix().encode()).hexdigest()[:16]
            folder=dest/'media'/code;folder.mkdir(parents=True,exist_ok=True);prefix='media/'+code+'/'
            item=dict(id=code,title=path.stem,date=datetime.fromtimestamp(path.stat().st_mtime).date().isoformat(),type=kind,series=path.parent.name if path.parent!=source else '')
            if args.paths:item['archive']=str(path)
            if path.stem.lower().endswith('.360') and kind in ['video','photo']:item['type']='pano' if kind=='photo' else 'pano-video'
            if kind=='photo':
                location,date=photo(path,folder/'image.webp',4096 if item['type']=='pano' else 1920);item.update(src=prefix+'image.webp',cover=prefix+'image.webp',thumbnail=prefix+'thumb.webp')
                if args.gps and location:item['location']=location
                if date:item['date']=date
            elif suffix=='.ply':
                from convert import convert
                convert(path,folder,extra.get('target'));item.update(src=prefix+'full.splat',lite=prefix+'lite.splat',count=(folder/'full.splat').stat().st_size//32,liteCount=(folder/'lite.splat').stat().st_size//32)
            elif kind=='link':
                item['src']=next(line[4:].strip() for line in path.read_text(encoding='utf-8-sig').splitlines() if line.startswith('URL=https://'))
            else:
                shutil.copyfile(path,folder/('file'+suffix));item['src']=prefix+'file'+suffix
                if kind=='video' and args.ffmpeg:
                    subprocess.run([args.ffmpeg,'-loglevel','error','-y','-i',str(path),'-vf','scale=768:-2','-frames:v','1',str(folder/'cover.jpg')],check=True);item['cover']=prefix+'cover.jpg'
            cover=path.with_suffix('.cover.jpg');preview=path.with_suffix('.preview.mp4')
            if cover.exists():photo(cover,folder/'cover.webp',1280);item.update(cover=prefix+'cover.webp',thumbnail=prefix+'thumb.webp')
            if preview.exists():shutil.copyfile(preview,folder/'preview.mp4');item['preview']=prefix+'preview.mp4'
            item.update({key:extra[key] for key in ['title','date','type','location','path','place','description','series','original','up','target','views','clip','fov'] if key in extra});items.append(item)
        except Exception as error:failures.append((str(path),str(error)))
    if not items:raise SystemExit('No compatible media. '+str(failures[:3]))
    items.sort(key=lambda item:item['date'],reverse=True);temp=dest/'catalog.tmp';temp.write_text(json.dumps(dict(version=1,items=items),ensure_ascii=False,indent=2),encoding='utf8');temp.replace(dest/'catalog.json');print('Indexed:',len(items),'Skipped:',len(failures))
    for failure in failures:print(*failure)

if __name__=='__main__':main()
