import { useEffect, useState } from 'react'
import { useParams, Link, useLocation, useNavigate } from 'react-router-dom'
import { Search, Menu, FolderKanban, ArrowRight, LayoutDashboard, Users, StickyNote, Settings } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import useProjectStore from '@/store/projectStore'

export default function Topbar({ onMenuClick }) {
  const { projectId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const currentProject = useProjectStore((s) => s.currentProject)
  const projects = useProjectStore((s) => s.projects)

  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState('')

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen((prev) => !prev)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  const getPageName = () => {
    if (!projectId) return null
    const path = location.pathname
    if (path.endsWith('/members')) return 'Members'
    if (path.endsWith('/notes')) return 'Notes'
    if (path.endsWith('/settings')) return 'Settings'
    return 'Board'
  }

  const pageName = getPageName()
  const normalizedQuery = query.trim().toLowerCase()
  const filteredProjects = projects.filter((item) => {
    const project = item.project || item
    if (!normalizedQuery) return true
    return (
      project.name?.toLowerCase().includes(normalizedQuery) ||
      project.description?.toLowerCase().includes(normalizedQuery)
    )
  })

  const handleSelectPath = (path) => {
    setSearchOpen(false)
    setQuery('')
    navigate(path)
  }

  return (
    <>
      <header className="h-16 border-b border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-950/80 backdrop-blur-md flex items-center justify-between px-4 md:px-6 sticky top-0 z-30">
        {/* Left: hamburger + breadcrumb */}
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={onMenuClick}
            className="md:hidden w-9 h-9 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Menu size={20} />
          </Button>

          {/* Breadcrumb */}
          <nav className="flex items-center gap-2 text-sm font-medium">
            <Link
              to="/dashboard"
              className="text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors"
            >
              Projects
            </Link>
            {projectId && currentProject && (
              <>
                <span className="text-slate-300 dark:text-slate-600">/</span>
                <Link
                  to={`/dashboard/project/${projectId}`}
                  className={`transition-colors ${
                    pageName === 'Board'
                      ? 'text-slate-900 dark:text-white font-semibold'
                      : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {currentProject.name}
                </Link>
                {pageName && pageName !== 'Board' && (
                  <>
                    <span className="text-slate-300 dark:text-slate-600">/</span>
                    <span className="font-semibold text-slate-900 dark:text-white">{pageName}</span>
                  </>
                )}
              </>
            )}
          </nav>
        </div>

        {/* Right: Quick search trigger */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-slate-100/90 hover:bg-slate-200/70 dark:bg-slate-800/80 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700/60 rounded-md w-60 text-sm text-slate-500 dark:text-slate-400 shadow-xs transition-colors cursor-pointer"
          >
            <Search size={15} className="text-slate-400 dark:text-slate-500" />
            <span className="text-xs">Quick jump...</span>
            <kbd className="ml-auto text-[10px] px-1.5 py-0.5 rounded bg-white dark:bg-slate-700 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-600 font-mono shadow-xs">
              ⌘K
            </kbd>
          </button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setSearchOpen(true)}
            className="sm:hidden w-9 h-9 text-slate-600 dark:text-slate-300"
            title="Quick jump"
          >
            <Search size={18} />
          </Button>
        </div>
      </header>

      <Dialog
        open={searchOpen}
        onOpenChange={(open) => {
          setSearchOpen(open)
          if (!open) setQuery('')
        }}
      >
        <DialogContent className="sm:max-w-lg bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 p-0 overflow-hidden rounded-lg shadow-2xl gap-0">
          <DialogTitle className="sr-only">Quick Jump</DialogTitle>
          <div className="flex items-center gap-2.5 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
            <Search size={16} className="text-slate-400 shrink-0" />
            <Input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search projects..."
              className="border-0 bg-transparent focus-visible:ring-0 px-0 h-8 text-sm text-slate-900 dark:text-white shadow-none"
            />
          </div>

          <div className="max-h-80 overflow-y-auto p-2 space-y-1">
            <button
              type="button"
              onClick={() => handleSelectPath('/dashboard')}
              className="w-full flex items-center justify-between px-3 py-2.5 rounded-md text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5 font-medium">
                <LayoutDashboard size={15} className="text-blue-600 dark:text-blue-400" />
                All Projects
              </span>
              <ArrowRight size={14} className="text-slate-400" />
            </button>

            {projectId && currentProject && !normalizedQuery && (
              <div className="pt-1 pb-1">
                <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Current Project
                </p>
                {[
                  { icon: FolderKanban, label: `${currentProject.name} — Board`, path: `/dashboard/project/${projectId}` },
                  { icon: Users, label: `${currentProject.name} — Members`, path: `/dashboard/project/${projectId}/members` },
                  { icon: StickyNote, label: `${currentProject.name} — Notes`, path: `/dashboard/project/${projectId}/notes` },
                  { icon: Settings, label: `${currentProject.name} — Settings`, path: `/dashboard/project/${projectId}/settings` },
                ].map((item) => {
                  const Icon = item.icon
                  return (
                    <button
                      key={item.path}
                      type="button"
                      onClick={() => handleSelectPath(item.path)}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-md text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5 font-medium">
                        <Icon size={14} className="text-slate-400" />
                        {item.label}
                      </span>
                      <ArrowRight size={13} className="text-slate-400" />
                    </button>
                  )
                })}
              </div>
            )}

            <div className="pt-1">
              <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Projects
              </p>
              {filteredProjects.length > 0 ? (
                filteredProjects.map((item) => {
                  const project = item.project || item
                  return (
                    <button
                      key={project._id}
                      type="button"
                      onClick={() => handleSelectPath(`/dashboard/project/${project._id}`)}
                      className="w-full flex items-center justify-between px-3 py-2.5 rounded-md text-sm text-slate-800 dark:text-slate-100 hover:bg-blue-50/80 dark:hover:bg-slate-800 transition-colors cursor-pointer text-left"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-7 h-7 rounded-md bg-gradient-to-br from-blue-600 to-indigo-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                          {project.name?.charAt(0)?.toUpperCase() || 'P'}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-sm truncate">{project.name}</p>
                          {project.description && (
                            <p className="text-xs text-slate-400 truncate">{project.description}</p>
                          )}
                        </div>
                      </div>
                      <ArrowRight size={14} className="text-slate-400 shrink-0 ml-2" />
                    </button>
                  )
                })
              ) : (
                <p className="px-3 py-6 text-center text-xs text-slate-400">
                  No matching projects found.
                </p>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
