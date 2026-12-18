import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { ClipboardCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { Button, Field, Input } from '../../components/common/forms.jsx';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [formError, setFormError] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm();

  const onSubmit = async (values) => {
    setFormError('');
    try {
      await login(values);
      navigate('/dashboard');
    } catch (error) {
      setFormError(error.message);
    }
  };

  return (
    <div className="flex min-h-screen">
      <div className="hidden w-1/2 flex-col justify-between bg-navy p-12 text-white lg:flex">
        <div className="flex items-center gap-3 text-xl font-semibold">
          <ClipboardCheck size={24} /> RECON
        </div>
        <div className="max-w-md">
          <h2 className="text-3xl font-semibold leading-tight">Know what you ordered. Know what you received. Know what you owe.</h2>
          <p className="mt-4 text-sm text-slate-300">
            Reconcile purchase orders, deliveries and supplier invoices in one place.
          </p>
        </div>
        <p className="text-xs text-slate-400">Business transaction reconciliation</p>
      </div>
      <div className="flex flex-1 items-center justify-center px-6 py-12">
        <form onSubmit={handleSubmit(onSubmit)} className="w-full max-w-sm space-y-5">
          <div>
            <div className="flex items-center gap-2 text-xl font-semibold text-ink lg:hidden">
              <ClipboardCheck size={22} className="text-primary" /> RECON
            </div>
            <h1 className="mt-6 text-2xl font-semibold text-ink">Welcome back</h1>
            <p className="mt-1 text-sm text-muted">Sign in to your reconciliation workspace.</p>
          </div>
          {formError && <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-danger">{formError}</p>}
          <Field label="Email" required error={errors.email?.message}>
            <Input
              type="email"
              autoComplete="email"
              placeholder="you@company.com"
              error={errors.email}
              {...register('email', { required: 'Email is required' })}
            />
          </Field>
          <Field label="Password" required error={errors.password?.message}>
            <Input
              type="password"
              autoComplete="current-password"
              placeholder="Your password"
              error={errors.password}
              {...register('password', { required: 'Password is required' })}
            />
          </Field>
          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? 'Signing in...' : 'Sign in'}
          </Button>
          <p className="text-center text-sm text-muted">
            No account? <Link to="/register" className="font-medium text-primary hover:underline">Create one</Link>
          </p>
        </form>
      </div>
    </div>
  );
}
