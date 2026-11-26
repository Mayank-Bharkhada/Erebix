// SCHEDULE API CONTROLLER (Phase 6)

import { Response } from "express";
import { ResponseHandler } from "@/shared/handlers/response.handler";
import RequestHandler from "@/shared/handlers/request.handler";
import { TenantRequest } from "@/services/auth/shared/types/types.auth";
import ScheduleService from "@/services/scheduling/domain/service.schedules";
import scheduleDispatcher from "@/services/scheduling/domain/service.dispatcher";
import { createScheduleSchema, updateScheduleSchema } from "./schema.schedules";

export default class ScheduleController {
  private service = new ScheduleService();

  private ctx(req: TenantRequest) {
    return { orgId: req.tenant!.orgId.toString(), userId: req.user!._id!.toString() };
  }

  create = RequestHandler.wrap(async (req: TenantRequest, res: Response) => {
    const validation = createScheduleSchema.safeParse(req.body);
    if (!validation.success) return ResponseHandler.validationError(res, validation.error.message, validation.error);
    const { orgId, userId } = this.ctx(req);
    try {
      const schedule = await this.service.create({ ...validation.data, orgId, createdBy: userId });
      await scheduleDispatcher.upsert(schedule);
      return ResponseHandler.created(res, "Schedule created.", { schedule });
    } catch (error) {
      if (String(error).includes("AutomationNotFound")) {
        return ResponseHandler.notFound(res, "Automation not found.");
      }
      throw error;
    }
  });

  list = RequestHandler.wrap(async (req: TenantRequest, res: Response) => {
    const { orgId } = this.ctx(req);
    return ResponseHandler.ok(res, "Schedules retrieved.", {
      schedules: await this.service.list(orgId, req.query.automationId ? String(req.query.automationId) : undefined),
    });
  });

  get = RequestHandler.wrap(async (req: TenantRequest, res: Response) => {
    const { orgId } = this.ctx(req);
    const schedule = await this.service.get(orgId, String(req.params.id));
    if (!schedule) return ResponseHandler.notFound(res, "Schedule not found.");
    return ResponseHandler.ok(res, "Schedule retrieved.", { schedule });
  });

  update = RequestHandler.wrap(async (req: TenantRequest, res: Response) => {
    const validation = updateScheduleSchema.safeParse(req.body ?? {});
    if (!validation.success) return ResponseHandler.validationError(res, validation.error.message, validation.error);
    const { orgId } = this.ctx(req);
    const id = String(req.params.id);
    let schedule = await this.service.get(orgId, id);
    if (!schedule) return ResponseHandler.notFound(res, "Schedule not found.");

    if (validation.data.enabled !== undefined) {
      schedule = await this.service.setEnabled(orgId, id, validation.data.enabled) ?? schedule;
    }
    if (validation.data.condition !== undefined) {
      schedule = await this.service.updateCondition(orgId, id, validation.data.condition) ?? schedule;
    }
    if (validation.data.enabled !== undefined) await scheduleDispatcher.upsert(schedule);
    return ResponseHandler.ok(res, "Schedule updated.", { schedule });
  });

  remove = RequestHandler.wrap(async (req: TenantRequest, res: Response) => {
    const { orgId } = this.ctx(req);
    const id = String(req.params.id);
    if (!(await this.service.remove(orgId, id))) return ResponseHandler.notFound(res, "Schedule not found.");
    await scheduleDispatcher.remove(id);
    return ResponseHandler.ok(res, "Schedule deleted.", { id });
  });
}
