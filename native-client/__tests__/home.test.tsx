import { render } from '@testing-library/react-native';
import Home from '../src/app/(app)/(tabs)/index';

jest.mock('../src/components/TodaySales', () => ({ TodaySales: () => null }));
jest.mock('../src/components/HomeMenu', () => ({ HomeMenu: () => null }));
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: jest.requireActual('react-native').View }));
jest.mock('../src/services', () => {
  const { createStore } = jest.requireActual('../src/lib/store');
  return { workspaces: { state: createStore({ current: { id: 'w1', name: 'Shop' } }) } };
});

describe('the home screen', () => {
  it('renders its menu and today\'s sales without a clash of keys', async () => {
    const errors = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await render(<Home />);
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });
});
