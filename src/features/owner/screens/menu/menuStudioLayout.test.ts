import {
  collapseCustomize,
  INITIAL_STUDIO_STATE,
  pickStudioTool,
  studioGridColumns,
  toggleCustomize,
} from './menuStudioLayout';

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

describe('studio customize dock state machine', () => {
  it('starts collapsed on template so dish grid and iPhone preview share the workspace', () => {
    expect(INITIAL_STUDIO_STATE).toEqual({ customizing: false, activeTool: 'template' });
  });

  it('picking any tool while collapsed expands customize mode and collapses dishes', () => {
    const next = pickStudioTool(INITIAL_STUDIO_STATE, 'reorder');
    expect(next).toEqual({ customizing: true, activeTool: 'reorder' });
  });

  it('picking another tool while expanded switches tools while staying expanded', () => {
    const open = pickStudioTool(INITIAL_STUDIO_STATE, 'color');
    expect(pickStudioTool(open, 'font')).toEqual({ customizing: true, activeTool: 'font' });
    expect(pickStudioTool(open, 'brand')).toEqual({ customizing: true, activeTool: 'brand' });
  });

  it('toggleCustomize flips between collapsed dock and expanded customize workspace', () => {
    const expanded = toggleCustomize(INITIAL_STUDIO_STATE);
    expect(expanded.customizing).toBe(true);
    expect(toggleCustomize(expanded).customizing).toBe(false);
  });

  it('collapseCustomize restores dish grid while remembering the last active tool', () => {
    const open = pickStudioTool(INITIAL_STUDIO_STATE, 'layout');
    expect(collapseCustomize(open)).toEqual({ customizing: false, activeTool: 'layout' });
  });
});
