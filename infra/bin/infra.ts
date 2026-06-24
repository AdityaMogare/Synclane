#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib/core';
import { SynclaneStack } from '../lib/synclane-stack';

const app = new cdk.App();

const stage = app.node.tryGetContext('stage') ?? 'dev';

new SynclaneStack(app, `Synclane-${stage}`, {
  stage,
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION,
  },
  description: 'Synclane — event-driven order fulfillment automation',
});
