"""Exercise the portfolio below the animated hero on the local site."""
import shutil

from playwright.sync_api import expect, sync_playwright


def check(browser, width, height, touch):
    page = browser.new_page(viewport={"width": width, "height": height}, has_touch=touch)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    # Count the redraws of each decoration without changing the page's clock.
    page.add_init_script("""{
        const clear = CanvasRenderingContext2D.prototype.clearRect;
        CanvasRenderingContext2D.prototype.clearRect = function(...args) {
            if (this.canvas.classList.contains('art-motion')) {
                this.canvas.frames = (this.canvas.frames || 0) + 1;
            }
            return clear.apply(this, args);
        };
    }""")
    page.goto("http://127.0.0.1:3000/?event=off&scene=space")

    def activate(control, trial=False):
        if touch:
            control.tap(trial=trial)
        else:
            control.click(trial=trial)

    def check_width(selector="html"):
        assert page.locator(selector).evaluate("el => el.scrollWidth <= el.clientWidth"), (width, selector)

    def moving(selector):
        page.wait_for_function("s => document.querySelector(s)?.frames > 2", arg=selector, timeout=7000)

    def dismiss(dialog, opener):
        check_width(dialog)
        page.keyboard.press("Escape")
        expect(page.locator(dialog)).to_be_hidden()
        expect(opener).to_be_focused()

    check_width()
    activate(page.locator('.cta a[href="#projects"]'))
    expect(page.locator("#work-title")).to_be_in_viewport()
    # Check external links for pointer access without following them.
    activate(page.locator(".project").first, trial=True)
    moving(".cover .art-motion")
    activate(page.locator('a[href="#directory"]'))
    expect(page.locator(".directory-grid a").first).to_be_in_viewport()
    check_width()
    activate(page.locator("#directory summary"))
    expect(page.locator(".directory-grid")).to_be_hidden()

    activate(page.locator("#notes summary"))
    expect(page.locator("#postsContainer .post-item").first).to_be_visible()
    check_width()
    activate(page.locator("#notes summary"))
    expect(page.locator("#postsContainer")).to_be_hidden()

    accounts = page.locator("#tlAccountsOpen")
    activate(accounts)
    expect(page.locator("#tlAccounts .account").first).to_be_visible()
    dismiss("#tlAccounts", accounts)
    activate(page.locator(".social-card").first, trial=True)
    moving("#socials .art-motion")
    stopped = page.locator(".cover .art-motion").first.evaluate("el => el.frames")

    cards = page.locator("#teamGrid .team-card")
    expect(cards.first).to_be_visible()
    for card in cards.all():
        activate(card)
        expect(page.locator("#profileModal")).to_be_visible()
        expect(page.locator("#profileName")).to_have_text(card.locator("b").inner_text())
        dismiss("#profileModal", card)

    page.locator("footer").evaluate("el => el.scrollIntoView({behavior:'instant'})")
    moving(".closing .art-motion")
    assert page.locator(".cover .art-motion").first.evaluate("el => el.frames") == stopped
    activate(page.locator("#effects"))
    expect(page.locator(".closing .art-motion")).to_be_hidden()
    activate(page.locator("#effects"))
    expect(page.locator(".closing .art-motion")).to_be_visible()
    page.emulate_media(reduced_motion="reduce")
    expect(page.locator(".art-motion:visible")).to_have_count(0)
    activate(page.locator('footer a[href="#main"]'))
    page.wait_for_function("scrollY === 0", timeout=5000)
    check_width()
    assert not errors, errors
    page.close()
    print("Portfolio OK", width, height)


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=shutil.which("chromium"), args=["--disable-webgl"])
    check(browser, 390, 844, True)
    check(browser, 1366, 768, False)
    browser.close()
