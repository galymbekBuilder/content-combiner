import { supabaseServer } from '@/lib/supabase';

export async function GET() {
  const path = `${crypto.randomUUID()}.webm`;

  const { data, error } = await supabaseServer.storage
    .from('audio')
    .createSignedUploadUrl(path);

  if (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }

  return Response.json({ signedUrl: data.signedUrl, path });
}
