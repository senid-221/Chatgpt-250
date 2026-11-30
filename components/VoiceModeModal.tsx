'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Captions, Mic, MicOff, Send, X } from 'lucide-react';
import { ModelId, VoiceName } from '@/lib/types';

interface VoiceModeModalProps {
  isOpen: boolean;
  voice: VoiceName;
  modelId: ModelId;
  onClose: () => void;
  onAppendTurn?: (userText: string, assistantText: string) => void;
}

type VoicePhase = 'idle' | 'listening' | 'thinking' | 'speaking';

export default function VoiceModeModal({
  isOpen,
  voice,
  modelId,
  onClose,
  onAppendTurn,
}: VoiceModeModalProps) {
  const [phase, setPhase] = useState<VoicePhase>('idle');
  const [showCaptions, setShowCaptions] = useState(true);
  const [userCaption, setUserCaption] = useState('');
  const [assistantCaption, setAssistantCaption] = useState(
    'Tap the microphone or type below to start a voice conversation.'
  );
  const [typedFallback, setTypedFallback] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const historyRef = useRef<{ role: 'user' | 'assistant'; content: string }[]>([]);

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
      audioRef.current = null;
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  if (!isOpen) return null;

  const processUserTurn = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;

    setErrorMsg(null);
    setUserCaption(trimmed);
    setPhase('thinking');
    historyRef.current.push({ role: 'user', content: trimmed });

    try {
      const chatResp = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          modelId,
          messages: historyRef.current,
          customInstructions: {
            enabled: true,
            responseStyle:
              'Keep your spoken voice response concise, warm, and natural (2-4 sentences, no markdown code blocks).',
          },
        }),
      });

      const reader = chatResp.body?.getReader();
      if (!reader) throw new Error('Stream unavailable');
      const decoder = new TextDecoder();
      let assistantText = '';
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n\n');
        buffer = lines.pop() || '';
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const payload = JSON.parse(line.slice(6)) as {
            type: string;
            text?: string;
            error?: string;
          };
          if (payload.type === 'delta' && payload.text) {
            assistantText += payload.text;
          } else if (payload.type === 'error' && payload.error) {
            throw new Error(payload.error);
          }
        }
      }

      if (!assistantText.trim()) {
        assistantText = 'I did not catch a response. Could you repeat that?';
      }

      historyRef.current.push({ role: 'assistant', content: assistantText });
      setAssistantCaption(assistantText);
      onAppendTurn?.(trimmed, assistantText);

      // Generate spoken audio via Gemini TTS
      setPhase('speaking');
      const ttsResp = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: assistantText, voice }),
      });
      const ttsData = (await ttsResp.json()) as { audioBase64?: string; error?: string };
      if (ttsData.audioBase64) {
        const audio = new Audio(`data:audio/wav;base64,${ttsData.audioBase64}`);
        audioRef.current = audio;
        audio.onended = () => setPhase('idle');
        audio.onerror = () => setPhase('idle');
        await audio.play().catch(() => setPhase('idle'));
      } else {
        setPhase('idle');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Voice turn failed.');
      setPhase('idle');
    }
  };

  const toggleMic = async () => {
    setErrorMsg(null);
    if (phase === 'speaking' && audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
      setPhase('idle');
    }

    if (phase === 'listening' && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setPhase('thinking');
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setErrorMsg('Microphone unavailable. Use the text input below to talk in Voice Mode.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size === 0) {
          setPhase('idle');
          return;
        }
        const base64 = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || '').split(',')[1] || '');
          reader.readAsDataURL(blob);
        });
        const resp = await fetch('/api/transcribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ audioBase64: base64, mimeType: blob.type || 'audio/webm' }),
        });
        const data = (await resp.json()) as { text?: string; error?: string };
        if (data.text) {
          await processUserTurn(data.text);
        } else {
          setErrorMsg(data.error || 'Could not hear speech clearly.');
          setPhase('idle');
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setPhase('listening');
    } catch {
      setErrorMsg('Microphone permission denied. Type below to test Voice Mode.');
      setPhase('idle');
    }
  };

  const orbScale =
    phase === 'speaking' ? [1, 1.12, 1.03, 1.15, 1] : phase === 'listening' ? [1, 1.06, 1] : 1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Hoziana Voice Mode"
      className="fixed inset-0 z-50 bg-[#141414] text-white flex flex-col justify-between p-6"
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between">
        <div className="text-sm font-medium text-white/80">
          Voice Mode · {voice}
        </div>
        <button
          type="button"
          onClick={() => setShowCaptions((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
            showCaptions
              ? 'border-white/30 bg-white/10 text-white'
              : 'border-white/10 text-white/60 hover:text-white'
          }`}
          aria-label="Toggle live captions"
        >
          <Captions className="w-4 h-4" />
          <span>Captions</span>
        </button>
      </div>

      {/* Center Breathing Orb */}
      <div className="flex-1 flex flex-col items-center justify-center gap-8 max-w-xl mx-auto w-full">
        <motion.div
          animate={{ scale: orbScale }}
          transition={{
            duration: phase === 'speaking' ? 1.4 : 1.8,
            repeat: phase === 'idle' || phase === 'thinking' ? 0 : Infinity,
            ease: 'easeInOut',
          }}
          className="w-44 h-44 rounded-full bg-gradient-to-br from-[#F3F4F6] via-[#D1D5DB] to-[#6B7280] shadow-2xl flex items-center justify-center"
        >
          <div className="w-36 h-36 rounded-full bg-gradient-to-tr from-[#38BDF8]/30 via-white/70 to-[#FFFFFF]/90" />
        </motion.div>

        <div className="text-center space-y-2">
          <div className="text-xs uppercase tracking-widest text-white/50">
            {phase === 'listening'
              ? 'Listening... tap mic to send'
              : phase === 'thinking'
                ? 'Thinking...'
                : phase === 'speaking'
                  ? 'Speaking...'
                  : 'Ready'}
          </div>

          {showCaptions && (
            <div className="space-y-2">
              {userCaption && (
                <p className="text-sm text-white/60">You: &ldquo;{userCaption}&rdquo;</p>
              )}
              <p className="text-base text-white/95 leading-relaxed">{assistantCaption}</p>
            </div>
          )}

          {errorMsg && <p className="text-xs text-[#FCA5A5]">{errorMsg}</p>}
        </div>

        {/* Text fallback inside Voice Mode for silent/headless use */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!typedFallback.trim() || phase === 'thinking') return;
            const txt = typedFallback;
            setTypedFallback('');
            void processUserTurn(txt);
          }}
          className="w-full max-w-md flex items-center gap-2"
        >
          <input
            type="text"
            value={typedFallback}
            onChange={(e) => setTypedFallback(e.target.value)}
            placeholder="Or type a message to speak back..."
            aria-label="Send text to Voice Mode"
            className="flex-1 rounded-full bg-white/10 border border-white/15 px-4 py-2 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-white/40"
          />
          <button
            type="submit"
            disabled={!typedFallback.trim() || phase === 'thinking'}
            aria-label="Send voice prompt"
            className="p-2.5 rounded-full bg-white text-[#0D0D0D] disabled:opacity-30"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>

      {/* Bottom Call Controls */}
      <div className="flex items-center justify-center gap-6 pb-4">
        <button
          type="button"
          onClick={toggleMic}
          disabled={phase === 'thinking'}
          aria-label={phase === 'listening' ? 'Stop speaking and send' : 'Start speaking'}
          className={`w-14 h-14 rounded-full flex items-center justify-center transition-colors ${
            phase === 'listening'
              ? 'bg-[#10A37F] text-white'
              : 'bg-white/15 text-white hover:bg-white/25'
          }`}
        >
          {phase === 'listening' ? <Mic className="w-6 h-6" /> : <MicOff className="w-6 h-6" />}
        </button>

        <button
          type="button"
          onClick={onClose}
          aria-label="End voice mode"
          className="w-14 h-14 rounded-full bg-[#EF4444] text-white hover:bg-[#DC2626] flex items-center justify-center transition-colors"
        >
          <X className="w-6 h-6" />
        </button>
      </div>
    </div>
  );
}
