import { ConflictException, NotFoundException } from "@nestjs/common";
import { PricingService } from "../domain/pricing.service";
import { PaymentGateway } from "../integrations/payment.client";
import { TurnstilePublisher } from "../queue/job-publisher";
import { CreateOrderDto, PaymentStatus, TicketRepository } from "../repositories/ticket.repository";

export class SalesService {
  constructor(
    private readonly orders: TicketRepository,
    private readonly pricing: PricingService,
    private readonly payments: PaymentGateway,
    private readonly jobs: TurnstilePublisher,
  ) {}

  async createOrder(dto: CreateOrderDto) {
    const quote = await this.pricing.calculatePrice(dto.ticketTypeId, dto.quantity, dto.benefitCode, dto.visitDate);
    const orderId = await this.orders.reserveSlotAndCreateOrder(dto, quote);
    if (!orderId) throw new ConflictException({ code: "SLOT_UNAVAILABLE", message: "Нет мест на выбранный сеанс" });
    try {
      const session = await this.payments.createPayment(orderId, quote.total);
      await this.orders.savePayment(orderId, session.paymentId);
      return { orderId, paymentUrl: session.paymentUrl };
    } catch (error) {
      await this.orders.cancelPendingOrder(orderId);
      throw error;
    }
  }

  async handlePaymentResult(orderId: string, paymentId: string, status: PaymentStatus) {
    if (!await this.orders.applyPayment(orderId, paymentId, status)) {
      throw new NotFoundException("Платёж для этого заказа не найден");
    }
    const order = await this.getOrder(orderId);
    if (order.status === "PAID") {
      await this.jobs.enqueueTurnstileSync(orderId, order.tickets.map(ticket => ticket.ticketId));
    }
    return { orderId, status: order.status };
  }

  async getOrder(orderId: string) {
    const order = await this.orders.findOrderWithTickets(orderId);
    if (!order) throw new NotFoundException("Заказ не найден");
    return order;
  }
}
