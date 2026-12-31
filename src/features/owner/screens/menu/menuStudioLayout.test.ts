import { studioGridColumns } from './menuStudioLayout';

describe('studioGridColumns', () => {
  it('uses 2 balanced columns inside the split Menu Studio shelf without overcrowding', () => {
    expect(studioGridColumns(420, true)).toBe(2);
    expect(studioGridColumns(560, true)).toBe(2);
    expect(studioGridColumns(760, true)).toBe(3);
  });

  it('falls back cleanly on phones and wide standalone grids', () => {
    expect(studioGridColumns(360, false)).toBe(2);
    expect(studioGridColumns(960, false)).toBe(4);
    expect(studioGridColumns(0, true)).toBe(2);
  });
});
