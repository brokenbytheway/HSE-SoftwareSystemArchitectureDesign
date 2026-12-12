import { startLab } from "./client";

async function demo() {
  const lab = await startLab();
  try {
    const created = await lab.order();
    if (created.status !== 201) throw new Error(await created.text());
    const { orderId, paymentUrl } = await created.json();
    const before = await (await lab.get(orderId)).json();
    console.log("После бронирования:", before.status, "· сумма", before.total, "руб.");

    const paymentId = new URL(paymentUrl).pathname.split("/").pop()!;
    const confirmed = await lab.webhook(orderId, paymentId, "SUCCEEDED");
    if (!confirmed.ok) throw new Error(await confirmed.text());
    const after = await (await lab.get(orderId)).json();
    console.log("После оплаты:", after.status);
    console.table(after.tickets);
    console.log("Задач для турникетов:", lab.jobs.pending.size);
  } finally {
    await lab.close();
  }
}

demo().catch(error => { console.error(error); process.exitCode = 1; });
