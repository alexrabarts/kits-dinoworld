# /// script
# requires-python = ">=3.10,<3.14"
# dependencies = ["kokoro-onnx==0.6.1"]
# ///
"""Record every spoken line into models/voice.bin. Run it with `just voice`. It needs macOS, for afconvert.

The voice is Kokoro-82M (Apache 2.0). It runs on this computer. The model files are kept in voice/.model, which git ignores.
voice.bin holds the size of a list, the list {sentence: [start, bytes]} as JSON, and then one small AAC file for each sentence.
"""
import json, os, pathlib, re, struct, subprocess, tempfile, urllib.request, wave
import numpy as np
from kokoro_onnx import Kokoro

HERE = pathlib.Path(__file__).parent
MODEL = pathlib.Path(os.environ.get("KOKORO_DIR", HERE / ".model"))
FROM = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/"
VOICE, SPEED = os.environ.get("VOICE", "bf_emma"), 0.94
SAY = {  # the sounds of names that the model reads wrongly
    "Parasaurolophus": "pˌaɹəsɔːɹˈɒləfəs", "Pachycephalosaurus": "pˌakɪsˌɛfələsˈɔːɹəs", "Alamosaurus": "ˌaləməsˈɔːɹəs", "Velociraptor": "vəlˈɒsɪɹˌaptə",
    "Tyrannosaurus rex": "tɪɹˌanəsˈɔːɹəs ɹˈɛks", "T. rex": "tˈiː ɹˈɛks", "Carnotaurus": "kˌɑːnəʊtˈɔːɹəs", "Quetzalcoatlus": "kˌɛtsəlkəʊˈatləs", "Archelon": "ˈɑːkɪlˌɒn",
    "Xiphactinus": "zɪfˈaktɪnəs", "Mosasaurus": "mˌəʊzəsˈɔːɹəs", "Cretoxyrhina": "kɹɪtˌɒksiɹˈaɪnə", "Kitosaurus": "kˌɪtəʊsˈɔːɹəs",
    "Shuvuuia": "ʃuːvˈuːiə", "Anurognathus": "ˌanjʊɹˈɒɡnəθəs", "Ophthalmosaurus": "ɒfθˌalməsˈɔːɹəs"}
TAKE = {  # speed and last mark for short lines that were hard to understand. A speech recogniser picked these takes
    "now zap its chest": (1.08, "!"), "climb on": (0.94, ","), "stop thief": (1.08, "!"), "you escaped": (1.08, ","), "crystal": (1.08, ","), "toot toot": (1.08, ","), "bonk": (1.08, "."), "whoosh": (1.08, "."), "the whirlpool stopped": (0.8, "."), "roar": (0.8, "!"), "what big claws": (1.08, "."), "crash": (1.08, "."), "star stone": (1.08, "!"), "oh no": (1.08, "."), "oi": (1.08, "."), "hot": (1.08, "!"), "egg": (1.08, "."), "pop": (0.8, "!"), "zap": (0.94, "."), "ouch": (1.08, ","), "ow ow ow": (1.08, ","), "it can toot a magic song": (0.8, "."), "carnotaurus": (1.08, "."), "level 6": (1.08, ","), "1": (1.08, "!")}
WORDS = {"1": "One!", "2": "Two!", "3": "Three!", "4": "Four!", "CRASH!": "Crash!"}


def model(name):
    f = MODEL / name
    if not f.exists():
        MODEL.mkdir(parents=True, exist_ok=True); part = f.with_suffix(".part"); urllib.request.urlretrieve(FROM + name, part); part.rename(f)
    return str(f)


def sounds(k, text):
    parts = re.split("(" + "|".join(map(re.escape, SAY)) + ")", WORDS.get(text, text)); out = ""
    for p in parts:
        if p in SAY: out += SAY[p]
        elif p.strip(" "): q = k.tokenizer.phonemize(p, "en-gb").strip() if re.search(r"\w", p) else p.strip(); out += (" " if p[0] == " " else "") + q + (" " if p[-1] == " " else "")
    return out


def tidy(a, rate):  # cut the silence, and give every sentence the same loudness
    on = np.flatnonzero(np.abs(a) > .012 * np.abs(a).max()); a = a[max(0, on[0] - rate // 50):on[-1] + rate // 14].copy(); n = rate // 100
    a[:n] *= np.linspace(0, 1, n); a[-n:] *= np.linspace(1, 0, n); loud = np.sqrt(np.mean(a[np.abs(a) > .05 * np.abs(a).max()] ** 2)); a *= .16 / loud
    return np.tanh(a * 1.05) * .95


def pack(b):  # afconvert leaves about 3 KB of empty space in each file: take it out, and correct the place of the sound in the file
    out, at, cut = [], 0, 0
    while at < len(b):
        n, kind = struct.unpack(">I4s", b[at:at + 8]); out.append((kind, b[at:at + n])); at += n
    seen = False
    for kind, x in out:
        if kind == b"mdat": seen = True
        if kind == b"free" and not seen: cut += len(x)
    keep = bytearray(b"".join(x for kind, x in out if kind != b"free")); i = keep.index(b"stco") + 8
    for j in range(struct.unpack(">I", keep[i:i + 4])[0]): p = i + 4 + j * 4; keep[p:p + 4] = struct.pack(">I", struct.unpack(">I", keep[p:p + 4])[0] - cut)
    return bytes(keep)


def recorded():  # the clips that exist already. ALL=1 records everything again, for example after a change to SAY or TAKE
    f = HERE.parent / "models/voice.bin"
    if not f.exists(): return {}
    b = f.read_bytes(); n = 4 + struct.unpack("<I", b[:4])[0]; return {k: b[n + a:n + a + m] for k, (a, m) in json.loads(b[4:n]).items()}


def main():
    old = {} if os.environ.get("ALL") or "VOICE" in os.environ else recorded(); lines = json.loads(subprocess.check_output(["node", HERE / "lines.mjs"])); k = Kokoro(model("kokoro-v1.0.onnx"), model("voices-v1.0.bin")); keep = os.environ.get("KEEP"); at, index, data, long = 0, {}, [], 0
    with tempfile.TemporaryDirectory() as t:
        for i, (key, text) in enumerate(lines):
            if key in old: b = old[key]; index[key] = [at, len(b)]; data.append(b); at += len(b); continue
            speed, end = TAKE.get(key, (SPEED, "")); p = sounds(k, text); a, rate = k.create(re.sub(r"[.!?]+$", "", p) + end if end else p, voice=VOICE, speed=speed, is_phonemes=True); a = tidy(a, rate); long += len(a) / rate
            w, m = f"{keep or t}/{i:03}.wav", f"{t}/{i:03}.m4a"
            with wave.open(w, "wb") as f: f.setnchannels(1); f.setsampwidth(2); f.setframerate(rate); f.writeframes((a * 32767).astype("<i2").tobytes())
            subprocess.run(["afconvert", "-f", "m4af", "-d", "aac", "-b", "40000", "-q", "127", w, m], check=True); b = pack(pathlib.Path(m).read_bytes()); index[key] = [at, len(b)]; data.append(b); at += len(b)
    head = json.dumps(index, separators=(",", ":")).encode(); (HERE.parent / "models/voice.bin").write_bytes(struct.pack("<I", len(head)) + head + b"".join(data))
    print(f"{len(lines)} sentences, {len(lines) - sum(k in old for k, _ in lines)} new, {at / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
