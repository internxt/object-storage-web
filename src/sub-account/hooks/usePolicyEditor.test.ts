import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';
import { usePolicyEditor } from './usePolicyEditor';
import { BucketRule, BucketRulesToPolicy, PolicyDocument } from '../services/iamPolicy.service';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const builderRules: BucketRule[] = [
  { bucketName: 'photos', accessLevel: 'read' },
  { bucketName: 'backups', accessLevel: 'full-limited' },
];

const customPolicy = {
  Version: '2012-10-17',
  Statement: [
    {
      Effect: 'Allow',
      Action: ['s3:GetObject'],
      Resource: ['arn:aws:s3:::photos/2024/*'],
    },
  ],
} as PolicyDocument;

type Props = { isOpen: boolean; onFetchPermissions: () => Promise<PolicyDocument | null> };

function renderEditor(initialProps: Props) {
  return renderHook((props: Props) => usePolicyEditor(props), { initialProps });
}

// Opens the editor and waits until the fetch has settled.
async function renderLoaded(onFetchPermissions: Props['onFetchPermissions']) {
  const hook = renderEditor({ isOpen: true, onFetchPermissions });
  await waitFor(() => expect(hook.result.current.isFetching).toBe(false));
  return hook;
}

const loadBuilderPolicy = async () => BucketRulesToPolicy.toDocument(builderRules);
const loadCustomPolicy = async () => customPolicy;

describe('usePolicyEditor', () => {
  test('when closed, then it stays idle and does not fetch', () => {
    const onFetchPermissions = vi.fn();

    const { result } = renderEditor({ isOpen: false, onFetchPermissions });

    expect(onFetchPermissions).not.toHaveBeenCalled();
    expect(result.current).toMatchObject({
      editor: { rules: [], isAdvanced: false, jsonText: '' },
      isFetching: false,
      fetchError: false,
    });
  });

  test('when opened with a policy the builder can represent, then it shows fetching and then the builder rules', async () => {
    const pending = deferred<PolicyDocument | null>();
    const onFetchPermissions = vi.fn(() => pending.promise);

    const { result } = renderEditor({ isOpen: true, onFetchPermissions });
    expect(result.current.isFetching).toBe(true);

    await act(async () => pending.resolve(BucketRulesToPolicy.toDocument(builderRules)));

    expect(onFetchPermissions).toHaveBeenCalledTimes(1);
    expect(result.current).toMatchObject({
      editor: { rules: builderRules, isAdvanced: false, jsonText: '' },
      isFetching: false,
      fetchError: false,
    });
  });

  test('when opened with a custom policy, then it opens in Advanced with the pretty-printed JSON', async () => {
    const { result } = await renderLoaded(loadCustomPolicy);

    expect(result.current.editor).toEqual({
      rules: [],
      isAdvanced: true,
      jsonText: JSON.stringify(customPolicy, null, 2),
    });
  });

  test('when the stored policy is null, then there are no rules and no JSON to show', async () => {
    const { result } = await renderLoaded(async () => null);

    expect(result.current.editor).toMatchObject({ rules: [], jsonText: '' });
    expect(result.current.fetchError).toBe(false);
  });

  test('when the fetch fails, then it flags the error and clears the editor', async () => {
    const pending = deferred<PolicyDocument | null>();
    const { result } = renderEditor({ isOpen: true, onFetchPermissions: () => pending.promise });

    await act(async () => pending.reject(new Error('Forbidden')));

    expect(result.current).toMatchObject({
      editor: { rules: [], isAdvanced: false, jsonText: '' },
      isFetching: false,
      fetchError: true,
    });
  });

  test('when closed after loading, then everything resets', async () => {
    const { result, rerender } = await renderLoaded(loadCustomPolicy);

    rerender({ isOpen: false, onFetchPermissions: loadCustomPolicy });

    expect(result.current).toMatchObject({
      editor: { rules: [], isAdvanced: false, jsonText: '' },
      isFetching: false,
      fetchError: false,
    });
  });

  test('when closed after a failed fetch, then the error is cleared', async () => {
    const onFetchPermissions = () => Promise.reject(new Error('boom'));
    const { result, rerender } = await renderLoaded(onFetchPermissions);
    expect(result.current.fetchError).toBe(true);

    rerender({ isOpen: false, onFetchPermissions });

    expect(result.current.fetchError).toBe(false);
  });

  test('when re-rendered with a new onFetchPermissions closure while open, then it does not fetch again', async () => {
    const first = vi.fn(loadBuilderPolicy);
    const second = vi.fn(loadCustomPolicy);
    const { result, rerender } = await renderLoaded(first);

    rerender({ isOpen: true, onFetchPermissions: second });

    expect(first).toHaveBeenCalledTimes(1);
    expect(second).not.toHaveBeenCalled();
    expect(result.current.editor.rules).toEqual(builderRules);
  });

  test('when reopened, then it fetches again', async () => {
    const onFetchPermissions = vi.fn(loadBuilderPolicy);
    const { result, rerender } = await renderLoaded(onFetchPermissions);

    rerender({ isOpen: false, onFetchPermissions });
    rerender({ isOpen: true, onFetchPermissions });
    await waitFor(() => expect(result.current.editor.rules).toEqual(builderRules));

    expect(onFetchPermissions).toHaveBeenCalledTimes(2);
  });

  test('when entering Advanced, then the JSON is seeded from the current builder rules', async () => {
    const { result } = await renderLoaded(loadBuilderPolicy);

    act(() => result.current.enterAdvanced());

    expect(result.current.editor).toEqual({
      rules: builderRules,
      isAdvanced: true,
      jsonText: BucketRulesToPolicy.toJson(builderRules),
    });
  });

  test('when switching back to the builder, then the rules come from the given statements', async () => {
    const { result } = await renderLoaded(loadCustomPolicy);
    const edited = BucketRulesToPolicy.toDocument([{ bucketName: 'logs', accessLevel: 'write' }]);

    act(() => result.current.switchToBuilder(edited.Statement));

    expect(result.current.editor).toMatchObject({
      rules: [{ bucketName: 'logs', accessLevel: 'write' }],
      isAdvanced: false,
    });
  });

  test('when resetting to the builder, then it leaves Advanced with no rules', async () => {
    const { result } = await renderLoaded(loadCustomPolicy);

    act(() => result.current.resetToBuilder());

    expect(result.current.editor).toMatchObject({ rules: [], isAdvanced: false });
  });

  test('when patching the editor, then only the given fields change', async () => {
    const { result } = await renderLoaded(loadCustomPolicy);

    act(() => result.current.patchEditor({ jsonText: '{}' }));

    expect(result.current.editor).toEqual({ rules: [], isAdvanced: true, jsonText: '{}' });
  });
});
