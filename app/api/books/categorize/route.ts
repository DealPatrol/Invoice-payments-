import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { booksAiConfigured, categorizeBooks } from '@/lib/books/ai';

export const dynamic = 'force-dynamic';

const bodySchema = z.object({
  transactions: z.array(z.object({
    id: z.string().min(1).max(120),
    description: z.string().max(180),
    amount: z.number().finite(),
  })).max(150),
});

export async function GET() {
  return NextResponse.json({ ai: booksAiConfigured() });
}

export async function POST(request: NextRequest) {
  try {
    const input = bodySchema.parse(await request.json());
    const result = await categorizeBooks(input.transactions);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Send up to 150 transactions with id, description, and amount.' }, { status: 400 });
    }
    return NextResponse.json({ error: 'Could not categorize those transactions.' }, { status: 500 });
  }
}
