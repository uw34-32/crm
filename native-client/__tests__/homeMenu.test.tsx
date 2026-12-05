import { fireEvent, render, screen } from '@testing-library/react-native';
import { HomeMenu } from '../src/components/HomeMenu';

const mockSignOut = jest.fn();
jest.mock('expo-router', () => ({ Link: jest.requireActual('react-native').Text }));
jest.mock('../src/services', () => {
  const { createStore } = jest.requireActual('../src/lib/store');
  const shop = { id: 'w1', name: 'Shop', role: 'owner' };
  return {
    session: { state: createStore({ user: { name: 'Ada', email: 'ada@example.com' } }), signOut: () => mockSignOut() },
    workspaces: { state: createStore({ list: [shop], current: shop }), select: () => undefined }
  };
});

describe('the home menu', () => {
  it('keeps the workspace, language, and sign-out out of the way until opened', async () => {
    await render(<HomeMenu title="Shop" />);
    expect(screen.queryByRole('button', { name: 'Sign out' })).toBeNull();
    expect(screen.queryByText('Language')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Menu' }));
    expect(screen.getByText('Ada')).toBeTruthy();
    expect(screen.getByText('Language')).toBeTruthy();
    expect(screen.getByLabelText('Workspaces')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Sign out' }));
    expect(mockSignOut).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByRole('button', { name: 'Menu' }));
    expect(screen.queryByRole('button', { name: 'Sign out' })).toBeNull();
  });
});
