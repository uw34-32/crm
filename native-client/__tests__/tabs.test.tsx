import { render } from '@testing-library/react-native';
import TabsLayout from '../src/app/(app)/(tabs)/_layout';

type Options = { title?: string; href?: null };
const mockScreens: Record<string, Options> = {};
jest.mock('expo-router', () => {
  function Tabs({ children }: { children: unknown }) {
    return children;
  }
  Tabs.Screen = function Screen({ name, options }: { name: string; options: Options }) {
    mockScreens[name] = options;
    return null;
  };
  return { Tabs };
});

describe('the tabs', () => {
  it('offers home, contacts, products, and sales, and no tab for companies', async () => {
    await render(<TabsLayout />);
    const shown = Object.values(mockScreens).filter((options) => options.href !== null);
    expect(shown.map((options) => options.title)).toEqual(['Home', 'Contacts', 'Products', 'Sales']);
    expect(mockScreens.companies.href).toBeNull();
  });
});
