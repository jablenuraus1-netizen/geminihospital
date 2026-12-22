import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { apiFetch } from '../../lib/api';
import { Button, Card, Input } from '../../components/ui/Primitives';

const schema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  email: z.string().email(),
  phone: z.string().optional(),
  password: z.string().min(8, 'Minimum 8 characters'),
});
type FormData = z.infer<typeof schema>;

export function RegisterPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({ resolver: zodResolver(schema) });

  const onSubmit = async (values: FormData) => {
    setLoading(true);
    try {
      await apiFetch('/auth/register', { method: 'POST', body: JSON.stringify(values) });
      toast.success('Account created! Please sign in.');
      navigate('/login');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-4">
      <Card className="w-full max-w-md p-8 space-y-5">
        <h1 className="text-xl font-bold">Staff Registration</h1>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div><label className="text-xs font-medium">First Name</label><Input {...register('firstName')} /></div>
            <div><label className="text-xs font-medium">Last Name</label><Input {...register('lastName')} /></div>
          </div>
          <div><label className="text-xs font-medium">Email</label><Input type="email" {...register('email')} /></div>
          <div><label className="text-xs font-medium">Phone</label><Input {...register('phone')} /></div>
          <div>
            <label className="text-xs font-medium">Password</label>
            <Input type="password" {...register('password')} />
            {errors.password && <p className="text-xs text-rose-600 mt-1">{errors.password.message}</p>}
          </div>
          <Button type="submit" className="w-full" disabled={loading}>{loading ? 'Creating...' : 'Register'}</Button>
        </form>
        <p className="text-center text-xs text-slate-500">
          Already have an account? <Link to="/login" className="text-emerald-600 font-medium">Sign in</Link>
        </p>
      </Card>
    </div>
  );
}
