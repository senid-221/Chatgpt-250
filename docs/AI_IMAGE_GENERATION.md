# AI Image Generation API

The image generation endpoint runs on the Next.js server and calls Google Gemini without exposing the provider API key to the browser.

## Configuration

Set `GEMINI_API_KEY` in the Vercel server environment (Production and Preview as appropriate). The endpoint uses the existing Neon subscriber session system; callers must send an active subscriber bearer token.

## Generate an image

`POST /api/images/generate`

Headers:

```http
Content-Type: application/json
Authorization: Bearer <subscriber-session-token>
```

Body:

```json
{
  "mode": "generate",
  "prompt": "A cinematic editorial photograph of a modern Kigali skyline at golden hour",
  "negativePrompt": "watermarks, distorted buildings, blurry details",
  "aspectRatio": "16:9"
}
```

## Edit an uploaded image

Send a PNG, JPEG, or WebP image as a base64 data URL. Source image limit: 3 MB (to stay within typical serverless request-body limits).

```json
{
  "mode": "edit",
  "prompt": "Replace the background with a clean professional studio while preserving the subject",
  "aspectRatio": "4:5",
  "sourceImage": "data:image/jpeg;base64,..."
}
```

Supported aspect ratios: `1:1`, `1:4`, `1:8`, `2:3`, `3:2`, `3:4`, `4:1`, `4:3`, `4:5`, `5:4`, `8:1`, `9:16`, `16:9`, and `21:9`.

## Response

A successful response contains `success`, `model`, `mode`, `aspectRatio`, `description`, and an `images` array. Each image includes `mimeType` and a `dataUrl` that the client can preview or download.

## Operational notes

- The Gemini key is read only by the server.
- Requests require a valid, active, unexpired subscriber session stored in Neon.
- Prompts are limited to 4,000 characters; negative prompts are limited to 1,000 characters.
- The provider request has a 55-second timeout and the route is configured for the Node.js runtime.
- Generated image bytes are returned to the caller; this endpoint does not yet persist generated files to object storage or create an image gallery. Persistent image storage and job-based generation are planned follow-up work.
