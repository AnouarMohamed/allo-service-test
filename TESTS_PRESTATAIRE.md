# Prestataire Tests

This guide explains what the Prestataire tests check and how to run them.

## What is tested?

### Unit tests

Unit tests check small pieces of model behavior. They do not send API requests or save records to the database.

- [PrestataireUserTest.php](./Allo-Service-backend/tests/Unit/PrestataireUserTest.php): checks that client, provider, and admin roles are identified correctly.
- [PrestataireRoleInvalidValuesTest.php](./Allo-Service-backend/tests/Unit/PrestataireRoleInvalidValuesTest.php): checks that missing or unsupported roles are not mistaken for valid roles.
- [PrestataireModelContractTest.php](./Allo-Service-backend/tests/Unit/PrestataireModelContractTest.php): checks how provider models are linked (profile, offers, conversations, requests, and reviews), and checks profile rating, verification and availability values.

These tests use models in memory. They do not need database migrations.

### Integration tests

Integration tests run the application routes and database together. They are in [PrestataireWorkflowTest.php](./Allo-Service-backend/tests/Feature/PrestataireWorkflowTest.php).

The five tests check:

1. **Requests:** providers see requests for their category or directly addressed to them.
2. **Offers and missions:** offers can be sent and negotiated, accepted offers start missions, and the provider can finish an authorized mission.
3. **Offer changes:** only the offer's provider can revise or withdraw a pending offer.
4. **Profile and reviews:** providers can update their profile and see reviews and statistics; duplicate reviews are rejected.
5. **Offer eligibility:** a provider cannot offer outside their category or submit twice on one request.

These tests send requests through Laravel and check the response and saved database data.

### Functional browser checks

[prestataire-report.spec.js](./Allo-Service-frontend/e2e/prestataire-report.spec.js) covers rows 12, 18 and 19 of the attached report in Chromium. It rejects a zero quote, sends a valid offer, checks that **Mes offres** updates without a reload, negotiates from the client interface, then revises and withdraws the offer from the provider interface. It also verifies the final API state. The other functional rows were recorded in the existing browser recipe; this regression test focuses on the three rows that needed a new observation.

## Run the tests

From the repository root, run the complete backend suite against in-memory SQLite:

```bash
docker build -q -t allo-service-backend-tests -f Allo-Service-backend/Dockerfile Allo-Service-backend
docker run --rm --entrypoint sh -e APP_ENV=testing -e APP_KEY=base64:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA= allo-service-backend-tests -c 'touch .env && php artisan test --compact'
```

Run the browser regression against its own MySQL stack. Ports 3200 and 8225 can be changed if occupied:

```bash
APP_PORT=3200 MAIL_PORT=8225 docker compose -p allo_service_sheet up --build -d
APP_PORT=3200 MAIL_PORT=8225 docker compose -p allo_service_sheet exec -T backend php artisan db:seed --class=CategorySeeder --force
cd Allo-Service-frontend
npm ci
npx playwright install chromium
npm run test:e2e
cd ..
APP_PORT=3200 MAIL_PORT=8225 docker compose -p allo_service_sheet down -v
```

The browser test creates unique local accounts and requests. The isolated Compose project prevents it from changing a normal development database.

## Verified result (14 December 2026)

- Full backend suite: **23 passed, 162 assertions**.
- Chromium functional regression: **1 passed**.
- Frontend production build: **passed**.
- The [Excel report](./Rapport_Tests_Prestataire_Allo_Service.xlsx) records **18 of 18** functional checks as OK. Rows 12, 18 and 19 were updated from the new browser run; the other rows retain their earlier recorded observations.
