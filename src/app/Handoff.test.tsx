import { render, screen } from '@testing-library/react';
import { App } from './App';

describe('a sign-in link for the app, opened in a browser', () => {
  afterEach(() => window.history.replaceState(null, '', '/'));

  it('offers to open the app with the same code, and does not sign in here', () => {
    window.history.replaceState(null, '', '/auth/app?code=abc123');
    const replace = vi.fn();
    vi.spyOn(window, 'location', 'get').mockReturnValue({
      ...window.location,
      pathname: '/auth/app',
      search: '?code=abc123',
      replace,
    });
    render(<App />);
    expect(screen.getByRole('heading', { name: 'חוזרים לאפליקציה' })).toBeInTheDocument();
    const link = screen.getByRole('link', { name: 'פתיחה באפליקציה' });
    expect(link).toHaveAttribute(
      'href',
      'intent://auth?code=abc123#Intent;scheme=app.petek.family;package=app.petek.family;end',
    );
    expect(replace).toHaveBeenCalledWith(link.getAttribute('href'));
    vi.restoreAllMocks();
  });

  it('explains an expired link', () => {
    vi.spyOn(window, 'location', 'get').mockReturnValue({
      ...window.location,
      pathname: '/auth/app',
      search: '?error=access_denied&error_description=expired',
      replace: vi.fn(),
    });
    render(<App />);
    expect(screen.getByText(/הקישור כבר לא בתוקף/)).toBeInTheDocument();
    vi.restoreAllMocks();
  });
});
