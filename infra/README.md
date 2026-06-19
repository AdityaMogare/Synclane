# FlowFulfill — AWS Infrastructure (Phase 1)

CDK app for the event-driven order fulfillment engine. Phase 1 defines **DynamoDB only**; Lambda, Step Functions, and stream wiring come in Phase 2.

## Prerequisites

- Node.js 20+
- AWS CLI configured (`aws configure` or SSO)
- CDK bootstrap in your account/region (one-time):

```bash
npx cdk bootstrap aws://ACCOUNT_ID/REGION
```

## Commands

```bash
cd infra
npm install
npm run build          # compile TypeScript
npm test               # snapshot/unit tests
npx cdk synth          # emit CloudFormation template
npx cdk diff           # compare to deployed stack
npx cdk deploy         # deploy tables
```

Deploy a named stage (defaults to `dev`):

```bash
npx cdk deploy -c stage=dev
```

## Resources

| Resource | Physical name | Keys | Notes |
|----------|---------------|------|-------|
| **Orders** | `FlowFulfill-{stage}-Orders` | PK: `orderId` | Stream: `NEW_AND_OLD_IMAGES` |
| **AutomationLog** | `FlowFulfill-{stage}-AutomationLog` | PK: `orderId`, SK: `timestamp` | Append-only automation history |

### Orders attributes (application-defined)

`customerId`, `status`, `items`, `totalAmount`, `createdAt`, `updatedAt`

`status` enum: `created` | `paid` | `fulfilled` | `shipped` | `refunded` | `cancelled`

### AutomationLog attributes (application-defined)

`triggerEvent`, `actionType`, `status` (`success` | `failed` | `retrying`), `details`, `executionTimeMs`

Type definitions live in `lib/schemas.ts`.

## Stack outputs (after deploy)

- `OrdersTableName` / `OrdersTableArn`
- `OrdersTableStreamArn` — wire this to the Phase 2 Lambda event source
- `AutomationLogTableName` / `AutomationLogTableArn`

Copy these into the Next.js `.env.local` in Phase 3:

```
ORDERS_TABLE_NAME=FlowFulfill-dev-Orders
AUTOMATION_LOG_TABLE_NAME=FlowFulfill-dev-AutomationLog
AWS_REGION=us-east-1
```

## Why `NEW_AND_OLD_IMAGES`?

DynamoDB Streams can emit keys only, new image only, or both old and new images. Status-change automation needs **both**:

1. `OldImage.status` — previous state
2. `NewImage.status` — current state

The Phase 2 Lambda will ignore records where status did not change (e.g. an `items` edit) and only start Step Functions on real transitions like `paid → fulfilled`.
