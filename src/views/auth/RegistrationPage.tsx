import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { useStore } from '@/store/useStore';
import {
  User,
  Lock,
  Mail,
  Eye,
  EyeOff,
  Shield,
  Activity,
  Layers,
  TrendingUp,
  UserPlus,
  Briefcase
} from 'lucide-react';

export default function RegistrationPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const userToInvite = location.state?.user || {};

  const [username, setUsername] = useState(userToInvite.username || '');
  const [email, setEmail] = useState(userToInvite.email || '');
  const [role, setRole] = useState(userToInvite.designation || '');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const { primaryColor } = useStore();

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    setIsLoading(true);
    setError('');

    // Mock API Call
    setTimeout(() => {
      setIsLoading(false);
      navigate('/admin/user-master'); // Navigate back after success
    }, 1500);
  };

  return (
    <div className="min-h-screen w-full flex bg-slate-950 overflow-hidden relative selection:bg-indigo-500/30">
      {/* Dynamic Background Elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <motion.div
          animate={{ x: [0, -50, 50, 0], y: [0, -50, 50, 0], scale: [1, 1.1, 0.9, 1] }}
          transition={{ duration: 20, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -top-1/4 -right-1/4 w-96 h-96 rounded-full bg-[var(--primary-custom)]/10 blur-[100px]"
        />
        <motion.div
          animate={{ x: [0, 50, -50, 0], y: [0, 50, -50, 0], scale: [1, 1.05, 0.95, 1] }}
          transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
          className="absolute top-1/2 left-1/3 w-72 md:w-96 h-72 md:h-96 rounded-full bg-purple-500/5 blur-[80px] md:blur-[100px]"
        />
      </div>

      <div className="absolute inset-0 bg-[linear-gradient(to_right,#8080800a_1px,transparent_1px),linear-gradient(to_bottom,#8080800a_1px,transparent_1px)] bg-[size:14px_24px] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none z-0" />

      {/* Main Container */}
      <div className="flex w-full h-full z-10">

        {/* Registration Form Container */}
        <div className="w-full flex flex-col justify-center items-center p-3 md:p-6 z-10 relative overflow-y-auto">
          <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: 'easeOut' }} className="w-full max-w-[480px]">

            <div className="flex flex-col items-center mb-2 text-center">
              <div className="p-1.5 bg-white dark:bg-slate-900 rounded-xl shadow-xl border border-slate-100 dark:border-slate-800 mb-1.5">
                <img src="/IndraLogoNew.jpeg" alt="Indra Logo" className="h-16 w-auto object-contain" />
              </div>
              <h2 className="text-xl font-bold text-slate-100">INDRA ERP</h2>
            </div>

            <Card className="w-full shadow-2xl border border-white/40 dark:border-slate-800/40 bg-white/70 dark:bg-slate-900/60 backdrop-blur-xl rounded-3xl overflow-hidden ring-0">
              <CardHeader className="text-center pt-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                <CardTitle className="text-xl font-extrabold text-slate-800 dark:text-slate-100 tracking-tight">Complete Registration</CardTitle>
                <p className="text-xs text-slate-500 mt-1">Please confirm your details to set up your account</p>
              </CardHeader>
              <CardContent className="px-5 md:px-6 pt-2 pb-6">

                <form onSubmit={handleRegister} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 block px-0.5">First Name</label>
                      <div className="relative group">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400 group-focus-within:text-[var(--primary-custom)]"><User className="w-4 h-4" /></div>
                        <Input value={firstName} onChange={e => setFirstName(e.target.value)} placeholder="John" className="pl-9 h-9 bg-white/45 dark:bg-slate-950/20 border-slate-200 dark:border-slate-800 rounded-xl text-sm" required />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 block px-0.5">Last Name</label>
                      <Input value={lastName} onChange={e => setLastName(e.target.value)} placeholder="Doe" className="h-9 bg-white/45 dark:bg-slate-950/20 border-slate-200 dark:border-slate-800 rounded-xl text-sm" required />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 block px-0.5">Username (Read Only)</label>
                    <div className="relative group">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400"><User className="w-4 h-4" /></div>
                      <Input value={username} disabled className="pl-9 h-9 bg-slate-100/50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 rounded-xl text-sm opacity-70" />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 block px-0.5">Email (Read Only)</label>
                      <div className="relative group">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400"><Mail className="w-4 h-4" /></div>
                        <Input value={email} disabled className="pl-9 h-9 bg-slate-100/50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 rounded-xl text-sm opacity-70" />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 block px-0.5">Assigned Role</label>
                      <div className="relative group">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400"><Briefcase className="w-4 h-4" /></div>
                        <Input value={role} disabled className="pl-9 h-9 bg-slate-100/50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 rounded-xl text-sm opacity-70" />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 block px-0.5">Password</label>
                    <div className="relative group">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400 group-focus-within:text-[var(--primary-custom)]"><Lock className="w-4 h-4" /></div>
                      <Input type={showPassword ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" className="pl-9 pr-10 h-9 bg-white/45 dark:bg-slate-950/20 border-slate-200 dark:border-slate-800 rounded-xl text-sm" required />
                      <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-300">
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 block px-0.5">Confirm Password</label>
                    <div className="relative group">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400 group-focus-within:text-[var(--primary-custom)]"><Lock className="w-4 h-4" /></div>
                      <Input type={showConfirmPassword ? 'text' : 'password'} value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="••••••••" className="pl-9 pr-10 h-9 bg-white/45 dark:bg-slate-950/20 border-slate-200 dark:border-slate-800 rounded-xl text-sm" required />
                      <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-300">
                        {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {error && (
                    <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 flex items-start gap-2">
                      <p className="text-[11px] text-red-600 dark:text-red-400 leading-snug">{error}</p>
                    </motion.div>
                  )}

                  <div className="pt-2">
                    <Button type="submit" disabled={isLoading} style={{ backgroundColor: primaryColor }} className="w-full h-10 rounded-xl font-semibold text-white hover:opacity-90 hover:shadow-lg transition-all">
                      {isLoading ? <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : "Complete Registration"}
                    </Button>
                  </div>
                </form>

              </CardContent>
            </Card>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
