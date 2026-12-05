import { fireEvent, render, screen } from '@testing-library/react-native';
import { ProductCatalog } from '../src/components/ProductCatalog';
import { productBody } from '../src/lib/products';

const mockUpdate = jest.fn(async () => ({}));
jest.mock('../src/api/crm', () => ({
  ...jest.requireActual('../src/api/crm'),
  productsApi: () => ({
    list: async () => ({ items: [{ id: 'pr1', name: 'Mug', price_minor: 500, currency: 'USD', stock: 4 }] }),
    update: (...args: unknown[]) => mockUpdate(...(args as [])),
  })
}));

describe('the product catalog', () => {
  it('shows the stock and saves a restock', async () => {
    await render(<ProductCatalog workspaceId="w1" />);
    expect(await screen.findByText('4 in stock')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Edit Mug' }));
    await fireEvent.changeText(screen.getByLabelText('Units in stock'), '12');
    await fireEvent.press(screen.getByRole('button', { name: 'Save product' }));
    expect(mockUpdate).toHaveBeenCalledWith('w1', 'pr1', { name: 'Mug', price_minor: 500, currency: 'USD', stock: 12 });
  });

  it('refuses a product with no name or a fraction of a unit', () => {
    expect(Object.keys(productBody({ name: ' ', price: '5', stock: '1.5' }, 'USD').errors ?? {})).toEqual(['name', 'stock']);
  });
});
