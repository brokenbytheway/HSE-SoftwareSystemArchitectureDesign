import {
  BadRequestException, Body, Controller, Get, Headers, HttpCode, Inject, Param, ParseUUIDPipe,
  Post, RawBodyRequest, Req, UnauthorizedException,
} from "@nestjs/common";
import { createHmac, timingSafeEqual } from "node:crypto";
import { IncomingMessage } from "node:http";
import { CreateOrderDto, PaymentStatus } from "../repositories/ticket.repository";
import { SalesService } from "../services/sales.service";

const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

function isDate(value: unknown): boolean {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value && !value.startsWith("0000");
}

@Controller()
export class SalesController {
  constructor(private readonly sales: SalesService, @Inject("WEBHOOK_SECRET") private readonly secret: string) {}

  @Post("orders")
  createOrder(@Body() dto: CreateOrderDto) {
    if (!dto || !isDate(dto.visitDate) || typeof dto.timeSlotId !== "string" || !uuid.test(dto.timeSlotId)
      || typeof dto.ticketTypeId !== "string" || !uuid.test(dto.ticketTypeId)
      || !Number.isInteger(dto.quantity) || dto.quantity < 1 || dto.quantity > 2147483647
      || (dto.benefitCode !== undefined && typeof dto.benefitCode !== "string")) {
      throw new BadRequestException("Проверьте дату, идентификаторы сеанса и типа билета, количество и код льготы");
    }
    return this.sales.createOrder(dto);
  }

  @Post("payments/webhook")
  @HttpCode(200)
  handleWebhook(@Req() req: RawBodyRequest<IncomingMessage>, @Headers("x-signature") signature: string,
    @Body() event: { orderId: string; paymentId: string; status: PaymentStatus }) {
    if (!req.rawBody || !/^[0-9a-f]{64}$/i.test(signature ?? "")) throw new UnauthorizedException();
    const expected = createHmac("sha256", this.secret).update(req.rawBody).digest();
    if (!timingSafeEqual(expected, Buffer.from(signature, "hex"))) throw new UnauthorizedException();
    if (!event || typeof event.orderId !== "string" || !uuid.test(event.orderId)
      || typeof event.paymentId !== "string" || !event.paymentId
      || !["SUCCEEDED", "DECLINED"].includes(event.status)) throw new BadRequestException("Некорректное уведомление");
    return this.sales.handlePaymentResult(event.orderId, event.paymentId, event.status);
  }

  @Get("orders/:orderId")
  getOrder(@Param("orderId", ParseUUIDPipe) orderId: string) {
    return this.sales.getOrder(orderId);
  }
}
