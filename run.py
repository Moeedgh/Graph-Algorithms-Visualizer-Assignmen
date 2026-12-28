"""
run.py — Local Zero-Dependency Python Runner for Graph Algorithms Visualizer
============================================================================
Starts a lightweight local HTTP server using Python's standard library,
opens the visualizer in your default browser, and dynamically reloads
`algorithms.py` on every run so you never have to restart the server
after editing your code.

Usage:
    python run.py
    python run.py --port 8000 --no-browser
"""

import argparse
import copy
import importlib.util
import json
import math
import mimetypes
import os
import socket
import sys
import threading
import traceback
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

import helpers

ROOT_DIR = os.path.dirname(os.path.abspath(__file__))
WEB_DIR = os.path.join(ROOT_DIR, "web")
ALGO_FILE = os.path.join(ROOT_DIR, "algorithms.py")
RUN_LOCK = threading.Lock()


def sanitize_json(value):
    """Converts float('inf') / NaN into JSON-safe sentinel strings recursively."""
    if isinstance(value, float):
        if math.isinf(value) or math.isnan(value):
            return "Infinity"
        return value
    if isinstance(value, list):
        return [sanitize_json(item) for item in value]
    if isinstance(value, tuple):
        return [sanitize_json(item) for item in value]
    if isinstance(value, dict):
        return {str(k): sanitize_json(v) for k, v in value.items()}
    return value


def format_student_error(exc):
    """Extracts a concise, student-friendly error message with line number in algorithms.py."""
    if isinstance(exc, SyntaxError):
        line = exc.lineno if exc.lineno is not None else "?"
        msg = exc.msg or str(exc)
        return f"SyntaxError in algorithms.py (line {line}): {msg}"

    tb_frames = traceback.extract_tb(exc.__traceback__)
    algo_frame = None
    for frame in reversed(tb_frames):
        if os.path.abspath(frame.filename) == os.path.abspath(ALGO_FILE):
            algo_frame = frame
            break

    err_type = type(exc).__name__
    if algo_frame is not None:
        return f"{err_type} in algorithms.py (line {algo_frame.lineno}): {exc}"
    return f"{err_type}: {exc}"


def load_student_module():
    """Freshly loads `algorithms.py` from disk so edits apply immediately."""
    if ROOT_DIR not in sys.path:
        sys.path.insert(0, ROOT_DIR)

    spec = importlib.util.spec_from_file_location("student_algorithms", ALGO_FILE)
    if spec is None or spec.loader is None:
        raise RuntimeError("Could not locate algorithms.py.")

    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def extract_order_list(raw):
    if isinstance(raw, (list, tuple)):
        return list(raw)
    if isinstance(raw, dict) and isinstance(raw.get("order"), (list, tuple)):
        return list(raw["order"])
    return None


def normalize_edge(item):
    if isinstance(item, helpers.Edge):
        return {"u": int(item.u), "v": int(item.v), "weight": item.weight}
    if isinstance(item, dict) and "u" in item and "v" in item:
        w = item.get("weight", item.get("w", 0))
        return {"u": int(item["u"]), "v": int(item["v"]), "weight": w}
    if isinstance(item, (list, tuple)) and len(item) >= 3:
        return {"u": int(item[0]), "v": int(item[1]), "weight": item[2]}
    return None


def build_fallback_traversal_steps(order, n):
    steps = []
    visited = [False] * n
    so_far = []
    for u in order:
        if isinstance(u, int) and 0 <= u < n:
            visited[u] = True
        so_far.append(u)
        steps.append({
            "action": "visit",
            "current": u,
            "frontier": [],
            "visited": list(visited),
            "order": list(so_far),
        })
    return steps


def build_fallback_kruskal_steps(edges):
    steps = []
    so_far = []
    total = 0
    for edge in edges:
        so_far.append(dict(edge))
        total += edge["weight"]
        steps.append({
            "action": "consider",
            "edge": dict(edge),
            "decision": "accepted",
            "selectedEdges": [dict(e) for e in so_far],
            "totalWeight": total,
        })
    return steps


def is_dfs_implemented(module):
    fn = getattr(module, "dfs", None)
    if not callable(fn):
        return False
    try:
        probe = fn([[0, 1], [1, 0]], 0)
        order = extract_order_list(probe)
        return bool(order and len(order) > 0)
    except Exception:
        return False


def execute_algorithm(algo, matrix, start):
    """Runs the selected student algorithm and returns a JSON-ready response dict."""
    if not isinstance(matrix, list) or len(matrix) == 0:
        return {"ok": False, "title": "Invalid Graph", "message": "Adjacency matrix is empty or invalid.", "variant": "error"}

    n = len(matrix)

    with RUN_LOCK:
        try:
            module = load_student_module()
        except Exception as exc:
            return {
                "ok": False,
                "title": "Error Loading algorithms.py",
                "message": format_student_error(exc),
                "variant": "error",
            }

        if algo in ("bfs", "dfs"):
            fn = getattr(module, algo, None)
            if not callable(fn):
                return {
                    "ok": False,
                    "title": "Missing Function",
                    "message": f"Function {algo}(matrix, start) was not found in algorithms.py.",
                    "variant": "error",
                }

            helpers._RECORDER.begin(algo, n, start)
            try:
                raw = fn(copy.deepcopy(matrix), start)
            except Exception as exc:
                helpers._RECORDER.finish()
                return {
                    "ok": False,
                    "title": f"Runtime Error in {algo}()",
                    "message": format_student_error(exc),
                    "variant": "error",
                }
            recorded = helpers._RECORDER.finish()

            if raw is None:
                return {
                    "ok": False,
                    "title": "Not Implemented",
                    "message": f"{algo.upper()} is not implemented yet. Complete {algo}() in algorithms.py.",
                    "variant": "warning",
                }

            order = extract_order_list(raw)
            if order is None:
                return {
                    "ok": False,
                    "title": "Invalid Return Format",
                    "message": f"{algo}() must return a list of visited vertices (order), e.g. [0, 1, 2, ...].",
                    "variant": "error",
                }

            steps = recorded if len(recorded) > 1 else build_fallback_traversal_steps(order, n)
            return {"ok": True, "result": {"order": order, "steps": steps}}

        if algo == "dijkstra":
            fn = getattr(module, "dijkstra", None)
            if not callable(fn):
                return {
                    "ok": False,
                    "title": "Missing Function",
                    "message": "Function dijkstra(matrix, start) was not found in algorithms.py.",
                    "variant": "error",
                }

            helpers._RECORDER.begin("dijkstra", n, start)
            try:
                raw = fn(copy.deepcopy(matrix), start)
            except Exception as exc:
                helpers._RECORDER.finish()
                return {
                    "ok": False,
                    "title": "Runtime Error in dijkstra()",
                    "message": format_student_error(exc),
                    "variant": "error",
                }
            recorded = helpers._RECORDER.finish()

            if raw is None:
                return {
                    "ok": False,
                    "title": "Not Implemented",
                    "message": "Dijkstra is not implemented yet. Complete dijkstra() in algorithms.py.",
                    "variant": "warning",
                }

            distances = None
            previous = None
            if isinstance(raw, (tuple, list)) and len(raw) == 2 and isinstance(raw[0], (list, tuple)) and isinstance(raw[1], (list, tuple)):
                distances = list(raw[0])
                previous = list(raw[1])
            elif isinstance(raw, dict):
                d = raw.get("distance", raw.get("distances"))
                p = raw.get("parent", raw.get("previous"))
                if isinstance(d, (list, tuple)) and isinstance(p, (list, tuple)):
                    distances = list(d)
                    previous = list(p)

            if distances is None or previous is None:
                return {
                    "ok": False,
                    "title": "Invalid Return Format",
                    "message": "dijkstra() must return (distance, parent) — two lists of length " + str(n) + ".",
                    "variant": "error",
                }

            if len(distances) != n or len(previous) != n:
                return {
                    "ok": False,
                    "title": "Invalid List Length",
                    "message": f"dijkstra() distance and parent lists must each have length {n}.",
                    "variant": "error",
                }

            return {
                "ok": True,
                "result": {
                    "distances": distances,
                    "previous": previous,
                    "steps": recorded,
                },
            }

        if algo == "kruskal":
            fn = getattr(module, "kruskal", None)
            if not callable(fn):
                return {
                    "ok": False,
                    "title": "Missing Function",
                    "message": "Function kruskal(matrix) was not found in algorithms.py.",
                    "variant": "error",
                }

            dfs_ready = is_dfs_implemented(module)
            orig_dfs = getattr(module, "dfs", None)
            dfs_was_called = False

            if callable(orig_dfs):
                def _dfs_spy(*args, **kwargs):
                    nonlocal dfs_was_called
                    dfs_was_called = True
                    return orig_dfs(*args, **kwargs)
                module.dfs = _dfs_spy

            helpers._RECORDER.begin("kruskal", n, None)
            try:
                raw = fn(copy.deepcopy(matrix))
            except Exception as exc:
                helpers._RECORDER.finish()
                if not dfs_ready:
                    return {
                        "ok": False,
                        "title": "DFS Required for Kruskal",
                        "message": "Kruskal cannot run because dfs() is not implemented yet. Complete dfs() in algorithms.py first.",
                        "variant": "warning",
                    }
                return {
                    "ok": False,
                    "title": "Runtime Error in kruskal()",
                    "message": format_student_error(exc),
                    "variant": "error",
                }
            finally:
                if orig_dfs is not None:
                    module.dfs = orig_dfs

            recorded = helpers._RECORDER.finish()

            if raw is None:
                if not dfs_ready:
                    return {
                        "ok": False,
                        "title": "Not Implemented",
                        "message": "Kruskal is not implemented yet, and it depends on dfs(). Complete dfs() first and then kruskal() in algorithms.py.",
                        "variant": "warning",
                    }
                return {
                    "ok": False,
                    "title": "Not Implemented",
                    "message": "Kruskal is not implemented yet. Complete kruskal() in algorithms.py.",
                    "variant": "warning",
                }

            if not dfs_ready:
                return {
                    "ok": False,
                    "title": "DFS Required for Kruskal",
                    "message": "Kruskal requires your dfs() function for cycle detection. Please complete dfs() in algorithms.py first.",
                    "variant": "warning",
                }

            raw_edges = None
            if isinstance(raw, (list, tuple)):
                raw_edges = list(raw)
            elif isinstance(raw, dict) and isinstance(raw.get("selectedEdges", raw.get("selected_edges")), (list, tuple)):
                raw_edges = list(raw.get("selectedEdges", raw.get("selected_edges")))

            if raw_edges is None:
                return {
                    "ok": False,
                    "title": "Invalid Return Format",
                    "message": "kruskal() must return a list of accepted Edge objects (selected_edges).",
                    "variant": "error",
                }

            has_any_edge = any(matrix[i][j] > 0 for i in range(n) for j in range(i + 1, n))
            if has_any_edge and not dfs_was_called:
                return {
                    "ok": False,
                    "title": "Cycle Detection Requirement",
                    "message": "Kruskal must call your dfs() function for cycle detection (Union-Find is not allowed). Update kruskal() in algorithms.py.",
                    "variant": "error",
                }

            normalized = []
            for item in raw_edges:
                edge_dict = normalize_edge(item)
                if edge_dict is not None:
                    normalized.append(edge_dict)

            total_weight = sum(e["weight"] for e in normalized)
            steps = recorded if len(recorded) > 0 else build_fallback_kruskal_steps(normalized)

            return {
                "ok": True,
                "result": {
                    "selectedEdges": normalized,
                    "totalWeight": total_weight,
                    "steps": steps,
                },
            }

        return {
            "ok": False,
            "title": "Unknown Algorithm",
            "message": f"Unsupported algorithm: {algo}",
            "variant": "error",
        }


class VisualizerHandler(BaseHTTPRequestHandler):
    def log_message(self, format_str, *args):
        # Keep terminal clean for students
        pass

    def _send_json(self, status_code, payload):
        body = json.dumps(sanitize_json(payload), allow_nan=False).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _serve_file(self, abs_path):
        if not os.path.isfile(abs_path):
            self.send_error(404, "File not found")
            return
        mime_type, _ = mimetypes.guess_type(abs_path)
        if not mime_type:
            mime_type = "application/octet-stream"
        if mime_type.startswith("text/") or mime_type in ("application/javascript", "application/json"):
            mime_type += "; charset=utf-8"

        with open(abs_path, "rb") as f:
            data = f.read()
        self.send_response(200)
        self.send_header("Content-Type", mime_type)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        path = urlparse(self.path).path

        if path == "/favicon.ico":
            self.send_response(204)
            self.end_headers()
            return

        if path == "/api/health":
            self._send_json(200, {"ok": True, "python": sys.version.split()[0]})
            return

        if path in ("/", "/index.html"):
            self._serve_file(os.path.join(WEB_DIR, "index.html"))
            return

        if path == "/how-to-do.html":
            self._serve_file(os.path.join(ROOT_DIR, "how-to-do.html"))
            return

        if path.startswith("/assets/"):
            rel = path[len("/assets/"):].lstrip("/")
            candidate = os.path.abspath(os.path.join(ROOT_DIR, "assets", rel))
            if candidate.startswith(os.path.abspath(os.path.join(ROOT_DIR, "assets"))):
                self._serve_file(candidate)
                return

        rel_web = path.lstrip("/")
        candidate = os.path.abspath(os.path.join(WEB_DIR, rel_web))
        if candidate.startswith(os.path.abspath(WEB_DIR)):
            self._serve_file(candidate)
            return

        self.send_error(404, "Not found")

    def do_POST(self):
        path = urlparse(self.path).path
        if path != "/api/run":
            self.send_error(404, "Unknown endpoint")
            return

        try:
            length = int(self.headers.get("Content-Length", "0"))
            raw_body = self.rfile.read(length).decode("utf-8")
            payload = json.loads(raw_body)
        except Exception as exc:
            self._send_json(400, {
                "ok": False,
                "title": "Bad Request",
                "message": f"Invalid JSON payload: {exc}",
                "variant": "error",
            })
            return

        algo = payload.get("algo")
        matrix = payload.get("matrix")
        start = payload.get("start", 0)
        response = execute_algorithm(algo, matrix, start)
        self._send_json(200, response)


def find_open_port(preferred_port):
    for port in range(preferred_port, preferred_port + 25):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
            sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            try:
                sock.bind(("127.0.0.1", port))
                return port
            except OSError:
                continue
    return 0


def main():
    parser = argparse.ArgumentParser(description="Run Graph Algorithms Visualizer (Python Edition)")
    parser.add_argument("--port", type=int, default=8000, help="Preferred local port (default: 8000)")
    parser.add_argument("--no-browser", action="store_true", help="Do not automatically open the browser")
    args = parser.parse_args()

    port = find_open_port(args.port)
    server = ThreadingHTTPServer(("127.0.0.1", port), VisualizerHandler)
    actual_port = server.server_address[1]
    url = f"http://127.0.0.1:{actual_port}/"

    print("============================================================")
    print("  Graph Algorithms Visualizer — Python Edition")
    print(f"  Running at: {url}")
    print("  Edit `algorithms.py`, save, and press Start/Step in the browser.")
    print("  Press Ctrl+C in this window to stop the server.")
    print("============================================================")

    if not args.no_browser:
        threading.Timer(0.5, lambda: webbrowser.open(url)).start()

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServer stopped.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
