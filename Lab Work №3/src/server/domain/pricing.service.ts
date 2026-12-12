import { NotFoundException } from "@nestjs/common";

export interface Tariff {
  unitKopecks: number;
  discountBasisPoints: number; // 100 базисных пунктов = 1 %
  discountRuleId: string | null;
}

export interface TariffReader {
  getTariffAndDiscountRule(ticketTypeId: string, benefitCode: string | undefined, visitDate: string): Promise<Tariff | undefined>;
}

export interface PriceQuote {
  base: number;
  discount: number;
  total: number;
  discountRuleId: string | null;
}

export class PricingService {
  constructor(private readonly tariffs: TariffReader) {}

  async calculatePrice(ticketTypeId: string, quantity: number, benefitCode: string | undefined, visitDate: string): Promise<PriceQuote> {
    const tariff = await this.tariffs.getTariffAndDiscountRule(ticketTypeId, benefitCode, visitDate);
    if (!tariff) throw new NotFoundException("Тариф на дату посещения не найден");
    const base = tariff.unitKopecks * quantity;
    // Округляем скидку один раз для всего заказа.
    const discount = Math.round(base * tariff.discountBasisPoints / 10_000);
    return { base, discount, total: base - discount, discountRuleId: tariff.discountRuleId };
  }
}
