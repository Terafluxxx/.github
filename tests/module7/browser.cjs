// Run only against the separate local demo. Each run receives stock.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const base = require("../stand.cjs");
const password = process.env.DEMO_PASSWORD;
const button = (page, name) => page.getByRole("button", { name, exact: true });
const text = (page, name) =>
  page.getByText(name, { exact: true }).first().waitFor();
async function shot(page, name) {
  await page.mouse.move(1, 1);
  await page.screenshot({
    path: "docs/module7/automation/" + name + ".png",
    fullPage: true,
  });
  console.log(name);
}
async function login(browser, role) {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 820 },
    locale: "ru-RU",
  });
  page.setDefaultTimeout(12000);
  page.on("pageerror", (e) => console.error(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) console.error(r.status(), r.url());
  });
  await page.goto(base + "/login");
  await page.fill("#email", role + "@module7.test");
  await page.fill("#password", password);
  await button(page, "Войти").click();
  await page.waitForURL("**/dashboard");
  return page;
}
async function notification(page, pattern, name) {
  await page.locator(".notify").click();
  const item = page
    .locator("dialog .event")
    .filter({ hasText: pattern })
    .first();
  await item.waitFor();
  await shot(page, name);
  await item.click();
}
async function main() {
  assert.ok(password);
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  let buyer, manager;
  try {
    buyer = await login(browser, "buyer");
    manager = await login(browser, "manager");
    await buyer
      .getByRole("link", { name: "Рекомендации", exact: true })
      .click();
    await buyer.getByRole("link", { name: "Создать заявку" }).first().waitFor();
    await shot(buyer, "01-recommendation");
    await buyer.getByRole("link", { name: "Создать заявку" }).first().click();
    const send = button(buyer, "Отправить на согласование");
    await buyer.getByText(/за штуку/).waitFor();
    await buyer.getByRole("spinbutton").fill("12");
    await shot(buyer, "02-form");
    await send.click();
    await text(buyer, "На согласовании");
    const id = buyer.url().split("/").pop();
    await shot(buyer, "03-submitted");
    await notification(manager, "№" + id + " ожидает", "04-assigned");
    await button(manager, "Согласовать").waitFor();
    await shot(manager, "05-approval");
    await button(manager, "Согласовать").click();
    await text(manager, "Согласована");
    await shot(manager, "06-approved");
    await notification(buyer, "№" + id + " согласована", "07-notified");
    await button(buyer, "Оформить заказ").click();
    await button(buyer, "Принять на склад").waitFor();
    await shot(buyer, "08-ordered");
    await button(buyer, "Принять на склад").click();
    await text(buyer, "Получена");
    await shot(buyer, "09-received");
    await buyer.getByRole("link", { name: "Заявки", exact: true }).click();
    await buyer.getByRole("link", { name: "№ " + id, exact: true }).waitFor();
    await buyer.locator("form select").first().selectOption("RECEIVED");
    const response = buyer.waitForResponse((r) =>
      r.url().includes("status=RECEIVED"),
    );
    await button(buyer, "Сформировать отчёт").click();
    const report = await (await response).json();
    assert.ok(
      report.items.some((row) => row.id === id && row.approval === "APPROVED"),
    );
    await buyer.getByRole("link", { name: "№ " + id, exact: true }).waitFor();
    await shot(buyer, "10-report");
  } catch (e) {
    for (const page of [buyer, manager])
      if (page)
        console.error((await page.locator("body").innerText()).slice(0, 550));
    throw e;
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
