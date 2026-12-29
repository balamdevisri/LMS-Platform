// Kept free of Firebase imports: the login page needs this text, not the SDK.
export const getFriendlyAuthErrorMessage = (error: any): string => {
  const code = String(error?.code || '').toLowerCase();
  const msg = String(error?.message || '').toLowerCase();
  if (code.includes('email-already-in-use') || msg.includes('already registered') || msg.includes('already exists')) {
    return 'An account with this email address already exists. Please login instead.';
  }
  if (code.includes('weak-password') || (msg.includes('password') && msg.includes('least'))) {
    return 'Password is too weak. Please use a stronger password with at least 8 characters.';
  }
  if (
    code.includes('invalid-credential') ||
    code.includes('wrong-password') ||
    code.includes('user-not-found') ||
    msg.includes('invalid login credentials') ||
    msg.includes('invalid email')
  ) {
    return 'Invalid email or password. Please check your credentials and try again.';
  }
  if (code.includes('account-exists-with-different-credential')) {
    return 'An account already exists with the same email under a different sign-in method.';
  }
  if (code.includes('unauthorized-domain')) {
    return 'This domain is not yet authorized in Firebase Authentication settings.';
  }
  if (code.includes('popup-closed-by-user')) {
    return 'Sign-in popup was closed before completing authentication.';
  }
  if (code.includes('network-request-failed') || msg.includes('network') || msg.includes('fetch')) {
    return 'Network request failed. Please check your internet connection and try again.';
  }
  return error?.message || 'Authentication request failed. Please try again.';
};
