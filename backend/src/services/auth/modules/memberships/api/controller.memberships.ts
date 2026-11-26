// MEMBERSHIP CONTROLLER FILE

import { Response } from "express";

import { ResponseHandler } from "@/shared/handlers/response.handler";
import RequestHandler from "@/shared/handlers/request.handler";
import { TenantRequest } from "@/services/auth/shared/types/types.auth";
import { addMemberSchema, changeRoleSchema, transferOwnershipSchema } from "./schema.memberships";
import MembershipService, { LastOwnerError } from "../domain/service.memberships";

export default class MembershipController {
  private service = new MembershipService();

  private orgId(req: TenantRequest): string {
    return req.tenant!.orgId.toString();
  }

  list = RequestHandler.wrap(async (req: TenantRequest, res: Response) => {
    const members = await this.service.listForOrg(this.orgId(req));
    return ResponseHandler.ok(res, "Members retrieved.", { members });
  });

  add = RequestHandler.wrap(async (req: TenantRequest, res: Response) => {
    const validation = await addMemberSchema.safeParseAsync(req.body);
    if (!validation.success) {
      return ResponseHandler.validationError(res, validation.error.message, validation.error);
    }
    const member = await this.service.addMember(this.orgId(req), validation.data);
    return ResponseHandler.created(res, "Member added.", { member });
  });

  changeRole = RequestHandler.wrap(async (req: TenantRequest, res: Response) => {
    const validation = await changeRoleSchema.safeParseAsync(req.body);
    if (!validation.success) {
      return ResponseHandler.validationError(res, validation.error.message, validation.error);
    }
    try {
      const member = await this.service.changeRole(
        this.orgId(req), String(req.params.id), validation.data.role,
      );
      if (!member) return ResponseHandler.notFound(res, "Membership not found.");
      return ResponseHandler.ok(res, "Role updated.", { member });
    } catch (error) {
      if (error instanceof LastOwnerError) {
        return ResponseHandler.conflict(res, error.message);
      }
      throw error;
    }
  });

  remove = RequestHandler.wrap(async (req: TenantRequest, res: Response) => {
    try {
      const removed = await this.service.removeMember(this.orgId(req), String(req.params.id));
      if (!removed) return ResponseHandler.notFound(res, "Membership not found.");
      return ResponseHandler.ok(res, "Member removed.", { id: String(req.params.id) });
    } catch (error) {
      if (error instanceof LastOwnerError) {
        return ResponseHandler.conflict(res, error.message);
      }
      throw error;
    }
  });

  transferOwnership = RequestHandler.wrap(async (req: TenantRequest, res: Response) => {
    const validation = await transferOwnershipSchema.safeParseAsync(req.body);
    if (!validation.success) {
      return ResponseHandler.validationError(res, validation.error.message, validation.error);
    }
    const transferred = await this.service.transferOwnership(
      this.orgId(req), req.tenant!.membershipId.toString(), validation.data.toMembershipId,
    );
    if (!transferred) {
      return ResponseHandler.conflict(res, "Ownership transfer failed.");
    }
    return ResponseHandler.ok(res, "Ownership transferred.", { transferred: true });
  });
}
