declare module "paynow" {
  export class Paynow {
    constructor(integrationId: string, integrationKey: string);
    resultUrl: string;
    returnUrl: string;
    createPayment(
      reference: string,
      email: string,
    ): {
      add(title: string, amount: number): unknown;
    };
    send(payment: unknown): Promise<{
      success: boolean;
      redirectUrl?: string;
      pollUrl?: string;
      error?: string;
    }>;
    pollTransaction(url: string): Promise<{
      status: string;
    }>;
    parseStatusUpdate(response: string): {
      reference: string;
      amount: string;
      status: string;
    };
  }
}
