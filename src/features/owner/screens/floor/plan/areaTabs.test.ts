import { NO_AREA, areaTabsOf, inArea, roomOrder } from './areaTabs';

const t = (code: string, area?: string | null) => ({ code, area });

test('one tab per area, in table order', () => {
  expect(areaTabsOf([t('1', 'Main Dining'), t('2', 'Terrace'), t('3', 'Main Dining')])).toEqual([
    'Main Dining',
    'Terrace',
  ]);
});

test('tables with no area get a tab of their own, last', () => {
  expect(areaTabsOf([t('1', null), t('2', 'Terrace'), t('3')])).toEqual(['Terrace', NO_AREA]);
});

test('no areas at all means no tabs: the plan shows every table', () => {
  expect(areaTabsOf([t('1'), t('2', null)])).toEqual([]);
});

test('inArea picks the tables of one tab; null shows them all', () => {
  const room = [t('1', 'Terrace'), t('2', null), t('3', 'Main Dining')];
  expect(room.filter((x) => inArea(x, 'Terrace')).map((x) => x.code)).toEqual(['1']);
  expect(room.filter((x) => inArea(x, NO_AREA)).map((x) => x.code)).toEqual(['2']);
  expect(room.filter((x) => inArea(x, null)).map((x) => x.code)).toEqual(['1', '2', '3']);
});

test('roomOrder puts tables in number order, then named ones by name', () => {
  const room = [t('12'), t('2'), t('Bar'), t('1'), t('A3')];
  expect(roomOrder(room).map((x) => x.code)).toEqual(['1', '2', '12', 'A3', 'Bar']);
  // The input is left as it was.
  expect(room.map((x) => x.code)).toEqual(['12', '2', 'Bar', '1', 'A3']);
});
