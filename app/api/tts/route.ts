import { NextRequest, NextResponse } from 'next/server';
import { getGeminiClient, isGeminiConfigured } from '@/lib/gemini';
import { getOpenAIApiKey } from '@/lib/external-ai-tools';
import { VoiceName } from '@/lib/types';

const ALLOWED_VOICES: VoiceName[] = ['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'];

const OPENAI_VOICE_MAP: Record<VoiceName, string> = {
  Kore: 'nova',
  Puck: 'echo',
  Charon: 'onyx',
  Fenrir: 'fable',
  Zephyr: 'alloy',
};

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { text?: string; voice?: VoiceName };
    const rawText = (body.text || '').trim();
    if (!rawText) {
      return NextResponse.json({ error: 'Text is required for speech generation.' }, { status: 400 });
    }

    // Strip markdown symbols lightly for smoother read-aloud
    const cleanText = rawText
      .replace(/```[\s\S]*?```/g, 'Code snippet omitted.')
      .replace(/[#*_`>]/g, '')
      .slice(0, 3500);

    const voice: VoiceName = ALLOWED_VOICES.includes(body.voice as VoiceName)
      ? (body.voice as VoiceName)
      : 'Kore';

    if (isGeminiConfigured()) {
      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: cleanText,
                speechMetadata: {
                  style: 'Natural, conversational, clear assistant voice',
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: voice },
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        return NextResponse.json({ error: 'No audio returned by TTS model.' }, { status: 502 });
      }

      return NextResponse.json({
        audioBase64: base64Audio,
        mimeType: 'audio/wav',
      });
    }

    const openAiKey = getOpenAIApiKey();
    if (openAiKey) {
      const resp = await fetch('https://api.openai.com/v1/audio/speech', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openAiKey}`,
        },
        body: JSON.stringify({
          model: 'tts-1',
          input: cleanText,
          voice: OPENAI_VOICE_MAP[voice],
          response_format: 'wav',
        }),
        signal: AbortSignal.timeout(30000),
      });

      if (!resp.ok) {
        const errData = (await resp.json().catch(() => ({}))) as { error?: { message?: string } };
        return NextResponse.json(
          { error: errData.error?.message || `OpenAI TTS returned status ${resp.status}.` },
          { status: resp.status }
        );
      }

      const arrayBuf = await resp.arrayBuffer();
      const audioBase64 = Buffer.from(arrayBuf).toString('base64');
      return NextResponse.json({
        audioBase64,
        mimeType: 'audio/wav',
      });
    }

    return NextResponse.json(
      {
        error:
          'Speech generation requires GEMINI_API_KEY or OPENAI_API_KEY configured in Settings > Secrets.',
      },
      { status: 503 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'TTS generation failed.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
