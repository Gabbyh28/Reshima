import { Loading, NoteApp } from '../../app/NoteApp';
import type { Services } from '../../lib/supabase/services';
import { FamilySheet } from './FamilySheet';
import { HouseholdScreen } from './HouseholdScreen';
import { ProfileScreen } from './ProfileScreen';
import { SignInScreen } from './SignInScreen';
import { useAccount, type AccountController } from './useAccount';
import { useSync } from './useSync';

/** Sign in → name and ink → household → the synced note. */
export function AccountGate({ services }: { services: Services }) {
  const controller = useAccount(services);
  const { state } = controller;
  switch (state.phase) {
    case 'loading':
      return <Loading />;
    case 'signedOut':
      return <SignInScreen controller={controller} />;
    case 'profile':
      return <ProfileScreen controller={controller} profile={state.profile} />;
    case 'household':
      return <HouseholdScreen controller={controller} />;
    case 'ready':
      return (
        <SyncedNote
          key={state.householdId}
          services={services}
          controller={controller}
          householdId={state.householdId}
          userId={state.userId}
        />
      );
  }
}

interface SyncedNoteProps {
  services: Services;
  controller: AccountController;
  householdId: string;
  userId: string;
}

function SyncedNote({ services, controller, householdId, userId }: SyncedNoteProps) {
  useSync(services, householdId, userId);
  return (
    <NoteApp
      synced
      onSignOut={() => void controller.signOut()}
      onSaveProfile={controller.updateProfile}
    >
      <FamilySheet services={services} controller={controller} userId={userId} />
    </NoteApp>
  );
}
