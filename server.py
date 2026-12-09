import argparse
import json
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

from openpyxl import load_workbook


ROOT = Path(__file__).resolve().parent


def load_sales():
    workbook = load_workbook(ROOT / "Tokokita.xlsx", read_only=True, data_only=True)
    try:
        rows = workbook["Toko"].iter_rows(max_col=12, values_only=True)
        next(rows)
        return [
            {"date": date.date().isoformat(), "code": str(int(code)), "product": product,
             "category": category, "city": city, "revenue": revenue, "cost": cost}
            for date, code, product, category, _, qty, _, _, revenue, cost, _, city in rows
            if isinstance(date, datetime) and code is not None and qty is not None
            and revenue is not None and cost is not None
        ]
    finally:
        workbook.close()


class DashboardHandler(BaseHTTPRequestHandler):
    def do_GET(self):
        route = urlsplit(self.path).path
        assets = {
            "/": ("index.html", "text/html; charset=utf-8"),
            "/styles.css": ("styles.css", "text/css; charset=utf-8"),
            "/app.js": ("app.js", "text/javascript; charset=utf-8"),
        }
        if route == "/api/sales":
            body = self.server.sales_json
            mime = "application/json"
        elif route in assets:
            filename, mime = assets[route]
            body = (ROOT / filename).read_bytes()
        else:
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Dashboard TokoKita")
    parser.add_argument("--port", type=int, default=8000)
    args = parser.parse_args()
    with ThreadingHTTPServer(("127.0.0.1", args.port), DashboardHandler) as server:
        server.sales_json = json.dumps(load_sales(), ensure_ascii=False).encode("utf-8")
        print(f"Dashboard TokoKita: http://127.0.0.1:{args.port}", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
