import type { Color, Duck, Size } from '../../shared/catalog.ts';

export type SortOrder = 'asc' | 'desc';

export interface DuckFormValues {
  color: Color;
  size: Size;
  price: number;
  quantity: number;
}

const UNREACHABLE = 'The warehouse service could not be reached. Try again shortly.';

async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(`/api/ducks${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  }).catch(() => {
    throw new Error(UNREACHABLE);
  });

  if (response.status === 204) return undefined as T;
  const payload = await response.json().catch(() => undefined);
  if (!response.ok) throw new Error(payload?.error?.message ?? UNREACHABLE);
  return payload;
}

export const duckApi = {
  list: (order: SortOrder) => request<Duck[]>(`?order=${order}`),

  add: (values: DuckFormValues) => request<{ duck: Duck; merged: boolean }>('', 'POST', values),

  /** Sends the version the user was looking at, so the API can reject a stale edit. */
  edit: ({ id, version }: Duck, { price, quantity }: DuckFormValues) =>
    request<Duck>(`/${id}`, 'PATCH', { price, quantity, version }),

  delete: ({ id }: Duck) => request<void>(`/${id}`, 'DELETE'),
};
