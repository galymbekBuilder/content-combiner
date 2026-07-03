import { after } from 'next/server';
import { Client } from '@upstash/qstash';
import { supabaseServer } from '@/lib/supabase';
import type { InputType } from '@/lib/types';

const qstash = new Client({ token: process.env.QSTASH_TOKEN! });

export async function POST(request: Request) {
  const body = await request.json() as {
    input_type: InputType;
    input_payload: Record<string, unknown>;
  };

  const { data: job, error } = await supabaseServer
    .from('jobs')
    .insert({
      input_type: body.input_type,
      input_payload: body.input_payload,
      status: 'pending',
    })
    .select('id')
    .single();

  if (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }

  const workerUrl = process.env.WORKER_URL!;

  if (process.env.NODE_ENV === 'development') {
    // QStash can't reach localhost — call worker directly after response is sent
    after(() =>
      fetch(workerUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-dev-bypass': '1' },
        body: JSON.stringify({ jobId: job.id }),
      }).catch(() => {}),
    );
  } else {
    await qstash.publishJSON({ url: workerUrl, body: { jobId: job.id } });
  }

  return Response.json({ jobId: job.id });
}
