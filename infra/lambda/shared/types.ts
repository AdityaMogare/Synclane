export type ActionType =
  | 'NotifyCustomer'
  | 'UpdateInventory'
  | 'LogAutomation'
  | 'FulfillmentHandoff';

export interface OrderItem {
  sku: string;
  name: string;
  quantity: number;
  unitPrice: number;
}

export interface OrderRecord {
  orderId: string;
  customerId: string;
  status: string;
  items: OrderItem[];
  totalAmount: number;
  createdAt: string;
  updatedAt: string;
}

/** Payload passed from stream handler into Step Functions. */
export interface AutomationInput {
  order: OrderRecord;
  previousStatus: string | null;
  newStatus: string;
  triggerEvent: string;
}

/** Payload each Step Functions task passes to the action Lambda. */
export interface ActionInput extends AutomationInput {
  actionType: ActionType;
}

export type AutomationLogStatus = 'success' | 'failed' | 'retrying';

export interface AutomationLogEntry {
  orderId: string;
  timestamp: string;
  triggerEvent: string;
  actionType: ActionType;
  status: AutomationLogStatus;
  details: string;
  executionTimeMs: number;
}
