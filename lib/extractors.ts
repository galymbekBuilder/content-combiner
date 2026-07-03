import Groq from 'groq-sdk';
import { fetchTranscript } from 'youtube-transcript';
import { supabaseServer } from './supabase';

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

export function extractText(text: string): string {
  return text;
}

export async function extractUrl(url: string): Promise<string> {
  const res = await fetch(`https://r.jina.ai/${url}`, {
    headers: {
      Accept: 'text/plain',
      'X-Return-Format': 'markdown',
    },
  });
  if (!res.ok) throw new Error(`Jina fetch failed: ${res.status}`);
  return res.text();
}

export async function extractYoutube(url: string): Promise<string> {
  const videoId = parseVideoId(url);
  const segments = await fetchTranscript(videoId);
  return segments.map((s) => s.text).join(' ');
}

export async function extractAudio(storagePath: string): Promise<string> {
  const { data, error } = await supabaseServer.storage
    .from('audio')
    .download(storagePath);
  if (error) throw new Error(`Storage download failed: ${error.message}`);
  if (!data) throw new Error('Storage returned empty file');

  const arrayBuffer = await data.arrayBuffer();
  const filename = storagePath.split('/').pop() ?? 'audio.webm';
  const file = new File([arrayBuffer], filename, { type: data.type || 'audio/webm' });

  const transcription = await groq.audio.transcriptions.create({
    file,
    model: 'whisper-large-v3-turbo',
  });
  return transcription.text;
}

function parseVideoId(input: string): string {
  const patterns = [
    /[?&]v=([^&\s]+)/,
    /youtu\.be\/([^?&\s]+)/,
    /youtube\.com\/embed\/([^?&\s]+)/,
  ];
  for (const re of patterns) {
    const m = input.match(re);
    if (m) return m[1];
  }
  return input;
}
