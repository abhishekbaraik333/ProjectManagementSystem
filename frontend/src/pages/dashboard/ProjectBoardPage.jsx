import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Plus,
  MoreHorizontal,
  CheckCircle2,
  Clock,
  Loader2,
  Paperclip,
  ListChecks,
  User,
  Shield,
  ShieldCheck,
  Sparkles,
  ArrowRightLeft,
  Lock,
  UserCheck,
  UserX,
  AlertCircle,
  ChevronRight,
  Folder,
  Calendar,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import useTaskStore from '@/store/taskStore'
import useProjectStore from '@/store/projectStore'
import useAuthStore from '@/store/authStore'
import TaskDetailModal from '@/components/TaskDetailModal'

/* ── Column definitions (matching reference design) ── */
const columns = [
  {
    id: 'todo',
    label: 'TO DO',
    dotColor: 'bg-slate-400',
    progressColor: 'from-slate-400 to-slate-500',
  },
  {
    id: 'in_progress',
    label: 'IN PROGRESS',
    dotColor: 'bg-blue-500',
    progressColor: 'from-blue-500 to-cyan-500',
  },
  {
    id: 'done',
    label: 'COMPLETED',
    dotColor: 'bg-emerald-500',
    progressColor: 'from-emerald-500 to-teal-400',
  },
]

/* ── Status badge config for Done column cards ── */
const statusBadge = {
  done: { label: 'Completed', classes: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25' },
}

export default function ProjectBoardPage() {
  const { projectId } = useParams()
  const tasks = useTaskStore((s) => s.tasks)
  const fetchTasks = useTaskStore((s) => s.fetchTasks)
  const createTask = useTaskStore((s) => s.createTask)
  const updateTask = useTaskStore((s) => s.updateTask)
  const deleteTask = useTaskStore((s) => s.deleteTask)
  const currentProject = useProjectStore((s) => s.currentProject)
  const fetchProjectById = useProjectStore((s) => s.fetchProjectById)
  const fetchMembers = useProjectStore((s) => s.fetchMembers)
  const members = useProjectStore((s) => s.members)
  const currentUser = useAuthStore((s) => s.user)
  const isLoading = useTaskStore((s) => s.isLoading)

  const [selectedTask, setSelectedTask] = useState(null)
  const [actionError, setActionError] = useState('')

  // Create task modal state — tasks can only be created at To Do stage
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [createTitle, setCreateTitle] = useState('')
  const [createDescription, setCreateDescription] = useState('')
  const [createAssignee, setCreateAssignee] = useState('unassigned')
  const [isSubmittingTask, setIsSubmittingTask] = useState(false)

  useEffect(() => {
    if (projectId) {
      fetchProjectById(projectId)
      fetchMembers(projectId)
      fetchTasks(projectId)
    }
  }, [projectId, fetchProjectById, fetchMembers, fetchTasks])

  const currentMember = members.find((m) => m.user?._id === currentUser?._id)
  const currentUserRole = currentMember?.role || 'member'
  const isMemberOnly = currentUserRole === 'member'
  const canCreateOrDelete = currentUserRole === 'admin' || currentUserRole === 'project_admin'

  // Filter assignable members:
  // Admin -> all project members (admin, project_admin, member)
  // Project Admin -> member only
  const assignableMembers = members.filter((m) => {
    if (!m.user) return false
    if (currentUserRole === 'admin') return true
    if (currentUserRole === 'project_admin') return m.role === 'member'
    return false
  })

  const getColumnTasks = (status) =>
    tasks.filter((t) => t.status === status)

  const handleOpenCreateModal = () => {
    if (!canCreateOrDelete) {
      setActionError('Only admins and project admins can create new tasks.')
      return
    }
    setCreateTitle('')
    setCreateDescription('')
    setCreateAssignee('unassigned')
    setActionError('')
    setShowCreateModal(true)
  }

  const handleCreateTask = async (e) => {
    e?.preventDefault()
    if (!canCreateOrDelete) {
      setActionError('Only admins and project admins can create new tasks.')
      return
    }
    if (!createTitle.trim()) return

    const assignedUserId = createAssignee === 'unassigned' ? undefined : createAssignee

    setIsSubmittingTask(true)
    // All tasks strictly created at To Do stage
    const result = await createTask(projectId, {
      title: createTitle.trim(),
      description: createDescription.trim() || undefined,
      status: 'todo',
      assignedTo: assignedUserId,
    })
    setIsSubmittingTask(false)

    if (result.success) {
      setShowCreateModal(false)
      setCreateTitle('')
      setCreateDescription('')
      setCreateAssignee('unassigned')
      setActionError('')
    } else {
      setActionError(result.error)
    }
  }

  const handleStatusChange = async (taskId, newStatus) => {
    const targetTask = tasks.find((t) => t._id === taskId)
    const assignedId = targetTask?.assignedTo?._id || targetTask?.assignedTo
    const isAssignedToMe = Boolean(assignedId && currentUser?._id && assignedId.toString() === currentUser._id.toString())

    if ((newStatus === 'in_progress' || newStatus === 'done') && !isAssignedToMe) {
      setActionError(
        assignedId
          ? `Only the assigned user (@${targetTask.assignedTo?.username || 'member'}) can move this task to ${newStatus === 'in_progress' ? 'In Progress' : 'Done'}.`
          : 'This task must be assigned to someone before moving to In Progress or Done.'
      )
      return
    }

    if (newStatus === 'todo' && isMemberOnly && !isAssignedToMe) {
      setActionError('Members can only move tasks assigned to them.')
      return
    }

    setActionError('')
    const result = await updateTask(projectId, taskId, { status: newStatus })
    if (!result.success) {
      setActionError(result.error)
    }
  }

  const handleDeleteTask = async (taskId) => {
    if (!canCreateOrDelete) {
      setActionError('Only admins and project admins can delete tasks.')
      return
    }
    const result = await deleteTask(projectId, taskId)
    if (!result.success) {
      setActionError(result.error)
    } else {
      setSelectedTask(null)
    }
  }

  return (
    <div className="h-full flex flex-col bg-[#0B1120] min-h-screen">
      {/* ── Top Navigation / Breadcrumb Header ── */}
      <div className="px-6 md:px-8 py-4 border-b border-white/[0.06] flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Link to="/dashboard" className="hover:text-slate-300 transition-colors flex items-center gap-1">
              <Folder size={13} />
              <span>Projects</span>
            </Link>
            <ChevronRight size={12} className="text-slate-600" />
            <span className="font-semibold text-slate-300">
              {currentProject?.name || 'Project'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {canCreateOrDelete && (
            <Button
              onClick={handleOpenCreateModal}
              className="bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-md shadow-sm gap-2 h-9 px-4 text-xs transition-all"
            >
              <Plus size={15} />
              <span>New Task</span>
            </Button>
          )}

          {/* Role badge */}
          {currentUserRole === 'admin' && (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-rose-500/10 text-rose-400 border border-rose-500/20">
              <ShieldCheck size={13} />
              Admin
            </span>
          )}
          {currentUserRole === 'project_admin' && (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20">
              <Shield size={13} />
              Project Admin
            </span>
          )}
          {isMemberOnly && (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/20">
              <User size={13} />
              Member
            </span>
          )}
        </div>
      </div>

      {/* ── Member guidance ribbon ── */}
      {isMemberOnly && (
        <div className="px-6 md:px-8 py-2.5 bg-blue-500/5 border-b border-blue-500/10 flex items-center gap-2.5">
          <Sparkles size={14} className="text-blue-400 flex-shrink-0" />
          <span className="text-[11px] text-blue-300/80">
            As a member, you can move tasks <strong className="text-blue-300">assigned to you</strong> to In Progress and Done.
          </span>
        </div>
      )}

      {/* ── Action Error Banner ── */}
      {actionError && (
        <div className="px-6 md:px-8 py-2.5 bg-rose-500/8 border-b border-rose-500/15 flex items-center justify-between">
          <p className="text-xs text-rose-400 flex items-center gap-2">
            <AlertCircle size={14} />
            <span>{actionError}</span>
          </p>
          <button onClick={() => setActionError('')} className="text-xs font-semibold text-rose-400 hover:text-rose-300 transition-colors">
            Dismiss
          </button>
        </div>
      )}

      {/* ── Kanban Board ── */}
      <div className="flex-1 overflow-x-auto px-6 md:px-8 py-6">
        <div className="flex gap-5 h-full min-w-[920px]">
          {columns.map((column) => {
            const columnTasks = getColumnTasks(column.id)
            const isTodo = column.id === 'todo'

            return (
              <div
                key={column.id}
                className="flex-1 flex flex-col min-w-[300px] max-w-[420px]"
              >
                {/* ── Column Header ── */}
                <div className="flex items-center justify-between mb-4 px-1">
                  <div className="flex items-center gap-2.5">
                    <div className={`w-2.5 h-2.5 rounded-full ${column.dotColor}`} />
                    <h3 className="text-xs font-bold tracking-widest text-slate-400 uppercase">
                      {column.label}
                    </h3>
                    <span className="text-[11px] font-bold text-slate-500 bg-slate-800/80 px-2 py-0.5 rounded-md min-w-[22px] text-center">
                      {columnTasks.length}
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    {isTodo && canCreateOrDelete && (
                      <button
                        onClick={handleOpenCreateModal}
                        className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-500 hover:text-blue-400 hover:bg-slate-800 transition-all"
                        title="Add task"
                      >
                        <Plus size={15} />
                      </button>
                    )}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button
                          className="w-7 h-7 flex items-center justify-center rounded-md text-slate-500 hover:text-slate-200 hover:bg-slate-800 transition-all cursor-pointer"
                          title="Column actions"
                        >
                          <MoreHorizontal size={15} />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent
                        align="end"
                        className="bg-[#131B2E] border-white/[0.08] shadow-xl min-w-[160px] p-1.5 rounded-md"
                      >
                        {isTodo && canCreateOrDelete && (
                          <DropdownMenuItem
                            onClick={handleOpenCreateModal}
                            className="text-xs text-slate-200"
                          >
                            <Plus size={13} />
                            New Task
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem
                          onClick={() => fetchTasks(projectId)}
                          className="text-xs text-slate-200"
                        >
                          <Loader2 size={13} />
                          Refresh Tasks
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>

                {/* ── Column Cards ── */}
                <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                  <AnimatePresence>
                    {columnTasks.map((task) => (
                      <TaskCard
                        key={task._id}
                        task={task}
                        currentUser={currentUser}
                        currentUserRole={currentUserRole}
                        canDelete={canCreateOrDelete}
                        onClick={() => setSelectedTask(task)}
                        onStatusChange={handleStatusChange}
                        onDelete={() => handleDeleteTask(task._id)}
                      />
                    ))}
                  </AnimatePresence>

                  {/* ── Empty States ── */}
                  {columnTasks.length === 0 && (
                    isTodo ? (
                      canCreateOrDelete ? (
                        <button
                          onClick={handleOpenCreateModal}
                          className="w-full py-12 flex flex-col items-center justify-center gap-3 text-slate-500 hover:text-blue-400 transition-all rounded-lg border border-dashed border-slate-700/60 hover:border-blue-500/40 hover:bg-blue-500/5 cursor-pointer"
                        >
                          <div className="w-10 h-10 rounded-full bg-blue-500/10 text-blue-400 flex items-center justify-center border border-blue-500/20">
                            <Plus size={20} />
                          </div>
                          <div className="text-center">
                            <p className="text-sm font-semibold text-slate-400">No tasks yet</p>
                            <p className="text-[11px] text-slate-600 mt-0.5">Click to create a new task</p>
                          </div>
                        </button>
                      ) : (
                        <div className="w-full py-12 flex flex-col items-center justify-center text-center p-6 rounded-lg border border-dashed border-slate-800/80">
                          <Clock size={20} className="text-slate-600 mb-2" />
                          <p className="text-xs font-semibold text-slate-500">No tasks in To Do</p>
                          <p className="text-[11px] text-slate-600 mt-0.5">Tasks created by admins will appear here</p>
                        </div>
                      )
                    ) : column.id === 'in_progress' ? (
                      <div className="w-full py-14 flex flex-col items-center justify-center text-center p-6 rounded-lg border border-dashed border-slate-800/60">
                        <Loader2 size={20} className="text-blue-500/30 mb-2.5" />
                        <p className="text-xs font-semibold text-slate-500">No tasks in progress</p>
                        <p className="text-[11px] text-slate-600 mt-1 max-w-[200px] leading-relaxed">
                          Assigned members move tasks here when they begin work.
                        </p>
                      </div>
                    ) : (
                      <div className="w-full py-14 flex flex-col items-center justify-center text-center p-6 rounded-lg border border-dashed border-slate-800/60">
                        <CheckCircle2 size={20} className="text-emerald-500/30 mb-2.5" />
                        <p className="text-xs font-semibold text-slate-500">No completed tasks</p>
                        <p className="text-[11px] text-slate-600 mt-1 max-w-[200px] leading-relaxed">
                          Finished tasks will appear here.
                        </p>
                      </div>
                    )
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* ── Task Detail Modal ── */}
      <TaskDetailModal
        task={selectedTask}
        projectId={projectId}
        canEditDetails={canCreateOrDelete}
        canDelete={canCreateOrDelete}
        open={!!selectedTask}
        onOpenChange={(open) => {
          if (!open) setSelectedTask(null)
        }}
        onTaskUpdated={() => fetchTasks(projectId)}
        onTaskDeleted={() => {
          setSelectedTask(null)
          fetchTasks(projectId)
        }}
      />

      {/* ── Create Task Dialog ── */}
      <Dialog open={showCreateModal} onOpenChange={setShowCreateModal}>
        <DialogContent className="sm:max-w-lg bg-[#0F1729] border border-white/[0.08] shadow-2xl p-6 sm:p-7 rounded-lg sm:max-w-lg gap-0 text-left">
          <DialogHeader className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-blue-400">
              <Clock size={14} />
              <span>Created at To Do stage</span>
            </div>
            <DialogTitle className="text-xl font-bold text-white">
              Create New Task
            </DialogTitle>
            <p className="text-xs text-slate-500">
              New tasks start in To Do. Only the assigned member can move it forward.
            </p>
          </DialogHeader>

          <form onSubmit={handleCreateTask} className="space-y-4 pt-4">
            <div className="space-y-1.5">
              <Label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Task Title <span className="text-rose-400">*</span>
              </Label>
              <Input
                value={createTitle}
                onChange={(e) => setCreateTitle(e.target.value)}
                placeholder="e.g. Implement user authentication flow"
                required
                autoFocus
                className="bg-slate-800/60 border-white/[0.08] rounded-md h-10 px-3.5 text-sm font-medium text-white placeholder:text-slate-600 focus:border-blue-500/50"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Description
              </Label>
              <Textarea
                value={createDescription}
                onChange={(e) => setCreateDescription(e.target.value)}
                placeholder="Describe objectives, acceptance criteria, and details..."
                rows={3}
                className="bg-slate-800/60 border-white/[0.08] rounded-md px-3.5 py-2.5 resize-none text-sm leading-relaxed text-white placeholder:text-slate-600 focus:border-blue-500/50"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center justify-between">
                <span>Assign To</span>
                <span className="text-[10px] font-normal text-slate-600 normal-case">Optional</span>
              </Label>
              <Select value={createAssignee} onValueChange={setCreateAssignee}>
                <SelectTrigger className="bg-slate-800/60 border-white/[0.08] rounded-md text-sm h-11 px-3.5 text-white">
                  <SelectValue placeholder="Select an assignee" />
                </SelectTrigger>
                <SelectContent className="bg-[#131B2E] border-white/[0.08] max-h-56 shadow-xl">
                  <SelectItem value="unassigned">
                    <div className="flex items-center gap-2 py-1 text-slate-400">
                      <UserX size={14} />
                      <span className="text-xs font-medium">Leave Unassigned</span>
                    </div>
                  </SelectItem>
                  {assignableMembers.map((m) => {
                    const u = m.user
                    if (!u) return null
                    return (
                      <SelectItem key={u._id} value={u._id}>
                        <div className="flex items-center justify-between gap-4 py-1 w-full min-w-[240px]">
                          <div className="flex items-center gap-2">
                            <div className="w-6 h-6 rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center text-white text-[10px] font-bold">
                              {(u.username || u.fullName || 'U').charAt(0).toUpperCase()}
                            </div>
                            <div className="text-left">
                              <p className="text-xs font-semibold text-white leading-tight">
                                {u.fullName || u.username}
                              </p>
                              <p className="text-[10px] text-slate-500">
                                @{u.username}
                              </p>
                            </div>
                          </div>
                          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full uppercase tracking-wider ${
                            m.role === 'admin'
                              ? 'bg-rose-500/15 text-rose-400'
                              : m.role === 'project_admin'
                              ? 'bg-amber-500/15 text-amber-400'
                              : 'bg-blue-500/15 text-blue-400'
                          }`}>
                            {m.role === 'project_admin' ? 'P. Admin' : m.role}
                          </span>
                        </div>
                      </SelectItem>
                    )
                  })}
                </SelectContent>
              </Select>
              <p className="text-[11px] text-slate-600 pt-0.5">
                {currentUserRole === 'admin'
                  ? 'Admins can assign tasks to Admins, Project Admins, and Members.'
                  : 'Project Admins can assign tasks to Members only.'}
              </p>
            </div>

            <DialogFooter className="pt-3 gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowCreateModal(false)}
                className="rounded-md h-10 px-4 text-xs font-medium border-white/[0.08] text-slate-400 hover:text-white hover:bg-slate-800"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmittingTask || !createTitle.trim()}
                className="bg-blue-600 hover:bg-blue-700 text-white rounded-md font-semibold gap-1.5 h-10 px-5 text-xs"
              >
                {isSubmittingTask ? <Loader2 size={14} className="animate-spin" /> : <Plus size={15} />}
                <span>Create Task</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}


/* ════════════════════════════════════════════════════════════════════
   TaskCard — Inspired by the reference Kanban design
   ════════════════════════════════════════════════════════════════════ */
function TaskCard({ task, canDelete = true, currentUser, currentUserRole, onClick, onStatusChange, onDelete }) {
  const subtaskCount = task.subtasks?.length || 0
  const completedSubtasks = task.subtasks?.filter((s) => s.isCompleted)?.length || 0
  const attachmentCount = task.attachments?.length || 0

  const assignedUserId = task.assignedTo?._id || task.assignedTo
  const isAssignedToMe = Boolean(assignedUserId && currentUser?._id && assignedUserId.toString() === currentUser._id.toString())
  const hasAssignee = Boolean(assignedUserId)
  const isMemberOnly = currentUserRole === 'member'

  const canMoveToProgressOrDone = isAssignedToMe
  const canMoveToTodo = isAssignedToMe || currentUserRole === 'admin' || currentUserRole === 'project_admin'

  // Short task ID from last 3 chars of mongo id
  const shortId = `#TSK-${task._id.slice(-3).toUpperCase()}`

  // Status-specific badge for done column
  const isDone = task.status === 'done'
  const isInProgress = task.status === 'in_progress'

  // Progress bar color
  const progressBarColor = isDone
    ? 'from-emerald-500 to-teal-400'
    : isInProgress
    ? 'from-blue-500 to-cyan-500'
    : 'from-blue-600 to-indigo-500'

  // Format date
  const createdDate = task.createdAt
    ? new Date(task.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
    : null

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      whileHover={{ y: -2 }}
      transition={{ duration: 0.15 }}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onClick?.()
        }
      }}
      className={`group p-4.5 rounded-lg cursor-pointer transition-all border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
        isAssignedToMe
          ? 'bg-[#111B2E] border-blue-500/30 ring-1 ring-blue-500/10'
          : 'bg-[#111827] border-white/[0.06] hover:border-white/[0.12]'
      }`}
      onClick={onClick}
    >
      {/* ── Top row: Status/Category badge + Task ID + More menu ── */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2 flex-wrap">
          {isDone && (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-400 border border-emerald-500/20">
              Completed
            </span>
          )}
          {isInProgress && (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-500/15 text-blue-400 border border-blue-500/20">
              In Progress
            </span>
          )}
          {isAssignedToMe && !isDone && (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
              You
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-[10px] font-mono font-semibold text-slate-600">
            {shortId}
          </span>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                onClick={(e) => e.stopPropagation()}
                className="opacity-0 group-hover:opacity-100 w-6 h-6 flex items-center justify-center rounded-lg text-slate-600 hover:text-slate-300 hover:bg-slate-800 transition-all flex-shrink-0"
                title="Move or manage task"
              >
                <MoreHorizontal size={14} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="bg-[#131B2E] border-white/[0.08] shadow-2xl min-w-[180px] p-1.5 rounded-md"
              onClick={(e) => e.stopPropagation()}
            >
              {task.status !== 'todo' && (
                <DropdownMenuItem
                  disabled={!canMoveToTodo}
                  onClick={() => canMoveToTodo && onStatusChange(task._id, 'todo')}
                  className={`text-xs py-2 px-3 rounded-lg text-slate-300 ${!canMoveToTodo ? 'opacity-40 cursor-not-allowed' : ''}`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span>Move to To Do</span>
                    {!canMoveToTodo && <Lock size={11} className="text-slate-600" />}
                  </div>
                </DropdownMenuItem>
              )}
              {task.status !== 'in_progress' && (
                <DropdownMenuItem
                  disabled={!canMoveToProgressOrDone}
                  onClick={() => canMoveToProgressOrDone && onStatusChange(task._id, 'in_progress')}
                  className={`text-xs py-2 px-3 rounded-lg text-slate-300 ${!canMoveToProgressOrDone ? 'opacity-40 cursor-not-allowed' : ''}`}
                >
                  <div className="flex items-center justify-between w-full gap-2">
                    <span>Move to In Progress</span>
                    {!canMoveToProgressOrDone && <Lock size={11} className="text-amber-500/60" />}
                  </div>
                </DropdownMenuItem>
              )}
              {task.status !== 'done' && (
                <DropdownMenuItem
                  disabled={!canMoveToProgressOrDone}
                  onClick={() => canMoveToProgressOrDone && onStatusChange(task._id, 'done')}
                  className={`text-xs py-2 px-3 rounded-lg text-slate-300 ${!canMoveToProgressOrDone ? 'opacity-40 cursor-not-allowed' : ''}`}
                >
                  <div className="flex items-center justify-between w-full gap-2">
                    <span>Move to Done</span>
                    {!canMoveToProgressOrDone && <Lock size={11} className="text-amber-500/60" />}
                  </div>
                </DropdownMenuItem>
              )}
              {canDelete && (
                <DropdownMenuItem
                  className="text-rose-400 focus:text-rose-300 focus:bg-rose-500/10 text-xs py-2 px-3 rounded-lg mt-1 border-t border-white/[0.05]"
                  onClick={onDelete}
                >
                  Delete Task
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* ── Title ── */}
      <h4 className={`text-sm font-bold leading-snug mb-1.5 transition-colors ${
        isDone
          ? 'text-slate-400 line-through decoration-slate-600'
          : 'text-slate-100 group-hover:text-white'
      }`}>
        {task.title}
      </h4>

      {/* ── Description ── */}
      {task.description && (
        <p className="text-xs text-slate-500 line-clamp-2 mb-3 leading-relaxed">
          {task.description}
        </p>
      )}

      {/* ── Subtasks progress ── */}
      {subtaskCount > 0 && (
        <div className="mb-3 space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="flex items-center gap-1.5 text-slate-500 font-medium">
              <ListChecks size={12} className={isDone ? 'text-emerald-400' : 'text-blue-400'} />
              <span>{isDone && completedSubtasks === subtaskCount ? 'All done' : 'Subtasks'}</span>
            </span>
            <span className={`font-bold ${
              isDone ? 'text-emerald-400' : completedSubtasks === subtaskCount ? 'text-emerald-400' : 'text-slate-400'
            }`}>
              {completedSubtasks}/{subtaskCount}
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full bg-gradient-to-r ${progressBarColor} transition-all duration-300`}
              style={{ width: `${(completedSubtasks / subtaskCount) * 100}%` }}
            />
          </div>
        </div>
      )}

      {/* ── Completed date for done tasks ── */}
      {isDone && (
        <p className="text-[11px] text-slate-600 mb-3 font-medium">
          Done {createdDate ? `• ${createdDate}` : 'recently'}
        </p>
      )}

      {/* ── Footer: Attachments, Date, Assignee avatar ── */}
      <div className="flex items-center justify-between pt-2.5 border-t border-white/[0.04]">
        <div className="flex items-center gap-3 text-[11px] text-slate-600">
          {attachmentCount > 0 && (
            <span className="flex items-center gap-1 font-medium">
              <Paperclip size={11} />
              {attachmentCount}
            </span>
          )}
          {createdDate && !isDone && (
            <span className="flex items-center gap-1 font-medium">
              <Calendar size={11} />
              {createdDate}
            </span>
          )}
        </div>

        {/* ── Assignee avatar ── */}
        {task.assignedTo ? (
          <div
            className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold flex-shrink-0 ring-2 ${
              isAssignedToMe
                ? 'bg-gradient-to-br from-blue-500 to-cyan-500 text-white ring-blue-500/30'
                : 'bg-gradient-to-br from-indigo-500 to-purple-600 text-white ring-purple-500/20'
            }`}
            title={`Assigned to ${task.assignedTo.fullName || task.assignedTo.username} (@${task.assignedTo.username})`}
          >
            {(task.assignedTo.username || task.assignedTo.fullName || 'U').charAt(0).toUpperCase()}
            {isAssignedToMe && (
              <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-400 rounded-full border-2 border-[#111827]" />
            )}
          </div>
        ) : (
          <div
            className="w-7 h-7 rounded-full flex items-center justify-center text-slate-600 border border-dashed border-slate-700 flex-shrink-0"
            title="Unassigned"
          >
            <UserX size={12} />
          </div>
        )}
      </div>
    </motion.div>
  )
}
