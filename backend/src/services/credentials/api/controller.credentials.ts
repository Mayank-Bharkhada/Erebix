// CREDENTIALS CONTROLLER FILE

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
import { createCredentialSchema, updateCredentialSchema } from "./schema.credentials";

// SERVICE
import CredentialsService from "../domain/service.credentials";

/*----------------------------------
- CONTROLLER
----------------------------------*/

export default class CredentialsController {
  private credentialsService: CredentialsService;

  constructor() {
    this.credentialsService = new CredentialsService();
  }

  // POST /credentials — store a credential (encrypted)
  create = RequestHandler.wrap(async (req: TenantRequest, res: Response) => {
    const validation = await createCredentialSchema.safeParseAsync(req.body);
    if (!validation.success) {
      return ResponseHandler.validationError(
        res,
        validation.error.message,
        validation.error,
      );
    }

    const orgId = req.tenant!.orgId.toString();
    const userId = req.user!._id!.toString();
    const credential = await this.credentialsService.create(orgId, userId, validation.data);

    return ResponseHandler.created(res, "Credential stored successfully", credential);
  });

  // GET /credentials — list credentials (metadata only, no values)
  list = RequestHandler.wrap(async (req: TenantRequest, res: Response) => {
    const orgId = req.tenant!.orgId.toString();
    const userId = req.user!._id!.toString();
    const credentials = await this.credentialsService.list(orgId, userId);

    return ResponseHandler.ok(res, "Credentials retrieved successfully", credentials);
  });

  // PUT /credentials/:id — update credential value (re-encrypts with new IV)
  update = RequestHandler.wrap(async (req: TenantRequest, res: Response) => {
    const validation = await updateCredentialSchema.safeParseAsync(req.body);
    if (!validation.success) {
      return ResponseHandler.validationError(
        res,
        validation.error.message,
        validation.error,
      );
    }

    const orgId = req.tenant!.orgId.toString();
    const userId = req.user!._id!.toString();
    const credentialId = String(req.params.id);
    const credential = await this.credentialsService.update(
      credentialId,
      orgId,
      userId,
      validation.data.value,
    );

    return ResponseHandler.ok(res, "Credential updated successfully", credential);
  });

  // DELETE /credentials/:id — revoke credential (soft delete, audit trail preserved)
  revoke = RequestHandler.wrap(async (req: TenantRequest, res: Response) => {
    const orgId = req.tenant!.orgId.toString();
    const userId = req.user!._id!.toString();
    const credentialId = String(req.params.id);
    await this.credentialsService.revoke(credentialId, orgId, userId);

    return ResponseHandler.ok(res, "Credential revoked successfully", { id: credentialId });
  });
}
