"""Servidor local para probar la app (sirve app/ y hace de puente hacia la hoja en /hoja.csv).
Uso (desde la carpeta del proyecto): python3 herramientas/servidor.py   ->  http://localhost:8080
"""
import http.server, os, re, urllib.request

PORT = int(os.environ.get('PORT', 8080))
APP = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'app')
js = open(os.path.join(APP, 'hoja.js'), encoding='utf-8').read()
HOJA_ID = re.search(r"HOJA_ID = '([^']+)'", js)[1]
HOJA_GID = re.search(r"HOJA_GID = '([^']+)'", js)[1]
URL = f'https://docs.google.com/spreadsheets/d/{HOJA_ID}/export?format=csv&gid={HOJA_GID}'

class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=APP, **k)
    def do_GET(self):
        if self.path.split('?')[0] == '/hoja.csv':
            try:
                with urllib.request.urlopen(URL, timeout=15) as r: body = r.read()
                self.send_response(200)
                self.send_header('Content-Type', 'text/csv; charset=utf-8')
                self.send_header('Cache-Control', 'no-store')
                self.end_headers(); self.wfile.write(body)
            except Exception as e:
                self.send_error(502, str(e))
            return
        super().do_GET()
    def end_headers(self):
        if not self.path.startswith('/hoja.csv'): self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

http.server.ThreadingHTTPServer(('0.0.0.0', PORT), H).serve_forever()
