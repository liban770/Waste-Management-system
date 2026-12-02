import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockHealthFetch, renderApp } from '@/test/test-utils';
import { allNavItems } from './navigation';

describe('AppLayout navigation', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', mockHealthFetch());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders every navigation item as a working link', () => {
    renderApp('/');
    const nav = screen.getByRole('complementary', { name: 'Main navigation' });
    for (const item of allNavItems) {
      expect(within(nav).getByRole('link', { name: item.label })).toHaveAttribute('href', item.path);
    }
  });

  it('marks the active route and navigates between modules', async () => {
    const user = userEvent.setup();
    const { router } = renderApp('/');
    const nav = screen.getByRole('complementary', { name: 'Main navigation' });

    expect(within(nav).getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page');

    await user.click(within(nav).getByRole('link', { name: 'Settings' }));

    expect(router.state.location.pathname).toBe('/settings');
    expect(screen.getByRole('heading', { level: 1, name: 'Settings' })).toBeInTheDocument();
    expect(screen.getByText('Settings is not available yet')).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'Settings' })).toHaveAttribute('aria-current', 'page');
  });

  it('collapses the sidebar and remembers the preference', async () => {
    const user = userEvent.setup();
    renderApp('/');

    await user.click(screen.getByRole('button', { name: 'Collapse sidebar' }));
    expect(screen.getByRole('button', { name: 'Expand sidebar' })).toBeInTheDocument();
    expect(window.localStorage.getItem('ecotrack.sidebar.collapsed')).toBe('true');
  });

  it('shows a not-found page for unknown routes', () => {
    renderApp('/no-such-page');
    expect(screen.getByText('Page not found')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /go to dashboard/i })).toHaveAttribute('href', '/');
  });
});
