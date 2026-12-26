import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import { toMessageKey } from '@/lib/api/errors';
import type { Order, OrderLineInput, Payment } from '@/lib/api/types';
import { parseMoneyInput } from '@/lib/money';
import type { MomoProvider } from '@/lib/phone';
import { ownerKeys } from '../../data/keys';
import { toast } from '../../kit';
import type { OrderWhereCheck } from '../../pos/orderWhere';
import type { ChargeMethod } from './CheckoutPayStep';

export type Paid = { order: Order; method: ChargeMethod; tenderedPesewas: number | null };

class PaidFailed extends Error {
  constructor(readonly number: number) {
    super('paid_failed');
  }
}

/**
 * Owns idempotent counter order creation, manual payment recording, Paystack counter MoMo prompt
 * initiation, and MoMo status polling for ChargeSheet.
 *
 * `savedOrder` and `momoAttempt` are lifted into PosScreen so closing and reopening ChargeSheet
 * after an order is created can never pay a stale order under a colliding idempotency key.
 */
function invalidateOrderQueries(client: ReturnType<typeof useQueryClient>, venueId: string) {
  void client.invalidateQueries({ queryKey: ownerKeys.orders(venueId) });
  void client.invalidateQueries({ queryKey: ownerKeys.sales(venueId) });
  void client.invalidateQueries({ queryKey: ownerKeys.floor(venueId) });
}

export function useChargeFlow({
  venueId,
  clientOrderId,
  lines,
  note,
  promoCode,
  whereCheck,
  method,
  cashText,
  parsedPhone,
  momoProvider,
  savedOrder,
  momoAttempt,
  onOrderCreated,
  onMomoAttempt,
  onPaid,
}: {
  venueId: string;
  clientOrderId: string;
  lines: OrderLineInput[];
  note: string;
  promoCode?: string | null;
  whereCheck: OrderWhereCheck;
  method: ChargeMethod;
  cashText: string;
  parsedPhone: { phone: string } | null;
  momoProvider: MomoProvider;
  savedOrder: Order | null;
  momoAttempt: number;
  onOrderCreated: (order: Order) => void;
  onMomoAttempt: (attempt: number) => void;
  onPaid: (paid: Paid) => void;
}) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const [momoPayment, setMomoPayment] = useState<Payment | null>(null);

  const momoWaiting =
    momoPayment !== null &&
    (momoPayment.status === 'pending' ||
      momoPayment.status === 'pay_offline' ||
      momoPayment.status === 'open_url');

  const ensureOrder = async (): Promise<Order> => {
    if (savedOrder) return savedOrder;
    if (!whereCheck.ok) throw new Error('where_invalid');
    const order = await api.ownerCreateOrder(
      venueId,
      {
        clientOrderId,
        lines,
        tableCode: whereCheck.tableCode,
        note: note.trim() || undefined,
        ...(whereCheck.fulfilment ? { fulfilment: whereCheck.fulfilment } : {}),
        ...(promoCode ? { promoCode } : {}),
      },
      { idempotencyKey: clientOrderId },
    );
    onOrderCreated(order);
    return order;
  };

  const payManual = useMutation({
    mutationFn: async () => {
      if (method === 'online_momo') throw new Error('use_momo');
      const order = await ensureOrder();
      try {
        return await api.ownerRecordManualPayment(
          order.id,
          { method },
          { idempotencyKey: `${clientOrderId}-paid` },
        );
      } catch {
        throw new PaidFailed(order.number);
      }
    },
    onSuccess: (order) => {
      invalidateOrderQueries(client, venueId);
      // Server total always wins (AGENTS.md Rule 5): blank exact cash equals order.totalPesewas.
      const tenderedPesewas =
        method === 'cash' ? (parseMoneyInput(cashText) ?? order.totalPesewas) : null;
      onPaid({ order, method, tenderedPesewas });
    },
    onError: (error) =>
      toast.error(
        error instanceof PaidFailed
          ? t('ownerPos.paidFailed', { number: error.number })
          : t(toMessageKey(error)),
      ),
  });

  const startMomo = useMutation({
    mutationFn: async () => {
      if (!parsedPhone) throw new Error('bad_phone');
      const order = await ensureOrder();
      const attempt = momoAttempt + 1;
      onMomoAttempt(attempt);
      const payment = await api.ownerStartCounterMomo(
        order.id,
        { phone: parsedPhone.phone, provider: momoProvider },
        { idempotencyKey: `${clientOrderId}-momo-${attempt}` },
      );
      return { order, payment };
    },
    onSuccess: ({ order, payment }) => {
      setMomoPayment(payment);
      if (payment.status === 'succeeded') {
        invalidateOrderQueries(client, venueId);
        onPaid({
          order: {
            ...order,
            paidPesewas: order.totalPesewas,
            paymentStatus: 'paid',
            paymentMethod: 'online_momo',
          },
          method: 'online_momo',
          tenderedPesewas: null,
        });
      }
    },
    onError: () => toast.error(t('ownerPos.momoFailed')),
  });

  useEffect(() => {
    if (!momoWaiting || !momoPayment) return;
    let active = true;
    const timer = setInterval(() => {
      void api
        .ownerGetPayment(momoPayment.reference)
        .then((next) => {
          if (!active) return;
          setMomoPayment(next);
          if (next.status === 'succeeded' && savedOrder) {
            invalidateOrderQueries(client, venueId);
            onPaid({
              order: {
                ...savedOrder,
                paidPesewas: savedOrder.totalPesewas,
                paymentStatus: 'paid',
                paymentMethod: 'online_momo',
              },
              method: 'online_momo',
              tenderedPesewas: null,
            });
          }
        })
        .catch(() => undefined);
    }, 2_500);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [momoWaiting, momoPayment, savedOrder, venueId, client, onPaid]);

  return {
    momoPayment,
    setMomoPayment,
    momoWaiting,
    payManual,
    startMomo,
  };
}
