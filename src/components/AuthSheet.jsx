import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import OtpLogin from './OtpLogin';
import Sheet from './Sheet';

// Log in / sign up drawer from the header and footer. Both use the same mobile number + OTP steps.
export default function AuthSheet() {
  const { authMode, closeAuth } = useAuth();
  const { store } = useStore();
  if (!authMode) return null;
  const isSignup = authMode === 'signup';

  return (
    <Sheet open onClose={closeAuth} title={isSignup ? 'Sign up' : 'Log in'} className="auth-sheet">
      <div className="auth">
        <img src="/logo-badge.png" alt="" className="auth-logo" width="64" height="64" />
        <p className="auth-lead">
          {isSignup
            ? `Create your ${store?.name || 'Cake Magic'} account with your mobile number.`
            : 'Log in with your mobile number. New here? The same steps create your account.'}
        </p>
        <OtpLogin onDone={closeAuth} />
      </div>
    </Sheet>
  );
}
