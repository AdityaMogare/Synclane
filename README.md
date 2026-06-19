# FlowFulfill (Synclane)

B2B SaaS for event-driven order fulfillment automation — built for **H0: Hack the Zero Stack** (Vercel v0 + AWS Databases).

When an order's status changes, DynamoDB Streams trigger a Lambda → Step Functions action chain (notify, inventory, log, fulfillment). Operators see live order state and full automation history in a Next.js dashboard.

## Repo layout

```
├── src/                 # Next.js 16 App Router frontend + API routes (Phase 3)
├── infra/               # AWS CDK — DynamoDB, Lambda, Step Functions (Phase 1–2)
│   ├── bin/infra.ts     # CDK app entry
│   └── lib/
│       ├── flowfulfill-stack.ts
│       └── schemas.ts   # DynamoDB item type definitions
└── package.json         # Next.js app
```

## Quick start

### Frontend (local)

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Infrastructure (AWS)

See [`infra/README.md`](infra/README.md) for CDK deploy steps.

```bash
cd infra && npm install && npx cdk deploy
```

## Hackathon phases

| Phase | Scope | Status |
|-------|-------|--------|
| 1 | Next.js scaffold + DynamoDB tables + Streams | ✅ |
| 2 | Stream Lambda + Step Functions action chain | Pending |
| 3 | API routes + dashboard UI | Pending |
| 4 | Seed data, polish, architecture diagram | Pending |
