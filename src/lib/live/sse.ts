/** One Server-Sent Events message: the optional `event:` name and its `data:` lines joined. */
export type SseMessage = { event?: string; data: string };

/**
 * Splits text read from an event stream into whole messages. A message ends at a blank line;
 * whatever comes after the last blank line is half a message, returned as `rest` so the next
 * chunk can finish it. Comment lines (`: ping`) only keep the connection open, so they are skipped.
 * Format: https://html.spec.whatwg.org/multipage/server-sent-events.html
 */
export function parseSseChunk(buffer: string): { messages: SseMessage[]; rest: string } {
  const text = buffer.replace(/\r\n?/g, '\n');
  const blocks = text.split('\n\n');
  const rest = blocks.pop() ?? '';
  const messages: SseMessage[] = [];
  for (const block of blocks) {
    const message = readBlock(block);
    if (message) messages.push(message);
  }
  return { messages, rest };
}

function readBlock(block: string): SseMessage | null {
  let event: string | undefined;
  const data: string[] = [];
  for (const line of block.split('\n')) {
    if (line === '' || line.startsWith(':')) continue;
    const colon = line.indexOf(':');
    const field = colon === -1 ? line : line.slice(0, colon);
    // The spec drops one space after the colon, and only one.
    const raw = colon === -1 ? '' : line.slice(colon + 1);
    const value = raw.startsWith(' ') ? raw.slice(1) : raw;
    if (field === 'event') event = value;
    else if (field === 'data') data.push(value);
  }
  if (data.length === 0) return null;
  return event === undefined ? { data: data.join('\n') } : { event, data: data.join('\n') };
}
