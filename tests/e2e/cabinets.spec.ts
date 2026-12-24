import { expect, test } from '@playwright/test'

// Requires demo seed: SEED_DEMO=true SEED_DEMO_PASSWORD=$E2E_DEMO_PASSWORD npm run db:seed
const password = process.env.E2E_DEMO_PASSWORD ?? 'Demo12345!'

const CABINETS = [
  { email: 'admin@demo.3dmulk.uz', home: '/admin' },
  { email: 'company1@demo.3dmulk.uz', home: '/kompaniya' },
  { email: 'buyer@demo.3dmulk.uz', home: '/xaridor' },
  { email: 'investor@demo.3dmulk.uz', home: '/investor' },
  { email: 'realtor@demo.3dmulk.uz', home: '/rieltor' },
  { email: 'bank@demo.3dmulk.uz', home: '/bank' },
  { email: 'operator@demo.3dmulk.uz', home: '/davlat-operator' },
]

test.describe('role cabinets', () => {
  test.skip(({ isMobile }) => isMobile, 'desktop crawl is enough')

  for (const c of CABINETS) {
    test(`${c.home}: every cabinet tab renders`, async ({ page }) => {
      await page.goto('/kirish')
      await page.locator('#email').fill(c.email)
      await page.locator('#password').fill(password)
      await page.getByRole('button', { name: 'Kirish' }).click()
      await expect(page).toHaveURL(new RegExp(`${c.home}(/|$|\\?)`), { timeout: 20_000 })

      const hrefs = await page
        .getByRole('navigation', { name: 'Kabinet' })
        .getByRole('link')
        .evaluateAll((links) => links.map((l) => (l as HTMLAnchorElement).getAttribute('href') ?? ''))
      expect(hrefs.length).toBeGreaterThan(1)

      for (const href of [...new Set(hrefs)]) {
        const res = await page.goto(href)
        expect(res?.status(), href).toBeLessThan(400)
        await expect(page.locator('h1').first(), href).toBeVisible()
        await expect(page.getByText('Xatolik yuz berdi'), href).toHaveCount(0)
      }
    })
  }

  test('public property and auction detail pages render', async ({ page }) => {
    await page.goto('/mulklar')
    const card = page.locator('a[href^="/mulklar/"]').first()
    await card.click()
    await expect(page).toHaveURL(/\/mulklar\/[0-9a-f-]{36}/)
    await expect(page.locator('h1')).toBeVisible()
    await page.goto('/auktsion')
    await page.locator('a[href^="/auktsion/"]').first().click()
    await expect(page).toHaveURL(/\/auktsion\/[0-9a-f-]{36}/)
    await expect(page.locator('h1')).toBeVisible()
  })
})
