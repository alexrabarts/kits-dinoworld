"""Give every script and style file a version in its address in index.html.

Browsers keep files from GitHub Pages for 10 minutes. Without this, a player who comes back just after an
update can get some old files and some new ones, and the game does not start.
Use --check to find out if index.html is out of date, and change nothing.
"""
import hashlib, json, pathlib, re, sys

root = pathlib.Path(__file__).parent
page = root / "index.html"
old = page.read_text()
version = lambda f: hashlib.sha256((root / f).read_bytes()).hexdigest()[:10]
files = sorted(f"js/{p.name}" for p in (root / "js").glob("*.js")) + sorted(f"models/{p.name}" for p in (root / "models").glob("*.bin")) + sorted(f"tex/{p.name}" for p in (root / "tex").glob("*.webp"))


def imports(m):
    data = json.loads(m[2])
    keep = {k: v for k, v in data["imports"].items() if not k.startswith(("./js/", "./models/", "./tex/"))}
    data["imports"] = keep | {f"./{f}": f"./{f}?v={version(f)}" for f in files}
    return m[1] + json.dumps(data, separators=(",", ":")) + m[3]


new = re.sub(r'(<script type="importmap">)(.*?)(</script>)', imports, old, flags=re.S)
new = re.sub(r'"(js/main\.js|css/style\.css)(\?v=\w+)?"', lambda m: f'"{m[1]}?v={version(m[1])}"', new)
# What the loading bar waits for: our scripts and three.js, and the models that the game needs before it can start.
late = {"girl.bin", "voice.bin"}
weigh = lambda pattern: sum(p.stat().st_size for p in (root / "tex").glob(pattern))
need = {"files": len(list((root / "js").glob("*.js"))) + 1, "bytes": sum(p.stat().st_size for p in (root / "models").glob("*.bin") if p.name not in late) + weigh("*512.webp") + weigh("leaf*.webp"), "more": weigh("*1024.webp") - weigh("*512.webp")}  # a computer gets the big textures
for name, n in need.items():
    new = re.sub(rf'(id="play"[^>]*data-{name}=")\d+', lambda m: m[1] + str(n), new)
if "--check" in sys.argv:
    sys.exit("index.html is out of date: run `just stamp`" if new != old else 0)
page.write_text(new)
