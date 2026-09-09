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
  Layers,
  ChevronRight,
  Folder,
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

const columns = [
  {
    id: 'todo',
    label: 'To Do',
    subtitle: 'Backlog and ready to start',
    icon: Clock,
    color: 'text-slate-700 dark:text-slate-200',
    headerBadge: 'bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700',
    iconColor: 'text-slate-500 dark:text-slate-400',
    glowColor: 'from-slate-500/10 via-transparent to-transparent',
    bgColor: 'bg-slate-100/70 dark:bg-slate-900/60 border-slate-200/90 dark:border-slate-800/90',
  },
  {
    id: 'in_progress',
    label: 'In Progress',
    subtitle: 'Currently being actively worked on',
    icon: Loader2,
    color: 'text-blue-700 dark:text-blue-300',
    headerBadge: 'bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-900',
    iconColor: 'text-blue-600 dark:text-blue-400',
    glowColor: 'from-blue-500/10 via-transparent to-transparent',
    bgColor: 'bg-blue-50/40 dark:bg-blue-950/20 border-blue-100/80 dark:border-blue-900/40',
  },
  {
    id: 'done',
    label: 'Done',
    subtitle: 'Completed and verified tasks',
    icon: CheckCircle2,
    color: 'text-emerald-700 dark:text-emerald-300',
    headerBadge: 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900',
    iconColor: 'text-emerald-600 dark:text-emerald-400',
    glowColor: 'from-emerald-500/10 via-transparent to-transparent',
    bgColor: 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-100/80 dark:border-emerald-900/40',
  },
]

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

  const todoCount = getColumnTasks('todo').length
  const inProgressCount = getColumnTasks('in_progress').length
  const doneCount = getColumnTasks('done').length

  return (
    <div className="h-full flex flex-col bg-slate-50/50 dark:bg-slate-950/40">
      {/* Top Breadcrumb & Page Header */}
      <div className="px-6 md:px-10 py-5 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/70 dark:bg-slate-900/40 backdrop-blur-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              <Link to="/dashboard" className="hover:text-slate-900 dark:hover:text-white transition-colors flex items-center gap-1">
                <Folder size={13} />
                <span>Projects</span>
              </Link>
              <ChevronRight size={12} className="text-slate-400 dark:text-slate-600" />
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {currentProject?.name || 'Project'}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                Task Board
              </h1>
              <div className="hidden md:flex items-center gap-2 text-xs font-semibold">
                <span className="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700/80">
                  {tasks.length} {tasks.length === 1 ? 'task' : 'tasks'}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-900/60">
                  {inProgressCount} in progress
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-900/60">
                  {doneCount} done
                </span>
              </div>
            </div>
          </div>

          {/* Action & Role Pill Bar */}
          <div className="flex items-center gap-3">
            {canCreateOrDelete && (
              <Button
                onClick={handleOpenCreateModal}
                size="default"
                className="bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl shadow-sm hover:shadow-md hover:shadow-blue-500/10 gap-2 h-9 px-4 text-sm transition-all"
              >
                <Plus size={16} />
                <span>Create Task (To Do)</span>
              </Button>
            )}

            {currentUserRole === 'admin' && (
              <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200/90 dark:border-rose-900/80 shadow-2xs">
                <ShieldCheck size={14} className="text-rose-600 dark:text-rose-400" />
                Admin
              </span>
            )}
            {currentUserRole === 'project_admin' && (
              <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200/90 dark:border-amber-900/80 shadow-2xs">
                <Shield size={14} className="text-amber-600 dark:text-amber-400" />
                Project Admin
              </span>
            )}
            {isMemberOnly && (
              <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/90 dark:border-blue-900/80 shadow-2xs">
                <User size={14} className="text-blue-600 dark:text-blue-400" />
                Member
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Member Guidance Ribbon */}
      {isMemberOnly && (
        <div className="px-6 md:px-10 py-3 bg-blue-50/90 dark:bg-blue-950/40 border-b border-blue-100 dark:border-blue-900/50 flex items-center justify-between">
          <div className="flex items-center gap-2.5 text-xs font-medium text-blue-800 dark:text-blue-200">
            <Sparkles size={15} className="flex-shrink-0 text-blue-600 dark:text-blue-400" />
            <span>
              As a project member, you can move tasks that are <strong>assigned to you</strong> across In Progress and Done. Task creation starts exclusively at To Do by project admins.
            </span>
          </div>
        </div>
      )}

      {/* Action Error Banner */}
      {actionError && (
        <div className="px-6 md:px-10 py-2.5 bg-rose-50 dark:bg-rose-950/50 border-b border-rose-200/90 dark:border-rose-900/70 flex items-center justify-between">
          <p className="text-xs font-medium text-rose-700 dark:text-rose-300 flex items-center gap-2">
            <AlertCircle size={14} />
            <span>{actionError}</span>
          </p>
          <button onClick={() => setActionError('')} className="text-xs font-semibold text-rose-600 hover:underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Kanban Board Container */}
      <div className="flex-1 overflow-x-auto p-6 md:p-10">
        <div className="flex gap-6 h-full min-w-[920px]">
          {columns.map((column) => {
            const columnTasks = getColumnTasks(column.id)
            const isTodo = column.id === 'todo'
            const Icon = column.icon

            return (
              <div
                key={column.id}
                className={`flex-1 flex flex-col rounded-2xl ${column.bgColor} border shadow-sm min-w-[300px] max-w-[420px] transition-all`}
              >
                {/* Column Header */}
                <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center bg-white dark:bg-slate-800 shadow-2xs border border-slate-200/80 dark:border-slate-700/80 ${column.iconColor}`}>
                      <Icon size={16} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className={`text-sm font-bold tracking-tight ${column.color}`}>
                          {column.label}
                        </h3>
                        <span className={`text-xs font-bold px-2 py-0.5 rounded-full border shadow-2xs ${column.headerBadge}`}>
                          {columnTasks.length}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                        {column.subtitle}
                      </p>
                    </div>
                  </div>

                  {/* ONLY the To Do column has the Add button */}
                  {isTodo && canCreateOrDelete && (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={handleOpenCreateModal}
                      className="w-8 h-8 text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-white dark:hover:bg-slate-800 rounded-xl transition-all shadow-2xs"
                      title="Add task to To Do"
                    >
                      <Plus size={16} />
                    </Button>
                  )}
                </div>

                {/* Column Cards Stream */}
                <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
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

                  {/* Empty States per column */}
                  {columnTasks.length === 0 && (
                    isTodo ? (
                      /* To Do Empty State: Inviting button to create */
                      canCreateOrDelete ? (
                        <button
                          onClick={handleOpenCreateModal}
                          className="w-full py-12 flex flex-col items-center justify-center gap-2.5 text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-all rounded-2xl border-2 border-dashed border-slate-300/80 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-700 hover:bg-white/60 dark:hover:bg-slate-900/60 p-6"
                        >
                          <div className="w-10 h-10 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center border border-blue-200/80 dark:border-blue-900/60">
                            <Plus size={20} />
                          </div>
                          <div className="text-center">
                            <p className="text-sm font-bold text-slate-700 dark:text-slate-300">No tasks in To Do</p>
                            <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">Click to create and assign a new task</p>
                          </div>
                        </button>
                      ) : (
                        <div className="w-full py-12 flex flex-col items-center justify-center text-center p-6 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800/80">
                          <Clock size={22} className="text-slate-400/60 mb-2" />
                          <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">To Do is empty</p>
                          <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">Tasks created by admins will appear here</p>
                        </div>
                      )
                    ) : column.id === 'in_progress' ? (
                      /* In Progress Empty State: Calm informative message, NO add button */
                      <div className="w-full py-14 flex flex-col items-center justify-center text-center p-6 rounded-2xl border border-dashed border-slate-200/80 dark:border-slate-800/80 bg-white/30 dark:bg-slate-900/30">
                        <Loader2 size={24} className="text-blue-500/40 mb-2.5" />
                        <p className="text-xs font-bold text-slate-700 dark:text-slate-300">No tasks in progress</p>
                        <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1 max-w-[200px] leading-relaxed">
                          Assigned members move their tasks here from To Do when they begin work.
                        </p>
                      </div>
                    ) : (
                      /* Done Empty State: Calm celebratory message, NO add button */
                      <div className="w-full py-14 flex flex-col items-center justify-center text-center p-6 rounded-2xl border border-dashed border-slate-200/80 dark:border-slate-800/80 bg-white/30 dark:bg-slate-900/30">
                        <CheckCircle2 size={24} className="text-emerald-500/40 mb-2.5" />
                        <p className="text-xs font-bold text-slate-700 dark:text-slate-300">No completed tasks yet</p>
                        <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1 max-w-[200px] leading-relaxed">
                          Tasks finished by assigned members will be moved and shown here.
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

      {/* Task Detail Modal */}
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

      {/* Create Task Dialog (Strictly at To Do Stage) */}
      <Dialog open={showCreateModal} onOpenChange={setShowCreateModal}>
        <DialogContent className="sm:max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 rounded-2xl">
          <DialogHeader className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-blue-600 dark:text-blue-400">
              <Clock size={14} />
              <span>Created at To Do stage</span>
            </div>
            <DialogTitle className="text-xl font-bold text-slate-900 dark:text-white">
              Create New Task
            </DialogTitle>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              New tasks are initiated in To Do. Once assigned, only the assigned member can move it to In Progress and Done.
            </p>
          </DialogHeader>

          <form onSubmit={handleCreateTask} className="space-y-4 pt-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                Task Title <span className="text-rose-500">*</span>
              </Label>
              <Input
                value={createTitle}
                onChange={(e) => setCreateTitle(e.target.value)}
                placeholder="e.g. Implement user authentication flow"
                required
                autoFocus
                className="bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 rounded-xl h-10 text-sm font-medium"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                Description
              </Label>
              <Textarea
                value={createDescription}
                onChange={(e) => setCreateDescription(e.target.value)}
                placeholder="Describe objectives, acceptance criteria, and details..."
                rows={3}
                className="bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 rounded-xl resize-none text-sm leading-relaxed"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center justify-between">
                <span>Assign To</span>
                <span className="text-[11px] font-normal text-slate-400">Optional</span>
              </Label>
              <Select value={createAssignee} onValueChange={setCreateAssignee}>
                <SelectTrigger className="bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 rounded-xl text-sm h-11 px-3">
                  <SelectValue placeholder="Select an assignee" />
                </SelectTrigger>
                <SelectContent className="bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 max-h-56 shadow-xl">
                  <SelectItem value="unassigned">
                    <div className="flex items-center gap-2 py-1 text-slate-500 dark:text-slate-400">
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
                            <div className="w-6 h-6 rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center text-white text-[10px] font-bold shadow-xs">
                              {(u.username || u.fullName || 'U').charAt(0).toUpperCase()}
                            </div>
                            <div className="text-left">
                              <p className="text-xs font-semibold text-slate-900 dark:text-white leading-tight">
                                {u.fullName || u.username}
                              </p>
                              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                                @{u.username}
                              </p>
                            </div>
                          </div>
                          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full uppercase tracking-wider ${
                            m.role === 'admin'
                              ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                              : m.role === 'project_admin'
                              ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                              : 'bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                          }`}>
                            {m.role === 'project_admin' ? 'P. Admin' : m.role}
                          </span>
                        </div>
                      </SelectItem>
                    )
                  })}
                </SelectContent>
              </Select>
              <p className="text-[11px] text-slate-400 dark:text-slate-500 pt-0.5">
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
                className="rounded-xl h-10 px-4 text-xs font-medium"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmittingTask || !createTitle.trim()}
                className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold gap-1.5 h-10 px-5 text-xs shadow-sm"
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

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      whileHover={{ y: -2 }}
      transition={{ duration: 0.15 }}
      className={`group p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border transition-all cursor-pointer shadow-xs hover:shadow-md ${
        isAssignedToMe
          ? 'border-blue-400/90 dark:border-blue-700/80 ring-2 ring-blue-500/20 shadow-blue-500/5'
          : 'border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
      }`}
      onClick={onClick}
    >
      {/* Title & Quick Actions Row */}
      <div className="flex items-start justify-between gap-2 mb-2">
        <h4 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 leading-snug group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
          {task.title}
        </h4>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              onClick={(e) => e.stopPropagation()}
              className="opacity-60 group-hover:opacity-100 w-7 h-7 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all flex-shrink-0"
              title="Move or manage task"
            >
              <MoreHorizontal size={15} />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 shadow-xl min-w-[180px] p-1 rounded-xl"
            onClick={(e) => e.stopPropagation()}
          >
            {task.status !== 'todo' && (
              <DropdownMenuItem
                disabled={!canMoveToTodo}
                onClick={() => {
                  if (!canMoveToTodo) return
                  onStatusChange(task._id, 'todo')
                }}
                className={`text-xs py-2 px-3 rounded-lg ${!canMoveToTodo ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                <div className="flex items-center justify-between w-full">
                  <span>Move to To Do</span>
                  {!canMoveToTodo && <Lock size={12} className="text-slate-400" />}
                </div>
              </DropdownMenuItem>
            )}
            {task.status !== 'in_progress' && (
              <DropdownMenuItem
                disabled={!canMoveToProgressOrDone}
                onClick={() => {
                  if (!canMoveToProgressOrDone) return
                  onStatusChange(task._id, 'in_progress')
                }}
                className={`text-xs py-2 px-3 rounded-lg ${!canMoveToProgressOrDone ? 'opacity-50 cursor-not-allowed' : ''}`}
                title={!canMoveToProgressOrDone ? (hasAssignee ? `Only @${task.assignedTo?.username} can move this` : 'Task must be assigned first') : ''}
              >
                <div className="flex items-center justify-between w-full gap-2">
                  <span>Move to In Progress</span>
                  {!canMoveToProgressOrDone && <Lock size={12} className="text-amber-500" />}
                </div>
              </DropdownMenuItem>
            )}
            {task.status !== 'done' && (
              <DropdownMenuItem
                disabled={!canMoveToProgressOrDone}
                onClick={() => {
                  if (!canMoveToProgressOrDone) return
                  onStatusChange(task._id, 'done')
                }}
                className={`text-xs py-2 px-3 rounded-lg ${!canMoveToProgressOrDone ? 'opacity-50 cursor-not-allowed' : ''}`}
                title={!canMoveToProgressOrDone ? (hasAssignee ? `Only @${task.assignedTo?.username} can move this` : 'Task must be assigned first') : ''}
              >
                <div className="flex items-center justify-between w-full gap-2">
                  <span>Move to Done</span>
                  {!canMoveToProgressOrDone && <Lock size={12} className="text-amber-500" />}
                </div>
              </DropdownMenuItem>
            )}
            {canDelete && (
              <DropdownMenuItem
                className="text-rose-600 focus:text-rose-600 focus:bg-rose-50 dark:focus:bg-rose-950/40 text-xs py-2 px-3 rounded-lg mt-1 border-t border-slate-100 dark:border-slate-700/60"
                onClick={onDelete}
              >
                Delete Task
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Description Preview */}
      {task.description && (
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 line-clamp-2 mb-3 leading-relaxed">
          {task.description}
        </p>
      )}

      {/* Subtasks Progress */}
      {subtaskCount > 0 && (
        <div className="space-y-1.5 mb-3 bg-slate-50 dark:bg-slate-800/50 p-2 rounded-xl border border-slate-200/60 dark:border-slate-700/40">
          <div className="flex items-center justify-between text-[11px] font-medium text-slate-600 dark:text-slate-400">
            <span className="flex items-center gap-1.5">
              <ListChecks size={13} className="text-blue-600 dark:text-blue-400" />
              <span>Subtasks</span>
            </span>
            <span className="font-semibold">{completedSubtasks}/{subtaskCount}</span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 transition-all duration-300"
              style={{ width: `${(completedSubtasks / subtaskCount) * 100}%` }}
            />
          </div>
        </div>
      )}

      {/* Metadata and Tracking */}
      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400 dark:text-slate-500 mb-3 pt-1">
        <span className="truncate">
          by <span className="font-semibold text-slate-600 dark:text-slate-400">@{task.createdBy?.username || 'user'}</span>
        </span>
        {task.lastMovedBy && (
          <span className="flex items-center gap-1 text-blue-600/90 dark:text-blue-400/90 font-medium truncate">
            <ArrowRightLeft size={11} />
            <span>@{task.lastMovedBy.username}</span>
          </span>
        )}
      </div>

      {/* Footer / Assignee Badge */}
      <div className="flex items-center justify-between pt-2.5 border-t border-slate-100 dark:border-slate-800/80">
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          {attachmentCount > 0 && (
            <span className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md text-[11px] font-medium">
              <Paperclip size={12} />
              {attachmentCount}
            </span>
          )}
        </div>

        {/* Assignee display */}
        {task.assignedTo ? (
          isAssignedToMe ? (
            <div
              className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 border border-blue-200/90 dark:border-blue-900/80 text-xs font-bold shadow-2xs"
              title={`Assigned to you (@${task.assignedTo.username})`}
            >
              <div className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
              <span>Assigned to you</span>
            </div>
          ) : (
            <div
              className="flex items-center gap-2 px-2.5 py-1 rounded-full bg-slate-100/90 dark:bg-slate-800/90 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700/80 text-xs font-medium max-w-[160px]"
              title={`Assigned to ${task.assignedTo.fullName || task.assignedTo.username} (@${task.assignedTo.username})`}
            >
              <div className="w-5 h-5 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white text-[10px] font-bold flex-shrink-0">
                {(task.assignedTo.username || 'U').charAt(0).toUpperCase()}
              </div>
              <span className="truncate">@{task.assignedTo.username}</span>
            </div>
          )
        ) : (
          <div
            className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400 dark:text-slate-500 bg-slate-50 dark:bg-slate-800/40 px-2.5 py-1 rounded-full border border-dashed border-slate-300 dark:border-slate-700"
            title="Unassigned task"
          >
            <UserX size={12} />
            <span>Unassigned</span>
          </div>
        )}
      </div>
    </motion.div>
  )
}
