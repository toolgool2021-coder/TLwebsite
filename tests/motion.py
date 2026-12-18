"""Run against a local copy of TLwebsite at http://127.0.0.1:3000."""
import shutil
from playwright.sync_api import expect, sync_playwright


def check(browser, lite):
    errors = []
    page = browser.new_page(viewport={"width": 390 if lite else 1366, "height": 844})
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    page.goto("http://127.0.0.1:3000/?event=off")
    stage = page.locator(".sculpture")
    expect(stage).to_be_enabled()
    if lite:
        expect(page.locator(".sculpture.baked")).to_be_visible()

    # Sample the actual animation surface, not the page's clock or CSS animations.
    page.evaluate("""() => {
        const c = document.querySelector('.aura');
        window.framePixels = () => c.getContext('2d').getImageData(0,0,c.width,c.height).data;
    }""")
    page.wait_for_function("framePixels().some(v => v)")
    page.evaluate("window.previousFrame = framePixels(); void 0")
    page.wait_for_function("framePixels().some((v,i) => v !== previousFrame[i])")

    rect = stage.bounding_box()
    x, y = rect["x"] + rect["width"]/2, rect["y"] + rect["height"]/2
    page.mouse.move(x - 65, y)
    page.mouse.down()
    page.mouse.move(x + 65, y, steps=6)
    page.mouse.up()
    expect(stage.locator(".gesture")).to_have_css("opacity", "0")
    expect(page.locator(".scene.active")).to_have_attribute("data-theme", "ember")
    stage.press("ArrowLeft")
    stage.press("Enter")
    page.locator("#nextScene").click()
    expect(page.locator("html")).to_have_attribute("data-theme", "ice")

    page.locator("#effects").click()
    expect(stage).to_be_disabled()
    page.wait_for_function("!framePixels().some(v => v)")
    page.locator("#effects").click()
    expect(stage).to_be_enabled()
    page.wait_for_function("framePixels().some(v => v)")
    page.emulate_media(reduced_motion="reduce")
    expect(stage).to_be_disabled()
    page.wait_for_function("!framePixels().some(v => v)")
    assert not errors, errors
    page.close()


with sync_playwright() as p:
    for lite in (False, True):
        browser = p.chromium.launch(executable_path=shutil.which("chromium"),
                                    args=["--disable-webgl"] if lite else [])
        check(browser, lite)
        browser.close()
        print("OK", "Canvas" if lite else "Adaptive")
