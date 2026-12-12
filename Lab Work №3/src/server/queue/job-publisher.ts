export interface TurnstilePublisher {
  enqueueTurnstileSync(orderId: string, ticketIds: string[]): Promise<void>;
}

export class JobPublisher implements TurnstilePublisher {
  readonly pending = new Map<string, { ticketIds: string[] }>();

  async enqueueTurnstileSync(orderId: string, ticketIds: string[]): Promise<void> {
    this.pending.set(orderId, { ticketIds });
  }
}
