// ORGANIZATION API CONTROLLER (Phase 3 — quota visibility)

import { Response } from "express";
import { ResponseHandler } from "@/shared/handlers/response.handler";
import RequestHandler from "@/shared/handlers/request.handler";
import { TenantRequest } from "@/services/auth/shared/types/types.auth";
import QuotaService from "@/services/quotas/domain/service.quotas";
import AutomationService from "@/services/automation/domain/service.automation";

export default class OrganizationController {
  private quotas = new QuotaService();
  private automations = new AutomationService();

  usage = RequestHandler.wrap(async (req: TenantRequest, res: Response) => {
    const tenant = req.tenant!;
    const orgId = tenant.orgId.toString();
    const quota = tenant.quota ?? {};
    const config = {
      maxConcurrentRuns: Number(quota.maxConcurrentRuns) || undefined,
      dailyRunLimit: Number(quota.dailyRunLimit) || undefined,
    };

    const [usage, runs] = await Promise.all([
      this.quotas.usage(orgId, config),
      this.automations.listRuns(orgId),
    ]);
    const counts = runs.reduce<Record<string, number>>((acc, run) => {
      acc[run.status] = (acc[run.status] ?? 0) + 1;
      return acc;
    }, {});

    return ResponseHandler.ok(res, "Organization usage retrieved.", {
      orgId,
      role: tenant.role,
      quotas: usage,
      runsByStatus: counts,
    });
  });
}
