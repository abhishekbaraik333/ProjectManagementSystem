import { Toaster as SonnerToaster } from 'sonner'
import useThemeStore from '@/store/themeStore'

export function Toaster({ ...props }) {
  const theme = useThemeStore((s) => s.theme)

  return (
    <SonnerToaster
      theme={theme}
      className="toaster group"
      position="top-right"
      richColors
      closeButton
      toastOptions={{
        classNames: {
          toast:
            'group toast group-[.toaster]:bg-white dark:group-[.toaster]:bg-slate-900 group-[.toaster]:text-slate-900 dark:group-[.toaster]:text-slate-100 group-[.toaster]:border-slate-200 dark:group-[.toaster]:border-slate-800 group-[.toaster]:shadow-lg group-[.toaster]:rounded-2xl font-sans',
          description: 'group-[.toast]:text-slate-500 dark:group-[.toast]:text-slate-400 text-xs',
          actionButton:
            'group-[.toast]:bg-blue-600 group-[.toast]:text-white font-medium text-xs rounded-lg',
          cancelButton:
            'group-[.toast]:bg-slate-100 dark:group-[.toast]:bg-slate-800 group-[.toast]:text-slate-600 dark:group-[.toast]:text-slate-300 rounded-lg text-xs',
        },
      }}
      {...props}
    />
  )
}
