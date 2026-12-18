"""Exercise the default calendar and its temporary previews on a local HTTP server."""
from datetime import datetime, timezone
import shutil

from playwright.sync_api import expect, sync_playwright


def choose(key):
    page.locator("#holidays").click()
    expect(page.locator("#holidayPicker")).to_be_visible()
    page.locator(f'[data-choice="{key}"]').click()
    expect(page.locator("#holidayPicker")).to_be_hidden()


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=shutil.which("chromium"), args=["--disable-webgl"])
    page = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    page.clock.install(time=datetime(2026, 12, 20, 12, tzinfo=timezone.utc))
    page.goto("http://127.0.0.1:3000/?event=off")
    root = page.locator("html")
    intro = page.locator("#tlEvent")
    expect(intro).to_be_hidden()
    for theme, scene in [("halloween", "ember"), ("nooruz", "gold"), ("winter", "ice"),
                         ("valentine", "ember"), ("independence", "gold"), ("newyear", "ember")]:
        choose(theme)
        expect(root).to_have_attribute("data-event", theme)
        expect(page.locator(".scene.active")).to_have_attribute("data-theme", scene)
        assert "event=" + theme in page.url
        expect(intro).to_be_visible()
        page.locator(".tl-fireworks").tap()
        expect(page.locator("#tlSpaceCanvas")).to_be_visible()
    choose("off")
    expect(intro).to_be_hidden()
    expect(page.locator("#tlSpaceCanvas")).to_have_count(0)
    choose("auto")
    assert "event=" not in page.url
    expect(page.locator(".tl-countdown")).to_be_visible()
    page.locator("#effects").tap()
    expect(page.locator("#tlSpaceCanvas")).to_have_count(0)
    choose("winter")
    expect(page.locator(".tl-fireworks")).to_be_hidden()
    expect(page.locator(".sculpture")).to_be_disabled()
    page.wait_for_function("""() => {
        const sky = document.querySelector('.sky');
        return !sky.getContext('2d').getImageData(0,0,sky.width,sky.height).data.some(v=>v);
    }""")
    page.locator("#effects").tap()
    page.locator(".sculpture").tap()
    expect(page.locator("#tlSpaceCanvas")).to_be_visible()
    page.locator("#holidays").tap()
    page.keyboard.press("Escape")
    expect(page.locator("#holidayPicker")).to_be_hidden()
    expect(page.locator("#holidays")).to_be_focused()
    page.reload()
    expect(root).to_have_attribute("data-event", "winter")
    page.emulate_media(reduced_motion="reduce")
    expect(page.locator(".tl-fireworks")).to_be_hidden()
    expect(page.locator(".sculpture")).to_be_disabled()
    assert not errors, errors
    browser.close()
    print("Holiday previews, touch and motion preferences OK")
