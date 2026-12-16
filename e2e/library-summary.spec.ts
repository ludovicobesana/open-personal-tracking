import { expect, test } from '@playwright/test';

test('library tracking summary shows zero ratings and omits absent ratings', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() =>
    localStorage.setItem(
      'open-personal-tracking.preferences.v1',
      JSON.stringify({ onboardingCompleted: true }),
    ),
  );
  await page.goto('/app-shell');
  for (const title of ['Rated book', 'Unrated book']) {
    await page.getByRole('button', { name: 'New item' }).click();
    const drawer = page.getByRole('dialog', { name: 'New item' });
    await drawer.getByLabel('Title').fill(title);
    if (title === 'Rated book') {
      await drawer.getByLabel('Rating').fill('0');
    }
    await drawer.getByRole('button', { name: 'Save item' }).click();
    await expect(drawer).not.toBeVisible();
  }
  const list = page.getByLabel('Item list');
  const rated = list.getByRole('article').filter({
    has: page.getByRole('heading', { name: 'Rated book', exact: true }),
  });
  const unrated = list.getByRole('article').filter({
    has: page.getByRole('heading', { name: 'Unrated book', exact: true }),
  });
  const ratedSummary = rated.getByRole('group', { name: 'Tracking summary' });
  const unratedSummary = unrated.getByRole('group', {
    name: 'Tracking summary',
  });
  await expect(ratedSummary).toContainText('0% complete');
  await expect(ratedSummary).toContainText('Rating: 0 / 5');
  await expect(unratedSummary).toContainText('0% complete');
  await expect(unratedSummary).not.toContainText('Rating:');
});
