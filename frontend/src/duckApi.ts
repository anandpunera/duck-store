import type { Duck } from '../../shared/catalog.ts';

export type SortOrder = 'asc' | 'desc';

const UNREACHABLE = 'The warehouse service could not be reached. Try again shortly.';

async function request<T>(path: string): Promise<T> {
  const response = await fetch(`/api/ducks${path}`).catch(() => {
    throw new Error(UNREACHABLE);
  });

  const payload = await response.json().catch(() => undefined);
  if (!response.ok) throw new Error(payload?.error?.message ?? UNREACHABLE);
  return payload;
}

export const duckApi = {
  list: (order: SortOrder) => request<Duck[]>(`?order=${order}`),
};
