# Makes build/icon.png (1024 px) from tools/icon.html. Needs Python with playwright and cairocffi.
import http.server, threading, functools, base64, io, cairocffi as cairo
from playwright.sync_api import sync_playwright
root = __file__.rsplit('/tools/', 1)[0]
H = functools.partial(http.server.SimpleHTTPRequestHandler, directory=root); H.log_message = lambda *a: None
http.server.SimpleHTTPRequestHandler.extensions_map['.js'] = 'text/javascript'
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 8131), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    g = b.new_page(viewport={'width': 1024, 'height': 1024}); g.goto('http://127.0.0.1:8131/tools/icon.html'); g.wait_for_function('document.title=="ready"', timeout=60000)
    king = base64.b64decode(g.evaluate("document.getElementById('c').toDataURL().split(',')[1]")); b.close()
S = 1024; s = cairo.ImageSurface(cairo.FORMAT_ARGB32, S, S); x = cairo.Context(s)
def tile(r, m):
    x.new_path(); x.arc(m + r, m + r, r, 3.1416, 4.7124); x.arc(S - m - r, m + r, r, 4.7124, 6.2832); x.arc(S - m - r, S - m - r, r, 0, 1.5708); x.arc(m + r, S - m - r, r, 1.5708, 3.1416); x.close_path()
tile(200, 40); x.save(); x.clip()
gr = cairo.LinearGradient(0, 0, S, 0)
for o, c in [(0, '#8ed6ff'), (.38, '#8ed6ff'), (.5, '#f9bdb0'), (.62, '#3d3296'), (1, '#1c1a57')]: gr.add_color_stop_rgb(o, *[int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)])
x.set_source(gr); x.paint()
import random; random.seed(4)
for _ in range(40):
    px = random.uniform(.62, .97) * S; x.arc(px, random.uniform(.06, .94) * S, random.uniform(2, 5), 0, 6.3); x.set_source_rgba(1, 1, 1, .8); x.fill()
x.set_source_rgba(.11, .09, .28, .28); x.save(); x.translate(S / 2, S * .865); x.scale(1, .22); x.arc(0, 0, S * .25, 0, 6.3); x.restore(); x.fill()
k = cairo.ImageSurface.create_from_png(io.BytesIO(king)); x.set_source_surface(k, 0, 0); x.paint(); x.restore()
s.write_to_png(root + '/build/icon.png'); print('wrote build/icon.png')
