import { useEffect, useState, useRef } from 'react'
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
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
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

  const [status, setStatus] = useState('loading') // 'loading' | 'success' | 'error' | 'no-token'
  const [errorMessage, setErrorMessage] = useState('')
  const [resendEmail, setResendEmail] = useState(user?.email || '')
  const [resending, setResending] = useState(false)
  const [resendStatus, setResendStatus] = useState({ success: null, message: '' })
  const [cooldown, setCooldown] = useState(0)

  useEffect(() => {
    if (!token) {
      setStatus('no-token')
      return
    }

    if (
      verifiedTokensCache.has(token) ||
      sessionStorage.getItem(`verified_token_${token}`)
    ) {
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
  }, [token])

  // Cooldown timer effect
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
      setResendStatus({ success: false, message: 'Please enter your email address' })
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

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col justify-between p-6 transition-colors duration-300 relative overflow-hidden">
      {/* Background ambient lighting */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-gradient-to-tr from-blue-500/10 via-indigo-500/10 to-violet-500/5 dark:from-blue-600/10 dark:via-indigo-500/10 dark:to-transparent rounded-full blur-3xl pointer-events-none" />

      {/* Header */}
      <header className="w-full max-w-4xl mx-auto flex items-center justify-between relative z-10">
        <Link to="/" className="flex items-center gap-2.5 group">
          <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-md shadow-blue-500/20 group-hover:scale-105 transition-transform">
            <Zap size={18} />
          </div>
          <span className="font-bold text-xl tracking-tight text-slate-900 dark:text-white">
            Vertex
          </span>
        </Link>
        <ThemeToggle />
      </header>

      {/* Main card container */}
      <main className="w-full max-w-md mx-auto my-auto relative z-10 py-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border border-slate-200/80 dark:border-slate-800 shadow-xl shadow-slate-200/50 dark:shadow-slate-950/60 rounded-3xl p-8 sm:p-10 text-center"
        >
          <AnimatePresence mode="wait">
            {/* 1. LOADING STATE */}
            {status === 'loading' && (
              <motion.div
                key="loading"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.3 }}
                className="space-y-5"
              >
                <div className="relative w-20 h-20 mx-auto flex items-center justify-center">
                  <div className="absolute inset-0 rounded-full bg-blue-500/20 dark:bg-blue-500/10 animate-ping" />
                  <div className="w-16 h-16 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 flex items-center justify-center">
                    <Loader2 size={32} className="text-blue-600 dark:text-blue-400 animate-spin" />
                  </div>
                </div>

                <div>
                  <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                    Verifying your email
                  </h1>
                  <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                    Please hold on a moment while we validate your email verification token...
                  </p>
                </div>
              </motion.div>
            )}

            {/* 2. SUCCESS STATE */}
            {status === 'success' && (
              <motion.div
                key="success"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ duration: 0.4 }}
                className="space-y-6"
              >
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 220, damping: 18 }}
                  className="w-20 h-20 bg-emerald-50 dark:bg-emerald-950/50 border-2 border-emerald-300 dark:border-emerald-700/80 rounded-full flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/10"
                >
                  <CheckCircle2 size={40} className="text-emerald-500 dark:text-emerald-400" />
                </motion.div>

                <div>
                  <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                    Email Verified!
                  </h1>
                  <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                    Your email address has been successfully verified. You now have full access to your workspace and projects.
                  </p>
                </div>

                <div className="pt-2 space-y-3">
                  {isAuthenticated ? (
                    <Button
                      onClick={() => navigate('/dashboard')}
                      className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-xl shadow-md shadow-blue-500/20 gap-2 transition-all"
                    >
                      Continue to Dashboard
                      <ArrowRight size={16} />
                    </Button>
                  ) : (
                    <Button
                      onClick={() => navigate('/login')}
                      className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-xl shadow-md shadow-blue-500/20 gap-2 transition-all"
                    >
                      Sign In to Vertex
                      <LogIn size={16} />
                    </Button>
                  )}

                  <Link to="/" className="inline-flex items-center justify-center w-full">
                    <Button
                      variant="ghost"
                      className="w-full h-10 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-xl gap-2 text-xs"
                    >
                      <Home size={14} />
                      Back to Homepage
                    </Button>
                  </Link>
                </div>
              </motion.div>
            )}

            {/* 3. ALREADY VERIFIED STATE */}
            {status === 'already-verified' && (
              <motion.div
                key="already-verified"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ duration: 0.4 }}
                className="space-y-6"
              >
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 220, damping: 18 }}
                  className="w-20 h-20 bg-blue-50 dark:bg-blue-950/50 border-2 border-blue-300 dark:border-blue-700/80 rounded-full flex items-center justify-center mx-auto shadow-lg shadow-blue-500/10"
                >
                  <CheckCircle2 size={40} className="text-blue-600 dark:text-blue-400" />
                </motion.div>

                <div>
                  <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                    Email Already Verified
                  </h1>
                  <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                    Your email address has already been verified. Please log in to access your account.
                  </p>
                </div>

                <div className="pt-2 space-y-3">
                  <Button
                    onClick={() => navigate('/login')}
                    className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-xl shadow-md shadow-blue-500/20 gap-2 transition-all"
                  >
                    Please Log In
                    <LogIn size={16} />
                  </Button>

                  <Link to="/" className="inline-flex items-center justify-center w-full">
                    <Button
                      variant="ghost"
                      className="w-full h-10 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-xl gap-2 text-xs"
                    >
                      <Home size={14} />
                      Back to Homepage
                    </Button>
                  </Link>
                </div>
              </motion.div>
            )}

            {/* 4. ERROR OR EXPIRED STATE */}
            {(status === 'error' || status === 'no-token') && (
              <motion.div
                key="error"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.3 }}
                className="space-y-6"
              >
                <div className="w-20 h-20 bg-rose-50 dark:bg-rose-950/50 border-2 border-rose-200 dark:border-rose-800 rounded-full flex items-center justify-center mx-auto shadow-lg shadow-rose-500/10">
                  <AlertCircle size={38} className="text-rose-500 dark:text-rose-400" />
                </div>

                <div>
                  <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                    {status === 'no-token' ? 'Verification Token Missing' : 'Verification Link Expired'}
                  </h1>
                  <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                    {status === 'no-token'
                      ? 'No verification token was found in the link. Please check your verification email.'
                      : errorMessage ||
                        'This verification link is invalid, already used, or has expired (links expire after 20 minutes).'}
                  </p>
                </div>

                {/* Resend Verification Section */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-left space-y-3">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Need a new verification link?
                  </p>

                  <form onSubmit={handleResend} className="space-y-3">
                    {!isAuthenticated && (
                      <div className="relative">
                        <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <Input
                          type="email"
                          placeholder="Enter your registered email"
                          value={resendEmail}
                          onChange={(e) => setResendEmail(e.target.value)}
                          required
                          className="h-10 text-sm pl-9 rounded-xl border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/80 dark:text-white"
                        />
                      </div>
                    )}

                    <Button
                      type="submit"
                      disabled={resending || cooldown > 0}
                      className="w-full h-10 bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 text-white rounded-xl text-sm font-medium transition-all gap-2"
                    >
                      {resending ? (
                        <>
                          <Loader2 size={15} className="animate-spin" />
                          Sending link...
                        </>
                      ) : cooldown > 0 ? (
                        <>
                          <RefreshCw size={14} className="animate-spin" />
                          Resend in {cooldown}s
                        </>
                      ) : (
                        <>
                          <RefreshCw size={14} />
                          {isAuthenticated ? 'Resend Verification Email' : 'Send New Verification Link'}
                        </>
                      )}
                    </Button>
                  </form>

                  {/* Feedback on resend */}
                  {resendStatus.message && (
                    <motion.div
                      initial={{ opacity: 0, y: -5 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={`text-xs p-3 rounded-xl border ${
                        resendStatus.success
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                          : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
                      }`}
                    >
                      {resendStatus.message}
                    </motion.div>
                  )}
                </div>

                <div className="pt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <Link
                    to="/login"
                    className="text-blue-600 dark:text-blue-400 hover:underline font-medium inline-flex items-center gap-1"
                  >
                    <LogIn size={13} />
                    Back to Sign In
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
        </motion.div>
      </main>

      {/* Footer */}
      <footer className="w-full max-w-4xl mx-auto text-center text-xs text-slate-400 dark:text-slate-500 relative z-10">
        &copy; {new Date().getFullYear()} Vertex Systems Inc. All rights reserved.
      </footer>
    </div>
  )
}
