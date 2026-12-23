import { expect, test } from '@playwright/test'

const PUBLIC_PAGES = ['/', '/mulklar', '/auktsion', '/rent-to-own', '/narx-baholash', '/ipoteka', '/haqimizda', '/boglanish', '/shartlar', '/maxfiylik', '/kirish', '/royxatdan-otish']

test.describe('public pages', () => {
  for (const path of PUBLIC_PAGES) {
    test(`${path} renders without server error`, async ({ page }) => {
      const res = await page.goto(path)
      expect(res?.status(), path).toBeLessThan(400)
      await expect(page.locator('main')).toBeVisible()
      await expect(page.locator('h1').first()).toBeVisible()
    })
  }

  test('unknown page shows 404', async ({ page }) => {
    const res = await page.goto('/bu-sahifa-yoq')
    expect(res?.status()).toBe(404)
  })
})

test.describe('auth & RBAC', () => {
  test('cabinet redirects anonymous users to login', async ({ page }) => {
    await page.goto('/admin')
    await expect(page).toHaveURL(/\/kirish/)
  })

  test('buyer can register, reach the cabinet, is denied admin, and log back in', async ({ page }) => {
    const id = `${Date.now()}${Math.floor(Math.random() * 1000)}`
    const email = `e2e-${id}@test.3dmulk.uz`
    const password = 'E2eTestPass123'
    await page.goto('/royxatdan-otish')
    await page.getByLabel(/Ism-familiya/).fill('Test Xaridor')
    await page.locator('#email').fill(email)
    await page.locator('#phone').fill(`+99890${id.slice(-7)}`)
    await page.locator('#password').fill(password)
    await page.locator('input[name="acceptTerms"]').check()
    await page.getByRole('button', { name: "Ro'yxatdan o'tish" }).click()
    await expect(page).toHaveURL(/\/xaridor/, { timeout: 20_000 })

    await page.goto('/admin')
    await expect(page).toHaveURL(/\/403/)

    await page.context().clearCookies()
    await page.goto('/kirish')
    await page.locator('#email').fill(email)
    await page.locator('#password').fill(password)
    await page.getByRole('button', { name: 'Kirish' }).click()
    await expect(page).toHaveURL(/\/xaridor/, { timeout: 20_000 })
  })

  test('wrong password is rejected with a message', async ({ page }) => {
    await page.goto('/kirish')
    await page.locator('#email').fill('nobody@test.3dmulk.uz')
    await page.locator('#password').fill('WrongPass12345')
    await page.getByRole('button', { name: 'Kirish' }).click()
    await expect(page.getByRole('alert').filter({ hasText: "noto'g'ri" })).toBeVisible()
  })
})
