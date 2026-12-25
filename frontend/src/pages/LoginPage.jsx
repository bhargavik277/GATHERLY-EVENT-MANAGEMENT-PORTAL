import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Eye, EyeOff, LogIn } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import AppShell from '../components/AppShell.jsx';
import Button from '../components/ui/Button.jsx';
import Card from '../components/ui/Card.jsx';
import FormField from '../components/ui/FormField.jsx';
import Input from '../components/ui/Input.jsx';
import { fadeUp, staggerContainer, staggerItem } from '../lib/motion.js';

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export default function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const fromPath = location.state?.from?.pathname || '/dashboard';
  const flashMessage = location.state?.message || null;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to={fromPath} replace />;
  }

  const validate = () => {
    const next = {};
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !EMAIL_RE.test(trimmedEmail)) {
      next.email = 'Please enter a valid email address.';
    }
    if (!password) {
      next.password = 'Please enter your password.';
    }
    return next;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitError('');
    const validationErrors = validate();
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    setIsSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      navigate(fromPath, { replace: true });
    } catch (err) {
      setSubmitError(err?.message || 'Unable to sign in. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppShell>
      <div className="relative isolate overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 subtle-grid-fade opacity-40"
        />
        <div
          aria-hidden="true"
          className="aurora-orb pointer-events-none absolute -top-28 left-1/2 h-[380px] w-[620px] -translate-x-1/2 rounded-full bg-violet-600/[0.14] blur-[110px]"
        />
        <div
          aria-hidden="true"
          className="aurora-orb-slow pointer-events-none absolute -bottom-20 right-0 h-[300px] w-[360px] rounded-full bg-blue-600/[0.1] blur-[100px]"
        />

        <div className="relative mx-auto flex max-w-md flex-col justify-center px-4 py-16 sm:px-6 sm:py-24">
          <motion.div
            variants={staggerContainer(0.07)}
            initial="hidden"
            animate="visible"
          >
            <motion.div variants={fadeUp} className="text-center">
              <h1 className="font-display text-3xl font-bold tracking-tight text-white">
                Welcome back
              </h1>
              <p className="mt-2 text-sm text-slate-400">
                Sign in to your Gatherly account to continue.
              </p>
            </motion.div>

            <motion.div variants={fadeUp}>
              <Card className="glass-panel-strong relative mt-8 overflow-hidden p-6 sm:p-8">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-10 -top-px h-px bg-gradient-to-r from-transparent via-violet-400/60 to-transparent"
                />
                {flashMessage && (
                  <motion.div
                    role="status"
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25 }}
                    className="mb-5 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-medium text-emerald-200"
                  >
                    {flashMessage}
                  </motion.div>
                )}

                {submitError && (
                  <motion.div
                    role="alert"
                    initial={{ opacity: 0, y: -6, scale: 0.99 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.22 }}
                    className="mb-5 rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs font-medium text-red-300"
                  >
                    {submitError}
                  </motion.div>
                )}

                <form onSubmit={handleSubmit} noValidate className="space-y-4">
                  <motion.div variants={staggerItem}>
                    <FormField id="login-email" label="Email address" error={errors.email} required>
                      <Input
                        id="login-email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        placeholder="you@example.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        hasError={Boolean(errors.email)}
                        aria-invalid={Boolean(errors.email)}
                        aria-describedby={errors.email ? 'login-email-error' : undefined}
                      />
                    </FormField>
                  </motion.div>

                  <motion.div variants={staggerItem}>
                    <FormField id="login-password" label="Password" error={errors.password} required>
                      <div className="relative">
                        <Input
                          id="login-password"
                          name="password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="current-password"
                          placeholder="Enter your password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          hasError={Boolean(errors.password)}
                          aria-invalid={Boolean(errors.password)}
                          aria-describedby={errors.password ? 'login-password-error' : undefined}
                          className="pr-10"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 transition-colors hover:text-slate-200"
                        >
                          {showPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </FormField>
                  </motion.div>

                  <motion.div variants={staggerItem}>
                    <Button type="submit" isLoading={isSubmitting} className="mt-2 w-full">
                      <LogIn className="h-4 w-4" />
                      Sign in
                    </Button>
                  </motion.div>
                </form>

                <p className="mt-6 text-center text-xs text-slate-400">
                  Don&apos;t have an account?{' '}
                  <Link
                    to="/register"
                    className="font-semibold text-violet-400 transition-colors hover:text-violet-300"
                  >
                    Create an attendee account
                  </Link>
                </p>
              </Card>
            </motion.div>
          </motion.div>
        </div>
      </div>
    </AppShell>
  );
}
