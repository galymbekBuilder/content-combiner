'use client';

import { useState, useRef, useEffect, useCallback } from 'react';

type Tab = 'text' | 'url' | 'youtube' | 'audio';
type AppStatus = 'idle' | 'pending' | 'processing' | 'done' | 'error';

interface Post {
  platform: string;
  content: string;
  image_prompt_en: string;
}

const PLATFORM_COLOR: Record<string, string> = {
  telegram: 'bg-blue-600',
  linkedin: 'bg-sky-600',
  twitter: 'bg-violet-600',
};

const PLATFORM_LABEL: Record<string, string> = {
  telegram: 'Telegram',
  linkedin: 'LinkedIn',
  twitter: 'Twitter / X',
};

const STATUS_LABEL: Record<AppStatus, string> = {
  idle: '',
  pending: 'Отправка задания…',
  processing: 'Генерация постов…',
  done: 'Готово!',
  error: 'Ошибка',
};

const MAX_FILE_BYTES = 50 * 1024 * 1024;

const TABS: { id: Tab; label: string }[] = [
  { id: 'text', label: 'Текст' },
  { id: 'url', label: 'URL' },
  { id: 'youtube', label: 'YouTube' },
  { id: 'audio', label: 'Аудио' },
];

export default function Home() {
  const [activeTab, setActiveTab] = useState<Tab>('text');
  const [textInput, setTextInput] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [youtubeInput, setYoutubeInput] = useState('');
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [jobId, setJobId] = useState<string | null>(null);
  const [status, setStatus] = useState<AppStatus>('idle');
  const [posts, setPosts] = useState<Post[]>([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [copied, setCopied] = useState<Record<number, boolean>>({});

  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const stopPolling = useCallback(() => {
    if (pollRef.current !== null) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  useEffect(() => () => stopPolling(), [stopPolling]);

  const startPolling = useCallback(
    (id: string) => {
      stopPolling();
      pollRef.current = setInterval(async () => {
        try {
          const res = await fetch(`/api/job/${id}`);
          const data = (await res.json()) as {
            status: string;
            result?: { posts?: Post[] };
            error?: string;
          };
          if (data.status === 'done') {
            stopPolling();
            setStatus('done');
            setPosts(data.result?.posts ?? []);
          } else if (data.status === 'error') {
            stopPolling();
            setStatus('error');
            setErrorMsg(data.error ?? 'Неизвестная ошибка');
          }
        } catch {
          stopPolling();
          setStatus('error');
          setErrorMsg('Ошибка при опросе сервера');
        }
      }, 2000);
    },
    [stopPolling],
  );

  const validateAudioFile = (file: File): string | null => {
    if (!file.type.startsWith('audio/')) return 'Допустимы только аудиофайлы';
    if (file.size > MAX_FILE_BYTES) return 'Файл превышает 50 МБ';
    return null;
  };

  const handleAudioFile = (file: File) => {
    const err = validateAudioFile(file);
    if (err) { setErrorMsg(err); return; }
    setErrorMsg('');
    setAudioFile(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleAudioFile(file);
  };

  const handleCopy = async (text: string, idx: number) => {
    await navigator.clipboard.writeText(text);
    setCopied((prev) => ({ ...prev, [idx]: true }));
    setTimeout(() => setCopied((prev) => ({ ...prev, [idx]: false })), 2000);
  };

  const handleSubmit = async () => {
    setStatus('pending');
    setPosts([]);
    setErrorMsg('');
    setJobId(null);

    try {
      let inputPayload: Record<string, string>;

      if (activeTab === 'audio') {
        if (!audioFile) throw new Error('Выберите аудиофайл');

        const urlRes = await fetch('/api/upload-url');
        if (!urlRes.ok) throw new Error('Не удалось получить URL загрузки');
        const { signedUrl, path } = (await urlRes.json()) as {
          signedUrl: string;
          path: string;
        };

        const uploadRes = await fetch(signedUrl, {
          method: 'PUT',
          body: audioFile,
          headers: { 'Content-Type': audioFile.type },
        });
        if (!uploadRes.ok) throw new Error('Ошибка загрузки аудиофайла');

        inputPayload = { path };
      } else if (activeTab === 'text') {
        if (!textInput.trim()) throw new Error('Введите текст');
        inputPayload = { text: textInput.trim() };
      } else if (activeTab === 'url') {
        if (!urlInput.trim()) throw new Error('Введите URL');
        inputPayload = { url: urlInput.trim() };
      } else {
        if (!youtubeInput.trim()) throw new Error('Введите YouTube URL');
        inputPayload = { url: youtubeInput.trim() };
      }

      const genRes = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input_type: activeTab, input_payload: inputPayload }),
      });
      if (!genRes.ok) throw new Error('Ошибка создания задания');
      const { jobId: newJobId } = (await genRes.json()) as { jobId: string };

      setJobId(newJobId);
      setStatus('processing');
      startPolling(newJobId);
    } catch (err) {
      setStatus('error');
      setErrorMsg(err instanceof Error ? err.message : 'Неизвестная ошибка');
    }
  };

  const isLoading = status === 'pending' || status === 'processing';

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 flex flex-col items-center px-4 py-12">
      <header className="mb-10 text-center">
        <h1 className="text-3xl font-bold tracking-tight">Контент-комбайн</h1>
        <p className="mt-2 text-sm text-gray-400">
          Вставьте контент — получите готовые посты для всех платформ
        </p>
      </header>

      <div className="w-full max-w-2xl">
        {/* Tabs */}
        <div className="flex rounded-xl overflow-hidden border border-gray-800 mb-6">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id);
                setErrorMsg('');
              }}
              className={`flex-1 py-3 text-sm font-medium transition-colors ${
                activeTab === tab.id
                  ? 'bg-gray-800 text-white'
                  : 'bg-gray-900 text-gray-400 hover:text-white hover:bg-gray-800/50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Input area */}
        <div className="mb-4">
          {activeTab === 'text' && (
            <textarea
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder="Вставьте текст для обработки…"
              rows={6}
              className="w-full rounded-xl bg-gray-900 border border-gray-700 px-4 py-3 text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            />
          )}

          {activeTab === 'url' && (
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://example.com/article"
              className="w-full rounded-xl bg-gray-900 border border-gray-700 px-4 py-3 text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          )}

          {activeTab === 'youtube' && (
            <input
              type="url"
              value={youtubeInput}
              onChange={(e) => setYoutubeInput(e.target.value)}
              placeholder="https://youtube.com/watch?v=…"
              className="w-full rounded-xl bg-gray-900 border border-gray-700 px-4 py-3 text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          )}

          {activeTab === 'audio' && (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`relative flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed px-6 py-10 cursor-pointer transition-colors select-none ${
                isDragging
                  ? 'border-blue-500 bg-blue-500/10'
                  : audioFile
                    ? 'border-green-500 bg-green-500/10'
                    : 'border-gray-700 bg-gray-900 hover:border-gray-500'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleAudioFile(file);
                  e.target.value = '';
                }}
              />
              <span className="text-3xl">{audioFile ? '🎵' : '🎤'}</span>
              {audioFile ? (
                <div className="text-center">
                  <p className="text-sm font-medium text-green-400">{audioFile.name}</p>
                  <p className="text-xs text-gray-500 mt-1">
                    {(audioFile.size / 1024 / 1024).toFixed(1)} МБ
                  </p>
                </div>
              ) : (
                <div className="text-center">
                  <p className="text-sm text-gray-300">Перетащите аудиофайл или нажмите</p>
                  <p className="text-xs text-gray-500 mt-1">audio/* · до 50 МБ</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Inline error (idle/error state only) */}
        {errorMsg && !isLoading && (
          <p className="mb-4 rounded-lg bg-red-900/40 border border-red-700 px-4 py-2 text-sm text-red-400">
            {errorMsg}
          </p>
        )}

        {/* Submit button */}
        <button
          onClick={handleSubmit}
          disabled={isLoading}
          className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed py-3 text-sm font-semibold transition-colors"
        >
          {isLoading ? STATUS_LABEL[status] : 'Сгенерировать посты'}
        </button>

        {/* Hidden job id — useful for debugging */}
        {jobId && <p className="mt-2 text-center text-xs text-gray-600">job: {jobId}</p>}
      </div>

      {/* Skeleton cards */}
      {isLoading && (
        <div className="mt-12 w-full max-w-2xl space-y-6">
          <p className="text-center text-sm text-gray-400">{STATUS_LABEL[status]}</p>
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="rounded-2xl bg-gray-900 border border-gray-800 p-5 animate-pulse space-y-3"
            >
              <div className="h-5 w-24 rounded-full bg-gray-700" />
              <div className="space-y-2">
                <div className="h-3 rounded bg-gray-800 w-full" />
                <div className="h-3 rounded bg-gray-800 w-5/6" />
                <div className="h-3 rounded bg-gray-800 w-4/6" />
              </div>
              <div className="h-40 rounded-xl bg-gray-800" />
            </div>
          ))}
        </div>
      )}

      {/* Result cards */}
      {status === 'done' && posts.length > 0 && (
        <div className="mt-12 w-full max-w-2xl space-y-6">
          {posts.map((post, idx) => (
            <article
              key={idx}
              className="rounded-2xl bg-gray-900 border border-gray-800 p-5 space-y-4"
            >
              {/* Header: badge + copy */}
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`px-3 py-1 rounded-full text-xs font-semibold text-white ${
                    PLATFORM_COLOR[post.platform] ?? 'bg-gray-600'
                  }`}
                >
                  {PLATFORM_LABEL[post.platform] ?? post.platform}
                </span>
                <button
                  onClick={() => handleCopy(post.content, idx)}
                  className="text-xs px-3 py-1 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-300 transition-colors"
                >
                  {copied[idx] ? 'Скопировано!' : 'Копировать'}
                </button>
              </div>

              {/* Post text */}
              <p className="text-sm text-gray-200 leading-relaxed whitespace-pre-wrap">
                {post.content}
              </p>

              {/* Image from Pollinations */}
              {post.image_prompt_en && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`https://image.pollinations.ai/prompt/${encodeURIComponent(
                    post.image_prompt_en,
                  )}?width=800&height=450&nologo=true`}
                  alt={`Illustration for ${PLATFORM_LABEL[post.platform] ?? post.platform}`}
                  className="w-full rounded-xl object-cover"
                  loading="lazy"
                />
              )}
            </article>
          ))}
        </div>
      )}

      {/* Error result */}
      {status === 'error' && errorMsg && (
        <div className="mt-8 w-full max-w-2xl rounded-xl bg-red-900/40 border border-red-700 px-5 py-4 text-sm text-red-400">
          <span className="font-semibold">Ошибка: </span>
          {errorMsg}
        </div>
      )}
    </div>
  );
}
