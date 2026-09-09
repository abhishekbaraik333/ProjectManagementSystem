import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from '@/components/ui/select'
import {
  Loader2,
  Trash2,
  Plus,
  Check,
  X,
  CheckCircle2,
  Circle,
  Edit3,
  Save,
  User,
  ArrowRightLeft,
  Calendar,
  Lock,
  UserCheck,
  UserX,
  ShieldCheck,
  AlertCircle,
  Clock,
  ListChecks,
  Hash,
} from 'lucide-react'
import useTaskStore from '@/store/taskStore'
import useProjectStore from '@/store/projectStore'
import useAuthStore from '@/store/authStore'

export default function TaskDetailModal({
  task,
  projectId,
  canEditDetails = true,
  canDelete = true,
  open,
  onOpenChange,
  onTaskUpdated,
  onTaskDeleted,
}) {
  const fetchTaskById = useTaskStore((s) => s.fetchTaskById)
  const updateTask = useTaskStore((s) => s.updateTask)
  const deleteTask = useTaskStore((s) => s.deleteTask)
  const createSubTask = useTaskStore((s) => s.createSubTask)
  const updateSubTask = useTaskStore((s) => s.updateSubTask)
  const deleteSubTask = useTaskStore((s) => s.deleteSubTask)
  const currentTask = useTaskStore((s) => s.currentTask)
  const isLoading = useTaskStore((s) => s.isLoading)

  const members = useProjectStore((s) => s.members)
  const currentUser = useAuthStore((s) => s.user)
  const currentMember = members.find((m) => m.user?._id === currentUser?._id)
  const currentUserRole = currentMember?.role || 'member'
  const isMemberOnly = currentUserRole === 'member'
  const canAssign = currentUserRole === 'admin' || currentUserRole === 'project_admin'

  const displayTask = currentTask || task
  const assignedUserId = displayTask?.assignedTo?._id || displayTask?.assignedTo
  const isAssignedToMe = Boolean(assignedUserId && currentUser?._id && assignedUserId.toString() === currentUser._id.toString())
  const hasAssignee = Boolean(assignedUserId)

  // Resolve current assignee user object cleanly (never fallback to raw Mongo ID string)
  const currentAssigneeUser = displayTask?.assignedTo && typeof displayTask.assignedTo === 'object' && displayTask.assignedTo.username
    ? displayTask.assignedTo
    : members.find((m) => m.user?._id === assignedUserId)?.user

  // Filter members based on user role hierarchy:
  // Admin: can assign to anyone (admin, project_admin, member)
  // Project Admin: can ONLY assign to member
  const assignableMembers = members.filter((m) => {
    if (!m.user) return false
    if (currentUserRole === 'admin') return true
    if (currentUserRole === 'project_admin') return m.role === 'member'
    return false
  })

  const [isEditing, setIsEditing] = useState(false)
  const [editTitle, setEditTitle] = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [editStatus, setEditStatus] = useState('')
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('')
  const [showAddSubtask, setShowAddSubtask] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [modalError, setModalError] = useState('')

  useEffect(() => {
    if (task && projectId && open) {
      fetchTaskById(projectId, task._id)
      setModalError('')
      setIsEditing(false)
      setShowAddSubtask(false)
      setConfirmDelete(false)
    }
  }, [task, projectId, open, fetchTaskById])

  useEffect(() => {
    if (currentTask) {
      setEditTitle(currentTask.title || '')
      setEditDescription(currentTask.description || '')
      setEditStatus(currentTask.status || 'todo')
    }
  }, [currentTask])

  const handleSave = async () => {
    if (!canEditDetails) return
    const result = await updateTask(projectId, currentTask._id, {
      title: editTitle,
      description: editDescription,
      status: editStatus,
    })
    if (result.success) {
      setIsEditing(false)
      onTaskUpdated?.()
    } else {
      setModalError(result.error)
    }
  }

  const handleQuickStatusChange = async (newStatus) => {
    // Only assigned user can move to in_progress or done
    if ((newStatus === 'in_progress' || newStatus === 'done') && !isAssignedToMe) {
      setModalError(
        hasAssignee
          ? `Only the assigned user (@${currentAssigneeUser?.username || 'member'}) can move this task to ${newStatus === 'in_progress' ? 'In Progress' : 'Done'}.`
          : 'This task must be assigned to someone before moving to In Progress or Done.'
      )
      return
    }

    if (newStatus === 'todo' && isMemberOnly && !isAssignedToMe) {
      setModalError('Members can only move tasks assigned to them.')
      return
    }

    setEditStatus(newStatus)
    setModalError('')
    const result = await updateTask(projectId, displayTask._id, { status: newStatus })
    if (result.success) {
      onTaskUpdated?.()
    } else {
      setModalError(result.error)
    }
  }

  const handleAssigneeChange = async (targetUserId) => {
    if (!canAssign) return
    const assignedToVal = targetUserId === 'unassigned' ? null : targetUserId
    setModalError('')
    const result = await updateTask(projectId, displayTask._id, {
      assignedTo: assignedToVal,
    })
    if (result.success) {
      onTaskUpdated?.()
    } else {
      setModalError(result.error)
    }
  }

  const handleDelete = async () => {
    if (!canDelete) return
    const result = await deleteTask(projectId, currentTask._id)
    if (result.success) {
      onTaskDeleted?.()
    } else {
      setModalError(result.error)
    }
  }

  const handleAddSubtask = async () => {
    if (!canEditDetails || !newSubtaskTitle.trim()) return
    const result = await createSubTask(projectId, currentTask._id, { title: newSubtaskTitle.trim() })
    if (result.success) {
      setNewSubtaskTitle('')
      setShowAddSubtask(false)
      onTaskUpdated?.()
    } else {
      setModalError(result.error)
    }
  }

  const handleToggleSubtask = async (subtask) => {
    // Members, project admins, and admins can toggle subtask completion
    setModalError('')
    const result = await updateSubTask(projectId, currentTask._id, subtask._id, {
      isCompleted: !subtask.isCompleted,
    })
    if (result.success) {
      onTaskUpdated?.()
    } else {
      setModalError(result.error)
    }
  }

  const handleDeleteSubtask = async (subtaskId) => {
    if (!canEditDetails) return
    const result = await deleteSubTask(projectId, currentTask._id, subtaskId)
    if (result.success) {
      onTaskUpdated?.()
    } else {
      setModalError(result.error)
    }
  }

  if (!displayTask) return null

  const subtasks = currentTask?.subtasks || []
  const completedCount = subtasks.filter((s) => s.isCompleted).length
  const progress = subtasks.length > 0 ? (completedCount / subtasks.length) * 100 : 0

  const statusConfig = {
    todo: {
      label: 'To Do',
      icon: Clock,
      classes: 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-700',
    },
    in_progress: {
      label: 'In Progress',
      icon: Loader2,
      classes: 'bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-900',
    },
    done: {
      label: 'Done',
      icon: CheckCircle2,
      classes: 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900',
    },
  }

  const currentStatusInfo = statusConfig[editStatus || displayTask.status] || statusConfig.todo
  const StatusIcon = currentStatusInfo.icon

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="w-[95vw] md:w-[90vw] lg:w-[76vw] xl:w-[72vw] max-w-6xl max-h-[90vh] h-[86vh] p-0 overflow-hidden bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl shadow-2xl flex flex-col sm:max-w-none gap-0 text-left outline-none"
      >
        {/* Top Header Bar */}
        <div className="h-15 sm:h-16 px-6 sm:px-8 border-b border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between flex-shrink-0 bg-slate-50/70 dark:bg-slate-950/60 backdrop-blur-md">
          {/* Left: Task ID, Status & Assignment Indicator */}
          <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono font-bold bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              <Hash size={12} className="text-slate-400 dark:text-slate-500" />
              TASK-{displayTask._id.slice(-4).toUpperCase()}
            </span>

            <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border capitalize shadow-2xs ${currentStatusInfo.classes}`}>
              <StatusIcon size={13} className="flex-shrink-0" />
              <span>{currentStatusInfo.label}</span>
            </div>

            {isAssignedToMe && (
              <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100/90 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-900/60">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Assigned to you
              </span>
            )}
          </div>

          {/* Right: Actions & Close */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {canEditDetails && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsEditing(!isEditing)}
                className="h-8.5 px-3 text-xs font-semibold rounded-xl text-slate-600 dark:text-slate-300 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/50 gap-1.5 transition-colors"
                title="Edit title and description"
              >
                <Edit3 size={13} />
                <span>{isEditing ? 'Cancel Edit' : 'Edit Details'}</span>
              </Button>
            )}

            {canDelete && (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setConfirmDelete(!confirmDelete)}
                className="w-8.5 h-8.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl transition-colors"
                title="Delete task"
              >
                <Trash2 size={15} />
              </Button>
            )}

            <div className="h-4 w-px bg-slate-200 dark:bg-slate-800 mx-1 hidden sm:block" />

            <Button
              variant="ghost"
              size="icon"
              onClick={() => onOpenChange(false)}
              className="w-8.5 h-8.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
              title="Close modal"
            >
              <X size={17} />
            </Button>
          </div>
        </div>

        {/* Modal Main Body (2-Column Responsive Layout) */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          {/* Left Column: Task Info, Description & Subtasks (65-70% width) */}
          <div className="flex-1 min-w-0 overflow-y-auto p-6 sm:p-8 space-y-6">
            {/* Confirm Delete Warning Alert */}
            {confirmDelete && (
              <div className="p-4 rounded-2xl bg-rose-50/90 dark:bg-rose-950/50 border border-rose-200/80 dark:border-rose-900/80 space-y-2.5">
                <div className="flex items-center gap-2 text-rose-800 dark:text-rose-200 font-bold text-sm">
                  <AlertCircle size={16} />
                  <span>Delete this task permanently?</span>
                </div>
                <p className="text-xs text-rose-700 dark:text-rose-300">
                  This action cannot be undone. All subtasks and progress will be lost.
                </p>
                <div className="flex items-center gap-2 pt-1">
                  <Button
                    size="sm"
                    onClick={handleDelete}
                    className="bg-rose-600 hover:bg-rose-700 text-white rounded-xl h-8 px-4 text-xs font-semibold"
                  >
                    Confirm Delete
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setConfirmDelete(false)}
                    className="rounded-xl h-8 px-3.5 text-xs font-medium"
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}

            {/* Error Banner */}
            {modalError && (
              <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-xs font-semibold text-rose-700 dark:text-rose-300 flex items-center gap-2.5">
                <AlertCircle size={15} className="flex-shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            {/* Role & Assignee Permissions Banner */}
            {!isAssignedToMe ? (
              <div className="flex items-center gap-3 text-xs text-amber-800 dark:text-amber-300 bg-amber-50/90 dark:bg-amber-950/40 px-4 py-3 rounded-2xl border border-amber-200/80 dark:border-amber-900/60 leading-normal">
                <Lock size={15} className="flex-shrink-0 text-amber-600 dark:text-amber-400" />
                <span>
                  {hasAssignee
                    ? `Only the assigned member (@${currentAssigneeUser?.username || 'member'}) can move this task to In Progress and Done.`
                    : 'This task is unassigned. Assign it to someone before it can be moved to In Progress or Done.'}
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-3 text-xs text-emerald-800 dark:text-emerald-300 bg-emerald-50/90 dark:bg-emerald-950/40 px-4 py-3 rounded-2xl border border-emerald-200/80 dark:border-emerald-900/60 font-medium leading-normal">
                <UserCheck size={15} className="flex-shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>You are assigned to this task — you have full permissions to move it to In Progress and Done.</span>
              </div>
            )}

            {/* Task Title Area */}
            {isEditing ? (
              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Task Title
                </Label>
                <Input
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="text-lg sm:text-xl font-bold rounded-2xl h-12 bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 px-4"
                />
              </div>
            ) : (
              <DialogTitle className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight">
                {displayTask.title}
              </DialogTitle>
            )}

            {/* Description Section */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Description
                </Label>
                {!isEditing && canEditDetails && (
                  <button
                    onClick={() => setIsEditing(true)}
                    className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    {displayTask.description ? 'Edit' : '+ Add description'}
                  </button>
                )}
              </div>

              {isEditing ? (
                <div className="space-y-3">
                  <Textarea
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    placeholder="Add details, notes, or instructions for this task..."
                    rows={5}
                    className="bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white resize-none rounded-2xl text-sm leading-relaxed p-4"
                  />
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      onClick={handleSave}
                      disabled={isLoading}
                      className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold h-9 px-4 text-xs gap-1.5 shadow-xs"
                    >
                      {isLoading ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
                      Save Changes
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setIsEditing(false)}
                      className="rounded-xl h-9 px-4 text-xs font-medium"
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : displayTask.description ? (
                <div className="p-5 rounded-2xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800/80 text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                  {displayTask.description}
                </div>
              ) : (
                <div
                  onClick={() => canEditDetails && setIsEditing(true)}
                  className={`p-6 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 text-center ${
                    canEditDetails ? 'cursor-pointer hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-50/50 dark:hover:bg-slate-800/20' : ''
                  } transition-colors`}
                >
                  <p className="text-xs sm:text-sm text-slate-400 dark:text-slate-500 italic">
                    No description provided for this task.
                  </p>
                  {canEditDetails && (
                    <p className="text-xs text-blue-600 dark:text-blue-400 font-semibold mt-1">
                      Click here to add one.
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Subtasks Section */}
            <div className="space-y-4 pt-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                    <ListChecks size={15} />
                    <span>Subtasks</span>
                  </Label>
                  <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    {completedCount}/{subtasks.length}
                  </span>
                </div>
                {canEditDetails && !showAddSubtask && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowAddSubtask(true)}
                    className="h-8 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 gap-1.5 rounded-xl"
                  >
                    <Plus size={14} />
                    Add Subtask
                  </Button>
                )}
              </div>

              {/* Subtask Progress Bar */}
              {subtasks.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-[11px] font-semibold text-slate-400">
                    <span>Progress</span>
                    <span>{Math.round(progress)}% completed</span>
                  </div>
                  <div className="w-full bg-slate-100 dark:bg-slate-800/80 rounded-full h-2 overflow-hidden">
                    <motion.div
                      className="bg-gradient-to-r from-blue-600 to-indigo-600 h-full rounded-full"
                      initial={{ width: 0 }}
                      animate={{ width: `${progress}%` }}
                      transition={{ duration: 0.3 }}
                    />
                  </div>
                </div>
              )}

              {/* Add Subtask Inline Form */}
              {showAddSubtask && (
                <div className="flex items-center gap-2 p-2.5 bg-slate-50 dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700">
                  <Input
                    value={newSubtaskTitle}
                    onChange={(e) => setNewSubtaskTitle(e.target.value)}
                    placeholder="What needs to be done?"
                    autoFocus
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleAddSubtask()
                      if (e.key === 'Escape') setShowAddSubtask(false)
                    }}
                    className="h-9 text-sm bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 rounded-xl px-3"
                  />
                  <Button
                    size="sm"
                    onClick={handleAddSubtask}
                    className="h-9 text-xs bg-blue-600 hover:bg-blue-700 text-white rounded-xl px-4 font-semibold shadow-xs"
                  >
                    Add
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setShowAddSubtask(false)}
                    className="h-9 text-xs rounded-xl text-slate-500"
                  >
                    Cancel
                  </Button>
                </div>
              )}

              {/* Subtask Items List */}
              <div className="space-y-2">
                <AnimatePresence>
                  {subtasks.map((subtask) => (
                    <motion.div
                      key={subtask._id}
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      className="group flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 hover:bg-slate-100/90 dark:hover:bg-slate-800/80 border border-slate-200/80 dark:border-slate-800/80 transition-all shadow-2xs"
                    >
                      <button
                        onClick={() => handleToggleSubtask(subtask)}
                        className="flex items-center gap-3 text-left flex-1 cursor-pointer group/item"
                      >
                        {subtask.isCompleted ? (
                          <CheckCircle2
                            size={19}
                            className="text-emerald-600 dark:text-emerald-400 flex-shrink-0"
                          />
                        ) : (
                          <Circle
                            size={19}
                            className="text-slate-400 dark:text-slate-500 group-hover:text-blue-600 transition-colors flex-shrink-0"
                          />
                        )}
                        <span
                          className={`text-sm font-medium leading-normal ${
                            subtask.isCompleted
                              ? 'line-through text-slate-400 dark:text-slate-500'
                              : 'text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          {subtask.title}
                        </span>
                      </button>

                      {canEditDetails && (
                        <button
                          onClick={() => handleDeleteSubtask(subtask._id)}
                          className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 p-1.5 transition-all rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40"
                          title="Delete subtask"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </motion.div>
                  ))}
                </AnimatePresence>
                {subtasks.length === 0 && !showAddSubtask && (
                  <p className="text-xs text-slate-400 dark:text-slate-500 italic py-2">
                    No subtasks added yet.
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Properties & Metadata Sidebar (30-35% width) */}
          <div className="w-full lg:w-80 xl:w-96 border-t lg:border-t-0 lg:border-l border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-6 sm:p-7 overflow-y-auto space-y-6 flex-shrink-0">
            {/* Status Selector */}
            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center justify-between">
                <span>Status</span>
                {!isAssignedToMe && (
                  <span className="flex items-center gap-1 text-[11px] text-amber-600 dark:text-amber-400 font-medium normal-case">
                    <Lock size={11} />
                    Assignee only
                  </span>
                )}
              </Label>
              <Select value={editStatus || displayTask.status} onValueChange={handleQuickStatusChange}>
                <SelectTrigger className="w-full h-12 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 rounded-2xl px-3.5 shadow-2xs">
                  <div className="flex items-center gap-2.5">
                    <div className={`w-2.5 h-2.5 rounded-full ${
                      (editStatus || displayTask.status) === 'done'
                        ? 'bg-emerald-500'
                        : (editStatus || displayTask.status) === 'in_progress'
                        ? 'bg-blue-500'
                        : 'bg-slate-400'
                    }`} />
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      {currentStatusInfo.label}
                    </span>
                  </div>
                </SelectTrigger>
                <SelectContent className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-2xl rounded-2xl p-1.5">
                  <SelectItem value="todo" disabled={isMemberOnly && !isAssignedToMe} className="py-2.5 rounded-xl">
                    <div className="flex items-center gap-2.5">
                      <Clock size={14} className="text-slate-500" />
                      <span className="text-xs font-semibold">To Do</span>
                    </div>
                  </SelectItem>
                  <SelectItem value="in_progress" disabled={!isAssignedToMe} className="py-2.5 rounded-xl">
                    <div className="flex items-center justify-between gap-4 w-full">
                      <div className="flex items-center gap-2.5">
                        <Loader2 size={14} className="text-blue-500" />
                        <span className="text-xs font-semibold">In Progress</span>
                      </div>
                      {!isAssignedToMe && <Lock size={12} className="text-amber-500" />}
                    </div>
                  </SelectItem>
                  <SelectItem value="done" disabled={!isAssignedToMe} className="py-2.5 rounded-xl">
                    <div className="flex items-center justify-between gap-4 w-full">
                      <div className="flex items-center gap-2.5">
                        <CheckCircle2 size={14} className="text-emerald-500" />
                        <span className="text-xs font-semibold">Done</span>
                      </div>
                      {!isAssignedToMe && <Lock size={12} className="text-amber-500" />}
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Assignee Selector */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <User size={13} />
                  <span>Assignee</span>
                </Label>
                {!canAssign && (
                  <span className="flex items-center gap-1 text-[11px] text-slate-400 font-medium">
                    <Lock size={11} />
                    Admin only
                  </span>
                )}
              </div>

              {canAssign ? (
                <Select
                  value={assignedUserId ? assignedUserId.toString() : 'unassigned'}
                  onValueChange={handleAssigneeChange}
                >
                  <SelectTrigger className="w-full bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 rounded-2xl h-15 px-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors text-left shadow-2xs">
                    {currentAssigneeUser ? (
                      <div className="flex items-center justify-between w-full pr-2">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center text-white text-xs font-bold shadow-xs flex-shrink-0">
                            {(currentAssigneeUser.username || currentAssigneeUser.fullName || 'U').charAt(0).toUpperCase()}
                          </div>
                          <div className="text-left leading-tight truncate">
                            <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                              {currentAssigneeUser.fullName || currentAssigneeUser.username}
                              {isAssignedToMe && (
                                <span className="ml-1.5 text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 px-1.5 py-0.5 rounded-full">
                                  You
                                </span>
                              )}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                              @{currentAssigneeUser.username}
                            </p>
                          </div>
                        </div>
                        <span className="text-[10px] font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 rounded-lg border border-blue-200/80 dark:border-blue-900/60 flex-shrink-0">
                          Change
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2.5 text-slate-500 dark:text-slate-400 text-sm">
                        <div className="w-8 h-8 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center flex-shrink-0">
                          <UserX size={14} />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Unassigned</p>
                          <p className="text-[11px] text-slate-400">Click to assign</p>
                        </div>
                      </div>
                    )}
                  </SelectTrigger>
                  <SelectContent className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 max-h-64 shadow-2xl rounded-2xl p-1.5">
                    <SelectItem value="unassigned" className="py-2.5 rounded-xl">
                      <div className="flex items-center gap-2.5 text-slate-500 dark:text-slate-400">
                        <div className="w-6 h-6 rounded-lg border border-dashed border-slate-300 dark:border-slate-600 flex items-center justify-center">
                          <UserX size={12} />
                        </div>
                        <span className="text-xs font-medium">Unassigned</span>
                      </div>
                    </SelectItem>
                    {assignableMembers.map((m) => {
                      const u = m.user
                      if (!u) return null
                      return (
                        <SelectItem key={u._id} value={u._id} className="py-2 rounded-xl">
                          <div className="flex items-center justify-between gap-3 w-full min-w-[220px]">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center text-white text-[11px] font-bold shadow-xs flex-shrink-0">
                                {(u.username || u.fullName || 'U').charAt(0).toUpperCase()}
                              </div>
                              <div className="text-left leading-tight truncate">
                                <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                                  {u.fullName || u.username}
                                </p>
                                <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                                  @{u.username}
                                </p>
                              </div>
                            </div>
                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full uppercase tracking-wider flex-shrink-0 ${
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
              ) : (
                <div className="flex items-center justify-between p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
                  {currentAssigneeUser ? (
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center text-white text-xs font-bold shadow-xs flex-shrink-0">
                        {(currentAssigneeUser.username || currentAssigneeUser.fullName || 'U').charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {currentAssigneeUser.fullName || currentAssigneeUser.username}
                          {isAssignedToMe && (
                            <span className="ml-1.5 text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 px-1.5 py-0.5 rounded-full">
                              You
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">@{currentAssigneeUser.username}</p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 text-xs text-slate-400 italic">
                      <UserX size={15} />
                      <span>Unassigned</span>
                    </div>
                  )}
                </div>
              )}
              <p className="text-[11px] text-slate-400 dark:text-slate-500 px-1 leading-relaxed">
                {currentUserRole === 'admin'
                  ? 'Admins can assign tasks to anyone on the project.'
                  : currentUserRole === 'project_admin'
                  ? 'Project Admins can assign tasks to Members only.'
                  : 'Task assignment is managed by project administrators.'}
              </p>
            </div>

            {/* Properties & Metadata List */}
            <div className="space-y-3 pt-2">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                Task Details
              </span>
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800/80 overflow-hidden shadow-2xs">
                {displayTask.assignedBy && (
                  <div className="flex items-center justify-between p-3 text-xs">
                    <span className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                      <ShieldCheck size={14} className="text-slate-400 dark:text-slate-500" />
                      <span>Assigned By</span>
                    </span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[150px]">
                      @{displayTask.assignedBy.username || displayTask.assignedBy.fullName}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between p-3 text-xs">
                  <span className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                    <User size={14} className="text-slate-400 dark:text-slate-500" />
                    <span>Created By</span>
                  </span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[150px]">
                    @{displayTask.createdBy?.username || 'user'}
                  </span>
                </div>
                <div className="flex items-center justify-between p-3 text-xs">
                  <span className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                    <ArrowRightLeft size={14} className="text-blue-500" />
                    <span>Last Moved</span>
                  </span>
                  <span className="font-semibold text-blue-600 dark:text-blue-400 truncate max-w-[150px]">
                    {displayTask.lastMovedBy ? `@${displayTask.lastMovedBy.username}` : 'Not moved yet'}
                  </span>
                </div>
                <div className="flex items-center justify-between p-3 text-xs">
                  <span className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                    <Calendar size={14} className="text-slate-400 dark:text-slate-500" />
                    <span>Created On</span>
                  </span>
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {displayTask.createdAt ? new Date(displayTask.createdAt).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric'
                    }) : 'Recently'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
