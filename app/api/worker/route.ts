import { Receiver } from '@upstash/qstash';
import { supabaseServer } from '@/lib/supabase';
import { extractText, extractUrl, extractYoutube, extractAudio } from '@/lib/extractors';
import { generatePosts } from '@/lib/llm';
import type { InputType } from '@/lib/types';

export const maxDuration = 300;

function stripMarkdown(text: string): string {
  return text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

const receiver = new Receiver({
  currentSigningKey: process.env.QSTASH_CURRENT_SIGNING_KEY!,
  nextSigningKey: process.env.QSTASH_NEXT_SIGNING_KEY!,
});

export async function POST(request: Request) {
  const body = await request.text();
  const signature = request.headers.get('upstash-signature') ?? '';

  const isDev = process.env.NODE_ENV === 'development';
  const isDevBypass = request.headers.get('x-dev-bypass') === '1';

  if (!isDev || !isDevBypass) {
    const isValid = await receiver.verify({ signature, body });
    if (!isValid) {
      return Response.json({ error: 'Invalid signature' }, { status: 401 });
    }
  }

  const { jobId } = JSON.parse(body) as { jobId: string };

  const { data: job, error: fetchError } = await supabaseServer
    .from('jobs')
    .select('*')
    .eq('id', jobId)
    .single();

  if (fetchError || !job) {
    return Response.json({ error: 'Job not found' }, { status: 404 });
  }

  await supabaseServer
    .from('jobs')
    .update({ status: 'processing', updated_at: new Date().toISOString() })
    .eq('id', jobId);

  try {
    const payload = job.input_payload as Record<string, string>;

    let content: string;
    switch (job.input_type as InputType) {
      case 'text':
        content = extractText(payload.text);
        break;
      case 'url':
        content = await extractUrl(payload.url);
        break;
      case 'youtube':
        content = await extractYoutube(payload.url);
        break;
      case 'audio':
        content = await extractAudio(payload.path);
        break;
      default:
        throw new Error(`Unknown input_type: ${job.input_type}`);
    }

    const textStream = generatePosts(content);
    let raw = '';
    for await (const chunk of textStream) {
      raw += chunk;
    }

    const result = JSON.parse(stripMarkdown(raw)) as Record<string, unknown>;

    await supabaseServer
      .from('jobs')
      .update({ status: 'done', result, updated_at: new Date().toISOString() })
      .eq('id', jobId);

    return Response.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);

    await supabaseServer
      .from('jobs')
      .update({ status: 'error', error: message, updated_at: new Date().toISOString() })
      .eq('id', jobId);

    return Response.json({ error: message }, { status: 500 });
  }
}
