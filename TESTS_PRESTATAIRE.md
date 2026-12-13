# Prestataire Tests

This guide explains what the Prestataire tests check and how to run them.

## What is tested?

### Unit tests

Unit tests check small pieces of model behavior. They do not send API requests or save records to the database.

- [PrestataireUserTest.php](./Allo-Service-backend/tests/Unit/PrestataireUserTest.php): checks that client, provider, and admin roles are identified correctly.
- [PrestataireRoleInvalidValuesTest.php](./Allo-Service-backend/tests/Unit/PrestataireRoleInvalidValuesTest.php): checks that missing or unsupported roles are not mistaken for valid roles.
- [PrestataireModelContractTest.php](./Allo-Service-backend/tests/Unit/PrestataireModelContractTest.php): checks how provider models are linked (profile, offers, conversations, requests, and reviews), and checks profile rating and verification values.

These tests use models in memory. They do not need database migrations.

### Integration tests

Integration tests run the application routes and database together. They are in [PrestataireWorkflowTest.php](./Allo-Service-backend/tests/Feature/PrestataireWorkflowTest.php).

The four tests check:

1. **Requests:** providers see requests for their category or directly addressed to them.
2. **Offers and missions:** offers can be sent and negotiated, accepted offers start missions, and the provider can finish an authorized mission.
3. **Offer changes:** only the offer's provider can revise or withdraw a pending offer.
4. **Profile and reviews:** providers can update their profile and see reviews and statistics; duplicate reviews are rejected.

These tests send requests through Laravel and check the response and saved database data.

## How to run the tests

Run these commands in PowerShell from the repository root. Build the test image once:

```powershell
docker build -t allo-service-backend-tests -f .\Allo-Service-backend\Dockerfile .\Allo-Service-backend
```

Then run the focused tests, the full backend suite, and the unit-test style check:

```powershell
docker run --rm --entrypoint sh `
  -e APP_ENV=testing `
  -e APP_KEY=base64:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA= `
  -e DB_CONNECTION=sqlite `
  -e DB_DATABASE=:memory: `
  allo-service-backend-tests `
  -c "touch .env && php artisan test --filter=Prestataire --compact && php artisan test --compact && vendor/bin/pint --test tests/Unit/PrestataireUserTest.php tests/Unit/PrestataireRoleInvalidValuesTest.php tests/Unit/PrestataireModelContractTest.php"
```

The focused command selects Prestataire unit and integration tests. The full-suite command runs every backend test. Both use a temporary in-memory SQLite database, so test data is discarded after the run.

## Last test results

- Prestataire tests: **14 passed**, **115 assertions**.
- All backend tests: **21 passed**, **145 assertions**.
- Unit-test style check: **passed**.
- Failed or skipped tests: **none**.

The Excel report is [Rapport_Tests_Prestataire_Allo_Service.xlsx](./Rapport_Tests_Prestataire_Allo_Service.xlsx).
