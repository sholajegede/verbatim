import { createAnthropic } from '@ai-sdk/anthropic';
import { createOpenAICompatible } from '@ai-sdk/openai-compatible';
import type { LanguageModel } from 'ai';
import { config } from './config';
import { required } from './env';
import { createVoice, type Voice } from './voice';

const ANTHROPIC_MODEL = 'claude-sonnet-5-5';

/**
 * The model that checks the interpreter. Claude by default. A court that keeps everything in the building sets
 * CHECK_PROVIDER=openai-compatible and points CHECK_BASE_URL at a model it runs itself (Ollama, vLLM, llama.cpp).
 */
export function checker(): LanguageModel {
  if (process.env.CHECK_PROVIDER === 'openai-compatible') {
    const provider = createOpenAICompatible({
      name: 'court-model',
      baseURL: required('CHECK_BASE_URL'),
      apiKey: process.env.CHECK_API_KEY || undefined,
      supportsStructuredOutputs: true,
    });
    return provider(required('CHECK_MODEL'));
  }
  return createAnthropic({ apiKey: required('ANTHROPIC_API_KEY') })(process.env.CHECK_MODEL || ANTHROPIC_MODEL);
}

export function voice(): Voice {
  return createVoice(required('PLOTWEAVER_API_KEY'), fetch, config.plotweaverBaseUrl());
}
