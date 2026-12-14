# Prestataire Tests

This guide explains what the Prestataire tests check and how to run them.

## What is tested?

### Unit tests

Unit tests check small pieces of model behavior. They do not send API requests or save records to the database.

- [PrestataireUserTest.php](./Allo-Service-backend/tests/Unit/PrestataireUserTest.php) and [PrestataireRoleInvalidValuesTest.php](./Allo-Service-backend/tests/Unit/PrestataireRoleInvalidValuesTest.php) use the exact class and method names from the original workbook for U01 and U02.
- [PrestataireModelContractTest.php](./Allo-Service-backend/tests/Unit/PrestataireModelContractTest.php) uses the exact workbook method names for the remaining rows. Its relation method appears in eight workbook rows, so eight named data sets make those eight separate PHPUnit cases.

These tests use models in memory. They do not need database migrations.

### Integration tests

Integration tests run the application routes and database together. [PrestataireSpreadsheetIntegrationTest.php](./Allo-Service-backend/tests/Feature/PrestataireSpreadsheetIntegrationTest.php) contains one independently reported test for each of the 25 integration rows.

They check:

1. **Requests:** providers see requests for their category or directly addressed to them.
2. **Offers and missions:** offers can be sent and negotiated, accepted offers start missions, and the provider can finish an authorized mission.
3. **Offer changes:** only the offer's provider can revise or withdraw a pending offer.
4. **Profile and reviews:** providers can update their profile and see reviews and statistics; duplicate reviews are rejected.
5. **Offer eligibility:** a provider cannot offer outside their category or submit twice on one request.
6. **Profile, statistics and reviews:** updating a profile reuses its record; completed missions, accepted offers, review counts, review averages and provider-specific review lists stay distinct.

These tests send requests through Laravel and check the response and saved database data.

### Functional browser checks

The two Chromium specs cover **every one of the 18 functional rows** as named `test.step` checks:

- [prestataire-auth-profile.spec.js](./Allo-Service-frontend/e2e/prestataire-auth-profile.spec.js) checks registration, login, provider dashboard, access without a session, invalid password, profile editing and logout (F01–F06, F16).
- [prestataire-report.spec.js](./Allo-Service-frontend/e2e/prestataire-report.spec.js) checks received requests, full request detail, invalid and valid offers, immediate and reloaded offer lists, client negotiation, provider revision and withdrawal, acceptance, mission completion and reviews (F07–F15, F17–F18).

[spreadsheet-coverage.json](./tests/spreadsheet-coverage.json) maps every unit row to its exact workbook class, method and, where needed, data set. It maps every integration row to a distinct test method whose PHP-safe name contains all four spreadsheet fields. The [coverage checker](./scripts/verify-spreadsheet-coverage.py) verifies those names, the 18 browser steps, and each workbook status.

## Run the tests

From the repository root, run each layer separately. On Linux or macOS:

```bash
./scripts/test-spreadsheet.sh unit
./scripts/test-spreadsheet.sh integration
./scripts/test-spreadsheet.sh functional
```

On Windows, use PowerShell or Command Prompt with Docker Desktop in Linux-container mode, Python 3, and Node.js/npm installed:

```powershell
.\scripts\test-spreadsheet.cmd unit
.\scripts\test-spreadsheet.cmd integration
.\scripts\test-spreadsheet.cmd functional
```

`unit` runs the 12 workbook unit tests without database migrations. `integration` runs the 25 workbook API tests against a disposable PostgreSQL database. `functional` runs both Chromium specs (18 named steps) against another disposable PostgreSQL Compose project and removes its containers and volumes afterward. Each command first checks the 55-row workbook mapping.

The unit command runs each workbook row separately in U01–U12 order, using the original workbook method names and named data sets for the eight relation rows. The integration command prints I01–I25 in order with the exact four workbook fields. For example, `I01: DemandeController | User | index() | isPrestataire()` is the provider role check in the request index.

If port 3200 is occupied, choose another for the functional run:

```bash
APP_PORT=3201 ./scripts/test-spreadsheet.sh functional
```

On Windows PowerShell, the equivalent is:

```powershell
$env:APP_PORT = '3201'
.\scripts\test-spreadsheet.cmd functional
```

## Verified result (14 December 2026)

- Workbook mapping: **12 unit + 25 integration + 18 functional = 55 rows present and marked OK**.
- Isolated workbook unit suite: **12 passed, 48 assertions**.
- Isolated workbook integration suite: **25 passed, 262 assertions**.
- Chromium functional suite: **2 passed, with all 18 named browser steps**.
- Frontend production build: **passed**.
- The [Excel report](./Rapport_Tests_Prestataire_Allo_Service.xlsx) records **18 of 18** functional checks as OK; all are now backed by executable browser steps. The original supplied spreadsheet remains untouched outside the repository.
