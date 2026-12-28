import { useQueryClient } from '@tanstack/react-query';
import {
  GoogleAuthProvider, createUserWithEmailAndPassword, deleteUser, onAuthStateChanged,
  reauthenticateWithCredential, reauthenticateWithPopup, EmailAuthProvider, sendPasswordResetEmail,
  signInWithEmailAndPassword, signInWithPopup, signOut, updateProfile, type User,
} from 'firebase/auth';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { auth } from '@/lib/firebase';
import { Api } from '@/services/endpoints';
import type { Me, UserProfile, UserSettings } from '@/types';

interface AuthState {
  user: User | null;
  me: Me | null;
  /** true until Firebase has reported the initial auth state (and the profile was loaded for signed-in users) */
  loading: boolean;
  bootstrapError: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  setProfile: (p: UserProfile) => void;
  setSettings: (s: UserSettings) => void;
  retryBootstrap: () => void;
  deleteAccount: (password?: string) => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);
  const [bootstrapError, setBootstrapError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const pendingName = useRef<string | null>(null);

  useEffect(() => onAuthStateChanged(auth, (u) => { setUser(u); if (!u) { setMe(null); setLoading(false); } }), []);

  // Once signed in: ask the backend for the profile (creates it on first login) and
  // catch up on any recurring transactions that became due while the user was away.
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    setLoading(true);
    setBootstrapError(null);
    (async () => {
      try {
        let data = await Api.me();
        if (pendingName.current) {
          const profile = await Api.updateProfile({ displayName: pendingName.current, photoURL: data.profile.photoURL });
          pendingName.current = null;
          data = { ...data, profile };
        }
        if (cancelled) return;
        setMe(data);
        Api.processRecurring().then((r) => { if (r.created > 0) qc.invalidateQueries(); }).catch(() => undefined);
      } catch {
        if (!cancelled) setBootstrapError('We could not reach the Finora server. It may be waking up: please try again in a few seconds.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [user, attempt, qc]);

  const logout = useCallback(async () => {
    await signOut(auth);
    qc.clear(); // never leave one user's cached data in memory for the next login
    setMe(null);
  }, [qc]);

  const value = useMemo<AuthState>(() => ({
    user, me, loading, bootstrapError,
    signIn: async (email, password) => { await signInWithEmailAndPassword(auth, email, password); },
    signUp: async (name, email, password) => {
      pendingName.current = name;
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(cred.user, { displayName: name });
    },
    signInWithGoogle: async () => { await signInWithPopup(auth, new GoogleAuthProvider()); },
    resetPassword: (email) => sendPasswordResetEmail(auth, email),
    logout,
    setProfile: (profile) => setMe((m) => (m ? { ...m, profile } : m)),
    setSettings: (settings) => setMe((m) => (m ? { ...m, settings } : m)),
    retryBootstrap: () => setAttempt((a) => a + 1),
    deleteAccount: async (password) => {
      const u = auth.currentUser;
      if (!u) return;
      // Firebase requires a recent sign-in to delete an account, so re-authenticate FIRST,
      // before any data is removed. Otherwise a failure could leave a half-deleted account.
      const provider = u.providerData[0]?.providerId;
      if (provider === 'password') {
        if (!password || !u.email) throw new Error('Enter your password to confirm');
        await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, password));
      } else {
        await reauthenticateWithPopup(u, new GoogleAuthProvider());
      }
      await Api.deleteMe();
      await deleteUser(u);
      qc.clear();
      setMe(null);
    },
  }), [user, me, loading, bootstrapError, logout, qc]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
