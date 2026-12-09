import { useState, type CSSProperties } from 'react';
import { Sheet } from '../../components/common/Sheet';
import { inviteLink } from '../../lib/platform/invite';
import { shareOrCopy } from '../../lib/platform/share';
import type { Services } from '../../lib/supabase/services';
import { useSyncState } from '../../store/sync';
import { useUi } from '../../store/ui';
import { he } from '../../strings/he';
import { useMembers } from '../list/useListData';
import type { AccountController } from './useAccount';
import styles from './FamilySheet.module.css';

interface FamilySheetProps {
  services: Services;
  controller: AccountController;
  userId: string;
}

/** Who is in the household (and online), inviting someone, leaving, signing out. */
export function FamilySheet(props: FamilySheetProps) {
  const open = useUi((s) => s.sheet.kind === 'family');
  const closeSheet = useUi((s) => s.closeSheet);
  return (
    <Sheet open={open} title={he.familyTitle} onClose={closeSheet}>
      {open && <FamilyContent {...props} />}
    </Sheet>
  );
}

function FamilyContent({ services, controller, userId }: FamilySheetProps) {
  const members = useMembers() ?? [];
  const online = useSyncState((s) => s.online);
  const showSnackbar = useUi((s) => s.showSnackbar);
  const [code, setCode] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);

  const invite = async () => {
    setInviting(true);
    try {
      const fresh = code ?? (await services.account.createInvite());
      setCode(fresh);
      const result = await shareOrCopy({
        title: he.appName,
        text: `${he.inviteShareText} (${he.inviteCode(fresh)})`,
        url: inviteLink(fresh),
      });
      if (result === 'copied') showSnackbar({ message: he.inviteCopied });
    } catch {
      showSnackbar({ message: he.accountErrors.offline });
    } finally {
      setInviting(false);
    }
  };

  return (
    <div className={styles.family}>
      <ul className={styles.members}>
        {members.map((member) => (
          <li
            key={member.id}
            className={styles.member}
            style={{ '--ink': member.ink } as CSSProperties}
          >
            <span className={styles.pot} aria-hidden="true" />
            <span className={styles.name}>{member.name}</span>
            {online.includes(member.id) && member.id !== userId && (
              <span className={styles.online}>{he.onlineNow}</span>
            )}
          </li>
        ))}
      </ul>

      <section className={styles.invite} aria-labelledby="invite-title">
        <h3 id="invite-title" className={styles.subtitle}>
          {he.inviteTitle}
        </h3>
        <p className={styles.hint}>{he.inviteHint}</p>
        {code && (
          <p className={styles.code}>
            <bdi dir="ltr">{code}</bdi>
          </p>
        )}
        <button
          type="button"
          className="btn btn-primary"
          disabled={inviting}
          onClick={() => void invite()}
        >
          {he.shareInvite}
        </button>
      </section>

      <div className={styles.footer}>
        {confirmLeave ? (
          <>
            <p className={styles.warning}>{he.leaveConfirm}</p>
            <button
              type="button"
              className="btn btn-danger"
              disabled={controller.busy}
              onClick={() => void controller.leaveHousehold()}
            >
              {he.leaveHousehold}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setConfirmLeave(false)}
            >
              {he.cancel}
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setConfirmLeave(true)}
            >
              {he.leaveHousehold}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={controller.busy}
              onClick={() => void controller.signOut()}
            >
              {he.signOut}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
