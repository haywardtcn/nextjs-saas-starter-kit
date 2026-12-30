import { test, expect } from "@playwright/test"

/**
 * The language of the pages that carry none in their address, and the switch
 * that sets it. Unit tests cover the rules; this is whether a person who picks
 * a language keeps it from the home page to the dashboard.
 */
const zh = { label: "繁體中文", signIn: "登入", welcome: "歡迎回來" }

test("a choice made on the public site follows to sign-up and the dashboard", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("button", { name: "Change language" }).click()
  await page.getByRole("menuitem", { name: zh.label }).click()
  await page.waitForURL("**/zh-HK")
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-HK")

  // Every link in the page keeps the language, or leaves it out where the
  // address has none.
  await page.getByRole("banner").getByRole("link", { name: zh.signIn }).click()
  await page.waitForURL("**/login")
  await expect(page.getByRole("heading", { name: zh.welcome })).toBeVisible()

  await page.goto("/signup")
  await page.getByPlaceholder("you@example.com").fill(`e2e-${Date.now()}-lang@example.com`)
  await page.getByPlaceholder(/密碼/).fill("correct horse battery staple")
  await page.getByRole("button", { name: "建立帳戶" }).click()
  await page.waitForURL("**/dashboard", { timeout: 20_000 })
  await expect(page.getByRole("heading", { name: zh.welcome })).toBeVisible()
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-HK")

  // The account knows it too: a browser with the session and no cookie of its
  // own, as on a new device, still gets Chinese.
  await page.context().clearCookies({ name: "NEXT_LOCALE" })
  await page.reload()
  await expect(page.getByRole("heading", { name: zh.welcome })).toBeVisible()

  await page.getByRole("button", { name: "更改語言" }).click()
  await page.getByRole("menuitem", { name: "English" }).click()
  await expect(page.getByRole("heading", { name: /welcome back/i })).toBeVisible()
  await expect(page.locator("html")).toHaveAttribute("lang", "en")
  await expect(page).toHaveURL(/\/dashboard$/)
})

test("arriving on a Chinese page is enough for a Chinese sign-in", async ({ page }) => {
  await page.goto("/zh-HK/pricing")
  await page.goto("/login")
  await expect(page.getByRole("heading", { name: zh.welcome })).toBeVisible()
})

test("a visitor who chose nothing gets English", async ({ browser }) => {
  const context = await browser.newContext({ locale: "zh-HK" })
  const page = await context.newPage()
  await page.goto("/login")
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible()
  await context.close()
})
