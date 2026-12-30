"""The server must only expose web/ and data/, and must require the password on every method."""
import base64, http.client, pathlib, shutil, sys, tempfile, threading

sys.path.insert(0, str(pathlib.Path(__file__).parent.parent))
import server

root = pathlib.Path(tempfile.mkdtemp())
for name in ("web/index.html", "data/index.json", ".env"):
    (root / name).parent.mkdir(exist_ok=True)
    (root / name).write_text("SECRET" if name == ".env" else "ok")
server.HERE = root
server.Handler.log_message = lambda *a: None
httpd = server.ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
threading.Thread(target=httpd.serve_forever, daemon=True).start()


def ask(method, path, password=None):
    c = http.client.HTTPConnection("127.0.0.1", httpd.server_port, timeout=5)
    auth = {"Authorization": "Basic " + base64.b64encode(f"x:{password}".encode()).decode()} if password else {}
    c.request(method, path, headers=auth)
    r = c.getresponse()
    return r.status, r.read()


try:
    for ok in ("/", "/web/index.html", "/web/index.html?v=1", "/data/index.json", "/api/status"):
        assert ask("GET", ok)[0] == 200, ok
    for bad in ("/.env", "/web/../.env", "/web/%2e%2e/.env", "/data/..%2f.env", "/web/..%5c.env", "/server.py", "/web/", "/data/"):
        for method in ("GET", "HEAD"):
            status, body = ask(method, bad)
            assert status == 404 and b"SECRET" not in body, (method, bad, status)
    server.DEMO_PASSWORD = "long-password"
    for method in ("GET", "HEAD"):
        assert ask(method, "/web/index.html")[0] == 401, method
        assert ask(method, "/web/index.html", "wrong")[0] == 401, method
        assert ask(method, "/web/index.html", "long-password")[0] == 200, method
    print("test_server ok")
finally:
    httpd.shutdown()
    shutil.rmtree(root)
