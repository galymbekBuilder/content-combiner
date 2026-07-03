import { supabaseServer } from '@/lib/supabase';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const { data: job, error } = await supabaseServer
    .from('jobs')
    .select('id, status, result, error')
    .eq('id', id)
    .single();

  if (error || !job) {
    return Response.json({ error: 'Not found' }, { status: 404 });
  }

  return Response.json(job);
}
