"""Local servers of static files."""
import functools
import sys
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


class QuietServer(ThreadingHTTPServer):
    def handle_error(self, request, client_address):
        # A browser that leaves a page drops its downloads. Anything else is still shown.
        if not isinstance(sys.exception(), ConnectionError):
            super().handle_error(request, client_address)


class Server:
    def __init__(self, handler):
        self.http = QuietServer(('127.0.0.1', 0), handler)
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
