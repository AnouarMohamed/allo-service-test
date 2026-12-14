# Recette navigateur — prestataire

Date : 13 décembre 2026. Révision testée : branche `main` du dépôt `HOUDAZ011100100/allo-service-test` avant cette PR.

Le classeur [recette-prestataire.xlsx](recette-prestataire.xlsx) reprend les cinq colonnes, l'en-tête bleu et les résultats colorés du canevas fourni. Il contient trois onglets : **Tests Unitaires**, **Tests fonctionnels** et **Tests d’intégration**. Chaque cellule de la colonne D possède un commentaire qui précise l'action, la donnée et le résultat observé. `OK` signifie que le résultat attendu a été observé ; `NOK` signale un défaut reproduit ; `NON TESTÉ` indique un scénario inventorié sans résultat d'exécution.

## Méthode et environnement

- Application démarrée avec Docker Compose, ports locaux 3100 et 8125, base PostgreSQL isolée.
- Navigateur Firefox piloté avec Playwright CLI. Aucun framework de tests ni suite automatisée n'a été ajouté au projet.
- Les tests « unitaires » sont des contrôles ciblés de chaque action et règle métier **depuis le navigateur**, via l'interface ou `fetch` dans la page. Ce ne sont pas des tests unitaires PHP isolés ; ce choix respecte la contrainte « browser testing ».
- Comptes locaux créés : `prestataire.qa.20261213@example.test` (Plomberie), `client.qa.20261213@example.test` et `tiers.qa.20261213@example.test`. Les mots de passe et jetons ne figurent pas dans le classeur.
- Demandes de recette : une demande adressée au prestataire, deux demandes publiques Plomberie et une Électricité. Les offres de contrôle hors catégorie et en doublon ont été retirées après constat. Les résultats proviennent d'une base de test locale, pas de la production.

## Résultats

| Onglet | OK | NOK | NON TESTÉ |
| --- | ---: | ---: | ---: |
| Tests Unitaires | 39 | 2 | 6 |
| Tests fonctionnels | 20 | 4 | 4 |
| Tests d’intégration | 11 | 4 | 0 |

Les lignes `NOK` recoupent **sept défauts distincts** :

1. **Offre hors métier acceptée** — connecté comme prestataire Plomberie, `POST /api/offres` sur la demande Électricité renvoie `201`, alors que cette demande est absente de « Parcourir les demandes ». Le contrôleur ne contrôle pas la catégorie du profil.
2. **Offres en doublon acceptées** — deux `POST /api/offres` du même prestataire sur la même demande renvoient chacun `201`. Le fournisseur peut donc apparaître deux fois côté client.
3. **Prix négocié incohérent** — le client propose 400 MAD sur un devis de 500 MAD ; le prestataire accepte. L'offre devient `acceptee`, mais l'API conserve `devis=500` et `counter_devis=400` et « Mes offres » affiche 500 MAD. Le prix contractuel n'est pas établi clairement.
4. **Actions client pendant la négociation** — « Offres reçues » continue d'afficher « Accepter » et « Refuser » après une contre-proposition. Un clic sur « Accepter » provoque `422` ; le statut reste `negociation`.
5. **Liste des offres non actualisée après une offre publique** — après `POST /api/offres` (`201`) depuis « Parcourir les demandes », « Mes offres » affiche encore 1 offre. Un rechargement de la page en affiche 2.
6. **Compteur de prestataires disponibles incorrect** — la fiche indique « Indisponible », et `GET /api/prestataires?availability=1` renvoie zéro profil, mais l'accueil annonce « 1 professionnel disponible ».
7. **Notification client mal attribuée** — après acceptation ou refus d'une offre du prestataire, la notification du client dit « Votre offre ... a été acceptée/refusée ». L'offre appartient au prestataire.

## Couverture et limites

Le parcours complet inscription → profil → demande ciblée → devis → modification → contre-proposition → acceptation → fin de mission → avis → affichage de la note a été exécuté. Les demandes publiques, le filtre de métier, le retrait d'offre, le refus, les notifications, la messagerie et les autorisations des tiers ont aussi été vérifiés. Les contrôles des réponses HTTP ont été effectués **dans le navigateur** avec les jetons des comptes de recette.

Les cas `NON TESTÉ` du classeur concernent la connexion Google (non configurée), la vérification par administrateur, la suppression du compte, le changement de mot de passe, le signalement et les pièces jointes, ainsi que deux validations ciblées supplémentaires. Aucun résultat `OK` n'est attribué à ces cas. Les anomalies ci-dessus sont documentées, pas corrigées par cette PR.
