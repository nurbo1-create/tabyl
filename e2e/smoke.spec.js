const { test, expect } = require('@playwright/test')
const { execFileSync } = require('node:child_process')

test('registration, listing, search and return using the real API', async ({ page }) => {
  const unique = `${Date.now()}${Math.floor(Math.random() * 100000)}`
  const title = `Test item ${unique}`
  const email = `e2e-${unique}@example.com`
  const password = 'ExamplePassword123!'
  await page.goto('/register')
  // The initial session request supplies the CSRF cookie needed for registration.
  await expect.poll(async () => (await page.context().cookies()).some(cookie => cookie.name === 'tabyl_csrf')).toBe(true)
  await page.locator('#register-display-name').fill('Test Student')
  await page.locator('#register-email').fill(email)
  await page.locator('#register-password').fill(password)
  await page.locator('form button[type=submit]').click()
  await expect(page.getByText('Сіз: Test Student')).toBeVisible()

  await page.goto('/listings/new')
  await page.locator('#listing-title').fill(title)
  await page.locator('#listing-category').selectOption('DOCUMENTS')
  await page.locator('#listing-description').fill('A synthetic description for the test item.')
  await page.locator('#listing-city').fill('Astana')
  await page.locator('form button[type=submit]').click()
  await expect(page.getByRole('heading', { name: title })).toBeVisible()

  if (process.env.TABYL_E2E_COMPOSE_PROJECT) {
    execFileSync('docker', ['compose', '-p', process.env.TABYL_E2E_COMPOSE_PROJECT,
      '-f', '../docker-compose.yml', 'restart', 'backend'], { timeout: 60000 })
    await expect.poll(async () => {
      try {
        return (await page.request.get('/api/v1/listings')).status()
      } catch {
        return 0
      }
    }, { timeout: 60000 }).toBe(200)
    await page.reload()
    await expect(page.getByText('Сіз: Test Student')).toBeVisible()
    await page.getByRole('button', { name: 'Шығу' }).click()
    await page.goto('/login')
    await page.locator('#login-email').fill(email)
    await page.locator('#login-password').fill(password)
    await page.locator('form button[type=submit]').click()
    await expect(page.getByText('Сіз: Test Student')).toBeVisible()
  }

  await page.goto(`/?q=${encodeURIComponent(title)}`)
  await expect(page.getByRole('link', { name: title })).toBeVisible()
  await page.goto('/my-listings')
  await page.getByRole('button', { name: `Қайтарылды деп белгілеу: ${title}` }).click()
  await page.getByRole('button', { name: 'Иә, қайтарылды' }).click()
  await expect(page.getByRole('status')).toContainText(title)
  await page.goto(`/?q=${encodeURIComponent(title)}`)
  await expect(page.getByText('Осы сүзгілер бойынша ештеңе табылмады.')).toBeVisible()
  await expect(page.getByRole('link', { name: title })).toHaveCount(0)
  await page.goto('/my-listings')
  const returnedListing = page.getByRole('article').filter({ has: page.getByRole('link', { name: title }) })
  await expect(returnedListing).toBeVisible()
  await expect(returnedListing).toContainText('Иесіне қайтарылды')
})
