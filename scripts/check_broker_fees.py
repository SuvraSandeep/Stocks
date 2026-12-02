"""Weekly watcher for Indian broker pricing pages (no external dependencies)."""
import html
import json
import os
import re
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SNAP_PATH = os.path.join(ROOT, ".github", "fee_snapshots.json")
REPORT_PATH = os.path.join(ROOT, "fee_diff_report.md")

PAGES = {
    "ZERODHA": "https://zerodha.com/charges/",
    "INDMONEY": "https://www.indmoney.com/pricing",
    "GROWW": "https://groww.in/pricing",
    "DHAN": "https://dhan.co/pricing/",
    "ANGELONE": "https://www.angelone.in/pricing",
    "UPSTOX": "https://upstox.com/brokerage-charges/",
}

FEE_RE = re.compile(r"(brokerage|intraday|delivery|dp\s*charge|depository|₹\s*\d+|\d+(?:\.\d+)?\s*%)", re.I)


def extract_fee_lines(raw_html: str) -> list[str]:
    cleaned = re.sub(r"(?is)<(script|style|noscript)[^>]*>.*?</\1>", " ", raw_html)
    cleaned = re.sub(r"(?i)<(br|p|div|li|tr|h[1-6]|td|th)[^>]*>", "\n", cleaned)
    cleaned = re.sub(r"<[^>]+>", " ", cleaned)
    cleaned = html.unescape(cleaned)
    lines = []
    seen = set()
    for line in cleaned.splitlines():
        norm = re.sub(r"\s+", " ", line).strip()
        if 8 <= len(norm) <= 180 and FEE_RE.search(norm) and norm not in seen:
            seen.add(norm)
            lines.append(norm)
    return lines[:80]


def fetch_page(url: str) -> tuple[bool, list[str] | str]:
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (compatible; FeeWatcher/1.0)"})
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            raw = resp.read().decode("utf-8", errors="ignore")
        lines = extract_fee_lines(raw)
        if not lines:
            return False, "No fee lines extracted (page may require JS rendering)"
        return True, lines
    except Exception as exc:
        return False, str(exc)


def main() -> None:
    prev = {}
    if os.path.exists(SNAP_PATH):
        with open(SNAP_PATH, "r", encoding="utf-8") as f:
            prev = json.load(f)

    next_snap = dict(prev)
    diffs = []
    warnings = []

    for broker, url in PAGES.items():
        ok, res = fetch_page(url)
        if not ok:
            warnings.append(f"- **{broker}** ({url}): {res}")
            continue
        old_lines = prev.get(broker, [])
        if old_lines and old_lines != res:
            added = [x for x in res if x not in old_lines][:8]
            removed = [x for x in old_lines if x not in res][:8]
            if added or removed:
                part = [f"### {broker} ({url})"]
                if added:
                    part.append("**Added / Updated:**\n" + "\n".join(f"- `{x}`" for x in added))
                if removed:
                    part.append("**Removed:**\n" + "\n".join(f"- `{x}`" for x in removed))
                diffs.append("\n".join(part))
        next_snap[broker] = res

    os.makedirs(os.path.dirname(SNAP_PATH), exist_ok=True)
    with open(SNAP_PATH, "w", encoding="utf-8") as f:
        json.dump(next_snap, f, indent=2, ensure_ascii=False)

    changed = bool(diffs)
    report_parts = []
    if diffs:
        report_parts.append("## Broker Fee Page Changes Detected\n\n" + "\n\n".join(diffs))
    if warnings:
        report_parts.append("## Fetch Warnings\n\n" + "\n".join(warnings))
    if report_parts:
        report_parts.append("\nUpdate `brokers.json` if any brokerage or DP charge changed.")
        with open(REPORT_PATH, "w", encoding="utf-8") as f:
            f.write("\n\n".join(report_parts) + "\n")

    gh_out = os.environ.get("GITHUB_OUTPUT")
    if gh_out:
        with open(gh_out, "a", encoding="utf-8") as f:
            f.write(f"changed={'true' if changed else 'false'}\n")

    print(f"Checked {len(PAGES)} brokers. Changes: {len(diffs)}, Warnings: {len(warnings)}")


if __name__ == "__main__":
    main()
