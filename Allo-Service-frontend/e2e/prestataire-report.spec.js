import { expect, test } from '@playwright/test';

async function json(response, status) {
  expect(response.status(), await response.text()).toBe(status);
  return response.json();
}

async function authenticatedPage(browser, session) {
  const context = await browser.newContext();
  await context.addInitScript(({ token, user }) => {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
  }, session);
  const page = await context.newPage();
  await page.goto('/dashboard');
  return { context, page };
}

test('report rows 12, 18, 19: fresh offers, negotiation, revision and withdrawal', async ({ browser, request, baseURL }) => {
  const unique = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const api = (path) => `${baseURL}/api${path}`;
  const categories = await json(await request.get(api('/categories')), 200);
  const plumbing = categories.find((category) => category.nom === 'Plomberie');
  expect(plumbing).toBeTruthy();

  const register = (role) => request.post(api('/register'), {
    data: {
      name: `${role} QA`,
      email: `${role}-${unique}@example.test`,
      password: 'TestPassword123!',
      role,
    },
  });
  const client = await json(await register('client'), 201);
  const provider = await json(await register('prestataire'), 201);
  const headers = (session) => ({ Authorization: `Bearer ${session.token}` });

  await json(await request.put(api('/prestataires/profile'), {
    headers: headers(provider),
    data: { category_id: plumbing.id, bio: 'Plombier QA', availability: true },
  }), 200);
  const title = `Fuite évier ${unique}`;
  const demande = await json(await request.post(api('/demandes'), {
    headers: headers(client),
    data: {
      title,
      description: 'Réparation de la fuite sous un évier.',
      category_id: plumbing.id,
      date_souhaitee: new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10),
    },
  }), 201);

  const { context: providerContext, page: providerPage } = await authenticatedPage(browser, provider);
  const { context: clientContext, page: clientPage } = await authenticatedPage(browser, client);
  try {
    await providerPage.locator('aside').getByText('Parcourir les demandes').click();
    await expect(providerPage.getByText(title, { exact: true })).toBeVisible();
    await providerPage.getByText(title, { exact: true })
      .locator('..').locator('..')
      .getByRole('button', { name: 'Soumettre une offre' }).click();
    await providerPage.getByPlaceholder('Ex: 4500').fill('0');
    await providerPage.getByPlaceholder('Présentez votre offre...').fill('Intervention demain');
    const invalidOffer = providerPage.waitForResponse((response) =>
      response.url().endsWith('/api/offres') && response.request().method() === 'POST');
    await providerPage.getByRole('button', { name: "Envoyer l'offre" }).click();
    expect((await invalidOffer).status()).toBe(422);
    await expect(providerPage.getByRole('heading', { name: 'Soumettre une offre' })).toBeVisible();

    await providerPage.getByPlaceholder('Ex: 4500').fill('300');
    await providerPage.getByRole('button', { name: "Envoyer l'offre" }).click();
    await expect(providerPage.getByRole('heading', { name: 'Soumettre une offre' })).toBeHidden();
    await expect(providerPage.getByRole('button', { name: /Offre envoyée/ })).toBeDisabled();
    await providerPage.locator('aside').getByText('Mes offres').click();
    let offerRow = providerPage.getByRole('row').filter({ hasText: title });
    await expect(offerRow).toContainText('Intervention demain');
    await expect(offerRow).toContainText('300');

    await clientPage.reload();
    await clientPage.locator('aside').getByText('Offres reçues').click();
    let clientRow = clientPage.getByRole('row').filter({ hasText: title });
    await expect(clientRow).toContainText('300');
    await clientRow.getByRole('button', { name: 'Négocier' }).click();
    await clientPage.getByPlaceholder('Ex: 240').fill('280');
    await clientPage.getByRole('button', { name: 'Envoyer la proposition' }).click();
    await expect(clientRow).toContainText('280');

    await providerPage.reload();
    await providerPage.locator('aside').getByText('Mes offres').click();
    offerRow = providerPage.getByRole('row').filter({ hasText: title });
    await expect(offerRow).toContainText('280');
    await offerRow.getByRole('button', { name: 'Négocier' }).click();
    await providerPage.getByPlaceholder('Montant en DH').fill('290');
    await providerPage.getByPlaceholder('Expliquez votre nouvelle proposition...').fill('Pièces incluses');
    await providerPage.getByRole('button', { name: 'Envoyer la proposition' }).click();
    await expect(offerRow).toContainText('Pièces incluses');
    await expect(offerRow).toContainText('290');

    providerPage.once('dialog', (dialog) => dialog.accept());
    await offerRow.getByRole('button', { name: 'Retirer' }).click();
    await expect(offerRow).toHaveCount(0);
    const offers = await json(await request.get(api('/offres/mes-offres'), {
      headers: headers(provider),
    }), 200);
    expect(offers.some((offer) => offer.demande_id === demande.id)).toBe(false);
  } finally {
    await Promise.allSettled([providerContext.close(), clientContext.close()]);
  }
});
