import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/calendar.events',
];

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

export const googleWorkspaceProvider = new GoogleAuthProvider();
WORKSPACE_SCOPES.forEach((scope) => {
  googleWorkspaceProvider.addScope(scope);
});
googleWorkspaceProvider.setCustomParameters({
  prompt: 'select_account',
  include_granted_scopes: 'true',
});

// In-memory only (never persisted to localStorage or sessionStorage)
let cachedWorkspaceAccessToken: string | null = null;
let isSigningIn = false;

export function getWorkspaceAccessToken(): string | null {
  return cachedWorkspaceAccessToken;
}

export function clearWorkspaceAccessToken(): void {
  cachedWorkspaceAccessToken = null;
}

export function subscribeFirebaseAuth(
  onUser: (user: User | null) => void
): () => void {
  return onAuthStateChanged(auth, (user) => {
    if (!user && !isSigningIn) {
      cachedWorkspaceAccessToken = null;
    }
    onUser(user);
  });
}

export async function signInWithGoogleWorkspace(forceConsent = false): Promise<{
  user: User;
  idToken: string;
  workspaceAccessToken: string | null;
}> {
  isSigningIn = true;
  try {
    const provider = new GoogleAuthProvider();
    WORKSPACE_SCOPES.forEach((scope) => provider.addScope(scope));
    provider.setCustomParameters({
      prompt: forceConsent ? 'consent select_account' : 'select_account',
      include_granted_scopes: 'true',
    });
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    const workspaceAccessToken = credential?.accessToken || null;
    if (workspaceAccessToken) {
      cachedWorkspaceAccessToken = workspaceAccessToken;
    }
    const idToken = await result.user.getIdToken();
    return {
      user: result.user,
      idToken,
      workspaceAccessToken: cachedWorkspaceAccessToken,
    };
  } finally {
    isSigningIn = false;
  }
}

export async function getFirebaseIdToken(forceRefresh = false): Promise<string | null> {
  const user = auth.currentUser;
  if (!user) return null;
  return await user.getIdToken(forceRefresh);
}

export async function signOutFirebase(): Promise<void> {
  cachedWorkspaceAccessToken = null;
  await auth.signOut();
}
