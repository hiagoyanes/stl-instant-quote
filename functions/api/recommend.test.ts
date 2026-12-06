import { describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_GEMINI_MODEL,
  handleRecommendRequest,
  isValidJpegBase64,
  MAX_MULTIMODAL_BODY_BYTES,
  MAX_REQUEST_BODY_BYTES,
  MAX_SNAPSHOT_BASE64_CHARS,
  type RecommendEnv,
} from './recommend';

const VALID_TELEMETRY = {
  dimensionsMm: { x: 80, y: 36, z: 40 },
  volumeCm3: 31.4,
  surfaceAreaCm2: 118.2,
  overhangAreaPercent: 21.4,
  contactAreaCm2: 4.0,
  slendernessRatio: 2.22,
  exceedsBuildPlate: false,
  isOpenMesh: false,
};

const VALID_BODY = {
  useCase: 'Car dashboard mount exposed to sun and heat',
  locale: 'en' as const,
  telemetry: VALID_TELEMETRY,
};

const VALID_MODEL_JSON = {
  material: 'ASA',
  infillPercent: 40,
  layerHeightMm: 0.2,
  printOrientationTip: 'Print flat on both arch feet to keep load paths aligned.',
  dfmWarnings: ['High overhangs (>20%): enable tree supports.'],
  rationale: 'ASA withstands cabin temperatures and UV exposure better than PLA or PETG.',
};

// Minimal valid JPEG header bytes (FF D8 FF E0 00 10 'JFIF' 00 01 01 00) base64-encoded
const VALID_JPEG_BYTES = new Uint8Array([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0xff, 0xd9,
]);
const VALID_JPEG_BASE64 = btoa(String.fromCharCode(...VALID_JPEG_BYTES));

function makeRequest(
  body: unknown,
  options: {
    method?: string;
    origin?: string;
    referer?: string;
    contentType?: string;
    rawBody?: string;
  } = {},
): Request {
  const headers = new Headers();
  if (options.contentType !== '') {
    headers.set('Content-Type', options.contentType ?? 'application/json');
  }
  if (options.origin) headers.set('Origin', options.origin);
  if (options.referer) headers.set('Referer', options.referer);

  const method = options.method ?? 'POST';
  return new Request('https://stl-quote.example/api/recommend', {
    method,
    headers,
    body: method === 'POST' ? (options.rawBody ?? JSON.stringify(body)) : undefined,
  });
}

describe('/api/recommend contract', () => {
  it('returns 200 with Zod-validated recommendation via default Gemini free-tier model', async () => {
    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [{ text: JSON.stringify(VALID_MODEL_JSON) }],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const env: RecommendEnv = { GEMINI_API_KEY: 'test-key-never-logged' };
    const req = makeRequest({ ...VALID_BODY, locale: 'pt' }, { origin: 'https://stl-quote.example' });
    const res = await handleRecommendRequest(req, env, mockFetch);

    expect(res.status).toBe(200);
    const json = (await res.json()) as { data: typeof VALID_MODEL_JSON };
    expect(json.data.material).toBe('ASA');
    expect(json.data.infillPercent).toBe(40);
    expect(json.data.layerHeightMm).toBe(0.2);

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, init] = mockFetch.mock.calls[0]!;
    expect(String(url)).toContain(`/models/${DEFAULT_GEMINI_MODEL}:generateContent`);
    const sentPayload = JSON.parse(String(init?.body)) as {
      generationConfig: { maxOutputTokens: number; temperature: number };
      systemInstruction: { parts: Array<{ text: string }> };
      contents: Array<{ parts: Array<{ text: string }> }>;
    };
    expect(sentPayload.generationConfig.maxOutputTokens).toBe(350);
    expect(sentPayload.generationConfig.temperature).toBe(0.2);
    expect(sentPayload.systemInstruction.parts[0]?.text).toContain('Brazilian Portuguese');
    expect(sentPayload.contents[0]?.parts[0]?.text).toContain('<user_use_case>');
  });

  it('forwards valid opt-in JPEG snapshot as Gemini inlineData and OpenAI image_url', async () => {
    expect(isValidJpegBase64(VALID_JPEG_BASE64)).toBe(true);

    // 1. Gemini multimodal
    const geminiFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: JSON.stringify(VALID_MODEL_JSON) }] } }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    const visualBody = {
      ...VALID_BODY,
      snapshot: {
        mimeType: 'image/jpeg' as const,
        dataBase64: VALID_JPEG_BASE64,
      },
    };
    const geminiRes = await handleRecommendRequest(
      makeRequest(visualBody),
      { GEMINI_API_KEY: 'test-key' },
      geminiFetch,
    );
    expect(geminiRes.status).toBe(200);
    const [, geminiInit] = geminiFetch.mock.calls[0]!;
    const geminiSent = JSON.parse(String(geminiInit?.body)) as {
      contents: Array<{ parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> }>;
    };
    expect(geminiSent.contents[0]?.parts).toHaveLength(2);
    expect(geminiSent.contents[0]?.parts[1]?.inlineData).toEqual({
      mimeType: 'image/jpeg',
      data: VALID_JPEG_BASE64,
    });

    // 2. OpenAI-compatible multimodal
    const openaiFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [{ message: { content: JSON.stringify(VALID_MODEL_JSON) } }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    const openaiRes = await handleRecommendRequest(
      makeRequest(visualBody),
      { LLM_PROVIDER: 'openai', LLM_API_KEY: 'test-openai-key' },
      openaiFetch,
    );
    expect(openaiRes.status).toBe(200);
    const [, openaiInit] = openaiFetch.mock.calls[0]!;
    const openaiSent = JSON.parse(String(openaiInit?.body)) as {
      messages: Array<{ role: string; content: unknown }>;
    };
    const userContent = openaiSent.messages[1]?.content as Array<{
      type: string;
      image_url?: { url: string };
    }>;
    expect(Array.isArray(userContent)).toBe(true);
    expect(userContent[1]?.image_url?.url).toBe(`data:image/jpeg;base64,${VALID_JPEG_BASE64}`);
  });

  it('rejects non-JPEG mimeType, fake base64 magic bytes, oversized base64, and extra strict fields with 400', async () => {
    const env: RecommendEnv = { LLM_API_KEY: 'test-key' };

    // Disallowed image/png mimeType
    const pngRes = await handleRecommendRequest(
      makeRequest({
        ...VALID_BODY,
        snapshot: { mimeType: 'image/png', dataBase64: VALID_JPEG_BASE64 },
      }),
      env,
    );
    expect(pngRes.status).toBe(400);

    // Valid Base64 encoding plain text ("Hello world!!!!!") — fails JPEG magic bytes FF D8 FF
    const fakeTextBase64 = btoa('Hello world, not a real JPEG image!!');
    expect(isValidJpegBase64(fakeTextBase64)).toBe(false);
    const fakeImgRes = await handleRecommendRequest(
      makeRequest({
        ...VALID_BODY,
        snapshot: { mimeType: 'image/jpeg', dataBase64: fakeTextBase64 },
      }),
      env,
    );
    expect(fakeImgRes.status).toBe(400);

    // Oversized base64 string (> MAX_SNAPSHOT_BASE64_CHARS)
    const oversizedBase64 = VALID_JPEG_BASE64.slice(0, 4) + 'A'.repeat(MAX_SNAPSHOT_BASE64_CHARS + 4);
    expect(isValidJpegBase64(oversizedBase64)).toBe(false);
    const oversizedImgRes = await handleRecommendRequest(
      makeRequest({
        ...VALID_BODY,
        snapshot: { mimeType: 'image/jpeg', dataBase64: oversizedBase64 },
      }),
      env,
    );
    expect(oversizedImgRes.status).toBe(400);

    // Extra unexpected fields blocked by Zod .strict()
    const extraFieldRes = await handleRecommendRequest(
      makeRequest({
        ...VALID_BODY,
        smuggledExtraField: 'padded-payload',
      }),
      env,
    );
    expect(extraFieldRes.status).toBe(400);
  });

  it('supports OpenAI-compatible provider with configured base URL and model', async () => {
    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [{ message: { content: JSON.stringify(VALID_MODEL_JSON) } }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const env: RecommendEnv = {
      LLM_PROVIDER: 'openai',
      LLM_API_KEY: 'test-openai-key',
      LLM_BASE_URL: 'https://openrouter.example/v1',
      LLM_MODEL: 'custom-dfm-model',
    };

    const res = await handleRecommendRequest(makeRequest(VALID_BODY), env, mockFetch);
    expect(res.status).toBe(200);
    const [url, init] = mockFetch.mock.calls[0]!;
    expect(String(url)).toBe('https://openrouter.example/v1/chat/completions');
    const sent = JSON.parse(String(init?.body)) as {
      max_tokens: number;
      temperature: number;
      model: string;
    };
    expect(sent.model).toBe('custom-dfm-model');
    expect(sent.max_tokens).toBe(350);
    expect(sent.temperature).toBe(0.2);
  });

  it('rejects non-POST methods with 405', async () => {
    const res = await handleRecommendRequest(makeRequest(null, { method: 'GET' }), {});
    expect(res.status).toBe(405);
    expect(res.headers.get('Allow')).toBe('POST');
  });

  it('blocks disallowed Origin and Referer with 403', async () => {
    const env: RecommendEnv = {
      ALLOWED_ORIGINS: 'https://allowed.example',
      LLM_API_KEY: 'test-key',
    };
    const badOrigin = await handleRecommendRequest(
      makeRequest(VALID_BODY, { origin: 'https://evil.example' }),
      env,
    );
    expect(badOrigin.status).toBe(403);

    const badReferer = await handleRecommendRequest(
      makeRequest(VALID_BODY, { referer: 'https://evil.example/page' }),
      env,
    );
    expect(badReferer.status).toBe(403);
  });

  it('rejects non-JSON Content-Type with 415', async () => {
    const res = await handleRecommendRequest(
      makeRequest(VALID_BODY, { contentType: 'text/plain' }),
      { LLM_API_KEY: 'test-key' },
    );
    expect(res.status).toBe(415);
  });

  it('enforces 4 KB cap for text-only payloads and 160 KB cap for multimodal payloads with 413', async () => {
    const oversizedText = JSON.stringify({
      ...VALID_BODY,
      useCase: 'x'.repeat(MAX_REQUEST_BODY_BYTES + 200),
    });
    const resText = await handleRecommendRequest(
      makeRequest(null, { rawBody: oversizedText }),
      { LLM_API_KEY: 'test-key' },
    );
    expect(resText.status).toBe(413);

    const oversizedMultimodal = `{"snapshot":"${'A'.repeat(MAX_MULTIMODAL_BODY_BYTES + 128)}"}`;
    const resMulti = await handleRecommendRequest(
      makeRequest(null, { rawBody: oversizedMultimodal }),
      { LLM_API_KEY: 'test-key' },
    );
    expect(resMulti.status).toBe(413);
  });

  it('rejects invalid payloads and >280 char useCase with 400', async () => {
    const badJson = await handleRecommendRequest(
      makeRequest(null, { rawBody: '{not-valid-json' }),
      { LLM_API_KEY: 'test-key' },
    );
    expect(badJson.status).toBe(400);

    const tooLong = await handleRecommendRequest(
      makeRequest({ ...VALID_BODY, useCase: 'a'.repeat(281) }),
      { LLM_API_KEY: 'test-key' },
    );
    expect(tooLong.status).toBe(400);
  });

  it('returns 503 cleanly when no API key is configured', async () => {
    const res = await handleRecommendRequest(makeRequest(VALID_BODY), {});
    expect(res.status).toBe(503);
    const json = (await res.json()) as { error: { code: string } };
    expect(json.error.code).toBe('AI_NOT_CONFIGURED');
  });

  it('maps upstream 429 rate limit to 429 RATE_LIMITED without retries', async () => {
    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(new Response('{}', { status: 429 }));
    const res = await handleRecommendRequest(
      makeRequest(VALID_BODY),
      { LLM_API_KEY: 'test-key' },
      mockFetch,
    );
    expect(res.status).toBe(429);
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const json = (await res.json()) as { error: { code: string } };
    expect(json.error.code).toBe('RATE_LIMITED');
  });

  it('maps upstream 500, malformed JSON, and schema-invalid LLM outputs to 502', async () => {
    const env: RecommendEnv = { LLM_API_KEY: 'test-key' };

    const upstream500 = await handleRecommendRequest(
      makeRequest(VALID_BODY),
      env,
      vi.fn<typeof fetch>().mockResolvedValue(new Response('error', { status: 500 })),
    );
    expect(upstream500.status).toBe(502);

    const malformed = await handleRecommendRequest(
      makeRequest(VALID_BODY),
      env,
      vi.fn<typeof fetch>().mockResolvedValue(
        new Response(
          JSON.stringify({ candidates: [{ content: { parts: [{ text: 'not json at all' }] } }] }),
          { status: 200 },
        ),
      ),
    );
    expect(malformed.status).toBe(502);

    const invalidMaterial = await handleRecommendRequest(
      makeRequest(VALID_BODY),
      env,
      vi.fn<typeof fetch>().mockResolvedValue(
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [{ text: JSON.stringify({ ...VALID_MODEL_JSON, material: 'NYLON' }) }],
                },
              },
            ],
          }),
          { status: 200 },
        ),
      ),
    );
    expect(invalidMaterial.status).toBe(502);
  });

  it('maps upstream timeout to 504 UPSTREAM_TIMEOUT', async () => {
    const timeoutErr = new Error('The operation timed out.');
    timeoutErr.name = 'TimeoutError';
    const mockFetch = vi.fn<typeof fetch>().mockRejectedValue(timeoutErr);

    const res = await handleRecommendRequest(
      makeRequest(VALID_BODY),
      { LLM_API_KEY: 'test-key' },
      mockFetch,
    );
    expect(res.status).toBe(504);
    const json = (await res.json()) as { error: { code: string } };
    expect(json.error.code).toBe('UPSTREAM_TIMEOUT');
  });

  it('supports LLM_PROVIDER=openai-compatible and avoids duplicating /chat/completions', async () => {
    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [{ message: { content: JSON.stringify(VALID_MODEL_JSON) } }],
        }),
        { status: 200 },
      ),
    );

    const res = await handleRecommendRequest(
      makeRequest(VALID_BODY),
      {
        LLM_PROVIDER: 'openai-compatible',
        LLM_API_KEY: 'test-key',
        LLM_BASE_URL: 'http://localhost:11434/v1/chat/completions/',
        LLM_MODEL: 'llama3.2',
      },
      mockFetch,
    );

    expect(res.status).toBe(200);
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [calledUrl] = mockFetch.mock.calls[0]!;
    expect(calledUrl).toBe('http://localhost:11434/v1/chat/completions');
  });
});
