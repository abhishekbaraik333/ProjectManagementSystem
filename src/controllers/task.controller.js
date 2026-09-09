import { User } from "../models/user.model.js";
import { Project } from "../models/project.model.js";
import { Task } from "../models/task.model.js";
import { SubTask } from "../models/subtask.model.js";
import { ProjectMember } from "../models/projectmember.model.js";
import ApiResponse from "../utils/apiResponse.js";
import ApiError from "../utils/apiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import mongoose, { mongo } from "mongoose";
import { AvailableUserRole, userRolesEnum, taskStatusEnum } from "../utils/constants.js";

const getTasks = asyncHandler(async(req,res) =>{
    const {projectId} = req.params
    const project = await Project.findById(projectId)
    if(!project){
        throw new ApiError(404,"Project not found")
    }

   const tasks =  await Task.find({
        project:new mongoose.Types.ObjectId(projectId)
    })
    .populate("assignedTo", "avatar username fullName")
    .populate("assignedBy", "avatar username fullName")
    .populate("createdBy", "avatar username fullName")
    .populate("lastMovedBy", "avatar username fullName")

    return res
    .status(200)
    .json(new ApiResponse(200, tasks, "Tasks fetched successfully"))
})

const getTaskById = asyncHandler(async(req,res) =>{
    const {taskId} = req.params

    const task = await Task.aggregate([
        {
            $match:{
                _id: new mongoose.Types.ObjectId(taskId)
            }
        },
        {
            $lookup:{
                from: "users",
                localField: "assignedTo",
                foreignField:"_id",
                as: "assignedTo",
                pipeline:[
                    {
                        $project:{
                            _id:1,
                            username:1,
                            fullName:1,
                            avatar:1
                        }
                    }
                ]
            }
        },
        {
            $lookup:{
                from: "users",
                localField: "assignedBy",
                foreignField:"_id",
                as: "assignedBy",
                pipeline:[
                    {
                        $project:{
                            _id:1,
                            username:1,
                            fullName:1,
                            avatar:1
                        }
                    }
                ]
            }
        },
        {
            $lookup:{
                from: "users",
                localField: "createdBy",
                foreignField:"_id",
                as: "createdBy",
                pipeline:[
                    {
                        $project:{
                            _id:1,
                            username:1,
                            fullName:1,
                            avatar:1
                        }
                    }
                ]
            }
        },
        {
            $lookup:{
                from: "users",
                localField: "lastMovedBy",
                foreignField:"_id",
                as: "lastMovedBy",
                pipeline:[
                    {
                        $project:{
                            _id:1,
                            username:1,
                            fullName:1,
                            avatar:1
                        }
                    }
                ]
            }
        },
        {
            $lookup:{
                from:"subtasks",
                localField:"_id",
                foreignField: "task",
                as:"subtasks",
                pipeline:[
                    {
                        $lookup:{
                            from:"users",
                            localField:"createdBy",
                            foreignField: "_id",
                            as:"createdBy",
                            pipeline:[
                                {
                                    $project:{
                                        _id:1,
                                        username:1,
                                        fullName:1,
                                        avatar:1
                                    }
                                }
                            ]
                           
                        }
                    },
                    {
                        $addFields:{
                            createdBy:{
                                $arrayElemAt: ["$createdBy", 0]
                            }
                        }
                    }
                ]
            }
        },
        {
            $addFields:{
                assignedTo:{
                    $arrayElemAt:["$assignedTo", 0]
                },
                assignedBy:{
                    $arrayElemAt:["$assignedBy", 0]
                },
                createdBy:{
                    $arrayElemAt:["$createdBy", 0]
                },
                lastMovedBy:{
                    $arrayElemAt:["$lastMovedBy", 0]
                }
            }
        }
    ])

    if(!task ||task.length === 0){
        throw new ApiError(404, "Tasks not found")
    }

    return res
    .status(200)
    .json(new ApiResponse(200,task, "Task fetched sucessfully"))
})

const createTask = asyncHandler(async(req,res) =>{
    const {title, description, assignedTo, status} = req.body
    const {projectId} = req.params
    const project = await Project.findById(projectId)

    if(!project){
        throw new ApiError(404,"Project not found")
    }

    const userRole = req.user.role // Set by validateProjectPermission
    let assignedUserObjId = undefined

    if (assignedTo && assignedTo !== "" && assignedTo !== "unassigned") {
        // Validate target member in project
        const targetMember = await ProjectMember.findOne({
            project: new mongoose.Types.ObjectId(projectId),
            user: new mongoose.Types.ObjectId(assignedTo)
        })

        if (!targetMember) {
            throw new ApiError(404, "Assignee is not a member of this project")
        }

        // Role hierarchy check:
        // Project admin can ONLY assign tasks to members
        if (userRole === userRolesEnum.PROJECT_ADMIN && targetMember.role !== userRolesEnum.MEMBER) {
            throw new ApiError(403, "Project admins can only assign tasks to members")
        }
        // Admin can assign to admin, project_admin, or member

        assignedUserObjId = new mongoose.Types.ObjectId(assignedTo)
    }

    // Tasks can only be created at the To Do stage
    if (status && status !== taskStatusEnum.TODO) {
        throw new ApiError(400, "Tasks can only be created at the To Do stage")
    }
    const initialStatus = taskStatusEnum.TODO

    const files = req.files || []

    const attachments = files.map((file) =>{
        return {
            url: `${process.env.SERVER_URL}/images/${file.originalname}`,
            mimeType: file.mimetype,
            size: file.size
        }
    })

    const task = await Task.create({
        title,
        description,
        project: new mongoose.Types.ObjectId(projectId),
        assignedTo: assignedUserObjId,
        assignedBy: assignedUserObjId ? new mongoose.Types.ObjectId(req.user._id) : undefined,
        status: initialStatus,
        createdBy: new mongoose.Types.ObjectId(req.user._id),
        attachments
    })

    const populatedTask = await Task.findById(task._id)
        .populate("assignedTo", "avatar username fullName")
        .populate("assignedBy", "avatar username fullName")
        .populate("createdBy", "avatar username fullName")
        .populate("lastMovedBy", "avatar username fullName")

    return res
        .status(200)
        .json(new ApiResponse(200, populatedTask, "Task created successfully"))
})

const updateTask = asyncHandler(async(req,res) =>{
    const {taskId} = req.params
    const {title, description, assignedTo, status} = req.body

    const task = await Task.findById(taskId)

    if(!task){
        throw new ApiError(404, "Task not found")
    }

    const files = req.files || []
    const userRole = req.user.role // Set by validateProjectPermission
    const isMember = userRole === userRolesEnum.MEMBER

    // Members can only update task status (move tasks), not edit content, attachments, or assignee
    if (isMember) {
        if (title !== undefined || description !== undefined || assignedTo !== undefined || files.length > 0) {
            throw new ApiError(403, "Members are only allowed to move task status")
        }
    }

    // Handle Assignee changes
    let newAssignedTo = undefined
    let isAssigneeChanging = false

    if (assignedTo !== undefined && !isMember) {
        if (assignedTo === null || assignedTo === "" || assignedTo === "unassigned") {
            // Unassigning
            newAssignedTo = null
            isAssigneeChanging = true
        } else {
            const targetMember = await ProjectMember.findOne({
                project: task.project,
                user: new mongoose.Types.ObjectId(assignedTo)
            })

            if (!targetMember) {
                throw new ApiError(404, "Assignee is not a member of this project")
            }

            // Role hierarchy: Project admin can ONLY assign tasks to members
            if (userRole === userRolesEnum.PROJECT_ADMIN && targetMember.role !== userRolesEnum.MEMBER) {
                throw new ApiError(403, "Project admins can only assign tasks to members")
            }

            newAssignedTo = new mongoose.Types.ObjectId(assignedTo)
            isAssigneeChanging = true
        }
    }

    // Handle Status changes
    const isStatusChanging = status && status !== task.status
    let newStatus = status

    if (isStatusChanging) {
        // Effective assignee after this update
        const effectiveAssignee = isAssigneeChanging ? newAssignedTo : task.assignedTo

        if (status === taskStatusEnum.IN_PROGRESS || status === taskStatusEnum.DONE) {
            if (!effectiveAssignee) {
                throw new ApiError(400, "Task must be assigned to someone before moving to In Progress or Done")
            }
            // "only they can move the task to progress and done"
            if (effectiveAssignee.toString() !== req.user._id.toString()) {
                throw new ApiError(403, "Only the assigned user can move this task to In Progress or Done")
            }
        } else if (status === taskStatusEnum.TODO) {
            // Moving back to To Do:
            // Members can only move tasks assigned to them
            if (isMember && (!effectiveAssignee || effectiveAssignee.toString() !== req.user._id.toString())) {
                throw new ApiError(403, "Members can only move tasks assigned to them")
            }
            // Admins and Project Admins can also reset tasks to To Do
        }
    }

    // If unassigning a task currently in_progress or done, auto-reset to todo unless status was explicitly set
    if (isAssigneeChanging && newAssignedTo === null && (task.status === taskStatusEnum.IN_PROGRESS || task.status === taskStatusEnum.DONE) && !status) {
        newStatus = taskStatusEnum.TODO
    }

    const newAttachments = files.map((file) =>{
        return {
            url: `${process.env.SERVER_URL}/images/${file.originalname}`,
            mimetype: file.mimetype,
            size: file.size
        }
    })

    const updateFields = {
        ...(title && !isMember && { title }),
        ...(description !== undefined && !isMember && { description }),
        ...(isAssigneeChanging && {
            assignedTo: newAssignedTo,
            assignedBy: newAssignedTo ? new mongoose.Types.ObjectId(req.user._id) : null
        }),
        ...(newStatus && { status: newStatus }),
        ...((isStatusChanging || (newStatus && newStatus !== task.status)) && {
            lastMovedBy: new mongoose.Types.ObjectId(req.user._id),
            lastMovedAt: new Date()
        })
    }

    const updateQuery = {
        $set: updateFields
    }

    if (newAttachments.length > 0 && !isMember) {
        updateQuery.$push = { attachments: { $each: newAttachments } }
    }

    const updatedTask = await Task.findByIdAndUpdate(
        taskId,
        updateQuery,
        { returnDocument: 'after', new: true }
    )
    .populate("assignedTo", "avatar username fullName")
    .populate("assignedBy", "avatar username fullName")
    .populate("createdBy", "avatar username fullName")
    .populate("lastMovedBy", "avatar username fullName")

    return res
        .status(200)
        .json(new ApiResponse(200, updatedTask, "Task updated successfully"))
})
const deleteTask = asyncHandler(async(req,res) =>{
    const {taskId} = req.params

    const task = await Task.findById(taskId)

    if(!task){
        throw new ApiError(404, "Task not found")
    }

    // PRODUCTION PATTERN: Cascade Deletion
    // When a task is deleted, wipe all of its subtasks from the database
    await SubTask.deleteMany({ task: taskId })

    // (Optional but recommended in production): Wipe files from cloud storage
    // if (task.attachments && task.attachments.length > 0) {
    //     await deleteFilesFromCloud(task.attachments.map(att => att.url))
    // }

    const deletedTask = await Task.findByIdAndDelete(taskId)

    return res.status(200)
              .json(new ApiResponse(200, deletedTask, "Task deleted successfully"))  

})
const createSubTask = asyncHandler(async(req,res) =>{
    const {title, isCompleted} = req.body
    const {taskId} = req.params

    const parentTask = await Task.findById(taskId)

    if(!parentTask){
        throw new ApiError(404, "Task not found")
    }

    const subtask = await SubTask.create({
        title,
        task: new mongoose.Types.ObjectId(taskId),
        isCompleted,
        createdBy: new mongoose.Types.ObjectId(req.user._id),
    })

    return res.status(200)
              .json(new ApiResponse(200, subtask, "Subtask created successfully"))
})

const updateSubTask = asyncHandler(async(req,res) =>{
    const { taskId, subTaskId } = req.params
    const { title, isCompleted } = req.body

    // PRODUCTION PATTERN: Relational Security
    // Ensure the subtask not only exists, but actually belongs to the specified task in the URL
    const subTask = await SubTask.findOne({ _id: subTaskId, task: taskId })

    if(!subTask){
        throw new ApiError(404, "SubTask not found or doesn't belong to this task")
    }

    // Members can toggle subtask completion, but renaming title requires admin or project_admin
    if (req.user.role === userRolesEnum.MEMBER && title !== undefined && title !== subTask.title) {
        throw new ApiError(403, "Members can only toggle subtask completion")
    }

    const updatedSubTask = await SubTask.findOneAndUpdate(
        { _id: subTaskId, task: taskId },
        {
            $set: {
                ...(title && { title }),
                ...(isCompleted !== undefined && { isCompleted }),
            },
        },
        { new: true }
    )

    return res
        .status(200)
        .json(new ApiResponse(200, updatedSubTask, "SubTask updated successfully"))
})

const deleteSubTask = asyncHandler(async(req,res) =>{
    const { taskId, subTaskId } = req.params

    // PRODUCTION PATTERN: Relational Security
    // Prevents an attacker from deleting a subtask from someone else's project
    const subTask = await SubTask.findOne({ _id: subTaskId, task: taskId })

    if(!subTask){
        throw new ApiError(404, "SubTask not found or doesn't belong to this task")
    }

    const deletedSubTask = await SubTask.findOneAndDelete({ _id: subTaskId, task: taskId })

    return res.status(200)
              .json(new ApiResponse(200, deletedSubTask, "SubTask deleted successfully"))  

})

export {
    getTasks,
    getTaskById,
    createTask,
    deleteTask,
    updateTask,
    createSubTask,
    updateSubTask,
    deleteSubTask
}
