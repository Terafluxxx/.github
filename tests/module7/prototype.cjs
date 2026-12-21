const { chromium } = require("playwright-core");
const { pathToFileURL } = require("node:url");
const assert = require("node:assert/strict");
const path = "docs/module7/prototype/";
async function run() {
  const api = await require("@apidevtools/swagger-parser").validate(
    "docs/api/openapi.yaml",
  );
  const Ajv = require("ajv");
  const ajv = new Ajv({ strict: false });
  const validate = (name, body) =>
    assert.ok(
      ajv.validate(api.components.schemas[name], body),
      ajv.errorsText(),
    );
  const filters = api.paths["/purchases"].get.parameters;
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 1240, height: 880 },
      locale: "ru-RU",
    });
    page.setDefaultTimeout(4000);
    page.on("pageerror", (e) => console.error(e.message));
    const external = [];
    page.on("request", (r) => {
      if (!r.url().startsWith("file:")) external.push(r.url());
    });
    await page.goto(pathToFileURL(path + "index.html").href);
    const click = (name) =>
      page.getByRole("button", { name, exact: true }).click();
    for (const version of ["1", "2"]) {
      await page.selectOption("#version", version);
      await page.click("#new");
      await page.screenshot({
        path: path + "v" + version + ".png",
        fullPage: true,
      });
      const field = page.locator("[name=quantity]");
      await field.fill("1");
      await field.press("Enter");
      assert.match(await page.innerText("#error"), /минимальной/);
      assert.equal(await field.inputValue(), "1");
      await field.fill("12");
      await field.press("Enter");
      const trace = await page.textContent("#trace");
      assert.match(trace, /"quantity": 12/);
      assert.match(trace, /"supplierId": "1"/);
      validate(
        "NewPurchase",
        JSON.parse(trace.slice(trace.indexOf("{"), trace.indexOf("\nPATCH"))),
      );
      validate("PurchaseTransition", JSON.parse(trace.split("/status ")[1]));
      await page.selectOption("#role", "MANAGER");
      await page.click("#read");
      await click("Согласовать");
      validate(
        "PurchaseDecision",
        JSON.parse((await page.textContent("#trace")).split("/approval ")[1]),
      );
      await page.selectOption("#role", "BUYER");
      await page.click("#read");
      await click("Оформить заказ");
      await click("Принять на склад");
      await click("Отчёт");
      const names = await page
        .locator("#filters [name]")
        .evaluateAll((nodes) => nodes.map((n) => n.name));
      for (const name of names) assert.ok(filters.some((p) => p.name === name));
      const statuses = await page
        .locator("[name=status] option")
        .evaluateAll((nodes) => nodes.map((n) => n.value).filter(Boolean));
      assert.deepEqual(
        statuses,
        filters.find((p) => p.name === "status").schema.enum,
      );
      assert.match(await page.innerText("output"), /Получена/);
      await page.selectOption("[name=status]", "CANCELLED");
      await click("Сформировать отчёт");
      assert.match(await page.innerText("output"), /нет/);
      console.log(
        "V" + version + ": submit, validation, approval, receipt, filter OK",
      );
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await click("Начать заново");
    await page.click("#new");
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await click("Отправить на согласование");
    await page.selectOption("#role", "MANAGER");
    await click("Отклонить");
    await page.selectOption("#role", "BUYER");
    assert.match(await page.innerText("#view"), /Отклонена/);
    assert.deepEqual(external, []);
    console.log("Mobile width, rejection, offline OK");
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
