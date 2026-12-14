"""Run the released HTML on desktop Chrome in a disposable library."""
import hashlib
import sys
import tempfile
from threading import Thread
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from reportlab.pdfgen import canvas
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from start import serve

page_path = Path(sys.argv[1]).resolve()
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    pdf = Path(tmp) / "sample.pdf"
    c = canvas.Canvas(str(pdf), pagesize=(600, 800))
    c.setAuthor("Example Print Driver")
    for y, text, size in [(755,"PNAS",12),(690,"Local routing on a small graph",21),
                           (645,"Mira Lin and Sam Reed",13),(610,"Department of Mathematics",11),
                           (570,"Published 14 March 2024",11),(490,"Abstract",13),
                           (450,"This is a generated test document for the standalone app.",11)]:
        c.setFont("Helvetica",size)
        c.drawString(52,y,text)
    c.save()
    browser = pw.chromium.launch(channel="chrome",headless=True)
    p = browser.new_page()
    p.goto(page_path.as_uri())
    p.wait_for_selector(".bubble")
    expect(p.locator("#brand")).to_have_text("BubblePaper")
    assert p.evaluate('typeof showDirectoryPicker==="function"')
    server = serve(page_path, 0)
    Thread(target=server.serve_forever, daemon=True).start()
    p.goto(f"http://127.0.0.1:{server.server_port}/")
    p.wait_for_selector(".bubble")
    p.evaluate("""async()=>{const dir=await (await navigator.storage.getDirectory())
      .getDirectoryHandle("Research",{create:true});await dir.getDirectoryHandle("Routing",{create:true});
      window.showDirectoryPicker=async()=>dir}""")
    p.locator('[data-act="connect"]').first.click()
    expect(p.locator(".folder").filter(has_text="Routing")).to_be_visible()
    p.locator("#pick").set_input_files(pdf)
    expect(p.locator("#author")).to_have_value("Mira Lin", timeout=60_000)
    p.locator('[data-act="raw"]').first.click()
    assert "Mira Lin" in p.locator("#sourceText").input_value()
    p.locator("#proof [data-act=close]").click()
    p.locator("#choices button").first.click()
    p.locator("#confirmFile").click()
    expect(p.locator("#review")).not_to_be_visible()
    expect(p.locator(".paper")).to_have_count(1)
    assert p.evaluate("async()=>await hashOf(await all[0].handle.getFile())")==hashlib.sha256(pdf.read_bytes()).hexdigest()
    print("PASS: offline page, directory API, PDF byline, evidence panel and archived PDF content")
    browser.close()
    server.shutdown()
    server.server_close()
