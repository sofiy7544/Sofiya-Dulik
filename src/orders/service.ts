import { PrismaClient, type Ttn } from '@prisma/client';
import { DuplicateOrderError } from '../errors';
import type { ParsedOrder } from './types';

export interface SaveTtnInput {
  ttnNumber: string;
  telegramUserId: bigint;
  telegramChatId: bigint;
  order: ParsedOrder;
  cityRef: string;
  warehouseRef: string;
  rawRequest: unknown;
  rawResponse: unknown;
}

export class OrdersService {
  constructor(private readonly prisma: PrismaClient) {}

  async saveTtn(input: SaveTtnInput): Promise<Ttn> {
    return this.prisma.ttn.create({
      data: {
        ttnNumber: input.ttnNumber,
        telegramUserId: input.telegramUserId,
        telegramChatId: input.telegramChatId,
        recipientName: input.order.name,
        recipientPhone: input.order.phone,
        cityName: input.order.city,
        cityRef: input.cityRef,
        warehouseNumber: input.order.warehouse,
        warehouseRef: input.warehouseRef,
        description: input.order.description,
        cost: input.order.cost,
        weight: input.order.weight,
        payerType: input.order.payer,
        cashOnDelivery: input.order.cashOnDelivery,
        rawRequest: input.rawRequest as object,
        rawResponse: input.rawResponse as object,
      },
    });
  }

  /**
   * Duplicate guard: same recipient phone + warehouse + cost + description
   * within the last 5 minutes is treated as a duplicate.
   */
  async findRecentDuplicate(order: ParsedOrder): Promise<Ttn | null> {
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60_000);
    return this.prisma.ttn.findFirst({
      where: {
        recipientPhone: order.phone,
        warehouseNumber: order.warehouse,
        description: order.description,
        cost: order.cost,
        createdAt: { gte: fiveMinutesAgo },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async assertNoDuplicate(order: ParsedOrder): Promise<void> {
    const existing = await this.findRecentDuplicate(order);
    if (existing) {
      throw new DuplicateOrderError({
        reason: `Таке саме замовлення вже було створено нещодавно (ТТН ${existing.ttnNumber}).`,
        suggestion:
          'Якщо це інше замовлення — зміни опис товару або зачекай 5 хвилин.',
        existingTtn: existing.ttnNumber,
      });
    }
  }

  async last(limit = 5): Promise<Ttn[]> {
    return this.prisma.ttn.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }

  async findByNumber(ttnNumber: string): Promise<Ttn | null> {
    return this.prisma.ttn.findUnique({ where: { ttnNumber } });
  }
}
