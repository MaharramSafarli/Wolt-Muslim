import { createUserWithEmailAndPassword, onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, onSnapshot, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { create } from 'zustand';
import { auth, db } from './firebase';
import { normalizePhone, phoneToEmail } from './format';
import type { Role, User, Vehicle, WithId } from './types';

interface AuthState {
  ready: boolean;
  uid: string | null;
  user: WithId<User> | null;
  login: (phone: string, password: string, allowed: Role[]) => Promise<void>;
  register: (p: { name: string; phone: string; password: string; role: 'BUYER' | 'COURIER'; vehicle?: Vehicle }) => Promise<void>;
  logout: () => Promise<void>;
}

const authMessage = (code?: string) =>
  ({
    'auth/invalid-credential': 'Nömrə və ya şifrə yanlışdır',
    'auth/wrong-password': 'Nömrə və ya şifrə yanlışdır',
    'auth/user-not-found': 'Nömrə və ya şifrə yanlışdır',
    'auth/user-disabled': 'Hesabınız bloklanıb',
    'auth/email-already-in-use': 'Bu nömrə ilə hesab artıq var',
    'auth/weak-password': 'Şifrə ən azı 6 simvol olmalıdır',
    'auth/network-request-failed': 'İnternet bağlantısı yoxdur',
    'auth/too-many-requests': 'Çox cəhd edildi. Bir az sonra yenidən yoxlayın',
  })[code ?? ''] ?? 'Xəta baş verdi';

const roleNames: Record<Role, string> = { BUYER: 'müştəri', COURIER: 'kuryer', SELLER: 'satıcı', ADMIN: 'admin' };

let unsubUser: (() => void) | null = null;

export const useAuth = create<AuthState>((set) => {
  onAuthStateChanged(auth, (fbUser) => {
    unsubUser?.();
    unsubUser = null;
    if (!fbUser) {
      set({ ready: true, uid: null, user: null });
      return;
    }
    set({ uid: fbUser.uid });
    // The profile updates live (e.g. when an admin approves a courier).
    unsubUser = onSnapshot(
      doc(db, 'users', fbUser.uid),
      (s) => {
        const user = s.exists() ? ({ id: s.id, ...(s.data() as User) }) : null;
        // No server can disable accounts on the free plan, so blocked users are signed out here.
        if (user?.status === 'BLOCKED') {
          void signOut(auth);
          return;
        }
        set({ ready: true, user });
      },
      () => set({ ready: true, user: null }),
    );
  });

  return {
    ready: false,
    uid: null,
    user: null,

    login: async (phone, password, allowed) => {
      try {
        const cred = await signInWithEmailAndPassword(auth, phoneToEmail(phone), password);
        // Each app is for specific roles; refuse accounts that belong to another app.
        const { getDoc } = await import('firebase/firestore');
        const profile = (await getDoc(doc(db, 'users', cred.user.uid))).data() as User | undefined;
        if (profile?.status === 'BLOCKED') {
          await signOut(auth);
          throw Object.assign(new Error('Hesabınız bloklanıb'), { code: 'role' });
        }
        if (!profile || !allowed.includes(profile.role)) {
          await signOut(auth);
          throw Object.assign(new Error(`Bu hesab ${profile ? roleNames[profile.role] : ''} hesabıdır. Uyğun tətbiqdən istifadə edin.`), { code: 'role' });
        }
      } catch (e) {
        const err = e as { code?: string; message?: string };
        throw new Error(err.code === 'role' ? err.message : authMessage(err.code));
      }
    },

    register: async ({ name, phone, password, role, vehicle }) => {
      try {
        const cred = await createUserWithEmailAndPassword(auth, phoneToEmail(phone), password);
        const p = normalizePhone(phone);
        await setDoc(doc(db, 'users', cred.user.uid), {
          name: name.trim(),
          phone: p,
          role,
          status: role === 'COURIER' ? 'PENDING' : 'ACTIVE',
          createdAt: serverTimestamp(),
        });
        if (role === 'COURIER') {
          await setDoc(doc(db, 'couriers', cred.user.uid), { name: name.trim(), phone: p, vehicle: vehicle ?? 'SCOOTER', isOnline: false });
        }
      } catch (e) {
        throw new Error(authMessage((e as { code?: string }).code));
      }
    },

    logout: async () => {
      const uid = auth.currentUser?.uid;
      if (uid) await updateDoc(doc(db, 'users', uid), { pushToken: null }).catch(() => {});
      await signOut(auth);
    },
  };
});
