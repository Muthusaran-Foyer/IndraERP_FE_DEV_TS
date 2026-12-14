import React, { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { useAuthStore, decodeJwtPayload } from '@/store/useAuthStore';
import { useStore } from '@/store/useStore';
import { apiClient } from '@/lib/api-client';
import { encryptPassword } from '@/lib/crypto';
import {
  User,
  Lock,
  Mail,
  Eye,
  EyeOff,
  AlertCircle,
  ArrowLeft,
  Shield,
  Layers,
  CheckCircle2,
  LockKeyhole,
  Repeat2,
  PackageSearch,
  UserCog,
  KeyRound,
  RotateCw,
  Loader2,
  Check,
  Sparkles,
  Activity,
  ArrowUpRight
} from 'lucide-react';
import { toast } from 'sonner';

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const passwordInputRef = useRef<HTMLInputElement>(null);
  const [forgotStep, setForgotStep] = useState<'none' | 'email' | 'verify' | 'reset' | 'completed'>('none');
  const [forgotEmail, setForgotEmail] = useState('');
  const [maskedEmail, setMaskedEmail] = useState('');
  const [sentToEmail, setSentToEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isForgotLoading, setIsForgotLoading] = useState(false);
  const [forgotError, setForgotError] = useState('');
  const [forgotSuccess, setForgotSuccess] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/dashboard';

  const login = useAuthStore((state) => state.login);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const { primaryColor } = useStore();

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const handleGoToForgot = () => {
    // Automatically carry over username/email from the login page if provided
    setForgotEmail(username.trim());
    setSentToEmail('');
    setMaskedEmail('');
    setForgotError('');
    setForgotSuccess('');
    setOtpCode('');
    setResetToken('');
    setNewPassword('');
    setConfirmPassword('');
    setForgotStep('email');
  };

  const handleBackToLogin = () => {
    setForgotStep('none');
    setForgotError('');
    setForgotSuccess('');
  };

  const handleGenerateOTP = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const targetEmail = forgotEmail.trim();
    if (!targetEmail) {
      setForgotError('Please enter your email address or username.');
      return;
    }
    setForgotError('');
    setForgotSuccess('');
    setIsForgotLoading(true);

    try {
      const res: any = await apiClient.post('/api/auth/forgot-password/generate-otp/', {
        email: targetEmail,
      });

      if (res && res.success) {
        const actualEmail = res.email || res.data?.email || '';
        const masked = res.masked_email || res.data?.masked_email || '';
        const displayTarget = actualEmail || masked || targetEmail;
        setSentToEmail(actualEmail || displayTarget);
        setMaskedEmail(masked || displayTarget);
        const msg = res.message || `Verification code sent to ${actualEmail || masked || displayTarget}`;
        setForgotSuccess(msg);
        toast.success(msg);
        setResendCooldown(60);
        setForgotStep('verify');
      } else {
        const errMsg = res?.message || 'Failed to send OTP. Please check your email or username.';
        setForgotError(errMsg);
        toast.error(errMsg);
      }
    } catch (err: any) {
      const msg = err?.data?.message || err?.message || 'Failed to send OTP code. Please check your credentials.';
      setForgotError(msg);
      toast.error(msg);
    } finally {
      setIsForgotLoading(false);
    }
  };

  const handleVerifyOTP = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const code = otpCode.trim();
    if (!code) {
      setForgotError('Please enter the 6-digit OTP code.');
      return;
    }
    if (code.length < 4) {
      setForgotError('Verification code must be 6 digits.');
      return;
    }
    setForgotError('');
    setForgotSuccess('');
    setIsForgotLoading(true);

    try {
      const res: any = await apiClient.post('/api/auth/forgot-password/verify-otp/', {
        email: forgotEmail.trim(),
        otp: code,
      });

      if (res && res.success) {
        setResetToken(res.reset_token || '');
        const msg = res.message || 'OTP verified successfully!';
        setForgotSuccess(msg);
        toast.success(msg);
        setForgotStep('reset');
      } else {
        const errMsg = res?.message || 'Invalid verification code. Please check and try again.';
        setForgotError(errMsg);
        toast.error(errMsg);
      }
    } catch (err: any) {
      const msg = err?.data?.message || err?.message || 'Invalid or expired OTP code.';
      setForgotError(msg);
      toast.error(msg);
    } finally {
      setIsForgotLoading(false);
    }
  };

  const handleResetPassword = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!newPassword) {
      setForgotError('Please enter your new password.');
      return;
    }
    if (newPassword.length < 6) {
      setForgotError('Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setForgotError('New password and confirm password do not match.');
      return;
    }
    setForgotError('');
    setForgotSuccess('');
    setIsForgotLoading(true);

    try {
      const payload: any = {
        email: forgotEmail.trim(),
        otp: otpCode.trim(),
        reset_token: resetToken,
      };

      try {
        const encNew = await encryptPassword(newPassword);
        const encConf = await encryptPassword(confirmPassword);
        payload.encrypted_new_password = encNew;
        payload.encrypted_confirm_password = encConf;
      } catch (encErr) {
        payload.new_password = newPassword;
        payload.confirm_password = confirmPassword;
      }

      const res: any = await apiClient.post('/api/auth/forgot-password/reset-password/', payload);

      if (res && res.success) {
        toast.success(res.message || 'Password reset successful!');
        if (res.username) {
          setUsername(res.username);
        }
        setPassword('');
        setForgotStep('completed');
      } else {
        const errMsg = res?.message || 'Failed to update password. Please try again.';
        setForgotError(errMsg);
        toast.error(errMsg);
      }
    } catch (err: any) {
      const msg = err?.data?.message || err?.message || 'Failed to update password. Please try again.';
      setForgotError(msg);
      toast.error(msg);
    } finally {
      setIsForgotLoading(false);
    }
  };


  useEffect(() => {
    if (isAuthenticated) {
      navigate(from, { replace: true });
    }
  }, [isAuthenticated, navigate, from]);

  useEffect(() => {
    const savedUsername = localStorage.getItem('rememberedUsername');
    const savedRememberMe = localStorage.getItem('rememberMe') === 'true';
    if (savedUsername && savedUsername.trim()) {
      setUsername(savedUsername.trim());
      setRememberMe(true);
      // Auto-focus password input since username is already remembered
      setTimeout(() => {
        passwordInputRef.current?.focus();
      }, 100);
    } else if (savedRememberMe) {
      setRememberMe(true);
    }
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const payload: any = {
        username: username.trim(),
      };

      try {
        const encPassword = await encryptPassword(password);
        payload.encrypted_password = encPassword;
      } catch (encErr) {
        payload.password = password;
      }

      const response = await apiClient.post<any>('/api/auth/login/', payload);

      if (response && (response.success || response.access)) {
        const data = response.data || response;
        const accessToken = data.access;
        const refreshToken = data.refresh;
        const userObj = data.user;

        if (accessToken && refreshToken) {
          // Sync rememberMe credentials and preference before storing auth state
          if (rememberMe && username.trim()) {
            localStorage.setItem('rememberedUsername', username.trim());
            localStorage.setItem('rememberMe', 'true');
          } else {
            localStorage.removeItem('rememberedUsername');
            localStorage.removeItem('rememberMe');
          }

          login(accessToken, refreshToken, userObj);


          const jwtPayload = decodeJwtPayload(accessToken);
          const resolvedUserId = userObj?.id || userObj?.user_id || userObj?.pk || jwtPayload?.user_id || jwtPayload?.id;
          if (resolvedUserId && Number(resolvedUserId) > 1) {
            localStorage.setItem('userId', String(resolvedUserId));
          } else {
            localStorage.removeItem('userId');
          }

          // Save company_id for records creation (like Supplier PO)
          if (userObj && (userObj.company_id || userObj.com_key || userObj.company)) {
            localStorage.setItem('company_id', userObj.company_id || userObj.com_key || userObj.company);
          } else {
            localStorage.setItem('company_id', '1'); // fallback
          }

          // Sync user details, mode, and theme to local UI store
          const name = userObj.username ||
            (userObj.first_name || userObj.last_name
              ? `${userObj.first_name || ''} ${userObj.last_name || ''}`.trim()
              : '');

          if (userObj.user_appmode) {
            useStore.getState().setMode(userObj.user_appmode as any);
          }
          if (userObj.user_theme) {
            useStore.getState().setPrimaryColor(userObj.user_theme);
          }

          useStore.getState().updateUserProfile({
            name: name,
            email: userObj.email || '',
            role: userObj.designation || 'Staff',
            jobTitle: userObj.designation || 'Team Member',
          });

          navigate(from, { replace: true });
        } else {
          setError('Tokens were not returned by the server.');
        }
      } else {
        setError(response.message || 'Login failed. Please check your credentials.');
      }
    } catch (err: any) {
      console.error('Login error:', err);
      const errorMsg = err.data?.message || err.data?.detail || err.message || 'Network error or server unavailable';
      setError(errorMsg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className="flex h-screen w-screen overflow-hidden bg-slate-50 dark:bg-slate-950 relative"
      style={{ '--primary-custom': primaryColor } as React.CSSProperties}
    >
      {/* Dynamic Background Blobs */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none z-0">
        <motion.div
          animate={{
            x: [0, 80, -60, 0],
            y: [0, -90, 60, 0],
            scale: [1, 1.15, 0.95, 1],
          }}
          transition={{
            duration: 25,
            repeat: Infinity,
            ease: "easeInOut",
          }}
          className="absolute -top-20 -left-20 w-[30rem] md:w-[45rem] h-[30rem] md:h-[45rem] rounded-full bg-[var(--primary-custom)]/10 blur-[80px] md:blur-[120px]"
        />
        <motion.div
          animate={{
            x: [0, -90, 80, 0],
            y: [0, 60, -80, 0],
            scale: [1, 0.9, 1.1, 1],
          }}
          transition={{
            duration: 30,
            repeat: Infinity,
            ease: "easeInOut",
          }}
          className="absolute -bottom-40 -right-20 w-[35rem] md:w-[50rem] h-[35rem] md:h-[50rem] rounded-full bg-indigo-500/10 blur-[90px] md:blur-[130px]"
        />
        <motion.div
          animate={{
            x: [0, 50, -50, 0],
            y: [0, 50, -50, 0],
            scale: [1, 1.05, 0.95, 1],
          }}
          transition={{
            duration: 18,
            repeat: Infinity,
            ease: "easeInOut",
          }}
          className="absolute top-1/2 left-1/3 w-72 md:w-96 h-72 md:h-96 rounded-full bg-purple-500/5 blur-[80px] md:blur-[100px]"
        />
      </div>

      {/* Grid Pattern overlay for tech aesthetic */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#8080800a_1px,transparent_1px),linear-gradient(to_bottom,#8080800a_1px,transparent_1px)] bg-[size:14px_24px] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none z-0" />

      {/* Main Container */}
      <div className="flex w-full h-full z-10">
        {/* Left Panel - Brand Showcase (Hidden on Mobile) */}
        <div className="hidden lg:flex lg:w-1/2 flex-col justify-between p-6 xl:p-8 relative overflow-hidden bg-[#080d1a] text-slate-100 border-r border-slate-800/80 shadow-2xl">
          {/* Ambient luminous glow spots */}
          <div className="absolute -top-24 -right-24 w-96 h-96 bg-[var(--primary-custom)]/20 rounded-full blur-[100px] pointer-events-none" />
          <div className="absolute top-1/3 -left-20 w-80 h-80 bg-blue-600/15 rounded-full blur-[90px] pointer-events-none" />
          <div className="absolute -bottom-24 left-1/4 w-96 h-96 bg-purple-600/15 rounded-full blur-[100px] pointer-events-none" />

          {/* High-tech micro grid pattern with radial fade */}
          <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff05_1px,transparent_1px),linear-gradient(to_bottom,#ffffff05_1px,transparent_1px)] bg-[size:24px_24px] [mask-image:radial-gradient(ellipse_75%_65%_at_50%_45%,#000_60%,transparent_100%)] pointer-events-none" />

          {/* Top Logo and Header */}
          <div className="flex items-center justify-between z-10">
            <div className="p-0">
              <img
                src="/textiles.png"
                alt="Logo"
                className="h-16 w-auto object-contain drop-shadow-md"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
            </div>

            <div className="hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900/80 border border-slate-700/60 backdrop-blur-md shadow-sm">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span className="text-[11px] font-medium text-slate-300">System Operational</span>
            </div>
          </div>

          {/* Middle Content: Slogan, Live Telemetry & Capability Showcase */}
          <div className="my-auto max-w-lg z-10 space-y-4">
            <div className="space-y-2">
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.1 }}
                className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gradient-to-r from-[var(--primary-custom)]/15 via-indigo-500/10 to-transparent border border-[var(--primary-custom)]/30 text-[var(--primary-custom)] text-xs font-semibold shadow-sm"
              >
                <Sparkles className="w-3.5 h-3.5 text-[var(--primary-custom)]" />
                <span>Next-Gen Enterprise Architecture</span>
              </motion.div>

              <motion.h1
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.2 }}
                className="text-2xl xl:text-3xl font-extrabold tracking-tight text-white leading-tight"
              >
                Precision Intelligence for{' '}
                <span className="bg-gradient-to-r from-blue-400 via-indigo-300 to-violet-400 bg-clip-text text-transparent">
                  Textile Commerce & Trade
                </span>
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.3 }}
                className="text-slate-400 text-xs xl:text-sm leading-relaxed"
              >
                Unified real-time orchestration across trading order flows, multi-godown inventory, and automated 1-to-1 invoicing.
              </motion.p>
            </div>

            {/* Live Telemetry Glass Banner */}
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.35 }}
              className="p-3 rounded-2xl bg-gradient-to-r from-white/[0.06] via-white/[0.02] to-transparent border border-white/10 backdrop-blur-md shadow-inner"
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <Activity className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-xs font-semibold text-slate-200">System Telemetry & Performance</span>
                </div>
                <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                  99.98% High Availability
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-1 border-t border-white/5 text-center">
                <div className="p-1.5 rounded-xl bg-black/25 border border-white/5">
                  <p className="text-[10px] text-slate-400">Trade Volume</p>
                  <p className="text-xs font-bold text-white font-mono mt-0.5 flex items-center justify-center gap-1">
                    ₹ 42+ Cr <ArrowUpRight className="w-3 h-3 text-emerald-400" />
                  </p>
                </div>
                <div className="p-1.5 rounded-xl bg-black/25 border border-white/5">
                  <p className="text-[10px] text-slate-400">Order Dispatch</p>
                  <p className="text-xs font-bold text-white font-mono mt-0.5">Automated 1-to-1</p>
                </div>
                <div className="p-1.5 rounded-xl bg-black/25 border border-white/5">
                  <p className="text-[10px] text-slate-400">Security Standard</p>
                  <p className="text-xs font-bold text-emerald-400 font-mono mt-0.5">256-Bit SSL</p>
                </div>
              </div>
            </motion.div>

            {/* Core Capability Pillars */}
            <div className="space-y-2">
              {[
                {
                  icon: Repeat2,
                  title: "Trading Lifecycle",
                  badge: "1-to-1 Flow",
                  desc: "PO/SO matching, packing lists, challans, and tax invoices.",
                  color: "text-emerald-400 bg-emerald-500/15 border-emerald-500/25",
                },
                {
                  icon: PackageSearch,
                  title: "Store & Inventory",
                  badge: "Multi-Godown",
                  desc: "Stock valuations, roll/batch tracking, and outward registers.",
                  color: "text-violet-400 bg-violet-500/15 border-violet-500/25",
                },
              ].map((item, idx) => (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: 0.4 + idx * 0.08 }}
                  whileHover={{ x: 4, backgroundColor: 'rgba(30, 41, 59, 0.75)', borderColor: 'rgba(255, 255, 255, 0.18)' }}
                  className="p-3 rounded-xl bg-slate-900/70 backdrop-blur-md border border-white/[0.08] transition-all duration-300 flex items-center justify-between gap-3 group shadow-md shadow-black/20"
                >
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-lg border ${item.color} shrink-0`}>
                      <item.icon className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-xs text-slate-100 group-hover:text-white transition-colors">{item.title}</h3>
                      <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">{item.desc}</p>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono text-slate-400 px-2 py-0.5 rounded bg-white/[0.04] border border-white/5 shrink-0">
                    {item.badge}
                  </span>
                </motion.div>
              ))}
            </div>
          </div>

          {/* Bottom Footer */}
          <div className="z-10 text-xs text-slate-500 flex flex-wrap justify-between items-center gap-2 pt-2 border-t border-slate-800/80">
            <div className="flex items-center gap-3">
              <span>© {new Date().getFullYear()} All Rights Reserved.</span>
              <span className="text-slate-700">•</span>
              <span className="text-slate-400">Enterprise Edition v2.6</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-slate-400">
                Powered by <span className="text-slate-300 font-medium">Foyer Technology</span>
              </span>
            </div>
          </div>
        </div>

        {/* Right Panel - Login Card */}
        <div className="w-full lg:w-1/2 flex flex-col justify-center items-center p-3 md:p-6 z-10 relative">
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
            className="w-full max-w-[420px]"
          >
            {/* Logo for mobile/tablet view (hidden on desktop left panel) */}
            <div className="flex lg:hidden flex-col items-center mb-2 text-center">
              <div className="p-1.5 mb-1">
                <img
                  src="/textiles.png"
                  alt="Logo"
                  className="h-20 w-auto object-contain"
                />
              </div>
              <p className="text-xs text-slate-500 mt-1">Enterprise Management Portal</p>
            </div>

            <Card className="w-full shadow-2xl border border-white/40 dark:border-slate-800/40 bg-white/70 dark:bg-slate-900/60 backdrop-blur-xl rounded-3xl overflow-hidden ring-0">
              <CardHeader className="text-center pt-5 pb-1">
                <div className="hidden lg:flex justify-center">
                  <div className="dark:bg-slate-800 rounded-xl">
                    <img
                      src="/textiles.png"
                      alt="Logo"
                      className="h-16 w-auto object-contain"
                    />
                  </div>
                </div>
                <CardTitle className="text-xl font-extrabold text-slate-800 dark:text-slate-100 tracking-tight">
                  {forgotStep === 'none'
                    ? 'Sign In'
                    : forgotStep === 'email'
                      ? 'Forgot Password'
                      : forgotStep === 'verify'
                        ? 'Verify OTP'
                        : forgotStep === 'reset'
                          ? 'Reset Password'
                          : 'Password Updated'}
                </CardTitle>
                <p className="text-xs text-slate-500 mt-1.5">
                  {forgotStep === 'none'
                    ? 'Enter your credentials to access the suite'
                    : forgotStep === 'email'
                      ? 'Enter your email or username to receive an OTP code'
                      : forgotStep === 'verify'
                        ? (
                          <span>
                            Enter the 6-digit code sent to{' '}
                            <span className="font-semibold text-slate-700 dark:text-slate-200">
                              {sentToEmail || maskedEmail || forgotEmail}
                            </span>
                          </span>
                        )
                        : forgotStep === 'reset'
                          ? 'Choose a strong password for your account'
                          : 'You can now sign in with your new credentials'}
                </p>
              </CardHeader>
              <CardContent className="px-5 md:px-6 pb-8">
                <AnimatePresence mode="wait">
                  {forgotStep === 'none' ? (
                    <motion.form
                      key="login"
                      initial={{ opacity: 0, x: -15 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 15 }}
                      transition={{ duration: 0.25 }}
                      onSubmit={handleLogin}
                      className="space-y-4"
                    >
                      {/* Username or Email ID input */}
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 block px-0.5">Username or Email ID</label>
                        <div className="relative group">
                          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400 group-focus-within:text-[var(--primary-custom)] transition-colors duration-200">
                            <User className="w-4 h-4" />
                          </div>
                          <Input
                            type="text"
                            placeholder="Enter username or email ID"
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            disabled={isLoading}
                            className="pl-9 pr-4 h-9 bg-white/45 dark:bg-slate-950/20 border border-slate-200 dark:border-slate-800 rounded-xl focus-visible:border-[var(--primary-custom)] focus-visible:ring-1 focus-visible:ring-[var(--primary-custom)] transition-all duration-200 text-sm disabled:opacity-50"
                          />
                        </div>
                      </div>

                      {/* Password input */}
                      <div className="space-y-1.5">
                        <div className="flex justify-between items-center px-0.5">
                          <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 block">Password</label>
                          <button
                            type="button"
                            onClick={handleGoToForgot}
                            className="text-xs font-semibold text-[var(--primary-custom)] hover:opacity-85 focus:outline-none cursor-pointer"
                          >
                            Forgot Password?
                          </button>
                        </div>
                        <div className="relative group">
                          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400 group-focus-within:text-[var(--primary-custom)] transition-colors duration-200">
                            <Lock className="w-4 h-4" />
                          </div>
                          <Input
                            ref={passwordInputRef}
                            type={showPassword ? "text" : "password"}
                            placeholder="••••••••"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            disabled={isLoading}
                            className="pl-9 pr-9 h-9 bg-white/45 dark:bg-slate-950/20 border border-slate-200 dark:border-slate-800 rounded-xl focus-visible:border-[var(--primary-custom)] focus-visible:ring-1 focus-visible:ring-[var(--primary-custom)] transition-all duration-200 text-sm disabled:opacity-50"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors cursor-pointer"
                          >
                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      {/* Remember me */}
                      <div className="flex items-center gap-2 pt-1 pb-2">
                        <input
                          type="checkbox"
                          id="rememberMe"
                          checked={rememberMe}
                          onChange={(e) => {
                            const isChecked = e.target.checked;
                            setRememberMe(isChecked);
                            if (!isChecked) {
                              localStorage.removeItem('rememberedUsername');
                              localStorage.removeItem('rememberMe');
                            }
                          }}
                          className="h-3.5 w-3.5 rounded border-slate-300 dark:border-slate-700 text-[var(--primary-custom)] focus:ring-[var(--primary-custom)] cursor-pointer accent-[var(--primary-custom)]"
                        />
                        <label htmlFor="rememberMe" className="text-xs font-semibold text-slate-600 dark:text-slate-400 cursor-pointer select-none">
                          Remember me
                        </label>
                      </div>

                      {/* Error block */}
                      <AnimatePresence>
                        {error && (
                          <motion.div
                            initial={{ opacity: 0, y: -8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -8 }}
                            className="p-3 bg-rose-50 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-900/40 rounded-xl flex items-start gap-2 text-rose-600 dark:text-rose-400 text-xs"
                          >
                            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                            <span>{error}</span>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      <Button
                        type="submit"
                        disabled={isLoading}
                        className="w-full text-white h-9 font-semibold rounded-xl transition-all duration-300 transform active:scale-[0.98] cursor-pointer hover:shadow-lg hover:shadow-[var(--primary-custom)]/20 disabled:opacity-50"
                        style={{ backgroundColor: primaryColor }}
                      >
                        {isLoading ? 'Signing In...' : 'Sign In'}
                      </Button>
                    </motion.form>
                  ) : forgotStep === 'email' ? (
                    <motion.form
                      key="email"
                      initial={{ opacity: 0, x: 15 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -15 }}
                      transition={{ duration: 0.25 }}
                      onSubmit={handleGenerateOTP}
                      className="space-y-4"
                    >
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 block px-0.5">Email Address or Username</label>
                        <div className="relative group">
                          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400 group-focus-within:text-[var(--primary-custom)] transition-colors duration-200">
                            <Mail className="w-4 h-4" />
                          </div>
                          <Input
                            type="text"
                            placeholder="you@example.com or username"
                            value={forgotEmail}
                            onChange={(e) => setForgotEmail(e.target.value)}
                            disabled={isForgotLoading}
                            autoFocus
                            className="pl-10 pr-4 h-10 bg-white/45 dark:bg-slate-950/20 border border-slate-200 dark:border-slate-800 rounded-xl focus-visible:border-[var(--primary-custom)] focus-visible:ring-1 focus-visible:ring-[var(--primary-custom)] transition-all duration-200 text-sm"
                          />
                        </div>
                        <p className="text-[11px] text-slate-400 px-0.5">
                          We will send a 6-digit one-time password (OTP) to your registered email address.
                        </p>
                      </div>

                      {/* Error / Success Banners */}
                      <AnimatePresence>
                        {forgotError && (
                          <motion.div
                            initial={{ opacity: 0, y: -6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            className="p-3 bg-rose-50 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-900/40 rounded-xl flex items-start gap-2 text-rose-600 dark:text-rose-400 text-xs"
                          >
                            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                            <span>{forgotError}</span>
                          </motion.div>
                        )}
                        {forgotSuccess && (
                          <motion.div
                            initial={{ opacity: 0, y: -6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            className="p-3 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/40 rounded-xl flex items-start gap-2 text-emerald-600 dark:text-emerald-400 text-xs"
                          >
                            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                            <span>{forgotSuccess}</span>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      <Button
                        type="submit"
                        disabled={isForgotLoading || !forgotEmail.trim()}
                        className="w-full text-white h-10 font-semibold rounded-xl transition-all duration-300 transform active:scale-[0.98] cursor-pointer hover:shadow-lg hover:shadow-[var(--primary-custom)]/20 disabled:opacity-50 flex items-center justify-center gap-2"
                        style={{ backgroundColor: primaryColor }}
                      >
                        {isForgotLoading ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            Sending OTP...
                          </>
                        ) : (
                          'Send OTP'
                        )}
                      </Button>

                      <div className="text-center pt-1">
                        <button
                          type="button"
                          onClick={handleBackToLogin}
                          disabled={isForgotLoading}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--primary-custom)] hover:opacity-85 focus:outline-none cursor-pointer"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" />
                          Back to Login
                        </button>
                      </div>
                    </motion.form>
                  ) : forgotStep === 'verify' ? (
                    <motion.form
                      key="verify"
                      initial={{ opacity: 0, x: 15 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -15 }}
                      transition={{ duration: 0.25 }}
                      onSubmit={handleVerifyOTP}
                      className="space-y-4"
                    >
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 block px-0.5">
                          6-Digit OTP Code
                        </label>
                        <div className="relative group">
                          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400 group-focus-within:text-[var(--primary-custom)] transition-colors duration-200">
                            <KeyRound className="w-4 h-4" />
                          </div>
                          <Input
                            type="text"
                            maxLength={6}
                            placeholder="123456"
                            value={otpCode}
                            onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                            disabled={isForgotLoading}
                            autoFocus
                            className="pl-10 pr-4 h-11 tracking-[0.35em] text-center font-mono font-bold text-base bg-white/45 dark:bg-slate-950/20 border border-slate-200 dark:border-slate-800 rounded-xl focus-visible:border-[var(--primary-custom)] focus-visible:ring-1 focus-visible:ring-[var(--primary-custom)] transition-all duration-200"
                          />
                        </div>
                      </div>

                      {/* Resend OTP Bar */}
                      <div className="flex justify-between items-center text-xs px-0.5 text-slate-500">
                        <span>Didn't receive the code?</span>
                        {resendCooldown > 0 ? (
                          <span className="text-slate-400 font-medium">Resend in {resendCooldown}s</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleGenerateOTP()}
                            disabled={isForgotLoading}
                            className="font-semibold text-[var(--primary-custom)] hover:underline cursor-pointer inline-flex items-center gap-1"
                          >
                            <RotateCw className="w-3 h-3" />
                            Resend OTP
                          </button>
                        )}
                      </div>

                      {/* Error / Success Banners */}
                      <AnimatePresence>
                        {forgotError && (
                          <motion.div
                            initial={{ opacity: 0, y: -6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            className="p-3 bg-rose-50 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-900/40 rounded-xl flex items-start gap-2 text-rose-600 dark:text-rose-400 text-xs"
                          >
                            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                            <span>{forgotError}</span>
                          </motion.div>
                        )}
                        {forgotSuccess && (
                          <motion.div
                            initial={{ opacity: 0, y: -6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            className="p-3 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/40 rounded-xl flex items-start gap-2 text-emerald-600 dark:text-emerald-400 text-xs"
                          >
                            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                            <span>{forgotSuccess}</span>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      <Button
                        type="submit"
                        disabled={isForgotLoading || otpCode.trim().length < 4}
                        className="w-full text-white h-10 font-semibold rounded-xl transition-all duration-300 transform active:scale-[0.98] cursor-pointer hover:shadow-lg hover:shadow-[var(--primary-custom)]/20 disabled:opacity-50 flex items-center justify-center gap-2"
                        style={{ backgroundColor: primaryColor }}
                      >
                        {isForgotLoading ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            Verifying Code...
                          </>
                        ) : (
                          'Verify OTP'
                        )}
                      </Button>

                      <div className="text-center pt-1">
                        <button
                          type="button"
                          onClick={handleBackToLogin}
                          disabled={isForgotLoading}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--primary-custom)] hover:opacity-85 focus:outline-none cursor-pointer"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" />
                          Back to Login
                        </button>
                      </div>
                    </motion.form>
                  ) : forgotStep === 'reset' ? (
                    <motion.form
                      key="reset"
                      initial={{ opacity: 0, x: 15 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -15 }}
                      transition={{ duration: 0.25 }}
                      onSubmit={handleResetPassword}
                      className="space-y-4"
                    >
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 block px-0.5">New Password</label>
                        <div className="relative group">
                          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400 group-focus-within:text-[var(--primary-custom)] transition-colors duration-200">
                            <LockKeyhole className="w-4 h-4" />
                          </div>
                          <Input
                            type={showNewPassword ? "text" : "password"}
                            placeholder="At least 6 characters"
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            disabled={isForgotLoading}
                            autoFocus
                            className="pl-10 pr-9 h-10 bg-white/45 dark:bg-slate-950/20 border border-slate-200 dark:border-slate-800 rounded-xl focus-visible:border-[var(--primary-custom)] focus-visible:ring-1 focus-visible:ring-[var(--primary-custom)] transition-all duration-200 text-sm"
                          />
                          <button
                            type="button"
                            onClick={() => setShowNewPassword(!showNewPassword)}
                            className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors cursor-pointer"
                          >
                            {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 block px-0.5">Confirm Password</label>
                        <div className="relative group">
                          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400 group-focus-within:text-[var(--primary-custom)] transition-colors duration-200">
                            <CheckCircle2 className="w-4 h-4" />
                          </div>
                          <Input
                            type={showConfirmPassword ? "text" : "password"}
                            placeholder="Re-enter new password"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            disabled={isForgotLoading}
                            className="pl-10 pr-9 h-10 bg-white/45 dark:bg-slate-950/20 border border-slate-200 dark:border-slate-800 rounded-xl focus-visible:border-[var(--primary-custom)] focus-visible:ring-1 focus-visible:ring-[var(--primary-custom)] transition-all duration-200 text-sm"
                          />
                          <button
                            type="button"
                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                            className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors cursor-pointer"
                          >
                            {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      {/* Error / Success Banners */}
                      <AnimatePresence>
                        {forgotError && (
                          <motion.div
                            initial={{ opacity: 0, y: -6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            className="p-3 bg-rose-50 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-900/40 rounded-xl flex items-start gap-2 text-rose-600 dark:text-rose-400 text-xs"
                          >
                            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                            <span>{forgotError}</span>
                          </motion.div>
                        )}
                        {forgotSuccess && (
                          <motion.div
                            initial={{ opacity: 0, y: -6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            className="p-3 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/40 rounded-xl flex items-start gap-2 text-emerald-600 dark:text-emerald-400 text-xs"
                          >
                            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                            <span>{forgotSuccess}</span>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      <Button
                        type="submit"
                        disabled={isForgotLoading || !newPassword || !confirmPassword}
                        className="w-full text-white h-10 font-semibold rounded-xl transition-all duration-300 transform active:scale-[0.98] cursor-pointer hover:shadow-lg hover:shadow-[var(--primary-custom)]/20 disabled:opacity-50 flex items-center justify-center gap-2"
                        style={{ backgroundColor: primaryColor }}
                      >
                        {isForgotLoading ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            Saving Password...
                          </>
                        ) : (
                          'Save Password'
                        )}
                      </Button>

                      <div className="text-center pt-1">
                        <button
                          type="button"
                          onClick={handleBackToLogin}
                          disabled={isForgotLoading}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--primary-custom)] hover:opacity-85 focus:outline-none cursor-pointer"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" />
                          Back to Login
                        </button>
                      </div>
                    </motion.form>
                  ) : (
                    /* Step: Completed */
                    <motion.div
                      key="completed"
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      transition={{ duration: 0.25 }}
                      className="text-center space-y-4 py-2"
                    >
                      <div className="mx-auto w-14 h-14 rounded-2xl bg-emerald-100 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shadow-inner">
                        <Check className="w-7 h-7 stroke-[2.5]" />
                      </div>
                      <div className="space-y-1">
                        <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">
                          Password Reset Successfully!
                        </h3>
                        <p className="text-xs text-slate-500 max-w-xs mx-auto">
                          Your account password has been updated. You can now sign in with your new credentials.
                        </p>
                      </div>

                      <Button
                        type="button"
                        onClick={handleBackToLogin}
                        className="w-full text-white h-10 font-semibold rounded-xl transition-all duration-300 transform active:scale-[0.98] cursor-pointer hover:shadow-lg hover:shadow-[var(--primary-custom)]/20"
                        style={{ backgroundColor: primaryColor }}
                      >
                        Proceed to Sign In
                      </Button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </CardContent>
            </Card>

            <div className="text-center mt-4 text-xs text-slate-400">
              Need help accessing your account? <a href="#" className="text-[var(--primary-custom)] font-semibold hover:opacity-80 transition-opacity">Contact Support</a>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}

