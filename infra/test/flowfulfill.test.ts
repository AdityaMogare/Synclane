import * as cdk from 'aws-cdk-lib/core';
import { Template } from 'aws-cdk-lib/assertions';
import { FlowFulfillStack } from '../lib/flowfulfill-stack';

describe('FlowFulfillStack', () => {
  test('creates Orders table with NEW_AND_OLD_IMAGES stream', () => {
    const app = new cdk.App();
    const stack = new FlowFulfillStack(app, 'TestStack', { stage: 'test' });
    const template = Template.fromStack(stack);

    template.hasResourceProperties('AWS::DynamoDB::Table', {
      KeySchema: [{ AttributeName: 'orderId', KeyType: 'HASH' }],
      StreamSpecification: { StreamViewType: 'NEW_AND_OLD_IMAGES' },
      BillingMode: 'PAY_PER_REQUEST',
    });
  });

  test('creates AutomationLog table with composite key', () => {
    const app = new cdk.App();
    const stack = new FlowFulfillStack(app, 'TestStack', { stage: 'test' });
    const template = Template.fromStack(stack);

    template.hasResourceProperties('AWS::DynamoDB::Table', {
      KeySchema: [
        { AttributeName: 'orderId', KeyType: 'HASH' },
        { AttributeName: 'timestamp', KeyType: 'RANGE' },
      ],
      BillingMode: 'PAY_PER_REQUEST',
    });
  });
});
