"""Local servers: static files, and a fake GitHub API holding one repository."""
import base64
import functools
import json
import sys
import threading
from datetime import date, timedelta
from http.server import BaseHTTPRequestHandler, SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlsplit


class QuietServer(ThreadingHTTPServer):
    def handle_error(self, request, client_address):
        # A browser that leaves a page drops its downloads. Anything else is still shown.
        if not isinstance(sys.exception(), ConnectionError):
            super().handle_error(request, client_address)


class Server:
    def __init__(self, handler, port=0):
        self.http = QuietServer(('127.0.0.1', port), handler)
        self.port = self.http.server_address[1]
        threading.Thread(target=self.http.serve_forever, daemon=True).start()

    def close(self):
        self.http.shutdown()
        self.http.server_close()


class QuietFiles(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')  # offline, only the service worker may answer
        super().end_headers()


def static(folder, before=lambda path: None):
    """"before" is called with the path of each file asked for: it can wait, or raise a ConnectionError to lose the connection."""
    class Files(QuietFiles):
        def do_GET(self):
            before(self.path)
            super().do_GET()

    return Server(functools.partial(Files, directory=str(folder)))


class FakeGitHub:
    def __init__(self):
        self.private, self.content, self.sha, self.uploads, self.tokens, self.port, self.photos = True, None, 0, 0, set(), 0, {}
        self.start()

    def start(self):
        hub = self

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass

            def reply(self, status, body=None):
                data = json.dumps(body or {}).encode()
                self.send_response(status)
                self.send_header('Access-Control-Allow-Origin', '*')
                self.send_header('Access-Control-Allow-Headers', 'authorization, content-type')
                self.send_header('Access-Control-Allow-Methods', 'GET, PUT, DELETE')
                self.send_header('Content-Length', str(len(data)))
                self.end_headers()
                self.wfile.write(data)

            def do_OPTIONS(self):
                self.reply(200)

            def do_GET(self):
                hub.tokens.add(self.headers['Authorization'])
                if self.path == '/repos/example/home-data':
                    self.reply(200, {'private': hub.private})
                elif self.path.endswith('/contents/garden-home.json') and hub.content:
                    self.reply(200, {'content': hub.content, 'sha': str(hub.sha)})
                elif self.path == '/repos/example/home-data/git/trees/HEAD:photos' and hub.photos:
                    self.reply(200, {'tree': [{'path': name, 'sha': f'sha-{name}'} for name in hub.photos]})
                elif self.photo in hub.photos:
                    self.reply(200, {'content': hub.photos[self.photo]})
                else:
                    self.reply(404)

            @property
            def photo(self):
                return self.path.partition('/contents/photos/')[2]

            def do_DELETE(self):
                body = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
                found = self.photo in hub.photos and body['sha'] == f'sha-{self.photo}'
                if found:
                    del hub.photos[self.photo]
                self.reply(200 if found else 404)

            def do_PUT(self):
                body = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
                if self.photo:
                    hub.photos[self.photo] = body['content']
                    self.reply(201)
                    return
                if hub.content and body.get('sha') != str(hub.sha):
                    self.reply(409)
                    return
                hub.content, hub.sha, hub.uploads = body['content'], hub.sha + 1, hub.uploads + 1
                self.reply(200)

        self.server = Server(Handler, self.port)
        self.port = self.server.port

    def stop(self):
        self.server.close()

    @property
    def data(self):
        return json.loads(base64.b64decode(self.content))

    @data.setter
    def data(self, value):
        self.content, self.sha = base64.b64encode(json.dumps(value).encode()).decode(), self.sha + 1


class FakeWeather:
    """Open-Meteo: a frost in two days, and five years with frosts until 14 April and from 18 November."""

    def __init__(self):
        self.asked, weather = [], self

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass

            def do_GET(self):
                url = urlsplit(self.path)
                query = {name: values[0] for name, values in parse_qs(url.query).items()}
                weather.asked.append((url.path, query['latitude'], query['longitude']))
                if url.path == '/v1/archive':
                    start, end = (date.fromisoformat(query[name]) for name in ('start_date', 'end_date'))
                    days = [start + timedelta(i) for i in range((end - start).days + 1)]
                    daily = {'temperature_2m_min': [-2 if (day.month, day.day) in ((4, 14), (11, 18)) else 6 for day in days]}
                else:
                    days = [date.today() + timedelta(i) for i in range(-7, 7)]
                    daily = {'temperature_2m_min': [-3 if i == 9 else 5 for i in range(14)], 'temperature_2m_max': [12] * 14, 'precipitation_sum': [0] * 14}
                data = json.dumps({'daily': {'time': [str(day) for day in days], **daily}}).encode()
                self.send_response(200)
                self.send_header('Access-Control-Allow-Origin', '*')
                self.send_header('Content-Length', str(len(data)))
                self.end_headers()
                self.wfile.write(data)

        self.server = Server(Handler)
        self.port = self.server.port

    def stop(self):
        self.server.close()
