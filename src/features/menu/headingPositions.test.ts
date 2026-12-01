import { measureHeadings, type Measurable } from './headingPositions';

const at = (y: number): Measurable => ({ measureInWindow: (callback) => callback(0, y, 100, 20) });

describe('measureHeadings', () => {
  test('gives each heading its distance from the top of the content', async () => {
    // The content's top has been scrolled 880 px above the window.
    const found = await measureHeadings(
      at(-880),
      new Map([
        ['mains', at(-300)],
        ['drinks', at(1200)],
      ]),
    );
    expect(found).toEqual(
      new Map([
        ['mains', 580],
        ['drinks', 2080],
      ]),
    );
  });
});
