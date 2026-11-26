// AUTOMATION CONTROLLER (Phase 2)

import { Response } from "express";
import { ResponseHandler } from "@/shared/handlers/response.handler";
import RequestHandler from "@/shared/handlers/request.handler";
import { TenantRequest } from "@/services/auth/shared/types/types.auth";
import AutomationService from "@/services/automation/domain/service.automation";
import runQueue from "@/services/automation/domain/queue.run";
import QuotaService from "@/services/quotas/domain/service.quotas";
import {
  createAutomationSchema, createVersionSchema, createRunSchema,
} from "./schema.automation";

export default class AutomationController {
  private service = new AutomationService();
  private quotas = new QuotaService();

  private ctx(req: TenantRequest) {
    return {
      orgId: req.tenant!.orgId.toString(),
      userId: req.user!._id!.toString(),
    };
  }

  create = RequestHandler.wrap(async (req: TenantRequest, res: Response) => {
    const validation = await createAutomationSchema.safeParseAsync(req.body);
    if (!validation.success) return ResponseHandler.validationError(res, validation.error.message, validation.error);
    const { orgId, userId } = this.ctx(req);
    const result = await this.service.createAutomation({ ...validation.data, orgId, createdBy: userId });
    return ResponseHandler.created(res, "Automation created.", result);
  });

  list = RequestHandler.wrap(async (req: TenantRequest, res: Response) => {
    const { orgId } = this.ctx(req);
    return ResponseHandler.ok(res, "Automations retrieved.", {
      automations: await this.service.listAutomations(orgId),
    });
  });

  get = RequestHandler.wrap(async (req: TenantRequest, res: Response) => {
    const { orgId } = this.ctx(req);
    const automation = await this.service.getAutomation(orgId, String(req.params.id));
    if (!automation) return ResponseHandler.notFound(res, "Automation not found.");
    return ResponseHandler.ok(res, "Automation retrieved.", automation);
  });

  createVersion = RequestHandler.wrap(async (req: TenantRequest, res: Response) => {
    const validation = await createVersionSchema.safeParseAsync(req.body);
    if (!validation.success) return ResponseHandler.validationError(res, validation.error.message, validation.error);
    const { orgId, userId } = this.ctx(req);
    const version = await this.service.createVersion({
      ...validation.data, orgId, automationId: String(req.params.id), createdBy: userId,
    });
    return ResponseHandler.created(res, "Version created.", { version });
  });

  listVersions = RequestHandler.wrap(async (req: TenantRequest, res: Response) => {
    const { orgId } = this.ctx(req);
    return ResponseHandler.ok(res, "Versions retrieved.", {
      versions: await this.service.listVersions(orgId, String(req.params.id)),
    });
  });

  publishVersion = RequestHandler.wrap(async (req: TenantRequest, res: Response) => {
    const { orgId } = this.ctx(req);
    try {
      const version = await this.service.publishVersion(
        orgId, String(req.params.id), String(req.params.versionId),
      );
      return ResponseHandler.ok(res, "Version published.", { version });
    } catch (error) {
      if (String(error).includes("VersionNotFound")) {
        return ResponseHandler.notFound(res, "Version not found.");
      }
      if (String(error).includes("Immutable")) {
        return ResponseHandler.conflict(res, "Published versions cannot be modified.");
      }
      throw error;
    }
  });

  createRun = RequestHandler.wrap(async (req: TenantRequest, res: Response) => {
    const validation = await createRunSchema.safeParseAsync(req.body ?? {});
    if (!validation.success) return ResponseHandler.validationError(res, validation.error.message, validation.error);
    const { orgId, userId } = this.ctx(req);
    try {
      const result = await this.service.createRun({
        ...validation.data, orgId, automationId: String(req.params.id), requestedBy: userId,
      });
      return ResponseHandler.created(res, "Run created.", result);
    } catch (error) {
      if (String(error).includes("NotFound") || String(error).includes("NoPublishedVersion")) {
        return ResponseHandler.notFound(res, "Automation or published version not found.");
      }
      throw error;
    }
  });

  run = RequestHandler.wrap(async (req: TenantRequest, res: Response) => {
    const { orgId } = this.ctx(req);
    const runId = String(req.params.id);
    const run = await this.service.getRun(orgId, runId);
    if (!run) return ResponseHandler.notFound(res, "Run not found.");
    if (run.status !== "queued") return ResponseHandler.conflict(res, "Run is not queued.", { status: run.status });

    // Fail closed before dispatch: no silent quota bypass when Redis is down.
    const decision = await this.quotas.admit(orgId, runId);
    if (!decision.admitted) {
      const reason = decision.reason!;
      return reason === "QUOTA_EXCEEDED"
        ? ResponseHandler.conflict(res, "Run quota exceeded.", { code: reason })
        : ResponseHandler.serviceUnavailable(res, "Run admission unavailable.", { code: reason });
    }

    try {
      await runQueue.enqueue({ orgId, runId, admitted: true });
      return ResponseHandler.ok(res, "Run queued.", { id: runId, status: "queued" });
    } catch (error) {
      await this.quotas.release(orgId, runId);
      throw error;
    }
  });

  getRun = RequestHandler.wrap(async (req: TenantRequest, res: Response) => {
    const { orgId } = this.ctx(req);
    const run = await this.service.getRun(orgId, String(req.params.id));
    if (!run) return ResponseHandler.notFound(res, "Run not found.");
    const details = await this.service.listRunDetails(orgId, String(req.params.id));
    return ResponseHandler.ok(res, "Run retrieved.", { run, ...details });
  });

  listRuns = RequestHandler.wrap(async (req: TenantRequest, res: Response) => {
    const { orgId } = this.ctx(req);
    return ResponseHandler.ok(res, "Runs retrieved.", {
      runs: await this.service.listRuns(orgId, req.query.automationId ? String(req.query.automationId) : undefined),
    });
  });

  cancel = RequestHandler.wrap(async (req: TenantRequest, res: Response) => {
    const { orgId } = this.ctx(req);
    const changed = await this.service.transitionRun(
      orgId, String(req.params.id), ["queued", "planning", "executing"], "cancelled",
    );
    if (!changed) return ResponseHandler.conflict(res, "Run cannot be cancelled in its current state.");
    await this.quotas.release(orgId, String(req.params.id));
    return ResponseHandler.ok(res, "Run cancelled.", { id: changed._id!.toString() });
  });
}
