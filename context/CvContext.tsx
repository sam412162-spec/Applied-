import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import { findSkills } from '../utils/cvMatch';

// The CV stays on this device. We keep the file name, the skills found in it
// and its text (so the app can tailor the CV and write cover letters). None of
// it is uploaded anywhere.
const MAX_TEXT = 30000;

export interface CvSummary {
  fileName: string;
  skills: string[];
  addedAt: string;
  /** Plain text of the CV. Missing for CVs added before tailoring existed. */
  text?: string;
}

interface CvContextType {
  cv: CvSummary | null;
  /** Read skills from CV text and keep them. Returns how many were found. */
  saveFromText: (fileName: string, text: string) => Promise<number>;
  removeSkill: (skill: string) => Promise<void>;
  clear: () => Promise<void>;
}

const CvContext = createContext<CvContextType | null>(null);
const keyFor = (userId: string) => `applied_cv_v1_${userId}`;

export function CvProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [cv, setCv] = useState<CvSummary | null>(null);

  useEffect(() => {
    let cancelled = false;
    setCv(null);
    if (!user) return;
    AsyncStorage.getItem(keyFor(user.id))
      .then(raw => { if (!cancelled && raw) setCv(JSON.parse(raw)); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [user?.id]);

  const store = async (next: CvSummary | null) => {
    setCv(next);
    if (!user) return;
    if (next) await AsyncStorage.setItem(keyFor(user.id), JSON.stringify(next));
    else await AsyncStorage.removeItem(keyFor(user.id));
  };

  const saveFromText = async (fileName: string, text: string) => {
    const skills = findSkills(text);
    await store({ fileName, skills, addedAt: new Date().toISOString(), text: text.slice(0, MAX_TEXT) });
    return skills.length;
  };

  const removeSkill = async (skill: string) => {
    if (cv) await store({ ...cv, skills: cv.skills.filter(s => s !== skill) });
  };

  return (
    <CvContext.Provider value={{ cv, saveFromText, removeSkill, clear: () => store(null) }}>
      {children}
    </CvContext.Provider>
  );
}

export function useCv() {
  const ctx = useContext(CvContext);
  if (!ctx) throw new Error('useCv must be used inside CvProvider');
  return ctx;
}
