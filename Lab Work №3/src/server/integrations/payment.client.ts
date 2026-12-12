import { randomUUID } from "node:crypto";

export interface PaymentSession {
  paymentId: string;
  paymentUrl: string;
}

export interface PaymentGateway {
  createPayment(orderId: string, amountKopecks: number): Promise<PaymentSession>;
}

// Учебный адаптер. Идентификатор сессии входит в ссылку и в подписанный webhook.
export class PaymentClient implements PaymentGateway {
  async createPayment(_orderId: string, _amountKopecks: number): Promise<PaymentSession> {
    const paymentId = randomUUID();
    return { paymentId, paymentUrl: `https://checkout.example.invalid/pay/${paymentId}` };
  }
}
