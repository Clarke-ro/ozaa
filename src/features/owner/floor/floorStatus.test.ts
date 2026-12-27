import { deriveFloor } from './floorStatus';

const tables = [
  { id: 'tbl_1', code: '1', label: 'Table 1' },
  { id: 'tbl_3', code: '3', label: 'Table 3' },
  { id: 'tbl_7', code: '7', label: 'Table 7' },
  { id: 'tbl_12', code: '12', label: 'Table 12' },
];

test('a table with no order and no guest is free', () => {
  const [table] = deriveFloor({
    tables: [tables[0]!],
    orders: [],
    seatedCodes: [],
  });
  expect(table?.status).toBe('free');
  expect(table?.orderId).toBeNull();
});

test('a seated guest with no order is seated', () => {
  const [table] = deriveFloor({
    tables: [tables[2]!],
    orders: [],
    seatedCodes: ['7'],
  });
  expect(table?.status).toBe('seated');
});

test('an open kitchen ticket is ordered, and a served unpaid bill is waiting to pay', () => {
  const floor = deriveFloor({
    tables,
    seatedCodes: [],
    orders: [
      {
        id: 'ord_12',
        number: 24,
        tableCode: '12',
        status: 'preparing',
        paymentStatus: 'unpaid',
        totalPesewas: 9500,
        createdAt: '2026-10-31T12:44:00Z',
        updatedAt: '2026-10-31T12:44:00Z',
      },
      {
        id: 'ord_3',
        number: 18,
        tableCode: '3',
        status: 'served',
        paymentStatus: 'unpaid',
        totalPesewas: 4500,
        createdAt: '2026-10-31T12:10:00Z',
        updatedAt: '2026-10-31T12:10:00Z',
      },
    ],
  });
  expect(floor.find((table) => table.code === '12')).toMatchObject({
    status: 'ordered',
    orderNumber: 24,
    billPesewas: 9500,
  });
  expect(floor.find((table) => table.code === '3')?.status).toBe('waiting_to_pay');
});

test('a paid served table goes free while an open ready order stays ordered', () => {
  const floor = deriveFloor({
    tables,
    seatedCodes: [],
    orders: [
      {
        id: 'ord_paid',
        number: 9,
        tableCode: '1',
        status: 'served',
        paymentStatus: 'paid',
        totalPesewas: 2000,
        createdAt: '2026-10-31T11:00:00Z',
        updatedAt: '2026-10-31T11:00:00Z',
      },
      {
        id: 'ord_12',
        number: 24,
        tableCode: '12',
        status: 'ready',
        paymentStatus: 'unpaid',
        totalPesewas: 9500,
        createdAt: '2026-10-31T12:50:00Z',
        updatedAt: '2026-10-31T12:50:00Z',
      },
    ],
  });
  expect(floor.find((table) => table.code === '1')?.status).toBe('free');
  expect(floor.find((table) => table.code === '12')).toMatchObject({
    status: 'ordered',
    orderStatus: 'ready',
  });
});

test('a cancelled order does not hold the table', () => {
  const [table] = deriveFloor({
    tables: [tables[0]!],
    seatedCodes: [],
    orders: [
      {
        id: 'ord_x',
        number: 2,
        tableCode: '1',
        status: 'cancelled',
        paymentStatus: 'unpaid',
        totalPesewas: 1000,
        createdAt: '2026-10-31T12:00:00Z',
        updatedAt: '2026-10-31T12:00:00Z',
      },
    ],
  });
  expect(table?.status).toBe('free');
});

test('once the bill is paid the table shows no amount, so a free table never shows money', () => {
  const order = (paymentStatus: 'paid' | 'part_paid' | 'unpaid') => ({
    id: `ord_${paymentStatus}`,
    number: 9,
    tableCode: '3',
    status: 'served' as const,
    paymentStatus,
    totalPesewas: 12000,
    createdAt: '2026-10-31T11:00:00Z',
    updatedAt: '2026-10-31T11:00:00Z',
  });
  const bill = (paymentStatus: 'paid' | 'part_paid' | 'unpaid') =>
    deriveFloor({ tables, seatedCodes: [], orders: [order(paymentStatus)] }).find(
      (table) => table.code === '3',
    )?.billPesewas;
  expect(bill('paid')).toBeNull();
  expect(bill('part_paid')).toBe(12000);
  expect(bill('unpaid')).toBe(12000);
});
