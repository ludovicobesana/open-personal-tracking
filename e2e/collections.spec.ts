import { expect, test } from '@playwright/test';

test('manages local collections and preserves the tracked item', async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'open-personal-tracking.preferences.v1',
      JSON.stringify({ onboardingCompleted: true }),
    );
  });
  await page.goto('/app-shell');
  await page.getByRole('button', { name: 'New item' }).click();
  const drawer = page.getByRole('dialog', { name: 'New item' });
  await drawer.getByLabel('Title').fill('Collection fixture');
  await drawer.getByRole('button', { name: 'Save item' }).click();
  await expect(
    page
      .getByLabel('Item list')
      .getByRole('heading', { name: 'Collection fixture' }),
  ).toBeVisible();

  const collections = page
    .getByRole('navigation', { name: 'Primary navigation' })
    .getByRole('button', { name: /^Collections/ });
  await collections.click();
  await page.getByRole('button', { name: 'New collection' }).click();
  await page
    .getByRole('region', { name: 'Create collection' })
    .getByLabel('Name')
    .fill('Saved shelf');
  await page.getByLabel('Description (optional)').fill('Private description');
  await page.getByRole('button', { name: 'Create collection' }).click();
  await expect(page.getByRole('status')).toContainText('Collection created');
  await page.getByLabel('Find items to add').fill('Collection fixture');
  await page.getByRole('button', { name: 'Add Collection fixture' }).click();
  await expect(
    page.getByRole('button', { name: 'Saved shelf (1)' }),
  ).toBeVisible();
  await page
    .getByRole('region', { name: 'Edit collection' })
    .getByLabel('Name')
    .fill('Renamed shelf');
  await page.getByRole('button', { name: 'Save collection' }).click();
  await expect(
    page.getByRole('button', { name: 'Renamed shelf (1)' }),
  ).toBeVisible();

  await page.reload();
  await collections.click();
  await page.getByRole('button', { name: 'Renamed shelf (1)' }).click();
  await expect(page.getByLabel('Description (optional)')).toHaveValue(
    'Private description',
  );
  await page
    .getByRole('button', { name: 'Collection fixture', exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: 'Edit', exact: true }).first(),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await page
    .getByRole('complementary', { name: 'Selected item details' })
    .getByRole('button', { name: 'Edit' })
    .click();
  await expect(drawer.getByLabel('Collections', { exact: true })).toHaveValue(
    'Renamed shelf',
  );
  await drawer
    .getByRole('button', { name: 'Renamed shelf', exact: true })
    .click();
  await drawer.getByRole('button', { name: 'Save item' }).click();
  await collections.click();
  await page.getByRole('button', { name: 'Renamed shelf (0)' }).click();
  await expect(page.getByText('No items in this collection.')).toBeVisible();
  await page.getByRole('button', { name: 'Add Collection fixture' }).click();
  await expect(
    page.getByRole('button', { name: 'Renamed shelf (1)' }),
  ).toBeVisible();
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Delete collection' }).click();
  await expect(
    page.getByText('No collections yet.', { exact: false }),
  ).toBeVisible();
  await page
    .getByRole('navigation', { name: 'Primary navigation' })
    .getByRole('button', { name: /^Library/ })
    .first()
    .click();
  await expect(
    page
      .getByLabel('Item list')
      .getByRole('heading', { name: 'Collection fixture' }),
  ).toBeVisible();
});
