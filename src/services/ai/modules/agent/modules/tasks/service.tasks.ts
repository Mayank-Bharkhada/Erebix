// TASK SERVICE FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// MODEL
import getTaskModel, { ITaskData } from "./model.tasks";

// SHARED AI TYPES
import { TaskPlan, NetworkRequest } from "@/services/ai/shared/types/types.ai";

/*----------------------------------
- SERVICE
----------------------------------*/

class TaskService {
  // Create a new task — always starts in 'planning' status
  async create(params: {
    userId: string;
    prompt: string;
    mode: "on-demand" | "persistent";
    condition?: string;
    interval?: number;
  }): Promise<ITaskData> {
    const TaskModel = getTaskModel();
    const task = await TaskModel.create({
      userId: params.userId,
      prompt: params.prompt,
      mode: params.mode,
      status: "planning",
      plan: null,
      executionPath: [],
      result: null,
      error: null,
      retryCount: 0,
      replanCount: 0,
      condition: params.condition,
      interval: params.interval,
      networkLog: [],
    });
    return task;
  }

  // Update task status
  async updateStatus(
    taskId: string,
    userId: string,
    status: ITaskData["status"],
    updates?: Partial<ITaskData>,
  ): Promise<ITaskData | null> {
    const TaskModel = getTaskModel();
    return await TaskModel.findOneAndUpdate(
      { _id: taskId, userId },
      { status, ...updates },
      { new: true },
    );
  }

  // Get a single task by ID — always filtered by userId
  async getById(taskId: string, userId: string): Promise<ITaskData | null> {
    const TaskModel = getTaskModel();
    return await TaskModel.findOne({ _id: taskId, userId });
  }

  // List tasks for a user with pagination
  async getByUser(
    userId: string,
    page: number = 1,
    limit: number = 20,
  ): Promise<{ tasks: ITaskData[]; total: number }> {
    const TaskModel = getTaskModel();
    const skip = (page - 1) * limit;
    const [tasks, total] = await Promise.all([
      TaskModel.find({ userId }).sort({ createdAt: -1 }).skip(skip).limit(limit),
      TaskModel.countDocuments({ userId }),
    ]);
    return { tasks, total };
  }

  // Cancel a task — sets status to 'cancelled'
  async cancel(taskId: string, userId: string): Promise<void> {
    const TaskModel = getTaskModel();
    await TaskModel.findOneAndUpdate(
      { _id: taskId, userId },
      { status: "cancelled" },
    );
  }
}

export default new TaskService();
