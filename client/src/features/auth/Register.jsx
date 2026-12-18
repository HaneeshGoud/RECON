import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { ClipboardCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { Button, Field, Input } from '../../components/common/forms.jsx';

export default function Register() {
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();
  const [formError, setFormError] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm();

  const onSubmit = async (values) => {
    setFormError('');
    try {
      await registerUser(values);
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
          <h2 className="text-3xl font-semibold leading-tight">Start reconciling in minutes.</h2>
          <p className="mt-4 text-sm text-slate-300">
            Add suppliers, record orders and deliveries, upload invoices, and resolve discrepancies.
          </p>
        </div>
        <p className="text-xs text-slate-400">Business transaction reconciliation</p>
      </div>
      <div className="flex flex-1 items-center justify-center px-6 py-12">
        <form onSubmit={handleSubmit(onSubmit)} className="w-full max-w-sm space-y-4">
          <div>
            <div className="flex items-center gap-2 text-xl font-semibold text-ink lg:hidden">
              <ClipboardCheck size={22} className="text-primary" /> RECON
            </div>
            <h1 className="mt-6 text-2xl font-semibold text-ink">Create your account</h1>
            <p className="mt-1 text-sm text-muted">Set up your reconciliation workspace.</p>
          </div>
          {formError && <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-danger">{formError}</p>}
          <Field label="Full name" required error={errors.name?.message}>
            <Input error={errors.name} {...register('name', { required: 'Full name is required', minLength: { value: 2, message: 'Use at least 2 characters' } })} />
          </Field>
          <Field label="Email" required error={errors.email?.message}>
            <Input type="email" autoComplete="email" error={errors.email} {...register('email', { required: 'Email is required', pattern: { value: /^\S+@\S+\.\S+$/, message: 'Enter a valid email' } })} />
          </Field>
          <Field label="Password" required error={errors.password?.message} hint="At least 8 characters, including a letter and a number.">
            <Input type="password" autoComplete="new-password" error={errors.password} {...register('password', { required: 'Password is required', minLength: { value: 8, message: 'Use at least 8 characters' }, pattern: { value: /^(?=.*[A-Za-z])(?=.*\d).+$/, message: 'Include a letter and a number' } })} />
          </Field>
          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? 'Creating account...' : 'Create account'}
          </Button>
          <p className="text-center text-sm text-muted">
            Already registered? <Link to="/login" className="font-medium text-primary hover:underline">Sign in</Link>
          </p>
        </form>
      </div>
    </div>
  );
}
