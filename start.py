"""Optional local launcher for BubblePaper.html. Run next to the extracted HTML."""
import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import subprocess
import sys
import webbrowser

def serve(page, port):
    data = Path(page).read_bytes()
    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            if self.path not in ("/", "/BubblePaper.html", "/BibblePaper.html", "/PaperDrop.html"):
                self.send_error(404)
                return
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
        def log_message(self, *args):
            pass
    return ThreadingHTTPServer(("127.0.0.1", port), Handler)

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--page", type=Path, default=Path(__file__).with_name("BubblePaper.html"))
    parser.add_argument("--port", type=int, default=47863)
    args = parser.parse_args()
    with serve(args.page, args.port) as server:
        address = f"http://127.0.0.1:{server.server_port}/"
        print(f"BubblePaper · {address}   (Ctrl+C to stop)", flush=True)
        opened = False
        if sys.platform == "darwin":
            for app in ("Google Chrome", "Microsoft Edge"):
                if subprocess.run(["open","-Ra",app],capture_output=True).returncode == 0:
                    opened = subprocess.run(["open","-a",app,address]).returncode == 0
                    if opened:
                        break
        if not opened:
            webbrowser.open(address)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
