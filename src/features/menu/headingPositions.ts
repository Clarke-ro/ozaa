/** Anything that can say where it sits on screen: a host view or text node. */
export type Measurable = {
  measureInWindow: (
    callback: (x: number, y: number, width: number, height: number) => void,
  ) => void;
};

/**
 * Where each heading sits inside the scrolled content, measured now against the top of the
 * content. On the web a heading only reports its position when its own size changes, so one
 * that is pushed down by banners loading above it keeps a stale position (the jump to Drinks
 * once landed near the top on desktop). Measuring both again fixes that.
 */
export function measureHeadings(
  top: Measurable,
  headings: ReadonlyMap<string, Measurable>,
): Promise<Map<string, number>> {
  const at = (node: Measurable) =>
    new Promise<number>((resolve) => node.measureInWindow((_x, y) => resolve(y)));
  return at(top).then(async (start) => {
    const entries = await Promise.all(
      [...headings].map(async ([id, node]) => [id, (await at(node)) - start] as const),
    );
    return new Map(entries);
  });
}
