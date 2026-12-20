"""
Browser smoke test of the main user flows (Playwright for Python).

    pip install playwright && playwright install chromium
    npm run build && npm start            # in another terminal, on a fresh DB
    python e2e/smoke.py

Env: BASE_URL (default http://localhost:3001), SHOTS_DIR (default docs/screenshots),
     CHROME_PATH (optional, use an installed Chrome instead of Playwright's Chromium).
"""
import os, sys, re, tempfile
from playwright.sync_api import sync_playwright, expect

HERE = os.path.dirname(os.path.abspath(__file__))
BASE = os.environ.get("BASE_URL", "http://localhost:3001")
SHOTS = os.environ.get("SHOTS_DIR", os.path.join(HERE, "..", "docs", "screenshots"))
MD_FILE = os.path.join(HERE, "meeting-notes.md")
BAD_FILE = os.path.join(tempfile.gettempdir(), "bad.pdf")
# Failed HTTP calls the flow triggers on purpose (logged out, bad share, bad upload) are expected.
EXPECTED = re.compile(r"status of (401|404|415)")
errors = []

def login(page, name):
    page.goto(BASE + "/login")
    page.get_by_role("button", name=re.compile(name)).click()
    expect(page.get_by_text("My documents")).to_be_visible()

def logout(page):
    page.get_by_role("button", name="Sign out").click()
    expect(page.get_by_text("Demo sign-in")).to_be_visible()

with sync_playwright() as p:
    chrome = os.environ.get("CHROME_PATH")
    b = p.chromium.launch(executable_path=chrome) if chrome else p.chromium.launch()
    page = b.new_page(viewport={"width": 1280, "height": 800})
    page.on("console", lambda m: m.type == "error" and errors.append(m.text))
    page.on("pageerror", lambda e: errors.append(str(e)))

    page.goto(BASE)
    expect(page).to_have_url(re.compile("/login"))
    page.screenshot(path=f"{SHOTS}/1-login.png")

    # Alice creates and formats a doc
    login(page, "Alice")
    page.screenshot(path=f"{SHOTS}/2-documents.png")
    page.get_by_role("button", name="New document").click()
    expect(page).to_have_url(re.compile("/doc/"))
    title = page.get_by_label("Document title")
    title.fill("Launch plan"); title.press("Enter")
    ed = page.locator(".doc-body")
    ed.click()
    page.get_by_label("Text style").select_option("h1")
    page.keyboard.type("Launch plan Q1")
    page.keyboard.press("Enter")
    page.keyboard.type("This is ")
    page.keyboard.press("Control+b"); page.keyboard.type("bold"); page.keyboard.press("Control+b")
    page.keyboard.type(", ")
    page.get_by_role("button", name="Italic (Ctrl+I)").click(); page.keyboard.type("italic"); page.get_by_role("button", name="Italic (Ctrl+I)").click()
    page.keyboard.type(" and ")
    page.get_by_role("button", name="Underline (Ctrl+U)").click(); page.keyboard.type("underlined"); page.get_by_role("button", name="Underline (Ctrl+U)").click()
    page.keyboard.type(".")
    page.keyboard.press("Enter")
    page.get_by_role("button", name="Bulleted list").click()
    page.keyboard.type("Pick scope"); page.keyboard.press("Enter"); page.keyboard.type("Assign owners")
    page.keyboard.press("Enter"); page.keyboard.press("Enter")
    page.get_by_role("button", name="Numbered list").click()
    page.keyboard.type("Step one"); page.keyboard.press("Enter"); page.keyboard.type("Step two")
    expect(page.get_by_text("All changes saved")).to_be_visible(timeout=5000)
    page.evaluate("window.scrollTo(0, 0)")
    page.screenshot(path=f"{SHOTS}/3-editor.png")

    # Persistence after reload
    page.reload()
    expect(page.locator(".doc-body h1")).to_have_text("Launch plan Q1")
    expect(page.locator(".doc-body strong")).to_have_text("bold")
    expect(page.locator(".doc-body em")).to_have_text("italic")
    expect(page.locator(".doc-body u")).to_have_text("underlined")
    expect(page.locator(".doc-body ul li")).to_have_count(2)
    expect(page.locator(".doc-body ol li")).to_have_count(2)
    expect(page.get_by_label("Document title")).to_have_value("Launch plan")
    print("persistence OK")

    # Ctrl+S saves immediately; Export > Markdown downloads the document
    ed.click(); page.keyboard.press("Control+End"); page.keyboard.type(" Saved by shortcut")
    page.keyboard.press("Control+s")
    expect(page.get_by_text("All changes saved")).to_be_visible(timeout=3000)
    page.get_by_role("button", name="Export").click()
    with page.expect_download() as dl:
        page.get_by_role("menuitem", name=re.compile("Markdown")).click()
    md_path = dl.value.path()
    assert dl.value.suggested_filename == "Launch plan.md", dl.value.suggested_filename
    md = open(md_path, encoding="utf-8").read()
    assert md.startswith("# Launch plan") and "**bold**" in md and "Saved by shortcut" in md, md
    print("export OK")

    # Share with Carol as viewer
    page.get_by_role("button", name=re.compile("^Share")).click()
    page.get_by_label("Email to share with").fill("carol@ajaia.test")
    page.get_by_label("Access level").select_option("viewer")
    page.get_by_role("dialog").get_by_role("button", name="Share", exact=True).click()
    expect(page.locator(".access-list").get_by_text("Carol Diaz")).to_be_visible()
    # error path
    page.get_by_label("Email to share with").fill("nobody@ajaia.test")
    page.get_by_role("dialog").get_by_role("button", name="Share", exact=True).click()
    expect(page.get_by_text("No user with email nobody@ajaia.test")).to_be_visible()
    page.get_by_label("Email to share with").fill("")
    page.screenshot(path=f"{SHOTS}/4-share-dialog.png")
    page.get_by_role("button", name="Done").click()
    doc_url = page.url
    page.get_by_role("link", name="Back to documents").click()
    expect(page.get_by_text("My documents")).to_be_visible()
    page.goto(doc_url)

    # Upload a markdown file
    page.get_by_role("link", name="Ajaia Docs").click()
    page.locator("input[type=file]").set_input_files(MD_FILE)
    expect(page).to_have_url(re.compile("/doc/"))
    expect(page.locator(".doc-body h1")).to_have_text("Meeting notes")
    expect(page.get_by_label("Document title")).to_have_value("meeting-notes")
    page.screenshot(path=f"{SHOTS}/5-imported-markdown.png")
    # Unsupported upload
    page.get_by_role("link", name="Ajaia Docs").click()
    with open(BAD_FILE, "wb") as f: f.write(b"%PDF-1.4")
    page.locator("input[type=file]").set_input_files(BAD_FILE)
    expect(page.get_by_text(re.compile("Unsupported file type"))).to_be_visible()
    print("upload OK")

    # Carol: view-only
    logout(page)
    login(page, "Carol")
    shared = page.locator(".doc-section", has_text="Shared with me")
    expect(shared.get_by_text("Launch plan")).to_be_visible()
    expect(shared.get_by_text("viewer")).to_be_visible()
    page.screenshot(path=f"{SHOTS}/6-shared-with-me.png")
    shared.get_by_text("Launch plan").click()
    expect(page.get_by_text("You have view-only access")).to_be_visible()
    assert page.locator(".doc-body").get_attribute("contenteditable") == "false"
    expect(page.locator(".toolbar")).to_have_count(0)
    page.screenshot(path=f"{SHOTS}/7-view-only.png")
    print("viewer OK")

    # Bob: editor on the seeded welcome doc
    logout(page)
    login(page, "Bob")
    page.locator(".doc-section", has_text="Shared with me").get_by_text("Welcome to Ajaia Docs").click()
    page.locator(".doc-body").click()
    page.keyboard.press("Control+End")
    page.keyboard.press("Enter")
    page.keyboard.type("Bob was here")
    expect(page.get_by_text("All changes saved")).to_be_visible(timeout=5000)
    page.reload()
    expect(page.locator(".doc-body")).to_contain_text("Bob was here")
    # Bob cannot open Alice's private doc
    page.goto(doc_url)
    expect(page.get_by_text("Document not found")).to_be_visible()
    print("editor OK")

    b.close()

unexpected = [e for e in errors if not EXPECTED.search(e)]
print("unexpected console errors:", unexpected)
print("ALL FLOWS PASSED" if not unexpected else "FAILED")
sys.exit(1 if unexpected else 0)
