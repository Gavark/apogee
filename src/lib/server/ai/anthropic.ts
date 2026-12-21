import Anthropic from '@anthropic-ai/sdk';
import { LABEL_JSON_SCHEMA, normalizeAnalysis } from './contract';
import { PAIRING_JSON_SCHEMA, buildPairingPrompt, normalizePairing, type PairingCourse, type PairingInput } from './pairing';
import { buildLabelPrompt } from './prompt';
import { AiError, type AiProvider, type AnalyzeInput, type LabelAnalysis } from './types';

type Client = Pick<Anthropic, 'beta'>;

function mapSdkError(err: unknown): AiError {
  // Most specific first. Never forward err.message: it may echo request details.
  if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError)
    return new AiError('auth', err.status);
  if (err instanceof Anthropic.RateLimitError) return new AiError('rate_limited', err.status);
  if (err instanceof Anthropic.APIConnectionError) return new AiError('unavailable');
  if (err instanceof Anthropic.APIError) return new AiError('unavailable', err.status);
  return new AiError('unavailable');
}

/** Phone UX: fail fast (30 s, one retry) rather than hang for minutes. */
export function createAnthropicClient(apiKey: string): Anthropic {
  return new Anthropic({ apiKey, maxRetries: 1, timeout: 30_000 });
}

export function createAnthropicProvider(opts: { apiKey: string; model: string; client?: Client }): AiProvider {
  const client: Client =
    opts.client ?? createAnthropicClient(opts.apiKey);

  /** One structured call: the parsed JSON (not validated) and the model that answered. Throws AiError. */
  async function callJson(args: {
    system: string;
    content: Anthropic.Beta.BetaContentBlockParam[];
    schema: Record<string, unknown>;
    effort: 'low' | 'medium';
  }): Promise<{ raw: unknown; model: string }> {
    let message;
    try {
      message = await client.beta.messages.create({
        model: opts.model,
        max_tokens: 16000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort: args.effort, format: { type: 'json_schema', schema: args.schema } },
        system: args.system,
        messages: [{ role: 'user', content: args.content }]
      });
    } catch (err) {
      throw mapSdkError(err);
    }

    if (message.stop_reason === 'refusal') throw new AiError('refused');
    if (message.stop_reason === 'max_tokens') throw new AiError('invalid_response');

    const text = message.content
      .filter((b): b is Extract<typeof b, { type: 'text' }> => b.type === 'text')
      .map((b) => b.text)
      .join('');
    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch {
      throw new AiError('invalid_response');
    }
    return { raw, model: typeof message.model === 'string' && message.model ? message.model : opts.model };
  }

  return {
    name: 'anthropic',
    model: opts.model,
    async analyzeLabel(input: AnalyzeInput): Promise<{ analysis: LabelAnalysis; model: string }> {
      const { system, user } = buildLabelPrompt({
        hints: input.hints,
        locale: input.locale,
        currentYear: input.currentYear,
        hasImage: input.image !== null
      });
      const content: Anthropic.Beta.BetaContentBlockParam[] = [];
      if (input.image) {
        content.push({
          type: 'image',
          source: {
            type: 'base64',
            media_type: input.image.mimeType,
            data: Buffer.from(input.image.data).toString('base64')
          }
        });
      }
      content.push({ type: 'text', text: user });

      const { raw, model } = await callJson({ system, content, schema: LABEL_JSON_SCHEMA, effort: 'medium' });
      const analysis = normalizeAnalysis(raw, {
        currentYear: input.currentYear,
        acquiredYear: input.hints?.acquiredYear ?? null
      });
      return { analysis, model };
    },
    async suggestPairings(input: PairingInput): Promise<{ courses: PairingCourse[]; model: string }> {
      const { system, user } = buildPairingPrompt(input);
      // Low effort: someone is waiting in front of the oven.
      const { raw, model } = await callJson({
        system,
        content: [{ type: 'text', text: user }],
        schema: PAIRING_JSON_SCHEMA,
        effort: 'low'
      });
      return { courses: normalizePairing(raw, input.wines), model };
    }
  };
}
