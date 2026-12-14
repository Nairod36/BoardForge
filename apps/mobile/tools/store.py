"""Package reviewed store assets and one explicit native build, never credentials."""
from hashlib import sha256
from pathlib import Path
from struct import unpack
from zipfile import ZIP_DEFLATED, ZipFile
import re
import sys

root = Path(__file__).resolve().parents[1]
build = root / "build"
code = sys.argv[1] if len(sys.argv) > 1 else "1"
if not re.fullmatch(r"[1-9][0-9]{0,8}", code):
    raise ValueError("Specify the numeric build ID")
files = {}
for name in ["README.md", "fr-FR.md", "en-US.md", "Examen.md"]:
    files[name] = root / "store" / name
files["Compilation.md"] = root / "README.md"
files["THIRD_PARTY_NOTICES.txt"] = root.parents[1] / "THIRD_PARTY_NOTICES.txt"
files["App-Store/PrivacyInfo.xcprivacy"] = root / "ios/BoardForge/PrivacyInfo.xcprivacy"

def image(name, path, width, height):
    with path.open("rb") as photo:
        header = photo.read(26)
    if header[:8] != b'\x89PNG\r\n\x1a\n' or unpack(">II", header[16:24]) != (width, height):
        raise ValueError(f"Invalid dimensions for {path}")
    if name.endswith("/icon.png") and header[25] != 2:
        raise ValueError("Use a full-color opaque icon")
    files[name] = path

image("App-Store/icon.png", build / "art/icon.png", 1024, 1024)
image("Google-Play/icon.png", build / "art/play-icon.png", 512, 512)
image("Google-Play/feature.png", build / "art/feature.png", 1024, 500)
for store, screen, w, h in [("Google-Play", "android", 1080, 1920), ("App-Store", "iphone", 1320, 2868)]:
    for n, name in enumerate(["chess", "games", "avatar", "salon", "home"], start=1):
        image(f"{store}/Captures/{n}-{name}.png", build/"captures"/screen/(name+".png"), w, h)

for folder, platform, suffixes in [
    ("Google-Play", "android", ["-test.apk", "-unsigned.aab", ".apk", ".aab"]),
    ("App-Store", "ios", ["-simulator.zip", ".ipa"])
]:
    for suffix in suffixes:
        name = "BoardForge-" + code + suffix
        path = build / platform / name
        if path.exists():
            files[folder + "/" + name] = path

if not any(name.endswith(".aab") for name in files):
    raise FileNotFoundError("Build Android first or specify its build number")
out = build / ("BoardForge-Stores-" + code + ".zip")
checks = []
with ZipFile(out, "w", ZIP_DEFLATED) as archive:
    for name, path in sorted(files.items()):
        contents = path.read_bytes()
        checks.append(sha256(contents).hexdigest() + "  " + name)
        archive.writestr("BoardForge/" + name, contents)
    archive.writestr("BoardForge/SHA256SUMS", "\n".join(checks) + "\n")
with ZipFile(out) as archive:
    if archive.testzip() is not None:
        raise ValueError("Invalid store archive")
print(out)
