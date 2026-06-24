# Synclane — AWS Infrastructure

CDK app for the event-driven order fulfillment engine.

## Architecture (Phase 2)

```
Orders table (DynamoDB Stream, NEW_AND_OLD_IMAGES)
        │
        ▼
StreamHandler Lambda  ── detects status transitions
        │
        ▼
Step Functions: NotifyCustomer → UpdateInventory → LogAutomation → FulfillmentHandoff
        │
        ▼
AutomationLog table  (one row per action, success or failure)
```

Each Step Functions task invokes **ActionHandler** Lambda with a different `actionType`. Notify/Fulfillment are mock stubs; swap in real integrations later without changing the state machine.

## Prerequisites

- Node.js 20+
- AWS CLI configured
- CDK bootstrap (one-time): `npx cdk bootstrap`

## Commands

```bash
cd infra
npm install
npm run build
npm test
npx cdk synth
npx cdk deploy
```

Deploy with stage: `npx cdk deploy -c stage=dev`

## Resources

| Resource | Name pattern | Role |
|----------|--------------|------|
| Orders | `Synclane-{stage}-Orders` | Order state; stream trigger |
| AutomationLog | `Synclane-{stage}-AutomationLog` | Per-action audit trail |
| StreamHandler | `Synclane-{stage}-StreamHandler` | Stream → Step Functions |
| ActionHandler | `Synclane-{stage}-ActionHandler` | Runs each automation step |
| State machine | `Synclane-{stage}-OrderAutomation` | Orchestrates action chain |

## Stack outputs

- `OrdersTableName`, `AutomationLogTableName`
- `StateMachineArn`, `StreamHandlerArn`

## Manual test (after deploy)

Update an order's `status` in the Orders table (or via Phase 3 API). Within seconds:

1. StreamHandler starts a Step Functions execution
2. Four actions run sequentially (3 retries each with exponential backoff)
3. AutomationLog gets up to 4 new rows for that `orderId`

```bash
aws dynamodb update-item \
  --table-name Synclane-dev-Orders \
  --key '{"orderId":{"S":"demo-001"}}' \
  --update-expression "SET #s = :status, updatedAt = :ts" \
  --expression-attribute-names '{"#s":"status"}' \
  --expression-attribute-values '{":status":{"S":"paid"},":ts":{"S":"2026-06-19T12:00:00.000Z"}}'
```

Then query logs:

```bash
aws dynamodb query \
  --table-name Synclane-dev-AutomationLog \
  --key-condition-expression "orderId = :id" \
  --expression-attribute-values '{":id":{"S":"demo-001"}}'
```

## Lambda source layout

```
lambda/
  stream-handler/index.ts   # DynamoDB stream → StartExecution
  actions/
    index.ts                # Action router + AutomationLog writes
    notify-customer.ts      # Stub — replace with email provider
    update-inventory.ts     # Stub — replace with inventory API
    log-automation.ts       # Chain checkpoint
    fulfillment-handoff.ts  # Stub — replace with 3PL API
  shared/
    types.ts
    automation-log.ts
```
