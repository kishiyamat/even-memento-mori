import { waitForEvenAppBridge } from '@evenrealities/even_hub_sdk';

export async function connectBridge() {
  return waitForEvenAppBridge();
}
