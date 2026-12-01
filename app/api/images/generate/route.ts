import { NextRequest, NextResponse } from 'next/server';
import { isGeminiConfigured } from '@/lib/gemini';
import { extractBearerToken } from '@/lib/auth-crypto';
import { neonGetSubscriberFromSession } from '@/lib/neon-admin-store';

export const runtime = 'nodejs';
export const maxDuration = 60;

const IMAGE_MODEL = 'gemini-2.5-flash-image';
const MAX_PROMPT_LENGTH = 4000;
const MAX_SOURCE_IMAGE_BYTES = 3 * 1024 * 1024;
const ALLOWED_ASPECT_RATIOS = new Set([
  '1:1', '1:4', '1:8', '2:3', '3:2', '3:4', '4:1', '4:3', '4:5', '5:4', '8:1', '9:16', '16:9', '21:9',
]);
const ALLOWED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);

interface GeminiPart {
  text?: string;
  inlineData?: { mimeType?: string; data?: string };
}

interface GeminiResponse {
  candidates?: Array<{
    content?: { parts?: GeminiPart[] };
    finishReason?: string;
  }>;
  promptFeedback?: { blockReason?: string };
  error?: { message?: string; status?: string };
}

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

function parseImageDataUrl(value: unknown): { mimeType: string; data: string } | null {
  if (typeof value !== 'string') return null;
  const match = value.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match || !ALLOWED_IMAGE_TYPES.has(match[1])) return null;
  const data = match[2];
  if (Buffer.byteLength(data, 'base64') > MAX_SOURCE_IMAGE_BYTES) return null;
  return { mimeType: match[1], data };
}

export async function POST(request: NextRequest) {
  const token = request.cookies.get('hoziana_subscriber_session')?.value || extractBearerToken(request.headers.get('authorization'));
  try {
    const subscriber = await neonGetSubscriberFromSession(token);
    if (!subscriber) return jsonError('An active subscriber session is required to generate images.', 401);
  } catch (error) {
    console.error('Image generation subscriber check failed:', error);
    return jsonError('Unable to verify your account right now.', 503);
  }

  if (!isGeminiConfigured()) {
    return jsonError('Image generation is not configured. Add GEMINI_API_KEY to the server environment.', 503);
  }

  let body: {
    prompt?: unknown;
    negativePrompt?: unknown;
    aspectRatio?: unknown;
    sourceImage?: unknown;
    mode?: unknown;
  };

  try {
    body = await request.json();
  } catch {
    return jsonError('Request body must be valid JSON.', 400);
  }

  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
  if (!prompt) return jsonError('Enter a prompt describing the image you want.', 400);
  if (prompt.length > MAX_PROMPT_LENGTH) {
    return jsonError(`Prompt must be ${MAX_PROMPT_LENGTH} characters or fewer.`, 400);
  }

  const negativePrompt =
    typeof body.negativePrompt === 'string' ? body.negativePrompt.trim().slice(0, 1000) : '';
  const aspectRatio =
    typeof body.aspectRatio === 'string' && ALLOWED_ASPECT_RATIOS.has(body.aspectRatio)
      ? body.aspectRatio
      : '1:1';
  const mode = body.mode === 'edit' ? 'edit' : 'generate';
  const sourceImage = parseImageDataUrl(body.sourceImage);

  if (mode === 'edit' && !sourceImage) {
    return jsonError('Upload a PNG, JPEG, or WebP image to edit (maximum 3 MB).', 400);
  }
  if (body.sourceImage && !sourceImage) {
    return jsonError('The source image must be a valid PNG, JPEG, or WebP data URL under 3 MB.', 400);
  }

  const imagePrompt = [
    mode === 'edit'
      ? 'Edit the supplied image according to the instructions. Preserve important subject identity and composition unless the user asks to change them.'
      : 'Create a high-quality original image from the following brief.',
    prompt,
    negativePrompt ? `Avoid these elements: ${negativePrompt}` : '',
    'Return the finished image. Do not merely describe the image.',
  ].filter(Boolean).join('\n\n');

  const parts: Array<Record<string, unknown>> = [{ text: imagePrompt }];
  if (sourceImage) {
    parts.push({ inlineData: { mimeType: sourceImage.mimeType, data: sourceImage.data } });
  }

  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  let providerResponse: Response;
  try {
    providerResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${IMAGE_MODEL}:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          contents: [{ role: 'user', parts }],
          generationConfig: {
            responseModalities: ['TEXT', 'IMAGE'],
            imageConfig: { aspectRatio },
          },
        }),
        signal: AbortSignal.timeout(55_000),
        cache: 'no-store',
      }
    );
  } catch (error) {
    console.error('Gemini image request failed:', error);
    return jsonError('The image service could not be reached. Please try again.', 502);
  }

  const result = (await providerResponse.json().catch(() => ({}))) as GeminiResponse;
  if (!providerResponse.ok) {
    console.error('Gemini image API error:', providerResponse.status, result.error?.message);
    if (providerResponse.status === 429) {
      return jsonError('Image generation is temporarily rate-limited. Please try again shortly.', 429);
    }
    if (providerResponse.status === 400 || providerResponse.status === 403) {
      return jsonError('The image provider rejected this request. Check the prompt and Gemini API access.', 502);
    }
    return jsonError('Image generation failed at the provider. Please try again.', 502);
  }

  if (result.promptFeedback?.blockReason) {
    return jsonError('This image request was blocked by the image provider safety filters. Please revise the prompt.', 422);
  }

  const responseParts = result.candidates?.flatMap((candidate) => candidate.content?.parts ?? []) ?? [];
  const images = responseParts
    .filter((part) => part.inlineData?.data && part.inlineData.mimeType?.startsWith('image/'))
    .map((part) => ({
      mimeType: part.inlineData!.mimeType!,
      dataUrl: `data:${part.inlineData!.mimeType};base64,${part.inlineData!.data}`,
    }));

  const text = responseParts
    .map((part) => part.text)
    .filter((value): value is string => Boolean(value))
    .join('\n')
    .trim();

  if (images.length === 0) {
    console.error('Gemini image API returned no image parts:', result.candidates?.[0]?.finishReason);
    return jsonError(text || 'The image provider did not return an image. Try a more specific prompt.', 502);
  }

  return NextResponse.json({
    success: true,
    model: IMAGE_MODEL,
    mode,
    aspectRatio,
    images,
    description: text || prompt,
  }, {
    headers: {
      'Cache-Control': 'no-store, max-age=0',
    },
  });
}
