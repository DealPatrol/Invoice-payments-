import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { deleteInvoice, getInvoice, InvoiceDeleteBlockedError, updateInvoiceReminders, updateInvoiceStatus } from '@/lib/invoice-service';
import { getTenantId, UnauthorizedError } from '@/lib/tenant';

const patchSchema = z.object({
  status: z.enum(['draft', 'sent', 'pending', 'paid', 'overdue']).optional(),
  remindersEnabled: z.boolean().optional(),
  reminderOffsets: z.string().max(80).optional(),
}).refine((body) => body.status !== undefined || body.remindersEnabled !== undefined || body.reminderOffsets !== undefined, {
  message: 'Nothing to update',
});

export async function GET(_request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    const userId = await getTenantId();
    const invoice = await getInvoice(userId, params.id);
    if (!invoice) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    return NextResponse.json({ invoice });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    const message = error instanceof Error ? error.message : 'Failed to fetch invoice';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    const userId = await getTenantId();
    const body = patchSchema.parse(await request.json());
    let invoice = body.status ? await updateInvoiceStatus(userId, params.id, body.status) : await getInvoice(userId, params.id);
    if (!invoice) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    if (body.remindersEnabled !== undefined || body.reminderOffsets !== undefined) {
      invoice = await updateInvoiceReminders(userId, params.id, {
        remindersEnabled: body.remindersEnabled,
        reminderOffsets: body.reminderOffsets,
      });
    }
    if (!invoice) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    return NextResponse.json({ invoice });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.flatten() }, { status: 400 });
    }
    const message = error instanceof Error ? error.message : 'Failed to update invoice';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    const userId = await getTenantId();
    const ok = await deleteInvoice(userId, params.id);
    if (!ok) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    if (error instanceof InvoiceDeleteBlockedError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    const message = error instanceof Error ? error.message : 'Failed to delete invoice';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
