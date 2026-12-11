import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { guestFetchProfile } from '../lib/guestStore';
import { fetchProfile } from '../lib/profile';

/**
 * The signed-in user's saved skills (manual + CV-extracted), for job match
 * scoring. Re-reads on focus (not just on mount) so uploading a CV on the
 * Profile tab is reflected the moment you switch back to Home/Search —
 * React Navigation keeps tab screens mounted, so a plain effect would miss it.
 */
export function useUserSkills(): string[] {
  const { user, isGuest } = useAuth();
  const [skills, setSkills] = useState<string[]>([]);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      if (!user) { setSkills([]); return; }
      const load = isGuest ? guestFetchProfile(user.id) : fetchProfile(user.id);
      load.then(p => { if (!cancelled) setSkills(p?.skills ?? []); }).catch(() => {});
      return () => { cancelled = true; };
    }, [user?.id, isGuest]),
  );

  return skills;
}
