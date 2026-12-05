import { fireEvent, render, screen } from '@testing-library/react-native';
import { TodaySales } from '../src/components/TodaySales';
import { dayKey } from '../src/lib/activities/timeline';
import { formatMoney } from '../src/lib/deals/money';

const mockList = jest.fn();
const mockPush = jest.fn();
jest.mock('../src/api/crm', () => ({
  ...jest.requireActual('../src/api/crm'),
  dealsApi: () => ({ list: (...args: unknown[]) => mockList(...args) })
}));
jest.mock('expo-router', () => ({
  router: { push: (...args: unknown[]) => mockPush(...args) },
  useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect])
}));

const sale = (id: string, title: string, value_minor: number, created_at: string, extra = {}) => ({ id, title, value_minor, currency: 'USD', created_at, ...extra });

describe("today's sales", () => {
  beforeEach(() => jest.clearAllMocks());

  it('counts and totals the sales won today, newest first, and opens one', async () => {
    mockList.mockResolvedValue({
      items: [sale('d1', 'Early', 500, '2026-01-01T09:00:00Z'), sale('d2', 'Late', 1000, '2026-01-01T11:00:00Z', { product_name: 'Mug', quantity: 2 })],
      has_more: false
    });
    await render(<TodaySales workspaceId="w1" />);

    expect(await screen.findByText(formatMoney(1500, 'USD'))).toBeTruthy();
    expect(mockList).toHaveBeenCalledWith('w1', { status: 'won', close_date: dayKey(new Date()), limit: 200, offset: 0 });
    expect(screen.getByText('2')).toBeTruthy();
    expect(screen.getByText('Mug × 2')).toBeTruthy();
    expect(screen.getAllByRole('link').map((row) => row.props.accessibilityLabel)).toEqual(['Late', 'Early']);

    await fireEvent.press(screen.getByRole('link', { name: 'Late' }));
    expect(mockPush).toHaveBeenCalledWith('/deals/d2');
  });

  it('shows zero on a day with no sales and offers to record one', async () => {
    mockList.mockResolvedValue({ items: [], has_more: false });
    await render(<TodaySales workspaceId="w1" />);

    expect(await screen.findByText('No sales recorded today yet.')).toBeTruthy();
    expect(screen.getByText(formatMoney(0, 'USD'))).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Record a sale' }));
    expect(mockPush).toHaveBeenCalledWith('/deals/new');
  });

  it('marks the count as partial when there are more sales than one page', async () => {
    mockList.mockResolvedValue({ items: [sale('d1', 'One', 500, '2026-01-01T09:00:00Z')], has_more: true });
    await render(<TodaySales workspaceId="w1" />);
    expect(await screen.findByText('1+')).toBeTruthy();
  });

  it('explains a failed load and tries again', async () => {
    mockList.mockRejectedValueOnce(new Error('offline')).mockResolvedValue({ items: [], has_more: false });
    await render(<TodaySales workspaceId="w1" />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('No sales recorded today yet.')).toBeTruthy();
  });
});
