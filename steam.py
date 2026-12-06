import json
import re
import struct
import tomllib
from pathlib import Path

ROOT = Path(__file__).parent
MEDIA = ROOT / "content" / "media.toml"
STEAM = next(p for p in [Path.home() / ".local/share/Steam", Path.home() / ".steam/steam"] if p.is_dir())


def binary_kv(b, i=0):
    out = {}
    while i < len(b):
        t = b[i]
        i += 1
        if t in (8, 11):
            return out, i
        j = b.index(0, i)
        key = b[i:j].decode("utf-8", "replace")
        i = j + 1
        if t == 0:
            value, i = binary_kv(b, i)
        elif t == 1:
            j = b.index(0, i)
            value = b[i:j].decode("utf-8", "replace")
            i = j + 1
        elif t in (2, 4, 6):
            value = struct.unpack_from("<i", b, i)[0]
            i += 4
        elif t == 3:
            value = struct.unpack_from("<f", b, i)[0]
            i += 4
        elif t in (7, 10):
            value = struct.unpack_from("<Q", b, i)[0]
            i += 8
        else:
            raise ValueError(f"unknown KeyValues type {t}")
        out[key] = value
    return out, i


def text_kv(s):
    tokens = re.findall(r'"((?:[^"\\]|\\.)*)"|([{}])', s)
    stack = [{}]
    key = None
    for text, brace in tokens:
        if brace == "{":
            child = {}
            stack[-1][key] = child
            stack.append(child)
            key = None
        elif brace == "}":
            stack.pop()
        elif key is None:
            key = text
        else:
            stack[-1][key] = text
            key = None
    return stack[0]


def achievements(account, app):
    stats = STEAM / "appcache" / "stats"
    schema_file = stats / f"UserGameStatsSchema_{app}.bin"
    if not schema_file.exists():
        return None
    schema = binary_kv(schema_file.read_bytes())[0].get(str(app), {}).get("stats", {})
    user_file = stats / f"UserGameStats_{account}_{app}.bin"
    user = binary_kv(user_file.read_bytes())[0].get("cache", {}) if user_file.exists() else {}
    unlocked = total = 0
    for stat_id, stat in schema.items():
        bits = stat.get("bits") if isinstance(stat, dict) else None
        if not bits:
            continue
        entry = user.get(stat_id)
        data = entry.get("data", 0) & 0xFFFFFFFF if isinstance(entry, dict) else 0
        total += len(bits)
        unlocked += sum((data >> int(b)) & 1 for b in bits)
    return (unlocked, total) if total else None


def main():
    (account,) = [p.name for p in (STEAM / "userdata").iterdir() if p.name.isdigit() and p.name != "0"]
    config = text_kv((STEAM / "userdata" / account / "config" / "localconfig.vdf").read_text(errors="replace"))
    apps = config["UserLocalConfigStore"]["Software"]["Valve"]["Steam"]["apps"]

    text = MEDIA.read_text()
    games = tomllib.loads(text)["games"]
    rows = []
    for g in games:
        app = g["steam"]
        minutes = apps.get(str(app), {}).get("Playtime")
        if minutes is not None:
            g["hours"] = max(g.get("hours", 0), round(int(minutes) / 60))
        a = achievements(account, app)
        if a:
            g["unlocked"], g["achievements"] = a
        fields = ", ".join(f"{k} = {json.dumps(v, ensure_ascii=False)}" for k, v in g.items())
        rows.append(f"  {{ {fields} }},")
        print(f"{g['name'][:36]:36} {g['hours']:4}h  " + (f"{a[0]}/{a[1]}" if a else "no achievements"))

    block = "games = [\n" + "\n".join(rows) + "\n]"
    MEDIA.write_text(re.sub(r"^games = \[\n.*?^\]", lambda m: block, text, count=1, flags=re.S | re.M))


if __name__ == "__main__":
    main()
