import { render, screen } from '@testing-library/react-native';
import { AdminLink } from '../src/components/AdminLink';

const mockRequest = jest.fn();
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('../src/services', () => ({ session: { api: { request: (path: string) => mockRequest(path) } } }));

describe('the all-businesses menu entry', () => {
  it('shows only to a platform admin', async () => {
    mockRequest.mockResolvedValue({ platform_admin: true });
    await render(<AdminLink />);
    expect(await screen.findByRole('button', { name: 'All businesses' })).toBeTruthy();
    expect(mockRequest).toHaveBeenCalledWith('/auth/me');
  });

  it('hides from everyone else, and when the lookup fails', async () => {
    mockRequest.mockResolvedValue({ platform_admin: false });
    await render(<AdminLink />);
    await screen.findByText('', { exact: false }).catch(() => undefined);
    expect(screen.queryByRole('button', { name: 'All businesses' })).toBeNull();

    mockRequest.mockRejectedValue(new Error('offline'));
    await render(<AdminLink />);
    expect(screen.queryByRole('button', { name: 'All businesses' })).toBeNull();
  });
});
