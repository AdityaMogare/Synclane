import * as cdk from 'aws-cdk-lib/core';
import { Template } from 'aws-cdk-lib/assertions';
import { SynclaneStack } from '../lib/synclane-stack';

describe('SynclaneStack', () => {
  let template: Template;

  beforeAll(() => {
    const app = new cdk.App();
    const stack = new SynclaneStack(app, 'TestStack', { stage: 'test' });
    template = Template.fromStack(stack);
  });

  test('creates Orders table with NEW_AND_OLD_IMAGES stream', () => {
    template.hasResourceProperties('AWS::DynamoDB::Table', {
      KeySchema: [{ AttributeName: 'orderId', KeyType: 'HASH' }],
      StreamSpecification: { StreamViewType: 'NEW_AND_OLD_IMAGES' },
      BillingMode: 'PAY_PER_REQUEST',
    });
  });

  test('creates AutomationLog table with composite key', () => {
    template.hasResourceProperties('AWS::DynamoDB::Table', {
      KeySchema: [
        { AttributeName: 'orderId', KeyType: 'HASH' },
        { AttributeName: 'timestamp', KeyType: 'RANGE' },
      ],
      BillingMode: 'PAY_PER_REQUEST',
    });
  });

  test('creates Step Functions state machine with four action states', () => {
    template.resourceCountIs('AWS::StepFunctions::StateMachine', 1);

    const machines = template.findResources('AWS::StepFunctions::StateMachine');
    const definition = Object.values(machines)[0].Properties?.DefinitionString;
    const serialized = JSON.stringify(definition);

    expect(serialized).toContain('NotifyCustomer');
    expect(serialized).toContain('UpdateInventory');
    expect(serialized).toContain('LogAutomation');
    expect(serialized).toContain('FulfillmentHandoff');
  });

  test('wires DynamoDB stream to stream handler Lambda', () => {
    template.hasResourceProperties('AWS::Lambda::EventSourceMapping', {
      BatchSize: 10,
      StartingPosition: 'LATEST',
    });
  });
});
