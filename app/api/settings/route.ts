import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { workspaces } from "@/db/schema";
import { handleApiError, requireSession } from "@/lib/workspace";

export async function GET() {
  try {
    const session = await requireSession();
    const [ws] = await db.select().from(workspaces).where(eq(workspaces.id, session.workspaceId)).limit(1);
    if (!ws) return NextResponse.json({ error: "Workspace no encontrado" }, { status: 404 });

    return NextResponse.json({
      user: session,
      workspace: {
        id: ws.id,
        name: ws.name,
        guestEnabled: ws.guestEnabled,
        hasGuestPin: Boolean(ws.guestPinHash),
        settings: ws.settings ?? { myName: "", reminderMinutes: 15, minBufferMin: 15 },
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

const patchSettingsSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  guestEnabled: z.boolean().optional(),
  guestPin: z.string().min(4).max(32).optional(),
  settings: z
    .object({
      myName: z.string().max(120).optional(),
      reminderMinutes: z.number().int().min(1).max(120).optional(),
      minBufferMin: z.number().int().min(0).max(120).optional(),
      bottomBarOrder: z.array(z.string()).optional(),
    })
    .optional(),
});

export async function PATCH(req: Request) {
  try {
    const session = await requireSession();
    const body = await req.json();
    const parsed = patchSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
    }

    const [current] = await db.select().from(workspaces).where(eq(workspaces.id, session.workspaceId)).limit(1);
    if (!current) return NextResponse.json({ error: "Workspace no encontrado" }, { status: 404 });

    const updates: Partial<typeof workspaces.$inferInsert> = {};
    if (parsed.data.name !== undefined) updates.name = parsed.data.name;
    if (parsed.data.guestEnabled !== undefined) updates.guestEnabled = parsed.data.guestEnabled;
    if (parsed.data.guestPin !== undefined) {
      updates.guestPinHash = await bcrypt.hash(parsed.data.guestPin, 10);
    }
    if (parsed.data.settings !== undefined) {
      updates.settings = { ...(current.settings ?? {}), ...parsed.data.settings };
    }

    const [updated] = await db
      .update(workspaces)
      .set(updates)
      .where(eq(workspaces.id, session.workspaceId))
      .returning();

    return NextResponse.json({
      id: updated.id,
      name: updated.name,
      guestEnabled: updated.guestEnabled,
      hasGuestPin: Boolean(updated.guestPinHash),
      settings: updated.settings ?? {},
    });
  } catch (err) {
    return handleApiError(err);
  }
}
