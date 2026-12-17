import { describe, expect, it } from 'vitest';
import { runWithConcurrency } from './runWithConcurrency';

const deferred = () => {
  let resolve!: () => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('runWithConcurrency', () => {
  it('runs at most the limit at once and starts the next item as soon as one finishes', async () => {
    const gates = [deferred(), deferred(), deferred(), deferred(), deferred()];
    const started: number[] = [];
    const run = runWithConcurrency(gates, 2, async (gate, index) => {
      started.push(index);
      await gate.promise;
    });

    await flush();
    expect(started).toEqual([0, 1]);

    gates[1].resolve();
    await flush();
    expect(started).toEqual([0, 1, 2]);

    gates.forEach((gate) => gate.resolve());
    await run;
    expect(started).toEqual([0, 1, 2, 3, 4]);
  });

  it('gives each worker the item and its original index', async () => {
    const seen: string[] = [];
    await runWithConcurrency(['a', 'b', 'c'], 3, async (item, index) => {
      seen.push(`${index}:${item}`);
    });
    expect(seen.sort()).toEqual(['0:a', '1:b', '2:c']);
  });

  it('starts no new items once aborted, but lets every running one finish', async () => {
    const controller = new AbortController();
    const gates = [deferred(), deferred(), deferred(), deferred()];
    const started: number[] = [];
    const finished: number[] = [];
    const run = runWithConcurrency(
      gates,
      2,
      async (gate, index) => {
        started.push(index);
        await gate.promise;
        finished.push(index);
      },
      controller.signal,
    );

    await flush();
    controller.abort();
    gates[0].resolve();
    gates[1].resolve();
    await run;

    expect(started).toEqual([0, 1]);
    expect(finished.sort()).toEqual([0, 1]);
  });

  it('when a worker fails, starts no new items, waits for running ones and rethrows the error', async () => {
    const gates = [deferred(), deferred(), deferred(), deferred()];
    const failure = new Error('boom');
    const started: number[] = [];
    let settled = false;
    const run = runWithConcurrency(gates, 2, async (gate, index) => {
      started.push(index);
      await gate.promise;
    }).finally(() => {
      settled = true;
    });

    await flush();
    gates[0].reject(failure);
    await flush();
    expect(settled).toBe(false);

    gates[1].resolve();
    await expect(run).rejects.toBe(failure);
    expect(started).toEqual([0, 1]);
  });

  it.each([0, -3, Number.NaN])('runs one item at a time when the limit is %s', async (limit) => {
    let running = 0;
    let maxRunning = 0;
    const done: number[] = [];
    await runWithConcurrency([1, 2, 3], limit, async (item) => {
      running++;
      maxRunning = Math.max(maxRunning, running);
      await flush();
      running--;
      done.push(item);
    });

    expect(maxRunning).toBe(1);
    expect(done).toEqual([1, 2, 3]);
  });

  it('resolves immediately for an empty list', async () => {
    let calls = 0;
    await runWithConcurrency([], 4, async () => {
      calls++;
    });
    expect(calls).toBe(0);
  });
});
