import type { LiveState } from '../live/pollMs';
import type { VenueEvent } from './types';
import { httpOwnerLive, type FetchLike } from './httpOwnerLive';

const encoder = new TextEncoder();

/** A response whose body the test writes to, like a stream that stays open. */
function openStream() {
  let push: (text: string) => void = () => undefined;
  let end: () => void = () => undefined;
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      push = (text) => controller.enqueue(encoder.encode(text));
      end = () => controller.close();
    },
  });
  // The raw stream, not `new Response(body)`: the test setup's Response hands chunks over late.
  return { response: { ok: true, body }, push, end };
}

function setup(fetchFn: FetchLike, token: string | null = 'tok') {
  const events: VenueEvent[] = [];
  const states: LiveState[] = [];
  const live = httpOwnerLive(
    'https://api.test/v1',
    { guest: () => null, access: () => token },
    fetchFn,
  );
  const stop = live.ownerWatchVenue('ven_1', {
    onEvent: (event) => events.push(event),
    onState: (state) => states.push(state),
  });
  return { events, states, stop };
}

// Each chunk takes a few promise turns to reach the reader, so let several pass.
async function flush() {
  for (let turn = 0; turn < 10; turn += 1) await jest.advanceTimersByTimeAsync(0);
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('ownerWatchVenue over http', () => {
  it('sends the token in the header, never the address', async () => {
    const stream = openStream();
    const fetchFn = jest.fn<ReturnType<FetchLike>, Parameters<FetchLike>>(
      async () => stream.response,
    );
    const { stop } = setup(fetchFn);
    await flush();
    const [url, init] = fetchFn.mock.calls[0]!;
    expect(url).toBe('https://api.test/v1/owner/venues/ven_1/events');
    expect(url).not.toContain('tok');
    expect(init.headers).toMatchObject({
      Authorization: 'Bearer tok',
      Accept: 'text/event-stream',
    });
    stop();
  });

  it('goes live on ready and passes each nudge on', async () => {
    const stream = openStream();
    const { events, states, stop } = setup(async () => stream.response);
    await flush();
    expect(states).toEqual(['connecting']);
    stream.push(
      'data: {"kind":"ready","at":"2026-12-08T10:00:00Z"}\n\n: ping\n\ndata: {"kind":"ord',
    );
    await flush();
    stream.push('ers","at":"2026-12-08T10:00:01Z"}\n\n');
    await flush();
    expect(states).toEqual(['connecting', 'live']);
    expect(events.map((event) => event.kind)).toEqual(['ready', 'orders']);
    stop();
  });

  it('skips messages that are not a VenueEvent', async () => {
    const stream = openStream();
    const { events, stop } = setup(async () => stream.response);
    await flush();
    stream.push('data: not json\n\ndata: {"kind":"menu","at":"x"}\n\ndata: {"kind":"orders"}\n\n');
    stream.push('data: {"kind":"notifications","at":"2026-12-08T10:00:00Z"}\n\n');
    await flush();
    expect(events.map((event) => event.kind)).toEqual(['notifications']);
    stop();
  });

  it('falls back and retries after 1 s, then 2 s, when the server says no', async () => {
    const fetchFn = jest.fn(async () => new Response('{}', { status: 404 }));
    const { states, stop } = setup(fetchFn);
    await flush();
    expect(states).toEqual(['connecting', 'down']);
    await jest.advanceTimersByTimeAsync(999);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    await jest.advanceTimersByTimeAsync(1);
    expect(fetchFn).toHaveBeenCalledTimes(2);
    await jest.advanceTimersByTimeAsync(1_999);
    expect(fetchFn).toHaveBeenCalledTimes(2);
    await jest.advanceTimersByTimeAsync(1);
    expect(fetchFn).toHaveBeenCalledTimes(3);
    stop();
  });

  it('reconnects when an open stream ends, starting again from 1 s after it was live', async () => {
    const first = openStream();
    const second = openStream();
    const fetchFn = jest
      .fn<ReturnType<FetchLike>, Parameters<FetchLike>>()
      .mockResolvedValueOnce(first.response)
      .mockResolvedValueOnce(second.response);
    const { states, stop } = setup(fetchFn);
    await flush();
    first.push('data: {"kind":"ready","at":"2026-12-08T10:00:00Z"}\n\n');
    await flush();
    first.end();
    await flush();
    expect(states).toEqual(['connecting', 'live', 'down']);
    await jest.advanceTimersByTimeAsync(1_000);
    expect(fetchFn).toHaveBeenCalledTimes(2);
    stop();
  });

  it('waits and tries again while nobody is signed in', async () => {
    const fetchFn = jest.fn<ReturnType<FetchLike>, Parameters<FetchLike>>();
    const { states, stop } = setup(fetchFn, null);
    await flush();
    expect(fetchFn).not.toHaveBeenCalled();
    expect(states).toEqual(['connecting', 'down']);
    stop();
  });

  it('closes the connection and stops retrying when stopped', async () => {
    const fetchFn = jest.fn(async () => new Response('{}', { status: 503 }));
    const { states, stop } = setup(fetchFn);
    await flush();
    stop();
    await jest.advanceTimersByTimeAsync(60_000);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(states).toEqual(['connecting', 'down']);
  });

  it('aborts an open request when stopped', async () => {
    const stream = openStream();
    let signal: AbortSignal | undefined;
    const { stop } = setup(async (_url, init) => {
      signal = init.signal;
      return stream.response;
    });
    await flush();
    stop();
    expect(signal?.aborted).toBe(true);
  });
});
