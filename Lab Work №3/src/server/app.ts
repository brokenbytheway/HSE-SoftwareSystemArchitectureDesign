import "reflect-metadata";
import { Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { SalesController } from "./controllers/sales.controller";
import { PricingService } from "./domain/pricing.service";
import { PaymentClient, PaymentGateway } from "./integrations/payment.client";
import { JobPublisher } from "./queue/job-publisher";
import { TicketRepository } from "./repositories/ticket.repository";
import { SalesService } from "./services/sales.service";

export const demoSecret = "local-museum-demo";

export async function createApp(payments: PaymentGateway = new PaymentClient()) {
  const db = new PGlite();
  await db.exec(await readFile("sql/schema.sql", "utf8"));
  await db.exec(await readFile("sql/demo.sql", "utf8"));
  const repository = new TicketRepository(db);
  const jobs = new JobPublisher();
  const sales = new SalesService(repository, new PricingService(repository), payments, jobs);

  @Module({
    controllers: [SalesController],
    providers: [
      { provide: SalesService, useValue: sales },
      { provide: "WEBHOOK_SECRET", useValue: demoSecret },
      { provide: "DATABASE", useValue: { onModuleDestroy: () => db.close() } },
    ],
  })
  class SalesModule {}

  const app = await NestFactory.create(SalesModule, { rawBody: true, logger: false });
  return { app, jobs };
}
