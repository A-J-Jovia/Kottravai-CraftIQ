import React, { useState } from 'react';
import { X, Lock, Mail, Building2, User, Sparkles, AlertTriangle } from 'lucide-react';
import { apiUrl } from '../utils/api';

const INDIAN_STATES = [
  'Tamil Nadu',
  'Karnataka',
  'Maharashtra',
  'Delhi',
  'Telangana',
  'Gujarat',
  'Kerala',
  'West Bengal',
  'Uttar Pradesh',
  'Rajasthan',
  'Haryana',
];

async function readApiResponse(res) {
  const raw = await res.text();
  try {
    return JSON.parse(raw);
  } catch {
    if (res.status === 404 && raw.includes('Cannot ')) {
      return {
        error:
          'Account API is not live on the backend yet. Please trigger "Deploy latest commit" on Render and retry in 1 minute.',
      };
    }
    return { error: `Server returned status ${res.status}. Please try again shortly.` };
  }
}

export default function BuyerAuthModal({ open, onClose, onAuthSuccess }) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [defaultState, setDefaultState] = useState('Maharashtra');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const body =
        mode === 'login'
          ? { email, password }
          : {
              name,
              email,
              password,
              company_name: companyName || name,
              default_state: defaultState,
            };

      const res = await fetch(apiUrl(endpoint), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await readApiResponse(res);
      if (!res.ok) throw new Error(data.error || 'Authentication failed');

      sessionStorage.setItem('kottravai_buyer_token', data.token);
      onAuthSuccess?.(data.token, data.user);
      onClose?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoBuyerLogin() {
    setError('');
    setLoading(true);
    const demoCreds = {
      name: 'Priya Nair',
      email: 'priya@techcorp-demo.in',
      password: 'BuyerDemo2026',
      company_name: 'TechCorp India Pvt. Ltd.',
      default_state: 'Maharashtra',
    };
    try {
      let res = await fetch(apiUrl('/api/auth/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: demoCreds.email, password: demoCreds.password }),
      });
      let data = await readApiResponse(res);
      if (res.status === 401) {
        res = await fetch(apiUrl('/api/auth/register'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(demoCreds),
        });
        data = await readApiResponse(res);
      }
      if (!res.ok) throw new Error(data.error || 'Demo sign in failed');
      sessionStorage.setItem('kottravai_buyer_token', data.token);
      onAuthSuccess?.(data.token, data.user);
      onClose?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 sm:p-8 shadow-2xl space-y-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="text-xs font-semibold text-emerald-800">Corporate Buyer Account</span>
            <h2 className="font-display text-2xl font-bold text-gray-900 mt-0.5">
              {mode === 'login' ? 'Sign In to My Quotes' : 'Create Buyer Account'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-stone-100 hover:text-gray-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="grid grid-cols-2 rounded-xl bg-stone-100 p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
              mode === 'login' ? 'bg-white text-emerald-900 shadow-sm' : 'text-gray-600'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
              mode === 'register' ? 'bg-white text-emerald-900 shadow-sm' : 'text-gray-600'
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 text-sm">
          {mode === 'register' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Full Name
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <input
                    required
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Priya Nair"
                    className="w-full rounded-lg border border-stone-300 bg-white pl-9 pr-3 py-2 text-sm text-gray-900 focus:border-emerald-700 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Company Name
                  </label>
                  <div className="relative">
                    <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <input
                      required
                      type="text"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="TechCorp India"
                      className="w-full rounded-lg border border-stone-300 bg-white pl-9 pr-3 py-2 text-sm text-gray-900 focus:border-emerald-700 focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Default State
                  </label>
                  <select
                    value={defaultState}
                    onChange={(e) => setDefaultState(e.target.value)}
                    className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-2 text-sm text-gray-900 focus:border-emerald-700 focus:outline-none"
                  >
                    {INDIAN_STATES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Work Email</label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                className="w-full rounded-lg border border-stone-300 bg-white pl-9 pr-3 py-2 text-sm text-gray-900 focus:border-emerald-700 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Password {mode === 'register' && '(min 6 chars)'}
            </label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                required
                minLength={6}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-stone-300 bg-white pl-9 pr-3 py-2 text-sm text-gray-900 focus:border-emerald-700 focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <p className="text-xs text-red-600 flex items-center gap-1.5">
              <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-emerald-900 hover:bg-emerald-800 text-white font-semibold py-2.5 text-sm transition-colors disabled:opacity-60"
          >
            {loading
              ? 'Please wait...'
              : mode === 'login'
              ? 'Sign In'
              : 'Create Corporate Account'}
          </button>
        </form>

        <div className="border-t border-stone-200 pt-4 space-y-2">
          <button
            type="button"
            disabled={loading}
            onClick={handleDemoBuyerLogin}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-950 font-semibold py-2.5 text-xs transition-colors"
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-700" />
            Demo Judge Quick Sign-In (TechCorp India)
          </button>
          <p className="text-[11px] text-center text-gray-500">
            Guests can also browse and generate quotes freely without signing in.
          </p>
        </div>
      </div>
    </div>
  );
}
