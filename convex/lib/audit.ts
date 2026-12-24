import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";

export interface AuditEventInput {
  actor?: Doc<"profiles"> | null;
  portId?: Id<"ports">;
  uniteId?: Id<"unites">;
  action: string;
  entityTable: string;
  entityId: string;
  before?: unknown;
  after?: unknown;
  reason?: string;
}

export async function logAuditEvent(
  ctx: MutationCtx,
  input: AuditEventInput
): Promise<Id<"auditLogs">> {
  return await ctx.db.insert("auditLogs", {
    portId: input.portId ?? input.actor?.portId,
    uniteId: input.uniteId ?? input.actor?.uniteId,
    actorProfileId: input.actor?._id,
    actorCodePoste: input.actor?.codePoste,
    action: input.action,
    entityTable: input.entityTable,
    entityId: input.entityId,
    beforeJson:
      input.before !== undefined ? JSON.stringify(input.before) : undefined,
    afterJson:
      input.after !== undefined ? JSON.stringify(input.after) : undefined,
    reason: input.reason,
    timestamp: Date.now(),
  });
}
