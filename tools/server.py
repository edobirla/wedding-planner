#!/usr/bin/env python3
"""Server locale per il Mac: serve l'app e aggiunge due cose che il browser da solo non può fare.

  POST /api/youtube   {"url": ...}  -> scarica l'audio da YouTube e lo restituisce in mp3
  POST /api/export?root=&dir=&name=&start=&end=&dur=   (corpo = mp3)
                       -> salva la canzone (tagliata) in ~/Desktop/<root>/<dir>/<name>.mp3
  POST /api/open?root= -> apre la cartella nel Finder

Avvio:  python3 tools/server.py   poi apri http://localhost:8080
Serve:  pip3 install yt-dlp imageio-ffmpeg
"""
import json, os, re, subprocess, sys, tempfile, urllib.parse
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path

import imageio_ffmpeg
import yt_dlp

PORT = int(os.environ.get('PORT', 8080))
ROOT = Path(__file__).resolve().parent.parent
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
DESKTOP = Path.home() / 'Desktop'
ORIGINS = {f'http://localhost:{PORT}', f'http://127.0.0.1:{PORT}'}


def clean(name):
    """Nome sicuro per un file o una cartella (niente percorsi)."""
    name = re.sub(r'[\\/:*?"<>|\x00-\x1f]', ' ', name or '').strip(' .')
    return re.sub(r'\s+', ' ', name)[:120] or 'senza nome'


def youtube(url):
    tmp = tempfile.mkdtemp()
    opts = {
        'format': 'bestaudio/best', 'noplaylist': True, 'quiet': True, 'noprogress': True, 'no_warnings': True,
        'outtmpl': f'{tmp}/%(id)s.%(ext)s', 'ffmpeg_location': FFMPEG,
        'postprocessors': [{'key': 'FFmpegExtractAudio', 'preferredcodec': 'mp3', 'preferredquality': '192'}],
    }
    with yt_dlp.YoutubeDL(opts) as y:
        info = y.extract_info(url, download=True)
    path = Path(tmp) / f"{info['id']}.mp3"
    data = path.read_bytes()
    path.unlink()
    os.rmdir(tmp)
    return data, info.get('title') or 'Senza titolo', info.get('duration') or 0


def export(q, body):
    folder = DESKTOP / clean(q['root']) / clean(q['dir'])
    folder.mkdir(parents=True, exist_ok=True)
    out = folder / f"{clean(q['name'])}.mp3"
    start, end, dur = float(q.get('start') or 0), float(q.get('end') or 0), float(q.get('dur') or 0)
    trimmed = start > 0.05 or (end and dur and end < dur - 0.05)
    with tempfile.NamedTemporaryFile(suffix='.mp3') as src:
        src.write(body)
        src.flush()
        cmd = [FFMPEG, '-y', '-loglevel', 'error', '-ss', str(start), '-i', src.name]
        if end:
            cmd += ['-t', str(end - start)]
        if trimmed:
            # Tagliata: piccola dissolvenza ai bordi per non avere colpi secchi.
            length = (end or dur) - start
            fades = [f'afade=t=in:d=0.4'] if start > 0.05 else []
            if end and dur and end < dur - 0.05:
                fades.append(f'afade=t=out:st={max(0, length - 2):.2f}:d=2')
            cmd += ['-af', ','.join(fades), '-c:a', 'libmp3lame', '-b:a', '192k']
        else:
            cmd += ['-c', 'copy']
        cmd += ['-metadata', f"title={q['name']}", str(out)]
        subprocess.run(cmd, check=True)
    return str(out)


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=str(ROOT), **k)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def reply(self, code, data=b'', ctype='application/json', headers=None):
        self.send_response(code)
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(data)))
        for k, v in (headers or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.path == '/api/ping':
            return self.reply(200, b'{"ok":true}')
        super().do_GET()

    def do_POST(self):
        # Solo l'app stessa può chiamare il server (non altri siti aperti nel browser).
        if self.headers.get('Origin') not in ORIGINS:
            return self.reply(403, b'{"error":"origine non ammessa"}')
        u = urllib.parse.urlparse(self.path)
        q = {k: v[0] for k, v in urllib.parse.parse_qs(u.query).items()}
        body = self.rfile.read(int(self.headers.get('Content-Length') or 0))
        try:
            if u.path == '/api/youtube':
                data, title, dur = youtube(json.loads(body)['url'])
                return self.reply(200, data, 'audio/mpeg', {'X-Title': urllib.parse.quote(title), 'X-Duration': str(dur)})
            if u.path == '/api/export':
                return self.reply(200, json.dumps({'file': export(q, body)}).encode())
            if u.path == '/api/open':
                subprocess.run(['open', str(DESKTOP / clean(q['root']))])
                return self.reply(200, b'{}')
            return self.reply(404, b'{}')
        except Exception as e:  # l'errore arriva all'app e viene mostrato
            print(e, file=sys.stderr)
            return self.reply(500, json.dumps({'error': str(e)[:300]}).encode())


if __name__ == '__main__':
    print(f'App su http://localhost:{PORT}  (ffmpeg: {FFMPEG})')
    ThreadingHTTPServer(('127.0.0.1', PORT), Handler).serve_forever()
