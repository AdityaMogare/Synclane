#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib/core';
import { FlowFulfillStack } from '../lib/flowfulfill-stack';

const app = new cdk.App();

const stage = app.node.tryGetContext('stage') ?? 'dev';

new FlowFulfillStack(app, `FlowFulfill-${stage}`, {
  stage,
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION,
  },
  description: 'FlowFulfill — event-driven order fulfillment (Phase 1: DynamoDB)',
});
