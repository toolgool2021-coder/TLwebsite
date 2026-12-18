"""Regenerate the optional, low-power turntable using the website's own WebGL renderer.

From the project root, run 'python tools/render-atlas.py' with Playwright and Chromium
installed. No Python or Playwright dependencies are needed to serve the website.
"""
import base64
import pathlib
import shutil

from playwright.sync_api import sync_playwright

root = pathlib.Path(__file__).resolve().parent.parent
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=shutil.which("chromium"))
    page = browser.new_page()
    page.set_content('<canvas width="640" height="640"></canvas>')
    page.add_script_tag(path=str(root / "crown.js"))
    uri = page.evaluate("""() => {
      const canvas = document.querySelector("canvas");
      const draw = createCrown(canvas);
      const sheet = document.createElement("canvas");
      // Frames are cropped asymmetrically to leave clearance above the tallest point.
      sheet.width = 576*8;
      sheet.height = 496*7;
      const ctx = sheet.getContext("2d");
      for (let i=0; i<56; i++) {
        const yaw = i*Math.PI/112;
        draw({
          time:0, rotation:[yaw,.255+.075*Math.cos(yaw*4),0],
          fire:[1,.105,.026], light:[-.4,.1], gold:0, ice:0, zoom:.64, spread:0, lift:0, flash:0
        });
        const x = 576*(i%8), y = 496*Math.floor(i/8);
        ctx.drawImage(canvas,32,24,576,496,x,y,576,496);
        // The border must remain transparent for every camera angle.
        for (const [dx,dy,w,h] of [[0,0,576,1],[0,495,576,1],[0,0,1,496],[575,0,1,496]]) {
          const pixels = ctx.getImageData(x+dx,y+dy,w,h).data;
          if (pixels.some((v,k) => k%4===3 && v>0)) throw Error("Clipped frame " + i);
        }
      }
      return sheet.toDataURL("image/webp",.84);
    }""")
    assert uri.startswith("data:image/webp;base64,")
    (root / "images/rotation.webp").write_bytes(base64.b64decode(uri.split(",")[1]))
    browser.close()
