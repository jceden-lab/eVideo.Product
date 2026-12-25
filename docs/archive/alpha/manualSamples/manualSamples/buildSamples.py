import argparse
import csv
from datetime import datetime
import hashlib
import html
import json
import math
from pathlib import Path
from urllib.parse import quote, urlsplit
import shutil
import struct
import uuid
import wave
import zipfile

from PIL import Image, ImageDraw


source = Path(__file__).resolve().parent
repo = source.parent.parent
themes = {
    'bookshop': ('#19362e', '#ecbc74', '#dc8157'), 'coast': ('#214755', '#f1c888', '#d56546'),
    'beacon': ('#1e2e47', '#efce88', '#e09377'), 'glassTeal': ('#193d43', '#8bdac5', '#dbead5'),
    'glassAmber': ('#49362b', '#eab878', '#ffe0a5'), 'platform': ('#24334b', '#d6bac3', '#f0b767'),
}
artNames = {'bookshop':'书店橱窗','coast':'海岸邮筒','beacon':'夜航灯塔','glassTeal':'冷色玻璃','glassAmber':'暖色玻璃','platform':'站台色卡'}
roles = {'chat':'对话','vision':'识图','image':'生图','video':'生视频'}


def writeJson(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open('x', encoding='utf-8') as stream:
        json.dump(value, stream, ensure_ascii=False, indent=2)
        stream.write('\n')


def note(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open('x', encoding='utf-8') as stream:
        stream.write(text.rstrip()+'\n')


def artwork(key, target):
    dark, light, accent = themes[key]
    image = Image.new('RGB', (720,405), dark)
    draw = ImageDraw.Draw(image)
    if key == 'bookshop':
        draw.rectangle((68,70,650,323), fill='#bda889'); draw.rectangle((82,86,635,310),fill=dark)
        for shelf in range(3):
            floor = 150+shelf*66
            draw.rectangle((99,floor,350,floor+5),fill='#8b7457')
            for book in range(13):
                left=103+book*18; tall=20+(book*7+shelf*11)%24
                draw.rectangle((left,floor-tall,left+12,floor-2),fill=[accent,light,'#889d80','#c8b793'][(book+shelf)%4])
        draw.line((484,86,484,122),fill=light,width=3);draw.ellipse((436,120,532,210),fill=light)
        for pos in (459,484,509):draw.arc((pos-9,122,pos+9,209),90,270,fill=accent,width=2)
        draw.rectangle((400,264,610,278),fill=accent);draw.rectangle((408,278,423,310),fill=accent);draw.rectangle((587,278,602,310),fill=accent)
    elif key in ('coast','beacon'):
        draw.ellipse((484,50,554,120),fill=light);draw.polygon([(0,224),(110,157),(210,198),(323,136),(445,212),(549,165),(720,193),(720,250),(0,250)],fill='#647d83')
        draw.rectangle((0,239,720,405),fill='#3c6b76' if key=='coast' else '#324b63')
        for row in range(7):
            for col in range(8):
                left=(col*101+(row%2)*32)%720;top=251+row*16
                draw.line((left,top,left+32+col%3*6,top),fill='#75979a',width=2)
        if key=='coast':
            draw.polygon([(0,309),(187,272),(340,313),(393,405),(0,405)],fill='#334e4c');draw.rounded_rectangle((152,170,221,275),radius=11,fill=accent);draw.rectangle((161,192,212,201),fill=dark);draw.rectangle((179,274,194,322),fill=light)
        else:
            draw.polygon([(80,284),(144,229),(229,261),(263,295)],fill='#293a43');draw.polygon([(145,233),(155,141),(177,141),(188,246)],fill='#d8c4a4');draw.rectangle((151,128,182,145),fill=light);draw.polygon([(147,129),(166,113),(186,129)],fill=accent);draw.line((187,132,341,107),fill=light,width=2)
    elif key.startswith('glass'):
        draw.ellipse((188,285,540,329),fill='#233536' if key=='glassTeal' else '#392e2a')
        draw.polygon([(242,100),(476,100),(447,285),(281,285)],fill=accent);draw.polygon([(259,110),(457,110),(432,271),(294,271)],fill=dark)
        draw.polygon([(279,189),(447,183),(433,269),(294,269)],fill=light);draw.ellipse((242,83,476,118),fill=accent);draw.ellipse((251,90,467,110),fill=dark);draw.line((269,124,286,209),fill='#ffffff',width=3)
    else:
        for left in range(55,670,103):
            draw.line((left,82,left,238),fill='#778194',width=5);draw.rounded_rectangle((left-17,79,left+17,85),radius=2,fill=light)
        draw.rectangle((72,113,283,174),fill='#456278');draw.rectangle((85,128,173,137),fill=accent);draw.rectangle((85,149,237,154),fill=light)
        draw.polygon([(0,245),(720,216),(720,295),(0,359)],fill='#62758a');draw.line((0,325,720,270),fill=accent,width=6);draw.line((0,382,720,304),fill=light,width=3)
    target.parent.mkdir(parents=True, exist_ok=True)
    image.save(target,format='PNG',optimize=True)


def chime(path):
    rate=16000; samples=bytearray()
    for index in range(rate*3//2):
        time=index/rate; elapsed=time if time<.43 else time-.60; length=.28 if time<.43 else .56
        volume=max(0,min(1,elapsed/.025,(length-elapsed)/.07))
        samples.extend(struct.pack('<h',round(3500*volume*math.sin(2*math.pi*(440 if time<.43 else 660)*elapsed))))
    with wave.open(str(path),'wb') as handle:
        handle.setparams((1,2,rate,0,'NONE','not compressed'));handle.writeframes(samples)


def boardContents(board):
    if 'gridShots' not in board:
        return board['nodes'], board['edges']
    nodes=[];edges=[]
    for index,(title,body) in enumerate(board['gridShots']):
        row, col=divmod(index,4);nodeId=f'shot{index+1:02d}'
        nodes.append(['text',nodeId,f'{index+1:02d} · {title}',(3-col if row%2 else col)*308,row*245+20,body])
        if index: edges.append([nodes[-2][1],nodeId])
    return nodes,edges


def writeProject(project, folder, library, video):
    folder.mkdir(parents=True, exist_ok=False)
    if project['boards']:
        (folder/'assets').mkdir()
    listing=[]; cover=None; nodeCount=edgeCount=0
    for board in project['boards']:
        rows,links=boardContents(board); nodes=[]; edges=[]; ports={}
        for kind,key,title,left,top,value in rows:
            nodeId=str(uuid.uuid5(uuid.NAMESPACE_URL, '/'.join(['evideo-manual-v1',project['name'],board['file'],key])))
            root=Path('assets')/nodeId
            image=kind=='image';port='image' if image else 'text';ports[key]=(nodeId,port)
            handles=[{'id':'in','type':'target','dataType':'IMAGE' if image else ['VIDEO','IMAGE','STRING','FILE'],'label':'输入'},{'id':port,'type':'source','dataType':'IMAGE' if image else 'STRING','label':'图片输出' if image else '文本输出'}]
            data={'label':title,'handles':handles,'outputs':{}}
            if image:
                src=library/'图片'/(artNames[value]+'.png'); dest=root/'frame.png'
                (folder/root).mkdir(parents=True);shutil.copyfile(src,folder/dest)
                cover=cover or dest; data['outputs']['image']={'dataType':'IMAGE','value':{'url':dest.as_posix(),'mimeType':'image/png'}}
            else:
                dest=root/'content.md'; data['textPath']=dest.as_posix()
                if kind!='missingText':note(folder/dest,value)
            nodes.append({'id':nodeId,'type':'remote-imageNode' if image else 'remote-textNode','position':{'x':left,'y':top},'data':data});listing.append([board['file'],title,'图片' if image else '文本',dest.as_posix()]);nodeCount+=1
        for start,end in links:
            startId,sourcePort=ports[start];endId,targetPort=ports[end]
            if targetPort=='image' and sourcePort!='image':raise ValueError('不兼容的连线类型')
            edges.append({'id':f'{startId}-{endId}','type':'default','source':startId,'sourceHandle':sourcePort,'target':endId,'targetHandle':'in'});edgeCount+=1
        writeJson(folder/board['file'],{'toonflowCanvas':True,'nodes':nodes,'edges':edges,'viewport':{'x':80,'y':106,'zoom':board.get('zoom',.82)}})
    if 'handoff' in project:
        note(folder/'交接单.md',f"# {project['name']}\n\n{project['handoff']}\n\n检索标记：{project['marker']}")
        notes=folder/'资料';notes.mkdir()
        with (notes/'镜头清单.csv').open('x',encoding='utf-8-sig',newline='') as stream:
            writer=csv.writer(stream);writer.writerow(['画布','节点','类型','关联文件']);writer.writerows(listing)
        note(notes/'检索词.txt',f"{project['marker']}\n{project['purpose']}")
        if project.get('longNote'):
            note(notes/'第二单元·夜景补拍、对白连贯性及中英文字幕行宽复核（终版交接说明）.md','# 夜景交接\n\n'+'\n\n'.join(f"## 第 {index:02d} 条\n\nNIGHT-42 / Cue {index:02d}：{project['handoff']} 调整后请分别核对字幕切点与演员视线。" for index in range(1,19)))
        if project.get('audio'):
            shutil.copyfile(library/'声音/站台提示音.wav',notes/'提示音.wav');note(notes/'字幕.txt','00:00.000 站台指示灯亮起\n00:00.600 请站在蓝线以内\n00:01.500 提示音结束')
        if project.get('video') and video: shutil.copyfile(library/'预演/港湾预演.mp4',notes/'港湾预演.mp4')
        if project.get('unsupported'):note(folder/'传输清单.reviewonly','FORMAT-ONLY：普通 UTF-8 文本，故意使用不支持的后缀。')
        for path,body in project.get('documents',{}).items():note(folder/safeChild(path),body)
    return {'project':project['name'],'group':project['group'],'folder':folder,'nodes':nodeCount,'edges':edgeCount,'boards':len(project['boards']),'cover':cover}


def safeChild(path):
    value=Path(path)
    if value.anchor or '..' in value.parts or not value.parts or any(':' in part for part in value.parts):
        raise ValueError(f'非法相对路径：{path}')
    return value


def catalogPacks(root):
    spec=json.loads((source/'modelScenarios.json').read_text(encoding='utf8'));sets=[]
    for index,scene in enumerate(spec['scenarios'],1):
        providers=[spec['providers'][key] for key in scene['providers']];defaults={}
        for role,(providerKey,modelId) in scene['defaults'].items():
            provider=spec['providers'][providerKey]
            if provider not in providers or not provider['enabled'] or not any(model['id']==modelId and model['enabled'] and role in model['capabilities'] for model in provider['models']):raise ValueError('默认模型不匹配 '+scene['name'])
            defaults[role]={'providerId':provider['id'],'modelId':modelId}
        for provider in providers:
            address=urlsplit(provider['baseUrl'])
            if address.scheme!='https' or not (address.hostname or '').endswith('.example') or address.username or address.password or address.query or address.fragment:raise ValueError('样例地址必须是无凭据的 .example HTTPS 地址')
        snapshot={'providers':providers,'defaults':defaults};dest=root/'modelCatalog'/f"{index:02d}-{scene['name']}.json";writeJson(dest,snapshot)
        sets.append((scene,snapshot,dest))
    writeJson(root/'modelCatalog'/'表单边界.json',spec['formCases']);return sets,spec['formCases']


def guide(root,stories,summaries,sets,boundaries,video):
    esc=html.escape
    def link(path):return quote(path.relative_to(root).as_posix(),safe='/')
    blocks=[];options=[]
    for index,(story,item) in enumerate(zip(stories,summaries),1):
        name=esc(item['project']);folder=item['folder'];cover=item['cover'];anchor=f'project{index}';options.append(f'<a href="#{anchor}">{name}</a>')
        image=f'<img src="{link(folder/cover)}" alt="{name}的合成首帧">' if cover else ''
        boards=' · '.join(f'<a href="{link(folder/board["file"])}">{esc(board["file"])}</a>' for board in story['boards']) or '没有文件；请通过侧栏＋选择这个空目录'
        blocks.append(f'<article id="{anchor}">{image}<small>{index:02d} / {esc(item["group"])}</small><h3>{name}</h3><p>{esc(story["purpose"])}</p><b>{item["boards"]} 张画布 · {item["nodes"]} 个节点 · {item["edges"]} 条连线</b><p><strong>操作：</strong>{esc(story["action"])}</p><p><strong>观察：</strong>{esc(story["expect"])}</p><p><code>{esc(folder.relative_to(root).as_posix())}</code></p><details><summary>源画布</summary><p>{boards}</p></details></article>')
    modelBlocks=[]
    for scene,snapshot,dest in sets:
        providers=snapshot['providers'];models=[]
        for provider in providers:
            items='、'.join(f'{esc(model["name"] or model["id"])}（{esc(model["id"])}；'+ '／'.join(roles[role] for role in model['capabilities'])+('；停用' if not model['enabled'] else '')+'）' for model in provider['models']) or '没有模型'
            models.append(f'<li><b>{esc(provider["name"])}</b> · {esc(provider["api"])} · {"启用" if provider["enabled"] else "停用"}<br><code>{esc(provider["baseUrl"])}</code><br>{items}</li>')
        defaults=[]
        for role,title in roles.items():
            ref=snapshot['defaults'].get(role);value='未指定'
            if ref:
                owner=next(item for item in providers if item['id']==ref['providerId']); model=next(item for item in owner['models'] if item['id']==ref['modelId']);value=owner['name']+' / '+(model['name'] or model['id'])
            defaults.append(f'<tr><th>{title}</th><td>{esc(value)}</td></tr>')
        modelBlocks.append(f'<details class="scenario"><summary>{esc(scene["name"])}</summary><p>{esc(scene["expect"])}</p><ul>{"".join(models) or "<li>空列表</li>"}</ul><table>{"".join(defaults)}</table><a href="{link(dest)}">查看完整 JSON（含默认引用）</a></details>')
    cases=''.join(f'<tr><th>{esc(title)}</th><td>{esc(value)}</td><td>{esc(expected)}</td></tr>' for title,value,expected in boundaries)
    note(root/'开始验收.html',f'''<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self' file:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><title>eVideo · 人工验收样例</title><style>
*{{box-sizing:border-box}}body{{font:15px/1.7 "Segoe UI","Microsoft YaHei",sans-serif;margin:0;background:#f5f6f3;color:#253531}}main{{width:min(1100px,100%);margin:auto;padding:36px clamp(12px,4vw,48px)}}h1,h2,h3,p{{margin:0 0 10px}}h1{{font-size:clamp(23px,4vw,35px)}}h2{{margin-top:30px}}a{{color:#185d55;text-underline-offset:3px}}small{{color:#47645c;letter-spacing:.07em}}nav{{display:flex;gap:6px 16px;flex-wrap:wrap}}.grid{{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,310px),1fr));gap:12px}}article,.scenario,.intro{{background:white;padding:17px;border-radius:12px;border:1px solid #dce2dc}}article img{{width:100%;height:116px;object-fit:cover;border-radius:6px;margin-bottom:8px}}article small{{display:block}}article>b{{font-size:13px;color:#536760}}code{{overflow-wrap:anywhere}}summary{{cursor:pointer;font-weight:600}}.scenario{{margin-bottom:7px}}ul{{padding-left:22px}}table{{width:100%;border-collapse:collapse}}td,th{{border-bottom:1px solid #d5dbd7;text-align:left;padding:7px;overflow-wrap:anywhere}}header{{margin-bottom:20px}}:target{{outline:2px solid #429083}}</style>
<main><header><small>EVIDEO / MANUAL REVIEW</small><h1>作品、画布与素材 · 验收样例</h1><p>全部作品和操作标记均为合成输入，不代表 AI 生成结果。</p><nav><a href="#works">项目</a><a href="#library">共享素材</a><a href="#models">模型样例</a></nav></header>
<section class="intro"><h3>第一次怎么走</h3><p>在 eVideo 的「项目」页选择一个具体文件夹，例如「纸灯书店」，不要选整包。进画布后改镜头 01 的一句话，再进「文档」打开该节点的 content.md，返回首页重开核对。要试侧栏＋，选择「从零开拍」。</p><p>原包用作母版，先复制到独立验收工作区再编辑。异常样例放在 exceptions，不混入正常作品。恢复：另解压一份 ZIP，不覆盖已有作品。</p></section>
<h2 id="works">项目索引</h2><nav>{' '.join(options)}</nav><br><div class="grid">{''.join(blocks)}</div>
<h2 id="library">共享素材</h2><p>library 内含六张原创几何首帧、1.5 秒合成提示音、文字通告及镜头表。{'另含 8 秒合成港湾预演 MP4。' if video else '当前物料未提供已核验的 MP4，本包不含视频。'} 可从 eVideo 素材页导入；项目中的首帧已随各自工程自包含。</p>
<h2 id="models">模型配置参考</h2><p>展开标题切换查看各组输入和预期。JSON 是设置页人工录入的对照样本，不是可执行供应商，也不是导入接口。不要填写真实 Key。</p>{''.join(modelBlocks)}<details><summary>表单错误与协议边界（{len(boundaries)} 项）</summary><table><thead><tr><th>场景</th><th>输入</th><th>预期</th></tr></thead><tbody>{cases}</tbody></table></details></main></html>''')


def build(output):
    output=output.resolve();allowed=(repo/'out'/'manualSamples').resolve()
    if allowed==output or allowed not in output.parents:raise ValueError('请使用项目 out/manualSamples 下的新子目录')
    if output.exists():raise FileExistsError(f'目标已存在，不覆盖：{output}')
    stories=json.loads((source/'stories.json').read_text(encoding='utf-8'))
    for story in stories:
        safeChild(story['name'])
        for board in story['boards']:safeChild(board['file'])
    videoSource=repo/'toonflow/apps/web/public/studioMedia/harborPreview.mp4';video=videoSource.is_file()
    if video and hashlib.sha256(videoSource.read_bytes()).hexdigest()!='04466a13b6dfff6528b9b6cbe42b354b9e739a5dc5f0f744364cbc13ead7018a':raise ValueError('随附合成视频摘要不匹配，停止生成')
    output.mkdir(parents=True);root=output/'pack';library=root/'library';images=library/'图片';sounds=library/'声音';sounds.mkdir(parents=True)
    for key,name in artNames.items():artwork(key,images/(name+'.png'))
    chime(sounds/'站台提示音.wav')
    note(library/'交接'/'录音通告.txt','合成录音通告\n素材：站台提示音.wav\n00:00.000 低音提示，00:00.600 高音发车，长度 1.5 秒。')
    note(library/'交接'/'素材索引.csv','名称,类别,观察点\n书店橱窗,图片,暖色纸灯\n冷色玻璃,图片,青绿轮廓\n暖色玻璃,图片,琥珀反射\n站台提示音,音频,先低后高')
    if video:
        (library/'预演').mkdir();shutil.copyfile(videoSource,library/'预演/港湾预演.mp4')
    summaries=[writeProject(story,root/('exceptions' if story['group']=='异常' else 'projects')/story['name'],library,video) for story in stories]
    sets,boundaries=catalogPacks(root);guide(root,stories,summaries,sets,boundaries,video)
    writeJson(root/'清单.json',{'version':1,'synthetic':True,'videoIncluded':video,'modelScenarios':len(sets),'boundaryCases':len(boundaries),'projects':[{**item,'folder':item['folder'].relative_to(root).as_posix(),'cover':item['cover'].as_posix() if item['cover'] else None} for item in summaries]})
    hashes={path.relative_to(root).as_posix():hashlib.sha256(path.read_bytes()).hexdigest() for path in sorted(root.rglob('*')) if path.is_file()}
    writeJson(root/'文件摘要.json',hashes)
    with zipfile.ZipFile(output/'eVideo人工验收样例.zip','x',zipfile.ZIP_DEFLATED) as archive:
        for path in sorted(root.rglob('*')):
            if path.is_file() or not any(path.iterdir()):
                entry=zipfile.ZipInfo.from_file(path,path.relative_to(root).as_posix());entry.date_time=(1980,1,1,0,0,0)
                archive.writestr(entry,path.read_bytes() if path.is_file() else b'',compress_type=zipfile.ZIP_DEFLATED)
    print(root);print(f"{len(stories)} 个场景，{sum(item['boards'] for item in summaries)} 张画布，{sum(item['nodes'] for item in summaries)} 个节点，{sum(item['edges'] for item in summaries)} 条连线。")


if __name__=='__main__':
    parser=argparse.ArgumentParser(description='生成离线人工验收项目和合成素材，不启动服务、不写真实设置。')
    parser.add_argument('--output',type=Path,default=repo/'out/manualSamples'/datetime.now().strftime('review-%Y%m%d-%H%M%S'))
    build(parser.parse_args().output)
