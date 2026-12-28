/** Maps Firebase Auth error codes to friendly text. Unknown codes get a generic message (no internals leaked). */
export function authErrorMessage(err: unknown): string {
  const code = (err as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-email':
      return 'Incorrect email or password.';
    case 'auth/email-already-in-use': return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password': return 'Choose a stronger password (at least 8 characters).';
    case 'auth/too-many-requests': return 'Too many attempts. Please wait a few minutes and try again.';
    case 'auth/network-request-failed': return 'Network error. Check your connection and try again.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request': return 'Sign-in was cancelled.';
    case 'auth/popup-blocked': return 'Your browser blocked the sign-in pop-up. Allow pop-ups and try again.';
    case 'auth/requires-recent-login': return 'Please sign in again to continue.';
    case 'auth/user-disabled': return 'This account has been disabled.';
    case 'auth/operation-not-allowed': return 'This sign-in method is not enabled for the project.';
    default: return err instanceof Error && !code ? err.message : 'Something went wrong. Please try again.';
  }
}
