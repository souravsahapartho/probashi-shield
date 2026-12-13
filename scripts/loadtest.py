import argparse
import json
import statistics
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor

PATHS = [
    "/api/health",
    "/api/costs",
    "/api/agencies?q=RL1857",
    "/api/agencies?q=overseas",
]


def hit(url: str) -> tuple[float, int]:
    start = time.perf_counter()
    try:
        with urllib.request.urlopen(url, timeout=10) as r:
            r.read()
            code = r.status
    except Exception:
        code = 0
    return (time.perf_counter() - start) * 1000, code


def run(base: str, path: str, total: int, workers: int) -> dict:
    url = base.rstrip("/") + path
    hit(url)
    start = time.perf_counter()
    with ThreadPoolExecutor(workers) as pool:
        results = list(pool.map(hit, [url] * total))
    wall = time.perf_counter() - start
    times = sorted(t for t, _ in results)
    ok = sum(1 for _, c in results if c == 200)
    return {
        "path": path,
        "requests": total,
        "concurrency": workers,
        "ok": ok,
        "rps": round(total / wall, 1),
        "p50_ms": round(statistics.median(times), 1),
        "p95_ms": round(times[int(len(times) * 0.95) - 1], 1),
        "max_ms": round(times[-1], 1),
    }


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("base", nargs="?", default="http://127.0.0.1:8000")
    ap.add_argument("-n", type=int, default=500)
    ap.add_argument("-c", type=int, default=20)
    args = ap.parse_args()
    rows = [run(args.base, p, args.n, args.c) for p in PATHS]
    print(json.dumps(rows, indent=2))
    print("| Endpoint | Requests | Concurrency | OK | Req/s | p50 ms | p95 ms |")
    print("| --- | --- | --- | --- | --- | --- | --- |")
    for r in rows:
        print(
            f"| `{r['path']}` | {r['requests']} | {r['concurrency']} | {r['ok']} | {r['rps']} "
            f"| {r['p50_ms']} | {r['p95_ms']} |"
        )


if __name__ == "__main__":
    main()
