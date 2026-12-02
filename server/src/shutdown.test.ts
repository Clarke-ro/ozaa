import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stopGracefully } from './shutdown.ts';

// A stand-in for the HTTP server: close() calls back only when the test says requests finished.
function fakeServer() {
  const steps: string[] = [];
  let finish: (() => void) | null = null;
  return {
    steps,
    server: {
      close(cb: () => void) {
        steps.push('stop taking requests');
        finish = cb;
      },
      closeIdleConnections() {
        steps.push('drop idle connections');
      },
    },
    requestsDone: () => finish?.(),
  };
}

test('closes idle connections, waits for requests, then closes the database and exits', async () => {
  const { steps, server, requestsDone } = fakeServer();
  let exited: number | null = null;
  const stopped = stopGracefully({
    server,
    closeDb: async () => void steps.push('close database'),
    graceMs: 20_000,
    exit: (code) => {
      exited = code;
    },
  });
  requestsDone();
  await stopped;
  assert.deepEqual(steps, ['stop taking requests', 'drop idle connections', 'close database']);
  assert.equal(exited, 0);
});

test('if requests never finish (keep-alive), the database is still closed before Heroku kills us', async () => {
  const { steps, server } = fakeServer();
  let exited: number | null = null;
  await stopGracefully({
    server,
    closeDb: async () => void steps.push('close database'),
    graceMs: 10,
    exit: (code) => {
      exited = code;
    },
  });
  assert.deepEqual(steps, ['stop taking requests', 'drop idle connections', 'close database']);
  assert.equal(exited, 0);
});

test("a database that won't close still lets the process exit", async () => {
  const { server, requestsDone } = fakeServer();
  let exited: number | null = null;
  const stopped = stopGracefully({
    server,
    closeDb: () => Promise.reject(new Error('already gone')),
    graceMs: 10,
    exit: (code) => {
      exited = code;
    },
  });
  requestsDone();
  await stopped;
  assert.equal(exited, 0);
});
