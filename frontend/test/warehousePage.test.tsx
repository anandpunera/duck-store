import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import type { Duck } from '../../shared/catalog.ts';
import { WarehousePage } from '../src/WarehousePage.tsx';

const duck: Duck = { id: 7, color: 'Red', size: 'XLarge', price: 200, quantity: 10, version: 3 };

const fetchMock = vi.fn<typeof fetch>();
const user = userEvent.setup();

/** Answers list requests with one duck, and any change with the given response. */
function stubApi(status = 200, body: unknown = {}) {
  fetchMock.mockImplementation(async (_url, init) =>
    init?.method === 'GET'
      ? Response.json([duck])
      : new Response(status === 204 ? null : JSON.stringify(body), { status }),
  );
}

const changesSent = () =>
  fetchMock.mock.calls
    .filter(([, init]) => init?.method !== 'GET')
    .map(([url, init]) => ({
      url,
      method: init?.method,
      body: init?.body && JSON.parse(String(init.body)),
    }));

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  stubApi();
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

it('adds a duck and says when it was merged', async () => {
  stubApi(200, { duck: { ...duck, quantity: 15 }, merged: true });
  render(<WarehousePage />);

  await user.click(screen.getByRole('button', { name: 'Add duck' }));
  const form = within(screen.getByRole('dialog'));
  await user.selectOptions(form.getByLabelText('Color'), 'Red');
  await user.selectOptions(form.getByLabelText('Size'), 'XLarge');
  await user.type(form.getByLabelText('Price (USD)'), '200');
  await user.type(form.getByLabelText('Quantity'), '5');
  await user.click(form.getByRole('button', { name: 'Add duck' }));

  expect(await screen.findByText('Added 5 to duck 7, which now has 15.')).toBeTruthy();
  expect(changesSent()).toEqual([
    {
      url: '/api/ducks',
      method: 'POST',
      body: { color: 'Red', size: 'XLarge', price: 200, quantity: 5 },
    },
  ]);
});

it('edits only price and quantity, with color and size read-only', async () => {
  render(<WarehousePage />);

  await user.click(await screen.findByRole('button', { name: 'Edit duck 7' }));
  expect(screen.getByLabelText<HTMLInputElement>('Color').readOnly).toBe(true);
  expect(screen.getByLabelText<HTMLInputElement>('Size').readOnly).toBe(true);
  await user.clear(screen.getByLabelText('Quantity'));
  await user.type(screen.getByLabelText('Quantity'), '4');
  await user.click(screen.getByRole('button', { name: 'Save changes' }));

  await screen.findByText('Saved duck 7.');
  expect(changesSent()).toEqual([
    { url: '/api/ducks/7', method: 'PATCH', body: { price: 200, quantity: 4, version: 3 } },
  ]);
});

it('keeps the form open and shows why a change was refused', async () => {
  stubApi(409, { error: { code: 'DUCK_CHANGED', message: 'Changed by someone else' } });
  render(<WarehousePage />);

  await user.click(await screen.findByRole('button', { name: 'Edit duck 7' }));
  await user.click(screen.getByRole('button', { name: 'Save changes' }));

  expect(await screen.findByText('Changed by someone else')).toBeTruthy();
  expect(screen.getByRole('dialog')).toBeTruthy();
});

it('deletes only after confirmation', async () => {
  stubApi(204);
  render(<WarehousePage />);

  await user.click(await screen.findByRole('button', { name: 'Delete duck 7' }));
  await user.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(changesSent()).toEqual([]);

  await user.click(screen.getByRole('button', { name: 'Delete duck 7' }));
  await user.click(screen.getByRole('button', { name: 'Delete' }));
  await screen.findByText('Deleted duck 7.');
  expect(changesSent()).toEqual([{ url: '/api/ducks/7', method: 'DELETE', body: undefined }]);
});
