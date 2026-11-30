import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowRight,
  Zap,
  Mail,
  RefreshCw,
  LogIn,
  Home,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import useAuthStore from '@/store/authStore'
import ThemeToggle from '@/components/ThemeToggle'

// Cache verified tokens and in-flight promises to handle React StrictMode double mounts and page refreshes gracefully
const verifiedTokensCache = new Set()
const inFlightRequests = new Map()

export default function VerifyEmailPage() {
  const { token: paramToken } = useParams()
  const [searchParams] = useSearchParams()
  const queryToken = searchParams.get('token') || searchParams.get('verificationToken')
  const token = paramToken || queryToken

  const navigate = useNavigate()
  const { verifyEmail, resendVerificationEmail, isAuthenticated, user } = useAuthStore()

  const [status, setStatus] = useState('loading') // 'loading' | 'success' | 'already-verified' | 'error' | 'no-token'
  const [errorMessage, setErrorMessage] = useState('')
  const [resendEmail, setResendEmail] = useState(user?.email || '')
  const [resending, setResending] = useState(false)
  const [resendStatus, setResendStatus] = useState({ success: null, message: '' })
  const [cooldown, setCooldown] = useState(0)

  useEffect(() => {
    if (user?.email && !resendEmail) {
      setResendEmail(user.email)
    }
  }, [user?.email, resendEmail])

  useEffect(() => {
    if (!token) {
      setStatus('no-token')
      return
    }

    let isAlreadyCached = verifiedTokensCache.has(token)
    if (!isAlreadyCached) {
      try {
        isAlreadyCached = Boolean(sessionStorage.getItem(`verified_token_${token}`))
      } catch {
        isAlreadyCached = false
      }
    }

    if (isAlreadyCached) {
      setStatus('already-verified')
      return
    }

    let isCurrent = true

    const runVerification = async () => {
      setStatus('loading')
      try {
        let promise = inFlightRequests.get(token)
        if (!promise) {
          promise = verifyEmail(token)
          inFlightRequests.set(token, promise)
        }

        const result = await promise
        if (!isCurrent) return

        if (result.alreadyVerified) {
          verifiedTokensCache.add(token)
          try {
            sessionStorage.setItem(`verified_token_${token}`, 'true')
          } catch {
            // ignore storage quota errors
          }
          setStatus('already-verified')
        } else if (result.success) {
          verifiedTokensCache.add(token)
          try {
            sessionStorage.setItem(`verified_token_${token}`, 'true')
          } catch {
            // ignore storage quota errors
          }
          setStatus('success')
        } else {
          setStatus('error')
          setErrorMessage(result.error || 'The verification link is invalid or has expired.')
        }
      } catch (err) {
        if (!isCurrent) return
        setStatus('error')
        setErrorMessage(err.message || 'An unexpected error occurred while verifying your email.')
      } finally {
        inFlightRequests.delete(token)
      }
    }

    runVerification()

    return () => {
      isCurrent = false
    }
  }, [token, verifyEmail])

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = setInterval(() => {
      setCooldown((prev) => prev - 1)
    }, 1000)
    return () => clearInterval(timer)
  }, [cooldown])

  const handleResend = async (e) => {
    e?.preventDefault()
    if (cooldown > 0 || resending) return

    const targetEmail = isAuthenticated ? user?.email : resendEmail.trim()
    if (!isAuthenticated && !targetEmail) {
      setResendStatus({ success: false, message: 'Please enter your email address.' })
      return
    }

    setResending(true)
    setResendStatus({ success: null, message: '' })

    const res = await resendVerificationEmail(isAuthenticated ? null : targetEmail)
    setResending(false)

    if (res.success) {
      setResendStatus({
        success: true,
        message: 'A fresh verification link has been sent to your email inbox!',
      })
      setCooldown(60)
    } else {
      setResendStatus({
        success: false,
        message: res.error || 'Failed to send verification link. Please check your email.',
      })
    }
  }

  const primaryActionPath = isAuthenticated ? '/dashboard' : '/login'
  const primaryActionLabel = isAuthenticated ? 'Continue to Dashboard' : 'Sign in to Vertex'

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-slate-950 flex transition-colors duration-300">
      {/* ── Left Brand Panel (matches LoginPage / RegisterPage) ── */}
      <div className="hidden lg:flex flex-col w-[45%] bg-gradient-to-br from-blue-700 via-blue-600 to-blue-500 dark:from-slate-900 dark:via-blue-950 dark:to-slate-900 relative overflow-hidden p-12">
        <motion.div
          className="absolute -top-24 -right-24 w-80 h-80 bg-blue-400 rounded-full opacity-30"
          animate={{ scale: [1, 1.15, 1], rotate: [0, 15, 0] }}
          transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className="absolute -bottom-32 -left-20 w-96 h-96 bg-indigo-500 rounded-full opacity-20"
          animate={{ scale: [1, 1.1, 1], rotate: [0, -10, 0] }}
          transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
        />

        {/* Logo */}
        <Link to="/" className="flex items-center gap-2 relative z-10">
          <div className="w-8 h-8 rounded-lg bg-white/20 backdrop-blur flex items-center justify-center">
            <Zap size={16} className="text-white" />
          </div>
          <span className="font-bold text-white text-xl">Vertex</span>
        </Link>

        {/* Center content */}
        <div className="flex-1 flex flex-col justify-center relative z-10">
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.7 }}
          >
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-sm text-blue-50 text-xs font-medium mb-5">
              <ShieldCheck size={14} />
              Account Security
            </span>
            <h2 className="text-4xl font-bold text-white leading-tight">
              Confirm your email
              <br />
              to unlock Vertex
            </h2>
            <p className="mt-4 text-blue-100 text-lg leading-relaxed">
              One quick verification step keeps your projects, team permissions, and notifications secure.
            </p>
          </motion.div>

          <motion.div
            className="mt-10 space-y-3.5"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.2 }}
          >
            {[
              { icon: ShieldCheck, text: 'Protects your workspace and member invites' },
              { icon: Mail, text: 'Enables task alerts and password recovery' },
              { icon: Sparkles, text: 'Instant access to boards, notes, and teams' },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-3 text-white/90 text-sm">
                <div className="w-6 h-6 rounded-md bg-white/15 flex items-center justify-center shrink-0">
                  <Icon size={13} className="text-blue-100" />
                </div>
                {text}
              </div>
            ))}
          </motion.div>
        </div>

        <div className="relative z-10 text-blue-100 text-sm">
          &copy; {new Date().getFullYear()} Vertex Systems Inc.
          <div className="mt-1 text-white/60 text-xs">Project management for focused teams</div>
        </div>
      </div>

      {/* ── Right Verification Panel ── */}
      <div className="flex-1 flex flex-col justify-center items-center px-6 py-12 relative">
        <div className="absolute top-6 right-6 z-20">
          <ThemeToggle />
        </div>

        <motion.div
          className="w-full max-w-md"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          {/* Mobile Logo */}
          <Link to="/" className="flex lg:hidden items-center gap-2 mb-8">
            <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center shadow-md shadow-blue-500/20">
              <Zap size={16} className="text-white" />
            </div>
            <span className="font-bold text-slate-900 dark:text-white text-xl">Vertex</span>
          </Link>

          <div className="bg-white dark:bg-slate-900 border border-[#E4ECFC] dark:border-slate-800 shadow-xl shadow-blue-500/5 dark:shadow-slate-950/60 rounded-lg p-8 sm:p-9 text-center">
            <AnimatePresence mode="wait">
              {/* 1. LOADING */}
              {status === 'loading' && (
                <motion.div
                  key="loading"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.25 }}
                  className="space-y-5 py-4"
                >
                  <div className="relative w-20 h-20 mx-auto flex items-center justify-center">
                    <div className="absolute inset-0 rounded-full bg-blue-500/20 dark:bg-blue-500/10 animate-ping" />
                    <div className="w-16 h-16 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 flex items-center justify-center">
                      <Loader2 size={30} className="text-blue-600 dark:text-blue-400 animate-spin" />
                    </div>
                  </div>

                  <div>
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                      Verifying your email
                    </h1>
                    <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                      Please hold on a moment while we validate your verification link...
                    </p>
                  </div>
                </motion.div>
              )}

              {/* 2. SUCCESS */}
              {status === 'success' && (
                <motion.div
                  key="success"
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ duration: 0.3 }}
                  className="space-y-6"
                >
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: 'spring', stiffness: 220, damping: 18 }}
                    className="w-20 h-20 bg-emerald-50 dark:bg-emerald-950/50 border-2 border-emerald-200 dark:border-emerald-800 rounded-full flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/10"
                  >
                    <CheckCircle2 size={38} className="text-emerald-500 dark:text-emerald-400" />
                  </motion.div>

                  <div>
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                      Email Verified!
                    </h1>
                    <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                      Your email address has been confirmed. You now have full access to your Vertex workspace.
                    </p>
                  </div>

                  <div className="pt-2 space-y-3">
                    <Button
                      onClick={() => navigate(primaryActionPath)}
                      className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-md shadow-md shadow-blue-500/20 dark:shadow-blue-900/40 gap-2 transition-all px-5"
                    >
                      {primaryActionLabel}
                      {isAuthenticated ? <ArrowRight size={17} /> : <LogIn size={17} />}
                    </Button>

                    <Link to="/" className="inline-flex items-center justify-center w-full">
                      <Button
                        variant="ghost"
                        className="w-full h-10 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-md gap-2 text-xs px-4"
                      >
                        <Home size={14} />
                        Back to Homepage
                      </Button>
                    </Link>
                  </div>
                </motion.div>
              )}

              {/* 3. ALREADY VERIFIED */}
              {status === 'already-verified' && (
                <motion.div
                  key="already-verified"
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ duration: 0.3 }}
                  className="space-y-6"
                >
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: 'spring', stiffness: 220, damping: 18 }}
                    className="w-20 h-20 bg-blue-50 dark:bg-blue-950/50 border-2 border-blue-200 dark:border-blue-800 rounded-full flex items-center justify-center mx-auto shadow-lg shadow-blue-500/10"
                  >
                    <CheckCircle2 size={38} className="text-blue-600 dark:text-blue-400" />
                  </motion.div>

                  <div>
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                      Email Already Verified
                    </h1>
                    <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                      This email address is already verified. You can sign in and start working right away.
                    </p>
                  </div>

                  <div className="pt-2 space-y-3">
                    <Button
                      onClick={() => navigate(primaryActionPath)}
                      className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-md shadow-md shadow-blue-500/20 dark:shadow-blue-900/40 gap-2 transition-all px-5"
                    >
                      {primaryActionLabel}
                      {isAuthenticated ? <ArrowRight size={17} /> : <LogIn size={17} />}
                    </Button>

                    <Link to="/" className="inline-flex items-center justify-center w-full">
                      <Button
                        variant="ghost"
                        className="w-full h-10 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-md gap-2 text-xs px-4"
                      >
                        <Home size={14} />
                        Back to Homepage
                      </Button>
                    </Link>
                  </div>
                </motion.div>
              )}

              {/* 4. ERROR OR NO TOKEN */}
              {(status === 'error' || status === 'no-token') && (
                <motion.div
                  key="error"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.25 }}
                  className="space-y-6"
                >
                  <div className="w-20 h-20 bg-rose-50 dark:bg-rose-950/50 border-2 border-rose-200 dark:border-rose-800 rounded-full flex items-center justify-center mx-auto shadow-lg shadow-rose-500/10">
                    <AlertCircle size={36} className="text-rose-500 dark:text-rose-400" />
                  </div>

                  <div>
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                      {status === 'no-token' ? 'Verification Link Missing' : 'Verification Link Expired'}
                    </h1>
                    <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                      {status === 'no-token'
                        ? 'No verification token was found in the URL. Open the link from your email or request a new one below.'
                        : errorMessage ||
                          'This verification link is invalid, already used, or has expired.'}
                    </p>
                  </div>

                  {/* Resend verification form */}
                  <div className="pt-4 border-t border-slate-100 dark:border-slate-800 text-left space-y-3">
                    <form onSubmit={handleResend} className="space-y-3">
                      {!isAuthenticated && (
                        <div className="space-y-1.5">
                          <Label
                            htmlFor="resend-email"
                            className="text-slate-700 dark:text-slate-200 text-xs font-medium"
                          >
                            Need a fresh verification link?
                          </Label>
                          <div className="relative">
                            <Mail
                              size={15}
                              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                            />
                            <Input
                              id="resend-email"
                              type="email"
                              placeholder="you@example.com"
                              value={resendEmail}
                              onChange={(e) => setResendEmail(e.target.value)}
                              required
                              className="h-11 text-sm pl-9.5 pr-3.5 rounded-md border-slate-200 dark:border-slate-800 dark:bg-slate-950 dark:text-white focus:border-blue-500"
                            />
                          </div>
                        </div>
                      )}

                      <Button
                        type="submit"
                        disabled={resending || cooldown > 0}
                        className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-sm font-semibold shadow-md shadow-blue-500/20 dark:shadow-blue-900/40 transition-all gap-2 px-5"
                      >
                        {resending ? (
                          <>
                            <Loader2 size={16} className="animate-spin" />
                            Sending link...
                          </>
                        ) : cooldown > 0 ? (
                          <>
                            <RefreshCw size={15} className="animate-spin" />
                            Resend in {cooldown}s
                          </>
                        ) : (
                          <>
                            <RefreshCw size={15} />
                            {isAuthenticated ? 'Resend Verification Email' : 'Send New Verification Link'}
                          </>
                        )}
                      </Button>
                    </form>

                    {resendStatus.message && (
                      <motion.div
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        className={`text-xs p-3.5 rounded-md border ${
                          resendStatus.success
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                            : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        {resendStatus.message}
                      </motion.div>
                    )}
                  </div>

                  <div className="pt-1 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <Link
                      to="/login"
                      className="text-blue-600 dark:text-blue-400 hover:underline font-medium inline-flex items-center gap-1"
                    >
                      <LogIn size={13} />
                      Back to Sign in
                    </Link>
                    <Link
                      to="/"
                      className="hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
                    >
                      Home
                    </Link>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      </div>
    </div>
  )
}
