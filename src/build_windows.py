"""Build win.c with x64 MinGW. --assets-from reuses the official 1.3.1 vendor assets offline."""
import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import struct
import subprocess

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src"
BUILD = ROOT / "build"
BASE_SHA256 = "e353b022a511176b85eebf520c7ca2ad4ae7f82d95399d0e17a6a7823bdef1d4"


def offline_assets(exe):
    binary = exe.read_bytes()
    if hashlib.sha256(binary).hexdigest() != BASE_SHA256:
        raise ValueError("--assets-from requires the original PaperDrop 1.3.1 release")
    start = binary.index(b"<!doctype html>")
    finish = binary.index(b"\n-->\n", binary.index(b"</html>", start)) + 5
    original = binary[start:finish].decode("utf-8")
    definitions = re.search(r"<script>const OCRPACK=.*?</script>", original, re.S)[0]
    table = {}
    decoder = json.JSONDecoder()
    for key, name in (("OCRPACK","OCRPACK"), ("ICONS","ICONS"), ("ASSETS","ASSETS"),
                      ("PDF","LIBRARY"), ("WORKER","WORKER")):
        pos = definitions.index("const " + name + "=") + len("const " + name + "=")
        value, length = decoder.raw_decode(definitions[pos:])
        table[key] = definitions[pos:pos+length]
        if key == "OCRPACK":
            code = base64.b64decode(value["code"])
            prefix = code.index(b"// Runs as a dedicated worker beside TesseractCore.")
            value["code"] = base64.b64encode(code[:prefix] + (SRC/"worker.js").read_bytes()).decode()
            table[key] = json.dumps(value, separators=(",",":"))
    for key, name in (("CSS","style.css"), ("CORE","core.js"), ("STORAGE","storage.js"), ("OCR","ocr.js")):
        table[key] = (SRC/name).read_text(encoding="utf-8")
    table["UI"] = "\n".join((SRC/name).read_text(encoding="utf-8") for name in
                           ("smart.js","manage.js","evidence.js","app.js"))
    table["LOGO"] = base64.b64encode((SRC/"logo.svg").read_bytes()).decode()
    page = re.sub(r"@@([A-Z]+)", lambda m:table[m[1]], (SRC/"base.html").read_text(encoding="utf-8"))
    notice = original[original.index("\n<!--", original.index("</html>")):]
    (BUILD/"BubblePaper.html").write_bytes((page + notice).encode())
    icon = binary.index(b"\x89PNG\r\n\x1a\n", finish)
    icon_end = binary.index(b"IEND\xaeB\x60\x82", icon) + 8
    (BUILD/"icon.png").write_bytes(binary[icon:icon_end])


def main():
    args = argparse.ArgumentParser()
    args.add_argument("--assets-from", type=Path)
    args.add_argument("--toolchain", type=Path, help="directory containing x64 gcc and windres")
    opts = args.parse_args()
    BUILD.mkdir(exist_ok=True)
    if opts.assets_from:
        offline_assets(opts.assets_from)
    else:
        for script in ("bundle.cjs", "ball.cjs"):
            subprocess.run(["node", SRC/script], cwd=ROOT, check=True)
    env = os.environ.copy()
    if opts.toolchain:
        env["PATH"] = str(opts.toolchain.resolve()) + os.pathsep + env["PATH"]
    def run(cmd):
        cmd[0] = shutil.which(cmd[0], path=env["PATH"]) or cmd[0]
        subprocess.run(cmd, cwd=BUILD, env=env, check=True)
    png = (BUILD/"icon.png").read_bytes()
    (BUILD/"app.ico").write_bytes(struct.pack("<HHHBBBBHHII",0,1,1,128,128,0,0,1,32,len(png),22)+png)
    (BUILD/"app.rc").write_text('1 ICON "app.ico"\n',encoding="ascii")
    (BUILD/"ui.s").write_text('.section .rdata,"dr"\n.global htmlStart,htmlEnd,iconStart,iconEnd\n'
                             'htmlStart:\n.incbin "BubblePaper.html"\nhtmlEnd:\n.balign 4\n'
                             'iconStart:\n.incbin "icon.png"\niconEnd:\n',encoding="ascii")
    run(["windres","-F","pe-x86-64","app.rc","-o","icon.o"])
    run(["gcc","-m64","-Os","-std=c11","-ffreestanding","-fno-builtin","-nostdlib",
         "-fno-stack-protector","-Wall",str(SRC/"win.c"),"ui.s","icon.o","-mwindows",
         "-Wl,--entry,entry,--stack,4194304,--no-insert-timestamp","-s","-o","BubblePaper.exe",
         "-lkernel32","-luser32","-lshell32","-lgdi32","-lbcrypt","-lws2_32","-lcomdlg32",
         "-lole32","-ladvapi32","-lgcc"])


if __name__ == "__main__":
    main()
