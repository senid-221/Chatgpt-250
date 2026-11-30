import { NextRequest, NextResponse } from 'next/server';
import { getGeminiClient, isGeminiConfigured } from '@/lib/gemini';
import { getOpenAIApiKey } from '@/lib/external-ai-tools';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { audioBase64?: string; mimeType?: string };
    if (!body.audioBase64) {
      return NextResponse.json({ error: 'Audio data is required.' }, { status: 400 });
    }

    if (isGeminiConfigured()) {
      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: body.mimeType || 'audio/webm',
                data: body.audioBase64,
              },
            },
            {
              text: 'Transcribe the spoken audio accurately into plain text. Return only the transcription with no extra commentary.',
            },
          ],
        },
      });

      return NextResponse.json({
        text: (response.text || '').trim(),
      });
    }

    const openAiKey = getOpenAIApiKey();
    if (openAiKey) {
      const mimeType = body.mimeType || 'audio/webm';
      const ext = mimeType.includes('mp4')
        ? 'mp4'
        : mimeType.includes('wav')
          ? 'wav'
          : mimeType.includes('mpeg') || mimeType.includes('mp3')
            ? 'mp3'
            : 'webm';
      const audioBuffer = Buffer.from(body.audioBase64, 'base64');
      const formData = new FormData();
      formData.append('file', new Blob([audioBuffer], { type: mimeType }), `audio.${ext}`);
      formData.append('model', 'whisper-1');

      const resp = await fetch('https://api.openai.com/v1/audio/transcriptions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${openAiKey}`,
        },
        body: formData,
        signal: AbortSignal.timeout(30000),
      });

      const data = (await resp.json().catch(() => ({}))) as {
        text?: string;
        error?: { message?: string };
      };
      if (!resp.ok) {
        return NextResponse.json(
          { error: data.error?.message || `OpenAI transcription returned status ${resp.status}.` },
          { status: resp.status }
        );
      }

      return NextResponse.json({
        text: (data.text || '').trim(),
      });
    }

    return NextResponse.json(
      {
        error:
          'Audio transcription requires GEMINI_API_KEY or OPENAI_API_KEY configured in Settings > Secrets.',
      },
      { status: 503 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Audio transcription failed.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
