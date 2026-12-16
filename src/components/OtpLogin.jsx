import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';

const pretty = (phone) => `+91 ${phone.slice(0, 5)} ${phone.slice(5)}`;

// Keeps 10 digits; a pasted +91 or leading 0 is dropped.
const tenDigits = (value) => {
  let d = String(value).replace(/\D/g, '');
  if (d.length > 10 && d.startsWith('91')) d = d.slice(2);
  else if (d.length > 10 && d.startsWith('0')) d = d.slice(1);
  return d.slice(0, 10);
};

// Pressing Enter in a field runs the step's button. No <form>: this sits inside the checkout form.
const onEnter = (fn) => (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    fn();
  }
};

/**
 * Mobile number -> 6-digit code (OTP) -> name, only the first time.
 * Used by the login drawer and at checkout. Calls onDone(account) once logged in.
 */
export default function OtpLogin({ onDone, autoFocus = true }) {
  const { sendOtp, verifyOtp, register } = useAuth();
  const { store, toast } = useStore();
  const [step, setStep] = useState('phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [testCode, setTestCode] = useState('');
  const [demoCode, setDemoCode] = useState(false);
  const [signupToken, setSignupToken] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [wait, setWait] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const codeRef = useRef(null);

  // Countdown before "Resend code" works again.
  useEffect(() => {
    if (wait <= 0) return undefined;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  useEffect(() => {
    if (step === 'code') codeRef.current?.focus();
  }, [step]);

  async function send() {
    if (!/^[6-9]\d{9}$/.test(phone)) {
      setError('Enter your 10-digit mobile number.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const r = await sendOtp(phone);
      setTestCode(r.testCode || '');
      setDemoCode(Boolean(r.demo));
      setCode('');
      setWait(r.resendIn || 30);
      setStep('code');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function verify(value = code) {
    if (!/^\d{6}$/.test(value)) {
      setError('Enter the 6-digit code.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const r = await verifyOtp(phone, value);
      if (r.account) {
        toast(`Welcome back, ${r.account.name.split(' ')[0]}!`);
        onDone?.(r.account);
      } else {
        setSignupToken(r.signupToken);
        setStep('name');
      }
    } catch (err) {
      setError(err.message);
      setCode('');
    } finally {
      setBusy(false);
    }
  }

  async function finish() {
    if (name.trim().length < 2) {
      setError('Please enter your name.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const account = await register(signupToken, name.trim(), email.trim());
      toast(`Welcome to ${store?.name || 'Cake Magic'}, ${account.name.split(' ')[0]}!`);
      onDone?.(account);
    } catch (err) {
      setError(err.message);
      if (/expired|log in again/i.test(err.message)) setStep('phone');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="otp">
      {step === 'phone' && (
        <>
          <label className="field">
            <span>Mobile number</span>
            <div className="input-wrap phone-input">
              <span className="phone-cc">+91</span>
              <input
                className="input"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                placeholder="10-digit mobile number"
                value={phone}
                onChange={(e) => setPhone(tenDigits(e.target.value))}
                onKeyDown={onEnter(send)}
                autoFocus={autoFocus}
                aria-describedby="otp-help"
              />
            </div>
          </label>
          <p className="muted small" id="otp-help">
            We will send a 6-digit code by SMS to verify your number.
          </p>
          {error && <p className="form-error">{error}</p>}
          <button type="button" className="btn btn-primary btn-block" onClick={send} disabled={busy || phone.length !== 10}>
            {busy ? 'Sending code…' : 'Send OTP'}
          </button>
        </>
      )}

      {step === 'code' && (
        <>
          <p className="otp-sent">
            Enter the code sent to <strong>{pretty(phone)}</strong>{' '}
            <button
              type="button"
              className="link"
              onClick={() => {
                setStep('phone');
                setError('');
              }}
            >
              Change
            </button>
          </p>
          {testCode && demoCode && (
            <p className="otp-test">
              Demo website, so no SMS is sent. Your code is{' '}
              <button
                type="button"
                className="otp-fill"
                title="Fill in this code"
                disabled={busy}
                onClick={() => {
                  setCode(testCode);
                  verify(testCode);
                }}
              >
                {testCode}
              </button>{' '}
              <span className="otp-fill-hint">tap to fill in</span>
            </p>
          )}
          {testCode && !demoCode && (
            <p className="otp-test">
              Test mode, no SMS sent. Your code is <strong>{testCode}</strong>
            </p>
          )}
          <input
            ref={codeRef}
            className="input otp-input"
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="● ● ● ● ● ●"
            aria-label="6-digit code"
            value={code}
            onChange={(e) => {
              const v = e.target.value.replace(/\D/g, '').slice(0, 6);
              setCode(v);
              if (v.length === 6 && !busy) verify(v);
            }}
            onKeyDown={onEnter(() => verify())}
          />
          {error && <p className="form-error">{error}</p>}
          <button type="button" className="btn btn-primary btn-block" onClick={() => verify()} disabled={busy || code.length !== 6}>
            {busy ? 'Checking…' : 'Verify and continue'}
          </button>
          <p className="otp-resend">
            Didn't get it?{' '}
            {wait > 0 ? (
              <span className="muted">Resend in {wait}s</span>
            ) : (
              <button type="button" className="link" onClick={send} disabled={busy}>
                Resend code
              </button>
            )}
          </p>
        </>
      )}

      {step === 'name' && (
        <>
          <p className="otp-sent">
            <strong>{pretty(phone)}</strong> is verified. One last thing:
          </p>
          <label className="field">
            <span>Your name</span>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={onEnter(finish)} autoComplete="name" maxLength={120} autoFocus placeholder="Full name" />
          </label>
          <label className="field">
            <span>
              Email <small>optional</small>
            </span>
            <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} onKeyDown={onEnter(finish)} autoComplete="email" maxLength={160} placeholder="For order updates" />
          </label>
          {error && <p className="form-error">{error}</p>}
          <button type="button" className="btn btn-primary btn-block" onClick={finish} disabled={busy}>
            {busy ? 'Creating your account…' : 'Continue'}
          </button>
        </>
      )}
    </div>
  );
}
