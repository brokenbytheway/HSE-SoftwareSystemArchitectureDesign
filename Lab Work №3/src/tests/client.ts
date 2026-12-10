import { createHmac } from "node:crypto";
import { createApp, demoSecret } from "../src/server/app";
import { PaymentGateway } from "../src/server/integrations/payment.client";

export const sampleOrder = {
  visitDate: "2030-05-18",
  timeSlotId: "30000000-0000-4000-8000-000000000001",
  ticketTypeId: "10000000-0000-4000-8000-000000000001",
  quantity: 2,
  benefitCode: "STUDENT",
};

export async function startLab(payments?: PaymentGateway) {
  const { app, jobs } = await createApp(payments);
  await app.listen(0, "127.0.0.1");
  const url = await app.getUrl();

  async function post(path: string, value: unknown, key?: string) {
    const body = JSON.stringify(value);
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (key !== undefined) headers["X-Signature"] = createHmac("sha256", key).update(body).digest("hex");
    return fetch(url + path, { method: "POST", headers, body });
  }

  return {
    jobs, close: () => app.close(),
    order: (overrides = {}) => post("/orders", { ...sampleOrder, ...overrides }),
    webhook: (orderId: string, paymentId: string, status: string, key = demoSecret) =>
      post("/payments/webhook", { orderId, paymentId, status }, key),
    get: (orderId: string) => fetch(url + "/orders/" + orderId),
  };
}
