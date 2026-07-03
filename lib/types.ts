export type InputType = 'text' | 'url' | 'youtube' | 'audio';

export type JobStatus = 'pending' | 'processing' | 'done' | 'error';

export interface Job {
  id: string;
  user_id: string | null;
  status: JobStatus;
  input_type: InputType;
  input_payload: Record<string, unknown>;
  result: Record<string, unknown> | null;
  error: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface GenerateResult {
  telegram: string;
  linkedin: string;
  twitter: string;
  image_url: string;
}
