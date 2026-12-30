import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import type { Duck } from '../../shared/catalog.ts';
import { WarehousePage } from '../src/WarehousePage.tsx';

const duck: Duck = { id: 7, color: 'Red', size: 'XLarge', price: 200, quantity: 10, version: 3 };

const fetchMock = vi.fn<typeof fetch>();
const user = userEvent.setup();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  fetchMock.mockImplementation(async () => Response.json([duck]));
});

it('lists ducks by quantity and reverses the order on request', async () => {
  render(<WarehousePage />);

  expect(await screen.findByRole('cell', { name: '200.00 USD' })).toBeTruthy();
  await user.click(screen.getByRole('button', { name: /Quantity/ }));

  expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
    '/api/ducks?order=desc',
    '/api/ducks?order=asc',
  ]);
});

it('explains a failed load and recovers on retry', async () => {
  fetchMock.mockRejectedValueOnce(new TypeError('network'));
  render(<WarehousePage />);

  expect((await screen.findByRole('alert')).textContent).toContain('could not be reached');
  await user.click(screen.getByRole('button', { name: 'Retry' }));

  expect(await screen.findByRole('cell', { name: 'XLarge' })).toBeTruthy();
  expect(screen.queryByRole('alert')).toBeNull();
});
