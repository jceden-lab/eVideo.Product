"""Assemble the offline visual proof; reads only the approved synthetic walk copy, never a user's open project."""
from pathlib import Path
from html import escape
import base64, hashlib, json, re

here = Path(__file__).resolve().parent
root = here.parents[1]
walk = root / 'out/episodeHandoff/walk/project'
output = root / 'out/shotDeskDesign/shotDesk.html'
icons = root / 'toonflow/apps/web/node_modules/@tabler/icons-vue'

def uri(file, mime):
    return 'data:' + mime + ';base64,' + base64.b64encode(file.read_bytes()).decode()

def svg(name):
    text = (icons / f'dist/esm/icons/Icon{name}.mjs').read_text(encoding='utf-8')
    nodes = json.loads(re.search(r', (\[\[.*\]\])\);', text)[1])
    return ''.join('<'+tag+' '+ ' '.join(f'{k}="{escape(str(v),quote=True)}"' for k,v in props.items() if k!='key')+'/>' for tag,props in nodes)

imageFiles = [('harbor','frame.png','dc898997405ea956df5a9f57b2558e16db5bbbda9972dd071651b304e682088a'),('boat','movedBoat.png','a334a416faa869cf0dba9146227e69ff0be8c149b8f4a05aea955def6ab461a1')]
images = {}
for key,name,expected in imageFiles:
    file = walk / name
    if hashlib.sha256(file.read_bytes()).hexdigest() != expected:
        raise ValueError(f'Unexpected synthetic design asset: {name}')
    images[key] = uri(file,'image/png')
canvas = output.parent / 'captures/canvasContext.png'
if hashlib.sha256(canvas.read_bytes()).hexdigest() != '73af1a14149ef07da209af961b7666989f917e2184469ce8aa0843b6ea1f3420':
    raise ValueError('Unexpected ordinary-project canvas capture')
images['canvas'] = uri(canvas,'image/png')
iconNames='LayoutDashboard FileText Users GitCompare Folder ChevronRight ArrowUpRight ArrowLeft ArrowsExchange Check Notes Pencil Adjustments LayersSubtract Photo PhotoOff CircleCheck Link Unlink Plus X Eye Palette Clipboard List LayoutSidebar User Movie Book DownloadOff File AlertTriangle'.split()
data = dict(images=images,logo=uri(root/'toonflow/packages/assets/evideoWordmarkDark.svg','image/svg+xml'),icons={name:svg(name) for name in iconNames},iconsLicense=(icons/'LICENSE').read_text(encoding='utf-8'))
html=(here/'previewTemplate.html').read_text(encoding='utf-8-sig').replace('/*DESK_CSS*/',(here/'desk.css').read_text(encoding='utf-8-sig')).replace('id="designData">{}','id="designData">'+json.dumps(data,ensure_ascii=False).replace('<','\\u003c')).replace('/*DESK_JS*/',(here/'desk.js').read_text(encoding='utf-8-sig'))
output.parent.mkdir(parents=True,exist_ok=True)
output.write_text(html,encoding='utf-8')
print(output)
