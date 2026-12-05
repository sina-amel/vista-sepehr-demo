import { NextResponse } from 'next/server';
import '@/components/technician-v4/demo';
import { search } from '@/lib/ask/retrieve';
import { answer } from '@/lib/ask/answer';

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { question?: unknown };
  const question = typeof body.question === 'string' ? body.question.trim().slice(0, 500) : '';
  if (!question) return NextResponse.json({ error: 'question is required' }, { status: 400 });
  const hits = search(question);
  const result = await answer(question, hits);
  return NextResponse.json(result);
}
