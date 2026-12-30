import { useCallback, useEffect, useRef, useState } from 'react';
import type { Duck } from '../../shared/catalog.ts';
import { duckApi, type SortOrder } from './duckApi.ts';

export function useDucks(order: SortOrder) {
  const [ducks, setDucks] = useState<Duck[]>();
  const [error, setError] = useState<string>();
  const latestRequest = useRef(0);

  const reload = useCallback(async () => {
    const request = ++latestRequest.current;
    try {
      const loaded = await duckApi.list(order);
      // A slower, older response must not replace a newer one.
      if (request !== latestRequest.current) return;
      setDucks(loaded);
      setError(undefined);
    } catch (cause) {
      if (request === latestRequest.current) setError((cause as Error).message);
    }
  }, [order]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { ducks, error, reload };
}
