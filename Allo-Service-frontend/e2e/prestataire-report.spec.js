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

test('spreadsheet F07-F15 and F17-F18: provider request, offer, mission, and review', async ({ browser, request, baseURL }) => {
  const unique = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const api = (path) => `${baseURL}/api${path}`;
  const categories = await json(await request.get(api('/categories')), 200);
  const plumbing = categories.find((category) => category.nom === 'Plomberie');
  expect(plumbing).toBeTruthy();

  const register = (role) => request.post(api('/register'), {
    data: {
      name: `${role} Parcours`,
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
  const otherTitle = `Robinet cuisine ${unique}`;
  const description = 'La description complète de la fuite sous évier doit être visible dans la fiche.';
  const date = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);
  const createRequest = (requestTitle) => request.post(api('/demandes'), {
    headers: headers(client),
    data: { title: requestTitle, description, category_id: plumbing.id, date_souhaitee: date },
  });
  const demande = await json(await createRequest(title), 201);
  const otherDemande = await json(await createRequest(otherTitle), 201);

  const { context: providerContext, page: providerPage } = await authenticatedPage(browser, provider);
  const { context: clientContext, page: clientPage } = await authenticatedPage(browser, client);
  const providerNav = (label) => providerPage.locator('aside').getByText(label);
  const clientNav = (label) => clientPage.locator('aside').getByText(label);
  let offerId;
  try {
    await test.step('F08 Consultation du détail d’une demande', async () => {
      await providerNav('Parcourir les demandes').click();
      const card = providerPage.getByText(title, { exact: true }).locator('..').locator('..');
      await expect(card).toContainText('Plomberie');
      await card.getByRole('button', { name: 'Soumettre une offre' }).click();
      await expect(providerPage.getByRole('heading', { name: 'Soumettre une offre' })).toBeVisible();
      const dialog = providerPage.getByRole('heading', { name: 'Soumettre une offre' }).locator('..').locator('..').locator('..');
      await expect(dialog.getByText(description, { exact: true })).toBeVisible();
      await expect(dialog.getByText(/Date souhaitée :/)).toBeVisible();
      await expect(providerPage.locator('main')).toContainText(title);
    });

    await test.step('F09 Formulaire d’offre invalide', async () => {
      await providerPage.getByPlaceholder('Ex: 4500').fill('0');
      await providerPage.getByPlaceholder('Présentez votre offre...').fill('Intervention demain');
      const response = providerPage.waitForResponse((r) => r.url().endsWith('/api/offres') && r.request().method() === 'POST');
      await providerPage.getByRole('button', { name: "Envoyer l'offre" }).click();
      expect((await response).status()).toBe(422);
      await expect(providerPage.getByRole('heading', { name: 'Soumettre une offre' })).toBeVisible();
      const offers = await json(await request.get(api('/offres/mes-offres'), { headers: headers(provider) }), 200);
      expect(offers).toHaveLength(0);
    });

    await test.step('F10 Envoi d’une offre valide', async () => {
      await providerPage.getByPlaceholder('Ex: 4500').fill('300');
      const response = providerPage.waitForResponse((r) => r.url().endsWith('/api/offres') && r.request().method() === 'POST');
      await providerPage.getByRole('button', { name: "Envoyer l'offre" }).click();
      const offer = await json(await response, 201);
      offerId = offer.id;
      await expect(providerPage.getByRole('heading', { name: 'Soumettre une offre' })).toBeHidden();
      await expect(providerPage.getByRole('button', { name: /Offre envoyée/ })).toBeDisabled();
    });

    await test.step('F11 Actualisation immédiate de Mes offres', async () => {
      await providerNav('Mes offres').click();
      const row = providerPage.getByRole('row').filter({ hasText: title });
      await expect(row).toContainText('Intervention demain');
      await expect(row).toContainText('300');
    });

    await test.step('F12 Consultation des offres après rechargement', async () => {
      await providerPage.reload();
      await providerNav('Mes offres').click();
      const row = providerPage.getByRole('row').filter({ hasText: title });
      await expect(row).toContainText('300');
      await expect(row).toContainText('Intervention demain');
      await expect(row).toContainText('En attente');
      const offers = await json(await request.get(api('/offres/mes-offres'), { headers: headers(provider) }), 200);
      expect(offers.find((offer) => offer.id === offerId)?.statut).toBe('en_attente');
    });

    await test.step('F07 Consultation des demandes reçues', async () => {
      await providerNav('Demandes reçues').click();
      await expect(providerPage.locator('main')).toContainText(title);
      await expect(providerPage.locator('main')).toContainText(client.user.name);
      await expect(providerPage.locator('main')).toContainText('300');
      await expect(providerPage.locator('main')).toContainText(description);
      await expect(providerPage.locator('main')).toContainText('Ouverte');
    });

    await test.step('F17 Négociation dans l’interface navigateur', async () => {
      await clientPage.reload();
      await clientNav('Offres reçues').click();
      const clientRow = clientPage.getByRole('row').filter({ hasText: title });
      await expect(clientRow).toContainText('300');
      await clientRow.getByRole('button', { name: 'Négocier' }).click();
      await clientPage.getByPlaceholder('Ex: 240').fill('280');
      await clientPage.getByRole('button', { name: 'Envoyer la proposition' }).click();
      await expect(clientRow).toContainText('280');
      await providerPage.reload();
      await providerNav('Mes offres').click();
      await expect(providerPage.getByRole('row').filter({ hasText: title })).toContainText('280');
    });

    await test.step('F18 Révision ou retrait d’offre dans l’interface navigateur', async () => {
      let row = providerPage.getByRole('row').filter({ hasText: title });
      await row.getByRole('button', { name: 'Négocier' }).click();
      await providerPage.getByPlaceholder('Montant en DH').fill('290');
      await providerPage.getByPlaceholder('Expliquez votre nouvelle proposition...').fill('Pièces incluses');
      await providerPage.getByRole('button', { name: 'Envoyer la proposition' }).click();
      await expect(row).toContainText('Pièces incluses');
      await expect(row).toContainText('290');

      await json(await request.post(api('/offres'), {
        headers: headers(provider),
        data: { demande_id: otherDemande.id, devis: 100, message: 'Offre à retirer' },
      }), 201);
      await providerPage.reload();
      await providerNav('Mes offres').click();
      row = providerPage.getByRole('row').filter({ hasText: otherTitle });
      await expect(row).toContainText('Offre à retirer');
      providerPage.once('dialog', (dialog) => dialog.accept());
      await row.getByRole('button', { name: 'Retirer' }).click();
      await expect(row).toHaveCount(0);
      const offers = await json(await request.get(api('/offres/mes-offres'), { headers: headers(provider) }), 200);
      expect(offers.some((offer) => offer.demande_id === otherDemande.id)).toBe(false);
    });

    await test.step('F13 Acceptation de l’offre et activation de mission', async () => {
      await clientPage.reload();
      await clientNav('Offres reçues').click();
      const clientRow = clientPage.getByRole('row').filter({ hasText: title });
      await expect(clientRow).toContainText('290');
      await clientRow.getByRole('button', { name: 'Accepter' }).click();
      await providerPage.reload();
      await providerNav('Mes offres').click();
      const row = providerPage.getByRole('row').filter({ hasText: title });
      await expect(row).toContainText('290');
      await expect(row).toContainText('Acceptée');
      await expect(row.getByRole('button', { name: /Terminer la prestation/ })).toBeVisible();
      const status = await json(await request.get(api(`/demandes/${demande.id}`), { headers: headers(provider) }), 200);
      expect(status.statut).toBe('en_cours');
    });

    await test.step('F14 Modification du statut de mission', async () => {
      const row = providerPage.getByRole('row').filter({ hasText: title });
      providerPage.on('dialog', (dialog) => dialog.accept());
      const response = providerPage.waitForResponse((r) => r.url().endsWith(`/api/demandes/${demande.id}/terminer`) && r.request().method() === 'PUT');
      await row.getByRole('button', { name: /Terminer la prestation/ }).click();
      expect((await response).status()).toBe(200);
      await expect(row.getByRole('button', { name: /Terminer la prestation/ })).toHaveCount(0);
      await expect(row).toContainText('Terminée');
      const status = await json(await request.get(api(`/demandes/${demande.id}`), { headers: headers(provider) }), 200);
      expect(status.statut).toBe('terminee');
    });

    await test.step('F15 Consultation des avis et évaluations', async () => {
      await clientPage.reload();
      await clientNav('Laisser un avis').click();
      await clientPage.getByRole('combobox').selectOption({ label: title });
      await clientPage.getByPlaceholder('Votre avis...').fill('Excellent dépannage, intervention soignée.');
      const response = clientPage.waitForResponse((r) => r.url().endsWith('/api/avis') && r.request().method() === 'POST');
      await clientPage.getByRole('button', { name: "Soumettre l'avis" }).click();
      expect((await response).status()).toBe(201);
      await providerPage.reload();
      await providerNav('Mes évaluations').click();
      await expect(providerPage.locator('main')).toContainText('Excellent dépannage, intervention soignée.');
      await expect(providerPage.locator('main')).toContainText('5.0');
      await providerNav('Mon profil').click();
      await expect(providerPage.getByText('Avis reçus', { exact: true }).locator('..')).toContainText('1');
      await expect(providerPage.getByText('Missions terminées', { exact: true }).locator('..')).toContainText('1');
      const stats = await json(await request.get(api(`/prestataires/${provider.user.id}/stats`), { headers: headers(provider) }), 200);
      expect(stats.avis_count).toBe(1);
      expect(stats.note).toBe(5);
      expect(stats.missions_terminees).toBe(1);
    });
  } finally {
    await Promise.allSettled([providerContext.close(), clientContext.close()]);
  }
});
