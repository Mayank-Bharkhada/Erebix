// AGENT CONTROLLER FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// EXPRESS
import { Response } from "express";

// HANDLERS
import { ResponseHandler } from "@/shared/handlers/response.handler";
import RequestHandler from "@/shared/handlers/request.handler";

// AUTH TYPES
import { TenantRequest } from "@/services/auth/shared/types/types.auth";

// SCHEMA
import { createTaskSchema, listTasksSchema } from "./schema.agent";

// SERVICES
import AgentService from "../domain/service.agent";
import TaskService from "../modules/tasks/domain/service.tasks";
import QuotaService from "@/services/quotas/domain/service.quotas";

/*----------------------------------
- CONTROLLER
----------------------------------*/

export default class AgentController {
  private quotaService = new QuotaService();

  // POST /agent/tasks — create a task record only
  createTask = RequestHandler.wrap(async (req: TenantRequest, res: Response) => {
    const validation = await createTaskSchema.safeParseAsync(req.body);
    if (!validation.success) {
      return ResponseHandler.validationError(res, validation.error.message, validation.error);
    }

    const orgId = req.tenant!.orgId.toString();
    const userId = req.user!._id!.toString();
    const task = await TaskService.create({ orgId, userId, prompt: validation.data.prompt });

    return ResponseHandler.created(res, "Task created successfully", task);
  });

  // POST /agent/tasks/:id/run — trigger execution of an existing task
  runTask = RequestHandler.wrap(async (req: TenantRequest, res: Response) => {
    const orgId = req.tenant!.orgId.toString();
    const userId = req.user!._id!.toString();
    const taskId = String(req.params.id);

    const task = await TaskService.getById(taskId, orgId, userId);
    if (!task) {
      return ResponseHandler.notFound(res, "Task not found");
    }

    // P1-09: fail-closed admission. taskId is the runId — re-requests are
    // idempotent and never double-count daily usage.
    const quota = req.tenant!.quota;
    const admission = await this.quotaService.admit(orgId, taskId, {
      maxConcurrentRuns: typeof quota.maxConcurrentRuns === "number" ? quota.maxConcurrentRuns : undefined,
      dailyRunLimit: typeof quota.dailyRunLimit === "number" ? quota.dailyRunLimit : undefined,
    });
    if (!admission.admitted) {
      if (admission.reason === "QUOTA_UNAVAILABLE") {
        return ResponseHandler.serviceUnavailable(res, "QUOTA_UNAVAILABLE");
      }
      return ResponseHandler.conflict(res, "QUOTA_EXCEEDED", { reason: admission.reason });
    }

    AgentService.runTask(taskId, orgId, userId, task.prompt).catch(() => {
      // Error already handled inside runTask
    });

    return ResponseHandler.ok(res, "Task started successfully", { id: taskId });
  });

  // GET /agent/tasks — list user's tasks (paginated)
  listTasks = RequestHandler.wrap(async (req: TenantRequest, res: Response) => {
    const validation = await listTasksSchema.safeParseAsync(req.query);
    if (!validation.success) {
      return ResponseHandler.validationError(res, validation.error.message, validation.error);
    }

    const orgId = req.tenant!.orgId.toString();
    const userId = req.user!._id!.toString();
    const { tasks, total } = await TaskService.getByUser(orgId, userId, validation.data.page, validation.data.limit);

    return ResponseHandler.ok(res, "Tasks retrieved successfully", {
      tasks,
      total,
      page: validation.data.page,
      limit: validation.data.limit,
    });
  });

  // GET /agent/tasks/:id — get task detail
  getTask = RequestHandler.wrap(async (req: TenantRequest, res: Response) => {
    const orgId = req.tenant!.orgId.toString();
    const userId = req.user!._id!.toString();
    const taskId = String(req.params.id);
    const task = await TaskService.getById(taskId, orgId, userId);

    if (!task) {
      return ResponseHandler.notFound(res, "Task not found");
    }

    return ResponseHandler.ok(res, "Task retrieved successfully", task);
  });

  // DELETE /agent/tasks/:id — cancel task and remove BullMQ job if active
  cancelTask = RequestHandler.wrap(async (req: TenantRequest, res: Response) => {
    const orgId = req.tenant!.orgId.toString();
    const userId = req.user!._id!.toString();
    const taskId = String(req.params.id);
    await AgentService.cancelTask(taskId, orgId, userId);

    return ResponseHandler.ok(res, "Task cancelled successfully", { id: taskId });
  });
}
