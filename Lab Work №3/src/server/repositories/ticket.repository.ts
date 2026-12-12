import { PGlite } from "@electric-sql/pglite";
import { PriceQuote, Tariff, TariffReader } from "../domain/pricing.service";

export interface CreateOrderDto {
  visitDate: string;
  timeSlotId: string;
  ticketTypeId: string;
  quantity: number;
  benefitCode?: string;
}

export type PaymentStatus = "SUCCEEDED" | "DECLINED";
type OrderStatus = "PENDING" | "PAID" | "CANCELED";

export interface OrderView {
  orderId: string;
  status: OrderStatus;
  total: string; // рубли, NUMERIC(10,2)
  tickets: { ticketId: string; code: string }[];
}

export class TicketRepository implements TariffReader {
  constructor(private readonly db: PGlite) {}

  async getTariffAndDiscountRule(ticketTypeId: string, benefitCode: string | undefined, visitDate: string) {
    const result = await this.db.query<Tariff>(`
      SELECT (t.price * 100)::float8 AS "unitKopecks",
             (COALESCE(d.discount_percent, 0) * 100)::int AS "discountBasisPoints",
             d.id AS "discountRuleId"
      FROM tariffs t JOIN ticket_types tt ON tt.id = t.ticket_type_id AND tt.is_active
      LEFT JOIN (discount_rules d JOIN discount_rule_ticket_types link ON link.discount_rule_id = d.id)
        ON link.ticket_type_id = tt.id AND d.benefit_code = $2
        AND $3 BETWEEN d.valid_from AND COALESCE(d.valid_to, 'infinity'::date)
      WHERE tt.id = $1 AND $3 BETWEEN t.valid_from AND COALESCE(t.valid_to, 'infinity'::date)
      ORDER BY t.valid_from DESC LIMIT 1`, [ticketTypeId, benefitCode ?? null, visitDate]);
    return result.rows[0];
  }

  reserveSlotAndCreateOrder(dto: CreateOrderDto, quote: PriceQuote) {
    return this.db.transaction(async tx => {
      const slot = await tx.query(`
        UPDATE time_slots SET sold = sold + $1
        WHERE id = $2 AND visit_date = $3 AND capacity - sold >= $1 RETURNING id`,
        [dto.quantity, dto.timeSlotId, dto.visitDate]);
      if (!slot.rows.length) return undefined;
      const order = await tx.query<{ id: string }>(`
        INSERT INTO orders (id, time_slot_id, ticket_type_id, quantity, discount_rule_id,
                            base_amount, discount_amount, total_amount, status, expires_at)
        VALUES (gen_random_uuid(), $1, $2, $3, $4, $5::numeric/100, $6::numeric/100,
                $7::numeric/100, 'PENDING', CURRENT_TIMESTAMP + interval '15 minutes') RETURNING id`,
        [dto.timeSlotId, dto.ticketTypeId, dto.quantity, quote.discountRuleId, quote.base, quote.discount, quote.total]);
      return order.rows[0].id;
    });
  }

  async savePayment(orderId: string, paymentId: string) {
    await this.db.query(`
      INSERT INTO payments (id, order_id, external_payment_id, amount, status)
      SELECT gen_random_uuid(), id, $2, total_amount, 'CREATED' FROM orders WHERE id = $1`, [orderId, paymentId]);
  }

  async cancelPendingOrder(orderId: string, connection: Pick<PGlite, "query"> = this.db) {
    await connection.query(`
      WITH canceled AS (
        UPDATE orders SET status = 'CANCELED' WHERE id = $1 AND status = 'PENDING'
        RETURNING time_slot_id, quantity
      ) UPDATE time_slots s SET sold = sold - c.quantity FROM canceled c WHERE s.id = c.time_slot_id`, [orderId]);
  }

  async applyPayment(orderId: string, paymentId: string, status: PaymentStatus) {
    return this.db.transaction(async tx => {
      const found = await tx.query<{ status: OrderStatus; quantity: number }>(`
        SELECT o.status, o.quantity FROM orders o JOIN payments p ON p.order_id = o.id
        WHERE o.id = $1 AND p.external_payment_id = $2 FOR UPDATE OF o`, [orderId, paymentId]);
      const order = found.rows[0];
      if (!order) return false;
      if (order.status !== "PENDING") return true;

      const paid = status === "SUCCEEDED";
      await tx.query(`UPDATE payments SET status = $2::varchar, paid_at = CASE WHEN $2::varchar = 'SUCCEEDED'
                      THEN CURRENT_TIMESTAMP END WHERE order_id = $1`, [orderId, status]);
      if (paid) {
        await tx.query("UPDATE orders SET status = 'PAID' WHERE id = $1", [orderId]);
        await tx.query(`INSERT INTO tickets (id, order_id, code, issued_at)
          SELECT gen_random_uuid(), $1, gen_random_uuid()::text, CURRENT_TIMESTAMP
          FROM generate_series(1, $2::int)`, [orderId, order.quantity]);
      } else {
        await this.cancelPendingOrder(orderId, tx);
      }
      return true;
    });
  }

  async findOrderWithTickets(orderId: string) {
    const result = await this.db.query<OrderView>(`
      SELECT o.id AS "orderId", o.status, o.total_amount::text AS total,
             COALESCE(json_agg(json_build_object('ticketId', t.id, 'code', t.code) ORDER BY t.id)
                      FILTER (WHERE t.id IS NOT NULL), '[]') AS tickets
      FROM orders o LEFT JOIN tickets t ON t.order_id = o.id WHERE o.id = $1 GROUP BY o.id`, [orderId]);
    return result.rows[0];
  }
}
