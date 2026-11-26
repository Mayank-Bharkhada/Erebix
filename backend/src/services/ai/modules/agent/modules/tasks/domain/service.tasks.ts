// TASK SERVICE FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// MODEL
import getTaskModel, { ITaskData } from "./model.tasks";

/*----------------------------------
- SERVICE
----------------------------------*/

class TaskService {
  // Create a new task — always starts in 'planning' status (P1-06: org-scoped)
  async create(params: {
    orgId: string;
    userId: string;
    prompt: string;
  }): Promise<ITaskData> {
    const TaskModel = getTaskModel();
    const task = await TaskModel.create({
      orgId: params.orgId,
      userId: params.userId,
      prompt: params.prompt,
      status: "planning",
      plan: null,
      executionPath: [],
      result: null,
      error: null,
      retryCount: 0,
      replanCount: 0,
      networkLog: [],
    });
    return task;
  }

  // Update task status — scoped by orgId + userId
  async updateStatus(
    taskId: string,
    orgId: string,
    userId: string,
    status: ITaskData["status"],
    updates?: Partial<ITaskData>,
  ): Promise<ITaskData | null> {
    const TaskModel = getTaskModel();
    return await TaskModel.findOneAndUpdate(
      { _id: taskId, orgId, userId },
      { status, ...updates },
      { new: true },
    );
  }

  // Get a single task by ID — always filtered by orgId + userId
  async getById(taskId: string, orgId: string, userId: string): Promise<ITaskData | null> {
    const TaskModel = getTaskModel();
    return await TaskModel.findOne({ _id: taskId, orgId, userId });
  }

  // List tasks for a user in the active org with pagination
  async getByUser(
    orgId: string,
    userId: string,
    page: number = 1,
    limit: number = 20,
  ): Promise<{ tasks: ITaskData[]; total: number }> {
    const TaskModel = getTaskModel();
    const skip = (page - 1) * limit;
    const filter = { orgId, userId };
    const [tasks, total] = await Promise.all([
      TaskModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      TaskModel.countDocuments(filter),
    ]);
    return { tasks, total };
  }

  // Cancel a task — sets status to 'cancelled'
  async cancel(taskId: string, orgId: string, userId: string): Promise<void> {
    const TaskModel = getTaskModel();
    await TaskModel.findOneAndUpdate(
      { _id: taskId, orgId, userId },
      { status: "cancelled" },
    );
  }
}

export default new TaskService();
