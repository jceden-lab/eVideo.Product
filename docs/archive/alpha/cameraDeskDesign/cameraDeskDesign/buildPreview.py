"""Assemble an offline camera-workbench design, using only existing pinned, local review assets."""
from pathlib import Path
from html import escape
import base64, hashlib, json, re

here=Path(__file__).resolve().parent
root=here.parents[1]
out=root/'out/cameraDeskDesign'
icons=root/'toonflow/apps/web/node_modules/@tabler/icons-vue'
art=root/'out/episodeHandoff/walk/project/frame.png'
if hashlib.sha256(art.read_bytes()).hexdigest()!='dc898997405ea956df5a9f57b2558e16db5bbbda9972dd071651b304e682088a':
    raise ValueError('This is not the approved synthetic V2 frame.')
if json.loads((icons/'package.json').read_text(encoding='utf-8'))['version']!='3.46.0':
    raise ValueError('Unexpected icon version; do not download another.')
def uri(file,mime):return 'data:'+mime+';base64,'+base64.b64encode(file.read_bytes()).decode()
def glyph(name):
    module=(icons/f'dist/esm/icons/Icon{name}.mjs').read_text(encoding='utf-8')
    nodes=json.loads(re.search(r', (\[\[.*\]\])\);',module)[1])
    return ''.join('<'+tag+' '+' '.join(f'{k}="{escape(str(v),quote=True)}"' for k,v in props.items() if k!='key')+'/>' for tag,props in nodes)
archive={'brand':uri(root/'toonflow/packages/assets/evideoWordmarkDark.svg','image/svg+xml'),'harbor':uri(art,'image/png'),'icons':{k:glyph(k) for k in 'Camera Viewfinder Map2 FileText Versions Check X Photo ChevronDown AdjustmentsHorizontal Folders Movie ArrowUpRight CircleCheck Grid3x3'.split()},'license':(icons/'LICENSE').read_text(encoding='utf-8')}
html=(here/'template.html').read_text(encoding='utf-8-sig').replace('id="art">{}','id="art">'+json.dumps(archive,ensure_ascii=False).replace('<','\\u003c'))
for token,src in [('STYLE','camera.css'),('DRAWING','scene.js'),('APP','desk.js')]:html=html.replace('/*'+token+'*/',(here/src).read_text(encoding='utf-8-sig'))
out.mkdir(parents=True,exist_ok=True)
(out/'cameraDesk.html').write_text(html,encoding='utf-8')
print(out/'cameraDesk.html')
