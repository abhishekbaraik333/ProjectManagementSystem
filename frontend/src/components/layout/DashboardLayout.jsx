import { useState, useEffect } from 'react'
import { Outlet } from 'react-router-dom'
import { TooltipProvider } from '@/components/ui/tooltip'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { AlertCircle, X, RefreshCw, CheckCircle2 } from 'lucide-react'
import Sidebar from './Sidebar'
import Topbar from './Topbar'
import useProjectStore from '@/store/projectStore'
import useThemeStore from '@/store/themeStore'
import useAuthStore from '@/store/authStore'

export default function DashboardLayout({ onCreateProject }) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [bannerDismissed, setBannerDismissed] = useState(false)
  const [resending, setResending] = useState(false)
  const [resendFeedback, setResendFeedback] = useState('')

  const fetchProjects = useProjectStore((s) => s.fetchProjects)
  const initTheme = useThemeStore((s) => s.initTheme)
  const user = useAuthStore((s) => s.user)
  const resendVerificationEmail = useAuthStore((s) => s.resendVerificationEmail)

  useEffect(() => {
    initTheme()
    fetchProjects()
  }, [fetchProjects, initTheme])

  const handleResend = async () => {
    if (resending) return
    setResending(true)
    setResendFeedback('')
    const res = await resendVerificationEmail()
    setResending(false)
    if (res.success) {
      setResendFeedback('Verification link sent!')
      setTimeout(() => setResendFeedback(''), 5000)
    } else {
      setResendFeedback(res.error || 'Failed to send')
    }
  }

  return (
    <TooltipProvider delayDuration={0}>
      <div className="flex h-screen bg-slate-50 dark:bg-slate-950 overflow-hidden">
        {/* Desktop sidebar */}
        <div className="hidden md:block">
          <Sidebar
            collapsed={sidebarCollapsed}
            onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
            onCreateProject={onCreateProject}
          />
        </div>

        {/* Mobile sidebar */}
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetContent side="left" className="p-0 w-[260px]">
            <Sidebar
              collapsed={false}
              onToggle={() => setMobileOpen(false)}
              onCreateProject={() => {
                setMobileOpen(false)
                onCreateProject?.()
              }}
            />
          </SheetContent>
        </Sheet>

        {/* Main content */}
        <div className="flex-1 flex flex-col overflow-hidden">
          <Topbar onMenuClick={() => setMobileOpen(true)} />

          {/* Email verification reminder banner */}
          {user && user.isEmailVerified === false && !bannerDismissed && (
            <div className="bg-amber-500/10 border-b border-amber-500/20 text-amber-900 dark:text-amber-200 px-4 py-2 flex items-center justify-between text-xs transition-colors shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <AlertCircle size={14} className="text-amber-600 dark:text-amber-400 shrink-0" />
                <span className="truncate">
                  Your email <strong className="font-semibold">{user.email}</strong> is unverified.
                </span>
                {resendFeedback ? (
                  <span className="inline-flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400 ml-2">
                    <CheckCircle2 size={12} />
                    {resendFeedback}
                  </span>
                ) : (
                  <button
                    onClick={handleResend}
                    disabled={resending}
                    className="underline font-semibold hover:text-amber-950 dark:hover:text-amber-100 ml-1 inline-flex items-center gap-1"
                  >
                    {resending && <RefreshCw size={11} className="animate-spin" />}
                    {resending ? 'Sending...' : 'Resend link'}
                  </button>
                )}
              </div>
              <button
                onClick={() => setBannerDismissed(true)}
                className="text-amber-600/70 hover:text-amber-900 dark:text-amber-400/70 dark:hover:text-amber-200 ml-2 shrink-0 p-0.5 rounded"
                title="Dismiss"
              >
                <X size={14} />
              </button>
            </div>
          )}

          <main className="flex-1 overflow-y-auto">
            <Outlet />
          </main>
        </div>
      </div>
    </TooltipProvider>
  )
}
