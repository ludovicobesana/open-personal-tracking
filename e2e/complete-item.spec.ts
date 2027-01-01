import { expect, test } from '@playwright/test';

test('completion shortcut requires confirmation and survives reload', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'open-personal-tracking.preferences.v1',
      JSON.stringify({ onboardingCompleted: true }),
    ),
  );
  await page.goto('/app-shell');
  await page.getByRole('button', { name: 'New item' }).click();
  const drawer = page.getByRole('dialog', { name: 'New item' });
  await drawer.getByLabel('Title').fill('Finish this book');
  await drawer.getByRole('button', { name: 'In progress' }).click();
  await drawer.getByRole('button', { name: 'Save item' }).click();
  const item = page.getByLabel('Item list').getByRole('heading', {
    name: 'Finish this book',
  });
  await item.click();
  const detail = page.getByRole('complementary', {
    name: 'Selected item details',
  });
  const complete = detail.getByRole('button', { name: 'Mark as complete' });
  page.once('dialog', (dialog) => dialog.dismiss());
  await complete.click();
  await expect(complete).toBeVisible();
  page.once('dialog', (dialog) => dialog.accept());
  await complete.click();
  await expect(complete).toHaveCount(0);
  await page.reload();
  await item.click();
  await expect(complete).toHaveCount(0);
  await expect(detail).toContainText('100%');
});
