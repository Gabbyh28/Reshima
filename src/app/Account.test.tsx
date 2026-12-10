import type { Session } from '@supabase/supabase-js';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { db } from '../lib/db/db';
import { setOutboxRecording } from '../lib/db/outbox';
import { setSetting } from '../lib/db/settings';
import { AccountError, type AccountApi, type Profile } from '../lib/supabase/account';
import type { Services } from '../lib/supabase/services';
import { resetDb } from '../test/db';
import { FakeServer } from '../test/fakeRemote';
import { App } from './App';

const USER = '22222222-2222-4222-8222-222222222222';
const HOME = '11111111-1111-4111-8111-111111111111';

function fakeServices(options: { signedIn?: boolean; profile?: Profile | null } = {}) {
  const server = new FakeServer();
  let profile: Profile | null = options.profile ?? null;
  let listener: ((session: Session | null) => void) | undefined;
  const session = { user: { id: USER } } as Session;

  const account: AccountApi = {
    getSession: vi.fn(async () => (options.signedIn ? session : null)),
    onSessionChange: vi.fn((l) => {
      listener = l;
      return () => undefined;
    }),
    signInWithGoogle: vi.fn(async () => undefined),
    sendMagicLink: vi.fn(async (email: string) => {
      if (!email.includes('@')) throw new AccountError('invalidEmail');
    }),
    signOut: vi.fn(async () => listener?.(null)),
    fetchProfile: vi.fn(async () => profile),
    saveProfile: vi.fn(async (id: string, name: string, ink) => {
      profile = {
        id,
        display_name: name,
        ink_color: ink,
        household_id: profile?.household_id ?? null,
      };
    }),
    createHousehold: vi.fn(async () => {
      if (profile) profile = { ...profile, household_id: HOME };
      return HOME;
    }),
    joinHousehold: vi.fn(async (code: string) => {
      if (code !== 'K7PQ2M') throw new AccountError('invalidCode');
      if (profile) profile = { ...profile, household_id: HOME };
      return HOME;
    }),
    createInvite: vi.fn(async () => 'K7PQ2M'),
    completeRedirect: vi.fn(async () => undefined),
    leaveHousehold: vi.fn(async () => {
      if (profile) profile = { ...profile, household_id: null };
    }),
  };
  const services: Services = {
    account,
    remote: server,
    realtime: () => () => undefined,
    presence: (_household, _me, onChange) => {
      onChange([{ userId: USER, shopping: false }]);
      return () => undefined;
    },
  };
  return { services, account, server, signIn: () => listener?.(session) };
}

const named = (name: string): Profile => ({
  id: USER,
  display_name: name,
  ink_color: 'purple',
  household_id: null,
});

beforeEach(async () => {
  await resetDb();
  setOutboxRecording(false);
});

afterEach(() => setOutboxRecording(false));

describe('signing in and setting up', () => {
  it('offers Google and a magic link when signed out', async () => {
    const user = userEvent.setup();
    const { services, account } = fakeServices();
    render(<App services={services} />);

    expect(await screen.findByRole('button', { name: 'כניסה עם Google' })).toBeInTheDocument();
    await user.type(screen.getByLabelText('כתובת מייל'), 'dana@example.com');
    await user.click(screen.getByRole('button', { name: 'שלחו לי קישור כניסה' }));
    expect(account.sendMagicLink).toHaveBeenCalledWith('dana@example.com');
    expect(await screen.findByText(/שלחנו קישור ל-dana@example.com/)).toBeInTheDocument();
  });

  it('a new user picks a name and ink, opens a household and gets the note', async () => {
    const user = userEvent.setup();
    const { services, account, server, signIn } = fakeServices();
    render(<App services={services} />);
    await screen.findByRole('button', { name: 'כניסה עם Google' });
    signIn();

    await user.type(await screen.findByLabelText('איך קוראים לך?'), 'אמא');
    await user.click(screen.getByRole('radio', { name: 'סגול' }));
    await user.click(screen.getByRole('button', { name: 'המשך' }));
    expect(account.saveProfile).toHaveBeenCalledWith(USER, 'אמא', 'purple', false);

    await user.click(await screen.findByRole('button', { name: 'לפתוח בית חדש' }));
    expect(await screen.findByText('הפתק ריק — מה צריך?')).toBeInTheDocument();

    // The starter lists went up to the household.
    await waitFor(() => expect(server.tables.lists.size).toBe(4));
    expect(await db.settings.get('me')).toMatchObject({
      value: { id: USER, name: 'אמא', ink: 'var(--ink-purple)' },
    });
  });

  it('explains a wrong invite code, and joins with the right one', async () => {
    const user = userEvent.setup();
    const { services } = fakeServices({ signedIn: true, profile: named('אבא') });
    render(<App services={services} />);

    const code = await screen.findByLabelText('קוד הצטרפות');
    await user.type(code, 'zzzzzz');
    await user.click(screen.getByRole('button', { name: 'להצטרף' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('הקוד לא נכון');

    await user.clear(code);
    await user.type(code, 'k7pq2m');
    await user.click(screen.getByRole('button', { name: 'להצטרף' }));
    expect(await screen.findByText('הפתק ריק — מה צריך?')).toBeInTheDocument();
  });

  it('an invite link fills in the code', async () => {
    window.history.replaceState(null, '', '/?join=k7pq2m');
    const { services } = fakeServices({ signedIn: true, profile: named('סבתא') });
    render(<App services={services} />);
    expect(await screen.findByLabelText('קוד הצטרפות')).toHaveValue('K7PQ2M');
    expect(window.location.search).toBe('');
    sessionStorage.clear();
  });

  it('a device that already synced opens the note even when the server is unreachable', async () => {
    await setSetting('householdId', HOME);
    await setSetting('me', { id: USER, name: 'אמא', ink: 'var(--ink-purple)' });
    const { services, account, server } = fakeServices({ signedIn: true });
    server.online = false;
    vi.mocked(account.fetchProfile).mockRejectedValue(new AccountError('offline'));

    render(<App services={services} />);
    expect(await screen.findByText('הפתק ריק — מה צריך?')).toBeInTheDocument();
    expect(await screen.findByText(/^אין רשת/)).toBeInTheDocument();
  });
});

describe('sign-in errors', () => {
  it('explains the email service limit, and shows the server words for anything unexpected', async () => {
    const { services, account } = fakeServices();
    vi.mocked(account.sendMagicLink)
      .mockRejectedValueOnce(new AccountError('rateLimited'))
      .mockRejectedValueOnce(new AccountError('unknown', 'Error sending magic link email'));
    const user = userEvent.setup();
    render(<App services={services} />);
    await user.type(await screen.findByLabelText('כתובת מייל'), 'mom@example.com');
    await user.click(screen.getByRole('button', { name: 'שלחו לי קישור כניסה' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/נסו שוב בעוד כשעה/);

    await user.click(screen.getByRole('button', { name: 'שלחו לי קישור כניסה' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'פרט טכני: Error sending magic link email',
      ),
    );
  });
});

describe('the family sheet', () => {
  async function readyApp(prepare?: (server: FakeServer) => void) {
    const user = userEvent.setup();
    const fake = fakeServices({ signedIn: true, profile: { ...named('אמא'), household_id: HOME } });
    prepare?.(fake.server);
    render(<App services={fake.services} />);
    await screen.findByText('הפתק ריק — מה צריך?');
    return { user, ...fake };
  }

  it('shows the members and creates an invite', async () => {
    const DAD = '44444444-4444-4444-8444-444444444444';
    const { user, account } = await readyApp((server) => {
      server.write('profiles', USER, {
        id: USER,
        display_name: 'אמא',
        ink_color: 'purple',
        household_id: HOME,
      });
      server.write('profiles', DAD, {
        id: DAD,
        display_name: 'אבא',
        ink_color: 'green',
        household_id: HOME,
      });
    });

    const family = await screen.findByRole('button', { name: /המשפחה/ });
    await waitFor(() => expect(family).toHaveTextContent('אבא'));
    await user.click(family);
    const sheet = await screen.findByRole('dialog', { name: 'המשפחה בפתק' });
    expect(within(sheet).getByText('אבא')).toBeInTheDocument();

    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn(async () => undefined) },
    });
    await user.click(within(sheet).getByRole('button', { name: 'לשלוח הזמנה' }));
    expect(account.createInvite).toHaveBeenCalled();
    expect(await within(sheet).findByText('K7PQ2M')).toBeInTheDocument();
    expect(await screen.findByText('הקישור הועתק')).toBeInTheDocument();
  });

  it('leaving asks first, then wipes this phone and goes back to choosing a household', async () => {
    const { user } = await readyApp();
    await user.type(screen.getByLabelText('שם המוצר'), 'חלב{Enter}');
    await screen.findByText('חלב');

    await user.click(screen.getByRole('button', { name: /המשפחה/ }));
    const sheet = await screen.findByRole('dialog', { name: 'המשפחה בפתק' });
    await user.click(within(sheet).getByRole('button', { name: 'לעזוב את הבית' }));
    expect(within(sheet).getByText(/הרשימות יימחקו מהטלפון הזה/)).toBeInTheDocument();
    await user.click(within(sheet).getByRole('button', { name: 'לעזוב את הבית' }));

    expect(await screen.findByRole('button', { name: 'לפתוח בית חדש' })).toBeInTheDocument();
    expect(await db.items.count()).toBe(0);
  });

  it('signs out from the menu', async () => {
    const { user, account } = await readyApp();
    await user.click(screen.getByRole('button', { name: 'תפריט' }));
    const menu = await screen.findByRole('dialog', { name: 'תפריט' });
    await user.click(within(menu).getByRole('button', { name: 'יציאה מהחשבון' }));
    const confirm = await screen.findByRole('dialog', { name: 'יציאה מהחשבון' });
    expect(within(confirm).getByText(/הרשימות נשמרות/)).toBeInTheDocument();
    await user.click(within(confirm).getByRole('button', { name: 'יציאה מהחשבון' }));
    await waitFor(() => expect(account.signOut).toHaveBeenCalled());
    expect(await screen.findByRole('button', { name: 'שלחו לי קישור כניסה' })).toBeInTheDocument();
  });

  it('shows who is at the store, and saves a new ink to the profile', async () => {
    const DAD = '44444444-4444-4444-8444-444444444444';
    const fake = fakeServices({ signedIn: true, profile: { ...named('אמא'), household_id: HOME } });
    fake.server.write('profiles', DAD, {
      id: DAD,
      display_name: 'אבא',
      ink_color: 'green',
      household_id: HOME,
    });
    const seen: { userId: string; shopping: boolean }[] = [];
    fake.services.presence = (_household, me, onChange) => {
      seen.push(me);
      onChange([me, { userId: DAD, shopping: true }]);
      return () => undefined;
    };
    const user = userEvent.setup();
    render(<App services={fake.services} />);
    expect(await screen.findByText('אבא בסופר עכשיו 🛒')).toBeInTheDocument();

    // Going to the store myself tells the others.
    await user.click(screen.getByRole('button', { name: 'אני בסופר 🛒' }));
    await waitFor(() => expect(seen.at(-1)).toEqual({ userId: USER, shopping: true }));

    await user.click(screen.getByRole('button', { name: 'תפריט' }));
    await user.click(await screen.findByRole('button', { name: 'הגדרות ועיצוב' }));
    const sheet = await screen.findByRole('dialog', { name: 'הגדרות ועיצוב' });
    await user.click(within(sheet).getByRole('radio', { name: 'סגול' }));
    await user.click(within(sheet).getByRole('button', { name: 'שמירה' }));
    await waitFor(() =>
      expect(fake.account.saveProfile).toHaveBeenCalledWith(USER, 'אמא', 'purple', true),
    );
    expect(await screen.findByText('נשמר')).toBeInTheDocument();
  });
});
