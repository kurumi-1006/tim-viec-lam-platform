'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowRight, AudioLines, Headphones, LoaderCircle, Mic, Sparkles, Square } from 'lucide-react';
import { ToastFeedback } from '@/components/toast-provider';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { getAiWorkspaceCopy } from '@/components/ai-workspace-copy';
import { clientApi } from '@/lib/client-api';

type InterviewQuestion = { question: string; competency: string };
type InterviewSession = { id: string; targetRole: string; questions: InterviewQuestion[]; status: string };
type InterviewFeedback = {
  overall?: string;
  score?: number;
  feedback?: { questionIndex: number; strengths: string[]; improvements: string[]; sampleFollowUp: string }[];
};
type LocalSpeechAvailability = 'available' | 'downloadable' | 'downloading' | 'unavailable';
type BrowserSpeechResult = { isFinal: boolean; 0?: { transcript: string } };
type BrowserSpeechRecognition = {
  lang: string;
  processLocally: boolean;
  continuous: boolean;
  interimResults: boolean;
  onstart: ((event: Event) => void) | null;
  onresult: ((event: Event) => void) | null;
  onerror: ((event: Event) => void) | null;
  onend: ((event: Event) => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};
type BrowserSpeechRecognitionConstructor = {
  new(): BrowserSpeechRecognition;
  available?: (options: { langs: string[]; processLocally: true }) => Promise<LocalSpeechAvailability>;
};
type BrowserSpeechRecognitionWindow = Window & {
  SpeechRecognition?: BrowserSpeechRecognitionConstructor;
  webkitSpeechRecognition?: BrowserSpeechRecognitionConstructor;
};
/** Buổi luyện phỏng vấn có tiến độ và dữ liệu riêng với thao tác đọc/nhập giọng nói. */
export function AiInterviewPracticeTool({
  enabled,
  locale,
}: {
  enabled: boolean;
  locale: string;
}) {
  const copy = getAiWorkspaceCopy(locale).interview;
  const en = locale === 'en';
  const speechLanguage = en ? 'en-US' : 'vi-VN';
  const [role, setRole] = useState('Backend Developer');
  const [interview, setInterview] = useState<InterviewSession | null>(null);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answer, setAnswer] = useState('');
  const [feedback, setFeedback] = useState<InterviewFeedback | null>(null);
  const [busy, setBusy] = useState(false);
  const [speechBusy, setSpeechBusy] = useState(false);
  const [speechStarting, setSpeechStarting] = useState(false);
  const [speechRecording, setSpeechRecording] = useState(false);
  const [speechEngine, setSpeechEngine] = useState<'chrome' | 'whisper' | null>(null);
  const [localSpeechState, setLocalSpeechState] = useState<{ language: string; status: 'checking' | 'available' | 'whisper' }>({
    language: speechLanguage,
    status: 'checking',
  });
  const [error, setError] = useState('');
  const recorderRef = useRef<MediaRecorder | null>(null);
  const localRecognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const localRecognitionConstructorRef = useRef<BrowserSpeechRecognitionConstructor | null>(null);
  const localSpeechStatusRef = useRef<'checking' | 'available' | 'whisper'>('checking');
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const speechAbortRef = useRef<AbortController | null>(null);
  const cancelledSpeechRef = useRef(false);
  const currentQuestion = interview?.questions[questionIndex];
  const progress = interview ? ((questionIndex + 1) / interview.questions.length) * 100 : 0;
  const localSpeechStatus = localSpeechState.language === speechLanguage ? localSpeechState.status : 'checking';

  useEffect(() => {
    let active = true;
    const recognitionWindow = window as BrowserSpeechRecognitionWindow;
    const constructor = recognitionWindow.SpeechRecognition ?? recognitionWindow.webkitSpeechRecognition ?? null;
    localRecognitionConstructorRef.current = constructor;
    localSpeechStatusRef.current = 'checking';

    void Promise.resolve().then(() => {
      if (!constructor?.available) return 'unavailable' as const;
      return constructor.available({ langs: [speechLanguage], processLocally: true });
    }).then((availability) => {
      if (!active) return;
      const nextStatus = availability === 'available' ? 'available' : 'whisper';
      localSpeechStatusRef.current = nextStatus;
      setLocalSpeechState({ language: speechLanguage, status: nextStatus });
    }).catch(() => {
      if (!active) return;
      localSpeechStatusRef.current = 'whisper';
      setLocalSpeechState({ language: speechLanguage, status: 'whisper' });
    });

    return () => { active = false; };
  }, [speechLanguage]);

  useEffect(() => () => {
    cancelledSpeechRef.current = true;
    speechAbortRef.current?.abort();
    localRecognitionRef.current?.abort();
    localRecognitionRef.current = null;
    recorderRef.current?.stop();
    streamRef.current?.getTracks().forEach((track) => track.stop());
    if (recordTimerRef.current) clearTimeout(recordTimerRef.current);
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  }, []);

  async function startInterview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const targetRole = role.trim();
    if (targetRole.length < 2 || targetRole.length > 120) return;
    setBusy(true);
    setError('');
    setFeedback(null);
    setQuestionIndex(0);
    setAnswer('');
    try {
      const session = await clientApi<InterviewSession>('/ai/mock-interviews', {
        method: 'POST',
        body: JSON.stringify({ targetRole, locale: en ? 'en' : 'vi' }),
      });
      if (!session.questions?.length) throw new Error(copy.noQuestions);
      setInterview(session);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : copy.noQuestions);
    } finally {
      setBusy(false);
    }
  }

  async function submitAnswer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!interview || !answer.trim()) return;
    setBusy(true);
    setError('');
    try {
      await clientApi(`/ai/mock-interviews/${interview.id}/answers`, {
        method: 'POST',
        body: JSON.stringify({ questionIndex, answer: answer.trim() }),
      });
      setAnswer('');
      if (questionIndex + 1 < interview.questions.length) {
        setQuestionIndex((index) => index + 1);
      } else {
        const result = await clientApi<{ feedback: InterviewFeedback }>(
          `/ai/mock-interviews/${interview.id}/complete?locale=${en ? 'en' : 'vi'}`,
          { method: 'POST' },
        );
        setFeedback(result.feedback);
        setInterview(null);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : copy.submitFailed);
    } finally {
      setBusy(false);
    }
  }

  function appendSpeechTranscript(value: string) {
    const transcript = value.trim();
    if (!transcript) {
      setError(copy.noSpeech);
      return;
    }
    setAnswer((current) => `${current}${current ? ' ' : ''}${transcript}`);
  }

  function startSpeechInput() {
    const activeRecognition = localRecognitionRef.current;
    if (activeRecognition) {
      activeRecognition.stop();
      return;
    }
    const activeRecorder = recorderRef.current;
    if (activeRecorder?.state === 'recording') {
      activeRecorder.stop();
      return;
    }

    if (localSpeechStatusRef.current === 'checking') return;
    cancelledSpeechRef.current = false;
    setError('');
    setSpeechStarting(true);

    const SpeechRecognition = localRecognitionConstructorRef.current;
    if (localSpeechStatusRef.current === 'available' && SpeechRecognition) {
      setSpeechEngine('chrome');
      startLocalSpeechInput(SpeechRecognition);
      return;
    }

    setSpeechEngine('whisper');
    void startWhisperSpeechInput();
  }

  function startLocalSpeechInput(SpeechRecognition: BrowserSpeechRecognitionConstructor) {
    let recognition: BrowserSpeechRecognition;
    try {
      recognition = new SpeechRecognition();
    } catch {
      void startWhisperSpeechInput();
      return;
    }
    let hasError = false;
    let hasTranscript = false;
    let fallingBackToWhisper = false;
    recognition.lang = speechLanguage;
    recognition.processLocally = true;
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.onstart = () => {
      setSpeechStarting(false);
      setSpeechRecording(true);
    };
    recognition.onresult = (rawEvent) => {
      const event = rawEvent as Event & { resultIndex: number; results: ArrayLike<BrowserSpeechResult> };
      const transcript = Array.from({ length: Math.max(0, event.results.length - event.resultIndex) }, (_, index) => {
        const result = event.results[event.resultIndex + index];
        return result.isFinal ? result[0]?.transcript ?? '' : '';
      }).filter(Boolean).join(' ');
      if (transcript.trim()) {
        hasTranscript = true;
        appendSpeechTranscript(transcript);
      }
    };
    recognition.onerror = (rawEvent) => {
      const code = (rawEvent as Event & { error?: string }).error ?? '';
      if (code === 'language-not-supported' || code === 'service-not-allowed') {
        fallingBackToWhisper = true;
        localRecognitionRef.current = null;
        if (recordTimerRef.current) clearTimeout(recordTimerRef.current);
        setSpeechRecording(false);
        setSpeechStarting(true);
        void startWhisperSpeechInput();
        return;
      }
      hasError = true;
      if (localRecognitionRef.current === recognition) localRecognitionRef.current = null;
      if (recordTimerRef.current) clearTimeout(recordTimerRef.current);
      setSpeechRecording(false);
      setSpeechStarting(false);
      if (code === 'not-allowed' || code === 'audio-capture') {
        setError(code === 'not-allowed' ? copy.microphonePermission : copy.microphoneUnavailable);
      } else if (code === 'no-speech') {
        setError(copy.noSpeech);
      } else {
        setError(copy.speechError);
      }
    };
    recognition.onend = () => {
      if (recordTimerRef.current) clearTimeout(recordTimerRef.current);
      if (localRecognitionRef.current === recognition) localRecognitionRef.current = null;
      if (fallingBackToWhisper) return;
      setSpeechRecording(false);
      setSpeechStarting(false);
      if (!cancelledSpeechRef.current && !hasError && !hasTranscript) setError(copy.noSpeech);
    };

    localRecognitionRef.current = recognition;
    try {
      recognition.start();
      recordTimerRef.current = setTimeout(() => {
        if (localRecognitionRef.current === recognition) recognition.stop();
      }, 120_000);
    } catch {
      localRecognitionRef.current = null;
      setSpeechRecording(false);
      setSpeechStarting(true);
      void startWhisperSpeechInput();
    }
  }

  async function startWhisperSpeechInput() {
    setSpeechEngine('whisper');
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setSpeechStarting(false);
      setError(copy.unsupportedSpeech);
      return;
    }

    setSpeechStarting(true);
    let stream: MediaStream | null = null;
    try {
      const activeStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: { ideal: 1 },
          echoCancellation: { ideal: true },
          noiseSuppression: { ideal: true },
          autoGainControl: { ideal: true },
        },
      });
      stream = activeStream;
      if (cancelledSpeechRef.current) {
        activeStream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = activeStream;
      chunksRef.current = [];
      const preferredType = [
        'audio/webm;codecs=opus',
        'audio/ogg;codecs=opus',
        'audio/mp4',
      ].find((type) => MediaRecorder.isTypeSupported(type));
      const recorder = preferredType
        ? new MediaRecorder(activeStream, { mimeType: preferredType })
        : new MediaRecorder(activeStream);
      recorderRef.current = recorder;
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onerror = () => {
        cancelledSpeechRef.current = true;
        if (recordTimerRef.current) clearTimeout(recordTimerRef.current);
        activeStream.getTracks().forEach((track) => track.stop());
        recorderRef.current = null;
        streamRef.current = null;
        setSpeechRecording(false);
        setSpeechBusy(false);
        setSpeechStarting(false);
        setError(copy.speechError);
      };
      recorder.onstop = () => {
        if (recordTimerRef.current) clearTimeout(recordTimerRef.current);
        activeStream.getTracks().forEach((track) => track.stop());
        recorderRef.current = null;
        streamRef.current = null;
        setSpeechRecording(false);
        if (cancelledSpeechRef.current) return;

        const mimeType = recorder.mimeType || chunksRef.current[0]?.type || 'audio/webm';
        const audio = new Blob(chunksRef.current, { type: mimeType });
        chunksRef.current = [];
        if (!audio.size) {
          setError(copy.noSpeech);
          return;
        }

        const extension = mimeType.includes('ogg') ? 'ogg' : mimeType.includes('mp4') ? 'm4a' : 'webm';
        const form = new FormData();
        form.append('file', audio, `interview-answer.${extension}`);
        form.append('language', en ? 'en' : 'vi');
        const abort = new AbortController();
        speechAbortRef.current = abort;
        setSpeechBusy(true);
        void clientApi<{ text: string }>('/ai/speech/transcribe', {
          method: 'POST',
          body: form,
          signal: abort.signal,
        }).then(({ text }) => {
          appendSpeechTranscript(text);
        }).catch((cause: unknown) => {
          if (cause instanceof Error && cause.name === 'AbortError') return;
          setError(copy.speechError);
        }).finally(() => {
          if (speechAbortRef.current === abort) speechAbortRef.current = null;
          if (!cancelledSpeechRef.current) setSpeechBusy(false);
        });
      };
      recorder.start();
      setSpeechStarting(false);
      setSpeechRecording(true);
      recordTimerRef.current = setTimeout(() => {
        if (recorder.state === 'recording') recorder.stop();
      }, 120_000);
    } catch (cause) {
      stream?.getTracks().forEach((track) => track.stop());
      setSpeechStarting(false);
      const name = cause instanceof Error ? cause.name : '';
      if (name === 'NotAllowedError' || name === 'SecurityError') {
        setError(copy.microphonePermission);
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setError(copy.microphoneUnavailable);
      } else if (name === 'NotReadableError' || name === 'TrackStartError') {
        setError(copy.microphoneBusy);
      } else {
        setError(copy.speechError);
      }
    }
  }

  function speakQuestion(question: string) {
    if (!('speechSynthesis' in window)) {
      setError(copy.unsupportedRead);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(question);
    utterance.lang = en ? 'en-US' : 'vi-VN';
    window.speechSynthesis.speak(utterance);
  }

  return (
    <Card className="rounded-2xl shadow-none">
      <CardHeader>
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Headphones aria-hidden="true" className="size-5" /></span>
          <div><CardTitle className="text-base">{copy.title}</CardTitle><CardDescription className="mt-1 leading-5">{copy.description}</CardDescription></div>
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        {error && <ToastFeedback message={error} type="error" />}
        {!interview && !feedback && (
          <form onSubmit={(event) => void startInterview(event)} className="flex flex-col gap-4 rounded-xl bg-muted/25 p-4 sm:flex-row sm:items-end">
            <div className="min-w-0 flex-1 space-y-2"><Label htmlFor="ai-interview-role">{copy.target}</Label><Input id="ai-interview-role" value={role} onChange={(event) => setRole(event.target.value)} minLength={2} maxLength={120} required /></div>
            <Button type="submit" disabled={!enabled || busy || role.trim().length < 2 || role.trim().length > 120}>
              {busy ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : <Sparkles aria-hidden="true" className="size-4" />}
              {busy ? copy.starting : copy.start}
            </Button>
          </form>
        )}

        {interview && currentQuestion && (
          <form onSubmit={(event) => void submitAnswer(event)} className="space-y-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm"><span className="font-medium">{copy.question} {questionIndex + 1} / {interview.questions.length}</span><Badge variant="secondary">{currentQuestion.competency}</Badge></div>
              <div className="h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={en ? 'Interview progress' : 'Tiến độ phỏng vấn'} aria-valuenow={questionIndex + 1} aria-valuemin={1} aria-valuemax={interview.questions.length}><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${progress}%` }} /></div>
            </div>
            <div className="rounded-xl border bg-muted/15 p-4">
              <div className="flex items-start justify-between gap-3"><p className="font-medium leading-6">{currentQuestion.question}</p><Button type="button" variant="ghost" size="icon" onClick={() => speakQuestion(currentQuestion.question)} aria-label={copy.read} title={copy.read}><AudioLines aria-hidden="true" className="size-4" /></Button></div>
            </div>
            <div className="space-y-2"><Label htmlFor="ai-interview-answer">{copy.answer}</Label><Textarea id="ai-interview-answer" rows={6} value={answer} onChange={(event) => setAnswer(event.target.value)} maxLength={8000} required placeholder={copy.answerHint} /><div className="flex items-start justify-between gap-3 text-xs text-muted-foreground"><span>{copy.answerHint}</span><span className="shrink-0">{answer.length}/8000</span></div></div>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant={speechRecording ? 'destructive' : 'outline'} disabled={busy || speechStarting || speechBusy || localSpeechStatus === 'checking'} onClick={() => void startSpeechInput()} aria-live="polite">
                {speechRecording ? <Square aria-hidden="true" className="size-4" /> : speechStarting || speechBusy || localSpeechStatus === 'checking' ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : <Mic aria-hidden="true" className="size-4" />}
                {speechRecording ? copy.stopRecording : speechStarting || localSpeechStatus === 'checking' ? copy.startingMicrophone : speechBusy ? copy.transcribing : copy.dictate}
              </Button>
              <Badge variant="secondary" className="self-center" aria-live="polite">
                {localSpeechStatus === 'checking'
                  ? (en ? 'Checking speech engine' : 'Đang kiểm tra nhận dạng')
                  : localSpeechStatus === 'available' && speechEngine !== 'whisper'
                    ? (en ? 'Chrome local' : 'Chrome cục bộ')
                    : (en ? 'Whisper fallback' : 'Whisper dự phòng')}
              </Badge>
              {speechRecording && <span className="self-center text-sm text-muted-foreground" role="status">{copy.recording}</span>}
              <Button type="submit" disabled={busy || speechStarting || speechRecording || speechBusy || !answer.trim()}>
                {busy ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : <ArrowRight aria-hidden="true" className="size-4" />}
                {questionIndex + 1 < interview.questions.length ? copy.next : copy.finish}
              </Button>
            </div>
          </form>
        )}

        {feedback && (
          <section className="space-y-4" role="status" aria-live="polite">
            <div className="flex flex-col gap-3 rounded-xl border bg-muted/15 p-4 sm:flex-row sm:items-center">
              <span className="grid size-14 shrink-0 place-items-center rounded-full border-4 border-primary/25 text-sm font-semibold text-primary">{feedback.score ?? '—'}</span>
              <div><h3 className="font-semibold">{copy.completed}</h3><p className="text-sm leading-5 text-muted-foreground">{feedback.overall}</p>{typeof feedback.score === 'number' && <p className="mt-1 text-xs text-muted-foreground">{copy.score}: {feedback.score}/100</p>}</div>
            </div>
            {!!feedback.feedback?.length && <div className="space-y-3">{feedback.feedback.map((item) => <article className="rounded-xl border p-4" key={item.questionIndex}><h4 className="text-sm font-medium">{copy.question} {item.questionIndex + 1}</h4><div className="mt-3 grid gap-3 sm:grid-cols-2"><div><p className="mb-1 text-xs font-medium text-primary">{getAiWorkspaceCopy(locale).resume.strengths}</p><ul className="space-y-1 text-sm text-muted-foreground">{item.strengths.map((value, index) => <li key={`${index}-${value}`}>• {value}</li>)}</ul></div><div><p className="mb-1 text-xs font-medium">{getAiWorkspaceCopy(locale).resume.improvements}</p><ul className="space-y-1 text-sm text-muted-foreground">{item.improvements.map((value, index) => <li key={`${index}-${value}`}>• {value}</li>)}</ul></div></div>{item.sampleFollowUp && <p className="mt-3 rounded-lg bg-muted/35 p-3 text-sm"><span className="font-medium">{en ? 'Try adding:' : 'Có thể bổ sung:'}</span> {item.sampleFollowUp}</p>}</article>)}</div>}
            <Button type="button" variant="outline" onClick={() => { setFeedback(null); setQuestionIndex(0); setAnswer(''); }}>{copy.tryAgain}</Button>
          </section>
        )}
      </CardContent>
    </Card>
  );
}
