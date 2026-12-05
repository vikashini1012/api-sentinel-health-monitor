# Test and verification guide

## Automated API checks

```bash
npm ci
npm run db:generate
npm test
```

The API tests exercise health and endpoint-list responses, input validation, private/local-target rejection, malformed IP handling, and public versus special-use IPv4 classification.

## Type checking and production builds

```bash
npm run build
```

This builds the API TypeScript project and the React/Vite web client. GitHub Actions runs Prisma generation, both builds, and the API tests on pushes and pull requests to `main`.

## Browser smoke test

```bash
npx playwright install chromium
npm run test:e2e
```

The current Playwright test is a dashboard-shell smoke test. It does not yet exercise endpoint CRUD or live API interactions.
