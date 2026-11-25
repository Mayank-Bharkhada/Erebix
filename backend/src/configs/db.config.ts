// DB CONFIG FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// MONGOOSE
import mongoose from "mongoose";

// CONSTANTS
import { connections, DB_MAP } from "@/shared/constants/db.constant";

// SCHEMAS
import { roleSchema } from "@/services/auth/modules/roles/domain/model.role";
import { userSchema } from "@/services/auth/modules/users/domain/model.users";
import { organizationSchema } from "@/services/auth/modules/organizations/domain/model.organizations";
import { membershipSchema } from "@/services/auth/modules/memberships/domain/model.memberships";
import { tokenSchema } from "@/services/auth/modules/tokens/domain/model.tokens";
import { queueSchema } from "@/services/queue/modules/queues/domain/model.queues";
import { jobSchema } from "@/services/queue/modules/jobs/domain/model.jobs";
import { credentialSchema } from "@/services/credentials/modules/vault/domain/model.credential";
import { auditLogSchema } from "@/services/credentials/modules/vault/domain/model.auditlog";
import { taskMemorySchema } from "@/services/ai/modules/knowledge/memory/task/domain/model.taskmemory";
import { bypassMemorySchema } from "@/services/ai/modules/knowledge/memory/bypass/domain/model.bypassmemory";
import { outputFilterSchema } from "@/services/ai/modules/knowledge/filters/output/domain/model.outputfilter";
import { taskSchema } from "@/services/ai/modules/agent/modules/tasks/domain/model.tasks";

// UTILS
import { Logger } from "@/shared/utils/logger.util";

/*----------------------------------
- HELPERS
----------------------------------*/

const connect = async () => {
  await Promise.all(
    Object.entries(DB_MAP).map(async ([name, url]) => {
      try {
        const conn = mongoose.createConnection(url);
        await conn.asPromise();
        connections[name] = conn;
        Logger.info(`MongoDB [${name}] connected`);
      } catch (err) {
        Logger.error(`MongoDB [${name}] connection error:`, err);
        process.exit(1);
      }
    })
  );

  // Register models after all connections are ready
  connections["auth"].model("Role", roleSchema);
  connections["auth"].model("User", userSchema);
  connections["auth"].model("Organization", organizationSchema);
  connections["auth"].model("Membership", membershipSchema);
  connections["auth"].model("Token", tokenSchema);
  connections["auth"].model("Credential", credentialSchema);
  connections["auth"].model("CredentialAuditLog", auditLogSchema);
  connections["auth"].model("TaskMemory", taskMemorySchema);
  connections["auth"].model("BypassMemory", bypassMemorySchema);
  connections["auth"].model("OutputFilter", outputFilterSchema);
  connections["auth"].model("AgentTask", taskSchema);
  connections["queue"].model("Queue", queueSchema);
  connections["queue"].model("Job", jobSchema);
};

const disconnect = async () => {
  await Promise.all(
    Object.entries(connections).map(async ([name, conn]) => {
      try {
        await conn.close();
        Logger.info(`MongoDB [${name}] disconnected`);
      } catch (err) {
        Logger.error(`MongoDB [${name}] disconnect error:`, err);
      }
    })
  );
};

/*----------------------------------
- EXPORT
----------------------------------*/

const dbConfig = { connect, disconnect };
export default dbConfig;
