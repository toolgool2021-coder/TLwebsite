"""Check scene selection, shareable links and mobile transitions on the local site."""
import shutil
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright


def check_scene(theme, event="off"):
    expect(page.locator(".scene.active")).to_have_attribute("data-theme", theme)
    params = parse_qs(urlsplit(page.url).query)
    assert params.get("scene") == [theme] and params.get("event") == [event], page.url
    assert params.get("ref") == ["tl"], page.url


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=shutil.which("chromium"), args=["--disable-webgl"])
    page = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    page.goto("http://127.0.0.1:3000/?event=off&ref=tl")
    choose = page.locator("#chooseScene")
    picker = page.locator("#scenePicker")
    choose.tap()
    expect(picker.locator("button[data-scene]")).to_have_count(4)
    expect(picker.locator('[aria-pressed="true"]')).to_have_attribute("data-scene", "ember")
    page.keyboard.press("Escape")
    expect(picker).to_be_hidden()
    expect(choose).to_be_focused()

    choose.press("Enter")
    picker.locator('[data-scene="space"]').tap()
    expect(choose).to_be_focused()
    check_scene("space")
    expect(page.locator("#sceneInfo")).to_have_text("Космос, 4 из 4")
    # Resolve percentages against the cropped image, not the phone viewport.
    assert page.locator(".scene.active").evaluate("""img => {
        const crown = document.querySelector('.sculpture').getBoundingClientRect();
        const scene = img.getBoundingClientRect();
        img.style.transformOrigin = 'var(--center)';
        const [x,y] = getComputedStyle(img).transformOrigin.split(' ').map(parseFloat);
        img.style.removeProperty('transform-origin');
        return Math.hypot(scene.x+x-crown.x-crown.width/2, scene.y+y-crown.y-crown.height/2) < 2;
    }""")
    for pressed in ("false", "true"):
        page.locator("#effects").tap()
        expect(page.locator("#effects")).to_have_attribute("aria-pressed", pressed)
    assert not page.evaluate("document.getAnimations().some(a => ['letter','iris'].includes(a.animationName))")

    # An interrupted transformation must never leave the static crown invisible.
    stage = page.locator(".sculpture")
    stage.tap()
    expect(stage.locator(".metal")).to_have_css("opacity", "0")
    page.locator("#effects").tap()
    expect(stage).to_be_disabled()
    expect(stage.locator(".metal")).to_have_css("opacity", "1")
    page.locator("#effects").tap()
    choose.press("ArrowRight")
    check_scene("ember")
    # Swipe right across the title to go back, leaving crown gestures alone.
    title = page.locator("h1").bounding_box()
    cdp = page.context.new_cdp_session(page)
    for kind, x in [("touchStart", 90), ("touchMove", 190), ("touchMove", 300), ("touchEnd", None)]:
        points = [{"x": x, "y": title["y"] + title["height"]/2}] if x else []
        cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": points})
    check_scene("space")

    page.goto("http://127.0.0.1:3000/?event=winter&ref=tl&scene=space")
    check_scene("space", "winter")
    expect(page.locator("html")).to_have_attribute("data-event", "winter")
    page.locator("#holidays").tap()
    page.locator('[data-choice="nooruz"]').tap()
    expect(page.locator(".scene.active")).to_have_attribute("data-theme", "gold")
    assert parse_qs(urlsplit(page.url).query) == {"event": ["nooruz"], "ref": ["tl"]}
    page.goto("http://127.0.0.1:3000/?event=winter&scene=unknown")
    expect(page.locator(".scene.active")).to_have_attribute("data-theme", "ice")
    page.set_viewport_size({"width": 568, "height": 320})
    choose.tap()
    expect(picker).to_be_visible()
    assert picker.evaluate("el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight")
    assert not errors, errors
    browser.close()
    print("Scene picker, gestures, links and transitions OK")
