import assert from "node:assert/strict";
import { test, TestContext } from "node:test";
import { randomUUID } from "node:crypto";
import { PaymentClient, PaymentGateway } from "../src/server/integrations/payment.client";
import { PricingService } from "../src/server/domain/pricing.service";
import { startLab } from "./client";

async function setup(t: TestContext, payments?: PaymentGateway) {
  const lab = await startLab(payments);
  t.after(() => lab.close());
  return lab;
}

class RecordingGateway implements PaymentGateway {
  readonly amounts: number[] = [];
  async createPayment(_orderId: string, amountKopecks: number) {
    this.amounts.push(amountKopecks);
    const paymentId = randomUUID();
    return { paymentId, paymentUrl: "https://test.invalid/" + paymentId };
  }
}

for (const gateway of [new PaymentClient(), new RecordingGateway()]) {
  test("Покупка и повторный webhook через " + gateway.constructor.name, async t => {
    const lab = await setup(t, gateway);
    const response = await lab.order();
    assert.equal(response.status, 201);
    const { orderId, paymentUrl } = await response.json();
    const paymentId = new URL(paymentUrl).pathname.split("/").pop()!;
    const before = await (await lab.get(orderId)).json();
    assert.equal(before.status, "PENDING");
    assert.equal(before.total, "800.00");
    assert.deepEqual(before.tickets, []);
    if (gateway instanceof RecordingGateway) assert.deepEqual(gateway.amounts, [80000]);

    const replies = await Promise.all([1, 2].map(() => lab.webhook(orderId, paymentId, "SUCCEEDED")));
    assert.deepEqual(replies.map(r => r.status), [200, 200]);
    const paid = await (await lab.get(orderId)).json();
    assert.equal(paid.status, "PAID");
    assert.equal(new Set(paid.tickets.map((t: {code: string}) => t.code)).size, 2);
    assert.deepEqual(lab.jobs.pending.get(orderId)?.ticketIds, paid.tickets.map((t: {ticketId: string}) => t.ticketId));
    assert.equal(lab.jobs.pending.size, 1);
    assert.equal((await lab.webhook(orderId, paymentId, "DECLINED")).status, 200);
    assert.deepEqual(await (await lab.get(orderId)).json(), paid);
    assert.equal((await lab.order()).status, 409);
  });
}

test("Два запроса на последние места, отказ оплаты и повторная бронь", async t => {
  const lab = await setup(t);
  const responses = await Promise.all([lab.order(), lab.order()]);
  assert.deepEqual(responses.map(r => r.status).sort(), [201, 409]);
  assert.equal((await responses.find(r => r.status === 409)!.json()).code, "SLOT_UNAVAILABLE");
  const { orderId, paymentUrl } = await responses.find(r => r.status === 201)!.json();
  const id = paymentUrl.split("/").pop();
  assert.equal((await lab.webhook(orderId, id, "DECLINED")).status, 200);
  assert.equal((await lab.order({ benefitCode: undefined })).status, 201);
  assert.equal((await lab.webhook(orderId, id, "DECLINED")).status, 200);
  assert.equal((await lab.order()).status, 409);
  const canceled = await (await lab.get(orderId)).json();
  assert.equal(canceled.status, "CANCELED");
  assert.deepEqual(canceled.tickets, []);
  assert.equal(lab.jobs.pending.size, 0);
});

test("Проверка подписи, результата и связи платежа с заказом", async t => {
  const lab = await setup(t);
  const { orderId, paymentUrl } = await (await lab.order({ benefitCode: undefined })).json();
  const id = paymentUrl.split("/").pop();
  assert.equal((await lab.webhook(orderId, id, "SUCCEEDED", "wrong-key")).status, 401);
  assert.equal((await lab.webhook(orderId, id, "UNKNOWN")).status, 400);
  assert.equal((await lab.webhook(orderId, randomUUID(), "SUCCEEDED")).status, 404);
  assert.equal((await lab.get(randomUUID())).status, 404);
  const pending = await (await lab.get(orderId)).json();
  assert.equal(pending.status, "PENDING");
  assert.equal(pending.total, "1000.00");
  assert.equal(lab.jobs.pending.size, 0);
});

test("Дата, количество, тип билета и соответствие сеансу", async t => {
  const lab = await setup(t);
  assert.equal((await lab.order({ visitDate: "2030-02-30" })).status, 400);
  assert.equal((await lab.order({ quantity: 0 })).status, 400);
  assert.equal((await lab.order({ ticketTypeId: randomUUID() })).status, 404);
  assert.equal((await lab.order({ visitDate: "2030-05-19" })).status, 409);
  const response = await lab.order({ benefitCode: "UNKNOWN" });
  assert.equal(response.status, 201);
  const {orderId} = await response.json();
  assert.equal((await (await lab.get(orderId)).json()).total, "1000.00");
});

test("Сбой создания платежа освобождает бронь", async t => {
  let first = true;
  const gateway = new PaymentClient();
  const lab = await setup(t, {
    async createPayment(orderId, amount) {
      if (first) { first = false; throw new Error("Платёжный сервис недоступен"); }
      return gateway.createPayment(orderId, amount);
    },
  });
  assert.equal((await lab.order()).status, 500);
  assert.equal((await lab.order()).status, 201);
});

test("Дробная скидка округляется на полной сумме заказа", async () => {
  const pricing = new PricingService({
    async getTariffAndDiscountRule() {
      return { unitKopecks: 101, discountBasisPoints: 1250, discountRuleId: "rule" };
    },
  });
  assert.deepEqual(await pricing.calculatePrice("ticket", 3, "BENEFIT", "2030-05-18"),
    { base: 303, discount: 38, total: 265, discountRuleId: "rule" });
});
