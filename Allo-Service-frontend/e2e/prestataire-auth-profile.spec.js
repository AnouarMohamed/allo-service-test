import { expect, test } from '@playwright/test';

test('spreadsheet F01-F06 and F16: provider account, access, and profile', async ({ page, request, baseURL }) => {
  const unique = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const email = `provider-browser-${unique}@example.test`;
  const password = 'TestPassword123!';
  const registration = page.locator('.auth-sign-up');
  const signIn = page.locator('.auth-sign-in');
  let providerId;

  await test.step('F01 Inscription prestataire', async () => {
    await page.goto('/login');
    await signIn.getByRole('button', { name: 'Créer un compte' }).click();
    await registration.locator('label').filter({ hasText: 'Prestataire' }).click();
    await registration.getByPlaceholder('Nom complet').fill('Prestataire Navigateur');
    await registration.getByPlaceholder('Adresse e-mail').fill(email);
    await registration.getByPlaceholder('Mot de passe').fill(password);
    await registration.getByRole('button', { name: "S'inscrire", exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.locator('aside')).toContainText('Prestataire');
    providerId = await page.evaluate(() => JSON.parse(localStorage.getItem('user')).id);
    expect(providerId).toBeGreaterThan(0);
  });

  await test.step('F03 Tableau de bord prestataire', async () => {
    await expect(page.locator('aside')).toContainText('Mes offres');
    await expect(page.locator('main')).toContainText('Performance');
    await expect(page.locator('main')).toContainText('Offres soumises');
  });

  await test.step('F06 Modification du profil prestataire', async () => {
    await page.locator('aside').getByText('Mon profil').click();
    await page.getByRole('button', { name: 'Choisir mon métier' }).click();
    await page.getByRole('combobox').selectOption({ label: 'Plomberie' });
    await page.getByPlaceholder(/Ex : Plombier certifié/).fill('Plombier de test, disponible le matin.');
    await page.getByText('○ Indisponible').click();
    await page.getByRole('button', { name: 'Enregistrer les modifications' }).click();
    await expect(page.getByText('Profil mis à jour avec succès.')).toBeVisible();
    await expect(page.locator('main')).toContainText('Plombier de test, disponible le matin.');
    const token = await page.evaluate(() => localStorage.getItem('token'));
    const response = await request.get(`${baseURL}/api/prestataires/${providerId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(response.status()).toBe(200);
    const profile = await response.json();
    expect(profile.bio).toBe('Plombier de test, disponible le matin.');
    expect(profile.availability).toBe(false);
    expect(profile.category.nom).toBe('Plomberie');
  });

  await test.step('F16 Déconnexion', async () => {
    await page.locator('aside').getByText('Déconnexion').click();
    await expect(page).toHaveURL(/\/login$/);
    expect(await page.evaluate(() => localStorage.getItem('token'))).toBeNull();
  });

  await test.step('F04 Accès sans session', async () => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login$/);
    await expect(signIn.getByRole('heading', { name: 'Connexion' })).toBeVisible();
  });

  await test.step('F05 Mot de passe invalide', async () => {
    await signIn.getByPlaceholder('Adresse e-mail').fill(email);
    await signIn.getByPlaceholder('Mot de passe').fill('WrongPassword123!');
    await signIn.getByRole('button', { name: 'Se connecter', exact: true }).click();
    await expect(signIn.getByText('Email ou mot de passe incorrect')).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });

  await test.step('F02 Connexion prestataire', async () => {
    await signIn.getByPlaceholder('Mot de passe').fill(password);
    await signIn.getByRole('button', { name: 'Se connecter', exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.locator('aside')).toContainText('Prestataire');
  });
});
