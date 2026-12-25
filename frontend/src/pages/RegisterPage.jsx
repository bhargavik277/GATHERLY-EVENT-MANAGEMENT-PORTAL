import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Eye, EyeOff, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import AppShell from '../components/AppShell.jsx';
import Button from '../components/ui/Button.jsx';
import Card from '../components/ui/Card.jsx';
import FormField from '../components/ui/FormField.jsx';
import Input from '../components/ui/Input.jsx';
import { fadeUp, staggerContainer, staggerItem } from '../lib/motion.js';

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export default function RegisterPage() {
  const { isAuthenticated, register } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const validate = () => {
    const next = {};
    if (fullName.trim().length < 2) {
      next.fullName = 'Full name must be at least 2 characters.';
    }
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !EMAIL_RE.test(trimmedEmail)) {
      next.email = 'Please enter a valid email address.';
    }
    if (password.length < 8) {
      next.password = 'Password must be at least 8 characters.';
    } else if (password.length > 128) {
      next.password = 'Password must be 128 characters or fewer.';
    }
    if (confirmPassword !== password) {
      next.confirmPassword = 'Passwords do not match.';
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
      const result = await register({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
      });
      if (result.authenticated) {
        navigate('/dashboard', { replace: true });
      } else {
        navigate('/login', {
          replace: true,
          state: { message: 'Account created! Please sign in to continue.' },
        });
      }
    } catch (err) {
      setSubmitError(err?.message || 'Unable to create your account. Please try again.');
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
          className="aurora-orb pointer-events-none absolute -top-28 left-1/2 h-[380px] w-[620px] -translate-x-1/2 rounded-full bg-violet-600/[0.13] blur-[110px]"
        />
        <div
          aria-hidden="true"
          className="aurora-orb-slow pointer-events-none absolute -bottom-20 left-0 h-[280px] w-[340px] rounded-full bg-blue-600/[0.1] blur-[100px]"
        />

        <div className="relative mx-auto flex max-w-md flex-col justify-center px-4 py-14 sm:px-6 sm:py-20">
          <motion.div variants={staggerContainer(0.07)} initial="hidden" animate="visible">
            <motion.div variants={fadeUp} className="text-center">
              <h1 className="font-display text-3xl font-bold tracking-tight text-white">
                Create your account
              </h1>
              <p className="mt-2 text-sm text-slate-400">
                Join Gatherly as an attendee to discover and register for events.
              </p>
            </motion.div>

            <motion.div variants={fadeUp}>
              <Card className="glass-panel-strong relative mt-8 overflow-hidden p-6 sm:p-8">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-10 -top-px h-px bg-gradient-to-r from-transparent via-violet-400/60 to-transparent"
                />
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
                    <FormField id="register-name" label="Full name" error={errors.fullName} required>
                      <Input
                        id="register-name"
                        name="full_name"
                        type="text"
                        autoComplete="name"
                        placeholder="Jordan Lee"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        hasError={Boolean(errors.fullName)}
                        aria-invalid={Boolean(errors.fullName)}
                        aria-describedby={errors.fullName ? 'register-name-error' : undefined}
                      />
                    </FormField>
                  </motion.div>

                  <motion.div variants={staggerItem}>
                    <FormField id="register-email" label="Email address" error={errors.email} required>
                      <Input
                        id="register-email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        placeholder="you@example.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        hasError={Boolean(errors.email)}
                        aria-invalid={Boolean(errors.email)}
                        aria-describedby={errors.email ? 'register-email-error' : undefined}
                      />
                    </FormField>
                  </motion.div>

                  <motion.div variants={staggerItem}>
                    <FormField
                      id="register-password"
                      label="Password"
                      hint="At least 8 characters."
                      error={errors.password}
                      required
                    >
                      <div className="relative">
                        <Input
                          id="register-password"
                          name="password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          placeholder="Create a strong password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          hasError={Boolean(errors.password)}
                          aria-invalid={Boolean(errors.password)}
                          aria-describedby={
                            errors.password
                              ? 'register-password-error'
                              : 'register-password-hint'
                          }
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
                    <FormField
                      id="register-confirm"
                      label="Confirm password"
                      error={errors.confirmPassword}
                      required
                    >
                      <Input
                        id="register-confirm"
                        name="confirm_password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        placeholder="Re-enter your password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        hasError={Boolean(errors.confirmPassword)}
                        aria-invalid={Boolean(errors.confirmPassword)}
                        aria-describedby={
                          errors.confirmPassword ? 'register-confirm-error' : undefined
                        }
                      />
                    </FormField>
                  </motion.div>

                  <motion.div variants={staggerItem}>
                    <Button type="submit" isLoading={isSubmitting} className="mt-2 w-full">
                      <UserPlus className="h-4 w-4" />
                      Create account
                    </Button>
                  </motion.div>
                </form>

                <p className="mt-6 text-center text-xs text-slate-400">
                  Already have an account?{' '}
                  <Link
                    to="/login"
                    className="font-semibold text-violet-400 transition-colors hover:text-violet-300"
                  >
                    Sign in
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
