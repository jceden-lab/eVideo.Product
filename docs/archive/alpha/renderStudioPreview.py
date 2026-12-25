"""Explicit offline packaging step; run with Python 3.10, PyMuPDF 1.28.2, Pillow 12.2.0 and PyAV 17.0.1.
Only compiles the eVideo-owned geometric scene to a silent 8-second 640x360 MP4. No credentials or external input.
"""
from pathlib import Path
import io, json, re, hashlib
import av, pymupdf, PIL
from PIL import Image


def main():
    if (av.__version__, pymupdf.__version__, PIL.__version__) != ('17.0.1','1.28.2','12.2.0'):
        raise RuntimeError('Use the reviewed offline media toolchain')
    web = Path(__file__).resolve().parents[1] / 'toonflow/apps/web'
    art = (web/'src/components/studio/studioArtwork.ts').read_text(encoding='utf8')
    gradients = json.loads(re.search(r'const gradients = (.*?);\n', art).group(1))
    scenes = json.loads(art.split('const scenes: Record<string, string> = ',1)[1].split(';\nexport',1)[0])
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="960" height="495" viewBox="0 0 640 330"><defs>{gradients}</defs>{scenes["harbor"]}</svg>'
    with pymupdf.open(stream=svg.encode(),filetype='svg') as doc:
        image = Image.open(io.BytesIO(doc[0].get_pixmap(alpha=False).tobytes('png'))).convert('RGB')
    folder=web/'public/studioMedia';folder.mkdir(parents=True,exist_ok=True);output=folder/'harborPreview.mp4'
    with av.open(str(output),'w',options={'movflags':'+faststart'}) as file:
        video=file.add_stream('libx264', rate=24);video.width=640;video.height=360;video.pix_fmt='yuv420p';video.options={'crf':'20','preset':'medium','threads':'1'}
        for n in range(192):
            # Three editorial beats: establish the harbour, cut to the lantern, then open the horizon.
            if n < 72: z, anchor = 1.02+.07*n/72, .65
            elif n < 120: z, anchor = 1.62+.09*(n-72)/48, .73
            else: z, anchor = 1.24-.14*(n-120)/72, .58
            w=880/z; h=w*9/16; x=(image.width-w)*anchor; y=(image.height-h)*.55
            crop=image.resize((640,360),Image.Resampling.BICUBIC,box=(x,y,x+w,y+h));frame=av.VideoFrame.from_image(crop)
            for packet in video.encode(frame):file.mux(packet)
        for packet in video.encode():file.mux(packet)
    with av.open(str(output)) as f:
        assert len(f.streams.audio)==0 and sum(1 for _ in f.decode(video=0))==192
    print('8s silent MP4, SHA-256:',hashlib.sha256(output.read_bytes()).hexdigest())

if __name__ == '__main__':main()
