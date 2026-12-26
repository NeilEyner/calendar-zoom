import { db } from "@/lib/db";
import { auditLogs } from "@/db/schema";

export async function recordAudit(params: {
  workspaceId: string;
  tableName: string;
  recordId: string;
  action: "INSERT" | "UPDATE" | "DELETE";
  beforeData?: unknown;
  afterData?: unknown;
  userName?: string | null;
}) {
  await db.insert(auditLogs).values({
    workspaceId: params.workspaceId,
    tableName: params.tableName,
    recordId: params.recordId,
    action: params.action,
    beforeData: params.beforeData ?? null,
    afterData: params.afterData ?? null,
    userName: params.userName ?? null,
  });
}
