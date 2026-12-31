import { studioGridColumns } from './menuStudioLayout';

describe('studioGridColumns', () => {
  it('fits compact mini dish cards (half-size) inside the split Menu Studio shelf', () => {
    expect(studioGridColumns(300, true)).toBe(2);
    expect(studioGridColumns(440, true)).toBe(3);
    expect(studioGridColumns(520, true)).toBe(3);
    expect(studioGridColumns(620, true)).toBe(4);
  });

  it('falls back cleanly on phones and wide standalone grids', () => {
    expect(studioGridColumns(360, false)).toBe(2);
    expect(studioGridColumns(960, false)).toBe(4);
    expect(studioGridColumns(0, true)).toBe(2);
  });
});
