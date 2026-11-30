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
      dot: 'bg-slate-400',
      classes: 'bg-slate-500/10 text-slate-300 border-slate-500/20',
    },
    in_progress: {
      label: 'In Progress',
      icon: Loader2,
      dot: 'bg-blue-500',
      classes: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
    },
    done: {
      label: 'Done',
      icon: CheckCircle2,
      dot: 'bg-emerald-500',
      classes: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    },
  }

  const currentStatusInfo = statusConfig[editStatus || displayTask.status] || statusConfig.todo
  const StatusIcon = currentStatusInfo.icon

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="w-[95vw] md:w-[90vw] lg:w-[76vw] xl:w-[72vw] max-w-6xl max-h-[90vh] h-[86vh] p-0 overflow-hidden bg-[#0B1120] border border-white/[0.06] rounded-xl shadow-2xl flex flex-col sm:max-w-none gap-0 text-left outline-none"
      >
        {/* ── Top Header Bar ── */}
        <div className="h-15 sm:h-16 px-6 sm:px-8 border-b border-white/[0.06] flex items-center justify-between flex-shrink-0 bg-[#0D1424]">
          {/* Left: Task ID, Status & Assignment Indicator */}
          <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono font-bold bg-slate-800 text-slate-400">
              <Hash size={12} className="text-slate-500" />
              TSK-{displayTask._id.slice(-4).toUpperCase()}
            </span>

            <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold border ${currentStatusInfo.classes}`}>
              <div className={`w-2 h-2 rounded-full ${currentStatusInfo.dot}`} />
              <span>{currentStatusInfo.label}</span>
            </div>

            {isAssignedToMe && (
              <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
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
                className="h-8.5 px-3 text-xs font-semibold rounded-md text-slate-400 hover:text-blue-400 hover:bg-blue-500/10 gap-1.5 transition-colors"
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
                className="w-8.5 h-8.5 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-md transition-colors"
                title="Delete task"
              >
                <Trash2 size={15} />
              </Button>
            )}

            <div className="h-4 w-px bg-white/[0.06] mx-1 hidden sm:block" />

            <Button
              variant="ghost"
              size="icon"
              onClick={() => onOpenChange(false)}
              className="w-8.5 h-8.5 text-slate-500 hover:text-slate-300 hover:bg-slate-800 rounded-md transition-colors"
              title="Close modal"
            >
              <X size={17} />
            </Button>
          </div>
        </div>

        {/* ── Modal Main Body (2-Column Layout) ── */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          {/* Left Column: Task Info, Description & Subtasks */}
          <div className="flex-1 min-w-0 overflow-y-auto p-6 sm:p-8 space-y-6">
            {/* Confirm Delete */}
            {confirmDelete && (
              <div className="p-5 rounded-lg bg-rose-500/8 border border-rose-500/20 space-y-2.5">
                <div className="flex items-center gap-2 text-rose-400 font-bold text-sm">
                  <AlertCircle size={16} />
                  <span>Delete this task permanently?</span>
                </div>
                <p className="text-xs text-rose-400/70">
                  This action cannot be undone. All subtasks and progress will be lost.
                </p>
                <div className="flex items-center gap-2 pt-1">
                  <Button
                    size="sm"
                    onClick={handleDelete}
                    className="bg-rose-600 hover:bg-rose-700 text-white rounded-md h-8 px-4 text-xs font-semibold"
                  >
                    Confirm Delete
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setConfirmDelete(false)}
                    className="rounded-md h-8 px-3.5 text-xs font-medium border-white/[0.08] text-slate-400 hover:text-white hover:bg-slate-800"
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}

            {/* Error Banner */}
            {modalError && (
              <div className="p-4 rounded-lg bg-rose-500/8 border border-rose-500/15 text-xs font-semibold text-rose-400 flex items-center gap-2.5">
                <AlertCircle size={15} className="flex-shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            {/* Permission Banner */}
            {!isAssignedToMe ? (
              <div className="flex items-center gap-3 text-xs text-amber-400/80 bg-amber-500/5 px-4 py-3.5 rounded-lg border border-amber-500/15 leading-normal">
                <Lock size={15} className="flex-shrink-0 text-amber-400" />
                <span>
                  {hasAssignee
                    ? `Only the assigned member (@${currentAssigneeUser?.username || 'member'}) can move this task to In Progress and Done.`
                    : 'This task is unassigned. Assign it to someone before it can be moved.'}
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-3 text-xs text-emerald-400/80 bg-emerald-500/5 px-4 py-3.5 rounded-lg border border-emerald-500/15 font-medium leading-normal">
                <UserCheck size={15} className="flex-shrink-0 text-emerald-400" />
                <span>You are assigned to this task — you can move it to In Progress and Done.</span>
              </div>
            )}

            {/* Task Title */}
            {isEditing ? (
              <div className="space-y-2">
                <Label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Task Title
                </Label>
                <Input
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="text-lg sm:text-xl font-bold rounded-md h-12 bg-slate-800/60 border-white/[0.08] text-white px-4 focus:border-blue-500/50"
                />
              </div>
            ) : (
              <DialogTitle className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white leading-tight">
                {displayTask.title}
              </DialogTitle>
            )}

            {/* Description */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Description
                </Label>
                {!isEditing && canEditDetails && (
                  <button
                    onClick={() => setIsEditing(true)}
                    className="text-xs font-semibold text-blue-400 hover:text-blue-300 transition-colors"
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
                    placeholder="Add details, notes, or instructions..."
                    rows={5}
                    className="bg-slate-800/60 border-white/[0.08] text-white resize-none rounded-md text-sm leading-relaxed p-4 placeholder:text-slate-600 focus:border-blue-500/50"
                  />
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      onClick={handleSave}
                      disabled={isLoading}
                      className="bg-blue-600 hover:bg-blue-700 text-white rounded-md font-semibold h-9 px-4 text-xs gap-1.5"
                    >
                      {isLoading ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
                      Save Changes
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setIsEditing(false)}
                      className="rounded-md h-9 px-4 text-xs font-medium border-white/[0.08] text-slate-400 hover:text-white hover:bg-slate-800"
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : displayTask.description ? (
                <div className="p-5 rounded-lg bg-slate-800/30 border border-white/[0.05] text-sm sm:text-base text-slate-300 leading-relaxed whitespace-pre-line">
                  {displayTask.description}
                </div>
              ) : (
                <div
                  onClick={() => canEditDetails && setIsEditing(true)}
                  className={`p-6 rounded-lg border border-dashed border-slate-800 text-center ${
                    canEditDetails ? 'cursor-pointer hover:border-slate-700 hover:bg-slate-800/20' : ''
                  } transition-colors`}
                >
                  <p className="text-xs sm:text-sm text-slate-600 italic">
                    No description provided.
                  </p>
                  {canEditDetails && (
                    <p className="text-xs text-blue-400 font-semibold mt-1">
                      Click here to add one.
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Subtasks */}
            <div className="space-y-4 pt-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                    <ListChecks size={14} />
                    <span>Subtasks</span>
                  </Label>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-800 text-slate-400">
                    {completedCount}/{subtasks.length}
                  </span>
                </div>
                {canEditDetails && !showAddSubtask && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowAddSubtask(true)}
                    className="h-8 px-3 text-xs font-semibold text-blue-400 hover:bg-blue-500/10 gap-1.5 rounded-md"
                  >
                    <Plus size={14} />
                    Add Subtask
                  </Button>
                )}
              </div>

              {/* Progress Bar */}
              {subtasks.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-[11px] font-semibold text-slate-500">
                    <span>Progress</span>
                    <span>{Math.round(progress)}% completed</span>
                  </div>
                  <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
                    <motion.div
                      className="bg-gradient-to-r from-blue-500 to-cyan-500 h-full rounded-full"
                      initial={{ width: 0 }}
                      animate={{ width: `${progress}%` }}
                      transition={{ duration: 0.3 }}
                    />
                  </div>
                </div>
              )}

              {/* Add Subtask Form */}
              {showAddSubtask && (
                <div className="flex items-center gap-2 p-3 bg-slate-800/50 rounded-lg border border-white/[0.06]">
                  <Input
                    value={newSubtaskTitle}
                    onChange={(e) => setNewSubtaskTitle(e.target.value)}
                    placeholder="What needs to be done?"
                    autoFocus
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleAddSubtask()
                      if (e.key === 'Escape') setShowAddSubtask(false)
                    }}
                    className="h-9 text-sm bg-slate-900 border-white/[0.06] rounded-md px-3.5 text-white placeholder:text-slate-600"
                  />
                  <Button
                    size="sm"
                    onClick={handleAddSubtask}
                    className="h-9 text-xs bg-blue-600 hover:bg-blue-700 text-white rounded-md px-4 font-semibold"
                  >
                    Add
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setShowAddSubtask(false)}
                    className="h-9 text-xs rounded-md px-3.5 text-slate-500 hover:text-slate-300"
                  >
                    Cancel
                  </Button>
                </div>
              )}

              {/* Subtask Items */}
              <div className="space-y-2">
                <AnimatePresence>
                  {subtasks.map((subtask) => (
                    <motion.div
                      key={subtask._id}
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      className="group flex items-center justify-between gap-3 px-4 py-3.5 rounded-lg bg-slate-800/30 hover:bg-slate-800/50 border border-white/[0.04] hover:border-white/[0.08] transition-all"
                    >
                      <button
                        onClick={() => handleToggleSubtask(subtask)}
                        className="flex items-center gap-3 text-left flex-1 cursor-pointer"
                      >
                        {subtask.isCompleted ? (
                          <CheckCircle2
                            size={18}
                            className="text-emerald-400 flex-shrink-0"
                          />
                        ) : (
                          <Circle
                            size={18}
                            className="text-slate-600 group-hover:text-blue-400 transition-colors flex-shrink-0"
                          />
                        )}
                        <span
                          className={`text-sm font-medium leading-normal ${
                            subtask.isCompleted
                              ? 'line-through text-slate-600'
                              : 'text-slate-200'
                          }`}
                        >
                          {subtask.title}
                        </span>
                      </button>

                      {canEditDetails && (
                        <button
                          onClick={() => handleDeleteSubtask(subtask._id)}
                          className="opacity-0 group-hover:opacity-100 text-slate-600 hover:text-rose-400 p-1.5 transition-all rounded-lg hover:bg-rose-500/10"
                          title="Delete subtask"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </motion.div>
                  ))}
                </AnimatePresence>
                {subtasks.length === 0 && !showAddSubtask && (
                  <p className="text-xs text-slate-600 italic py-2">
                    No subtasks added yet.
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Properties & Metadata Sidebar */}
          <div className="w-full lg:w-80 xl:w-96 border-t lg:border-t-0 lg:border-l border-white/[0.06] bg-[#0D1424] p-6 sm:p-7 overflow-y-auto space-y-6 flex-shrink-0">
            {/* Status Selector */}
            <div className="space-y-2">
              <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center justify-between">
                <span>Status</span>
                {!isAssignedToMe && (
                  <span className="flex items-center gap-1 text-[10px] text-amber-400 font-medium normal-case">
                    <Lock size={10} />
                    Assignee only
                  </span>
                )}
              </Label>
              <Select value={editStatus || displayTask.status} onValueChange={handleQuickStatusChange}>
                <SelectTrigger className="w-full h-12 bg-slate-800/40 border-white/[0.06] rounded-lg px-3.5 text-white">
                  <div className="flex items-center gap-2.5">
                    <div className={`w-2.5 h-2.5 rounded-full ${currentStatusInfo.dot}`} />
                    <span className="text-sm font-semibold text-slate-200">
                      {currentStatusInfo.label}
                    </span>
                  </div>
                </SelectTrigger>
                <SelectContent className="bg-[#131B2E] border-white/[0.08] shadow-2xl rounded-lg p-1.5">
                  <SelectItem value="todo" disabled={isMemberOnly && !isAssignedToMe} className="py-2.5 rounded-md">
                    <div className="flex items-center gap-2.5">
                      <Clock size={14} className="text-slate-400" />
                      <span className="text-xs font-semibold text-slate-300">To Do</span>
                    </div>
                  </SelectItem>
                  <SelectItem value="in_progress" disabled={!isAssignedToMe} className="py-2.5 rounded-md">
                    <div className="flex items-center justify-between gap-4 w-full">
                      <div className="flex items-center gap-2.5">
                        <Loader2 size={14} className="text-blue-400" />
                        <span className="text-xs font-semibold text-slate-300">In Progress</span>
                      </div>
                      {!isAssignedToMe && <Lock size={11} className="text-amber-500/50" />}
                    </div>
                  </SelectItem>
                  <SelectItem value="done" disabled={!isAssignedToMe} className="py-2.5 rounded-md">
                    <div className="flex items-center justify-between gap-4 w-full">
                      <div className="flex items-center gap-2.5">
                        <CheckCircle2 size={14} className="text-emerald-400" />
                        <span className="text-xs font-semibold text-slate-300">Done</span>
                      </div>
                      {!isAssignedToMe && <Lock size={11} className="text-amber-500/50" />}
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Assignee Selector */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                  <User size={12} />
                  <span>Assignee</span>
                </Label>
                {!canAssign && (
                  <span className="flex items-center gap-1 text-[10px] text-slate-600 font-medium">
                    <Lock size={10} />
                    Admin only
                  </span>
                )}
              </div>

              {canAssign ? (
                <Select
                  value={assignedUserId ? assignedUserId.toString() : 'unassigned'}
                  onValueChange={handleAssigneeChange}
                >
                  <SelectTrigger className="w-full bg-slate-800/40 border-white/[0.06] rounded-lg h-15 px-3.5 hover:bg-slate-800/60 transition-colors text-left">
                    {currentAssigneeUser ? (
                      <div className="flex items-center justify-between w-full pr-2">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-8 h-8 rounded-md bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                            {(currentAssigneeUser.username || currentAssigneeUser.fullName || 'U').charAt(0).toUpperCase()}
                          </div>
                          <div className="text-left leading-tight truncate">
                            <p className="text-sm font-semibold text-white truncate">
                              {currentAssigneeUser.fullName || currentAssigneeUser.username}
                              {isAssignedToMe && (
                                <span className="ml-1.5 text-[10px] font-bold bg-emerald-500/15 text-emerald-400 px-1.5 py-0.5 rounded-full">
                                  You
                                </span>
                              )}
                            </p>
                            <p className="text-xs text-slate-500 truncate">
                              @{currentAssigneeUser.username}
                            </p>
                          </div>
                        </div>
                        <span className="text-[10px] font-semibold text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded-md border border-blue-500/20 flex-shrink-0">
                          Change
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2.5 text-slate-500 text-sm">
                        <div className="w-8 h-8 rounded-md border-2 border-dashed border-slate-700 flex items-center justify-center flex-shrink-0">
                          <UserX size={14} />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-slate-400">Unassigned</p>
                          <p className="text-[11px] text-slate-600">Click to assign</p>
                        </div>
                      </div>
                    )}
                  </SelectTrigger>
                  <SelectContent className="bg-[#131B2E] border-white/[0.08] max-h-64 shadow-2xl rounded-lg p-1.5">
                    <SelectItem value="unassigned" className="py-2.5 rounded-md">
                      <div className="flex items-center gap-2.5 text-slate-500">
                        <div className="w-6 h-6 rounded-md border border-dashed border-slate-700 flex items-center justify-center">
                          <UserX size={12} />
                        </div>
                        <span className="text-xs font-medium text-slate-400">Unassigned</span>
                      </div>
                    </SelectItem>
                    {assignableMembers.map((m) => {
                      const u = m.user
                      if (!u) return null
                      return (
                        <SelectItem key={u._id} value={u._id} className="py-2 rounded-md">
                          <div className="flex items-center justify-between gap-3 w-full min-w-[220px]">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white text-[11px] font-bold flex-shrink-0">
                                {(u.username || u.fullName || 'U').charAt(0).toUpperCase()}
                              </div>
                              <div className="text-left leading-tight truncate">
                                <p className="text-xs font-semibold text-white truncate">
                                  {u.fullName || u.username}
                                </p>
                                <p className="text-[10px] text-slate-500 truncate">
                                  @{u.username}
                                </p>
                              </div>
                            </div>
                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full uppercase tracking-wider flex-shrink-0 ${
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
              ) : (
                <div className="flex items-center justify-between p-3.5 rounded-lg bg-slate-800/30 border border-white/[0.05]">
                  {currentAssigneeUser ? (
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-md bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                        {(currentAssigneeUser.username || currentAssigneeUser.fullName || 'U').charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate">
                          {currentAssigneeUser.fullName || currentAssigneeUser.username}
                          {isAssignedToMe && (
                            <span className="ml-1.5 text-[10px] font-bold bg-emerald-500/15 text-emerald-400 px-1.5 py-0.5 rounded-full">
                              You
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-slate-500 truncate">@{currentAssigneeUser.username}</p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 text-xs text-slate-600 italic">
                      <UserX size={15} />
                      <span>Unassigned</span>
                    </div>
                  )}
                </div>
              )}
              <p className="text-[11px] text-slate-600 px-1 leading-relaxed">
                {currentUserRole === 'admin'
                  ? 'Admins can assign tasks to anyone on the project.'
                  : currentUserRole === 'project_admin'
                  ? 'Project Admins can assign tasks to Members only.'
                  : 'Task assignment is managed by project administrators.'}
              </p>
            </div>

            {/* Properties & Metadata */}
            <div className="space-y-3 pt-2">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                Task Details
              </span>
              <div className="rounded-lg bg-slate-800/30 border border-white/[0.05] divide-y divide-white/[0.04] overflow-hidden">
                {displayTask.assignedBy && (
                  <div className="flex items-center justify-between p-3.5 text-xs">
                    <span className="flex items-center gap-2 text-slate-500">
                      <ShieldCheck size={13} className="text-slate-600" />
                      <span>Assigned By</span>
                    </span>
                    <span className="font-semibold text-slate-300 truncate max-w-[150px]">
                      @{displayTask.assignedBy.username || displayTask.assignedBy.fullName}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between p-3.5 text-xs">
                  <span className="flex items-center gap-2 text-slate-500">
                    <User size={13} className="text-slate-600" />
                    <span>Created By</span>
                  </span>
                  <span className="font-semibold text-slate-300 truncate max-w-[150px]">
                    @{displayTask.createdBy?.username || 'user'}
                  </span>
                </div>
                <div className="flex items-center justify-between p-3.5 text-xs">
                  <span className="flex items-center gap-2 text-slate-500">
                    <ArrowRightLeft size={13} className="text-blue-400" />
                    <span>Last Moved</span>
                  </span>
                  <span className="font-semibold text-blue-400 truncate max-w-[150px]">
                    {displayTask.lastMovedBy ? `@${displayTask.lastMovedBy.username}` : 'Not moved yet'}
                  </span>
                </div>
                <div className="flex items-center justify-between p-3.5 text-xs">
                  <span className="flex items-center gap-2 text-slate-500">
                    <Calendar size={13} className="text-slate-600" />
                    <span>Created On</span>
                  </span>
                  <span className="font-semibold text-slate-300">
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
