import { parseSseChunk } from './sse';

describe('parseSseChunk', () => {
  it('reads one whole message', () => {
    const result = parseSseChunk('data: {"kind":"ready"}\n\n');
    expect(result).toEqual({ messages: [{ data: '{"kind":"ready"}' }], rest: '' });
  });

  it('keeps a half message for the next chunk', () => {
    const first = parseSseChunk('data: {"kind":"ord');
    expect(first).toEqual({ messages: [], rest: 'data: {"kind":"ord' });
    const second = parseSseChunk(`${first.rest}ers"}\n\n`);
    expect(second.messages).toEqual([{ data: '{"kind":"orders"}' }]);
  });

  it('reads several messages and the event name', () => {
    const result = parseSseChunk('event: nudge\ndata: a\n\ndata: b\n\n');
    expect(result.messages).toEqual([{ event: 'nudge', data: 'a' }, { data: 'b' }]);
  });

  it('skips comment lines such as the keep-alive ping', () => {
    const result = parseSseChunk(': ping\n\ndata: a\n\n');
    expect(result.messages).toEqual([{ data: 'a' }]);
  });

  it('joins data lines with a new line', () => {
    expect(parseSseChunk('data: a\ndata: b\n\n').messages).toEqual([{ data: 'a\nb' }]);
  });

  it('accepts \\r\\n line ends', () => {
    expect(parseSseChunk('data: a\r\n\r\n').messages).toEqual([{ data: 'a' }]);
  });

  it('keeps the value as is when there is no space after the colon', () => {
    expect(parseSseChunk('data:a\n\n').messages).toEqual([{ data: 'a' }]);
  });
});
