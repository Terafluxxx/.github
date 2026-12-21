const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const base = require("../stand.cjs");
async function run() {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const page = await browser.newPage({ locale: "ru-RU" });
    page.setDefaultTimeout(6000);
    await page.goto(base + "/login");
    await page.fill("#email", "buyer@module7.test");
    await page.fill("#password", process.env.DEMO_PASSWORD);
    await page.press("#password", "Enter");
    await page.waitForURL("**/dashboard");
    await page.goto(base + "/products");
    const product = page.locator("td a").first();
    await product.waitFor();
    await page.getByRole("button", { name: "+ Добавить товар" }).click();
    await page.fill("#sku", "CF-01");
    await page.fill("#name", "Проверка конфликта");
    await page.press("#name", "Enter");
    await page.locator("#err-sku").waitFor();
    assert.equal(await page.inputValue("#name"), "Проверка конфликта");
    assert.equal(await page.getAttribute("#sku", "aria-invalid"), "true");
    await page.getByRole("button", { name: "Отмена" }).click();
    await product.focus();
    await page.keyboard.press("Enter");
    await page.waitForURL(/\/products\/\d+$/);
    await page.locator(".notify").focus();
    await page.keyboard.press("Enter");
    await page.locator("dialog[open]").waitFor();
    await page.keyboard.press("Escape");
    assert.equal(await page.locator("dialog[open]").count(), 0);
    assert.ok(
      await page
        .locator(".notify")
        .evaluate((el) => el === document.activeElement),
    );
    console.log(
      "SKU conflict and retained input, Enter, Escape and focus restoration OK",
    );
    await page.setViewportSize({ width: 390, height: 844 });
    for (const path of ["/purchases", "/purchases/new"]) {
      await page.goto(base + path);
      if (path.endsWith("new")) {
        await page
          .locator("fieldset select")
          .first()
          .selectOption({ index: 1 });
        await page.getByText(/за штуку/).waitFor();
        await page.getByRole("spinbutton").fill("1");
        assert.ok(
          await page
            .getByRole("spinbutton")
            .evaluate((el) => el.validity.rangeUnderflow),
        );
      } else await page.locator(".metrics").waitFor();
      const sizes = await page.evaluate(() => ({
        width: document.documentElement.scrollWidth,
        minHeight: Math.min(
          ...[...document.querySelectorAll("button.btn")]
            .filter((b) => b.offsetHeight)
            .map((b) => b.offsetHeight),
        ),
      }));
      console.log(path, sizes);
      assert.ok(sizes.width <= 390 && sizes.minHeight >= 36);
    }
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
