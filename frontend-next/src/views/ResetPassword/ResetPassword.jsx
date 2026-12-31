'use client';

import { useEffect, useState } from 'react';
import { Link } from '../../lib/router';
import AuthCard from '../../components/AuthCard/AuthCard';
import { authService } from '../../services/authService';

/** Opened from the link in the password-reset email. */
const ResetPassword = () => {
  const [token, setToken] = useState(null); // null = not read yet
  const [form, setForm] = useState({ password: '', confirm: '' });
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [loading, setLoading] = useState(false);

  // Read the secret, then remove it from the address bar and browser history
  useEffect(() => {
    const secret = new URLSearchParams(window.location.search).get('token') || '';
    setToken((t) => t || secret);
    if (secret) window.history.replaceState(window.history.state, '', '/reset-password');
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 8) return setError('Password must be at least 8 characters.');
    if (form.password !== form.confirm) return setError('Passwords do not match.');
    setLoading(true);
    try {
      setDone((await authService.resetPassword(token, form.password)).message);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const field = (key, label) => (
    <div className="form-group">
      <label htmlFor={`rp-${key}`}>{label}</label>
      <input id={`rp-${key}`} type="password" autoComplete="new-password" className="input" value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
    </div>
  );

  return (
    <AuthCard title="Choose a new password" footer={<Link to="/login">← Back to login</Link>}>
      {done ? (
        <p role="status">{done}</p>
      ) : token === null ? null : !token ? (
        <p>This reset link is incomplete. <Link to="/forgot-password">Request a new one</Link>.</p>
      ) : (
        <form onSubmit={submit} noValidate>
          {field('password', 'New password')}
          {field('confirm', 'Confirm new password')}
          {error && <p className="field-error" role="alert">{error}</p>}
          <button className="btn btn-primary btn-block" disabled={loading}>{loading ? 'Saving…' : 'Save new password'}</button>
        </form>
      )}
    </AuthCard>
  );
};

export default ResetPassword;
