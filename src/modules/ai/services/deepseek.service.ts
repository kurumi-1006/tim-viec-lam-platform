import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';

@Injectable()
export class DeepSeekService {
  private client: OpenAI | null;
  constructor(private config: ConfigService) {
    const key = this.config.get<string>('DEEPSEEK_API_KEY');
    this.client = key
      ? new OpenAI({
          apiKey: key,
          baseURL: this.config.get<string>(
            'DEEPSEEK_BASE_URL',
            'https://api.deepseek.com',
          ),
          timeout: 30000,
          maxRetries: 1,
        })
      : null;
  }
  isConfigured() {
    return this.client !== null;
  }

  async json<T>(system: string, input: unknown): Promise<T> {
    if (!this.client)
      throw new ServiceUnavailableException('DeepSeek API is not configured.');
    try {
      const response = await this.client.chat.completions.create({
        model: this.config.get<string>('DEEPSEEK_MODEL', 'deepseek-flash'),
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content: `${system}\nReturn exactly one valid JSON object with no markdown.`,
          },
          { role: 'user', content: JSON.stringify(input) },
        ],
      });
      const content = response.choices[0]?.message?.content;
      if (!content) throw new Error('Empty model response');
      const parsed: unknown = JSON.parse(content);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
        throw new Error('Expected JSON object');
      return parsed as T;
    } catch (error) {
      if (error instanceof ServiceUnavailableException) throw error;
      throw new ServiceUnavailableException(
        `DeepSeek is unavailable or returned an invalid response: ${error instanceof Error ? error.message : 'unknown error'}`,
      );
    }
  }

  async streamText(
    system: string,
    input: unknown,
    onToken: (token: string) => void,
    signal?: AbortSignal,
  ) {
    if (!this.client)
      throw new ServiceUnavailableException('DeepSeek API is not configured.');
    try {
      const stream = await this.client.chat.completions.create(
        {
          model: this.config.get<string>('DEEPSEEK_MODEL', 'deepseek-flash'),
          temperature: 0.2,
          max_tokens: 900,
          stream: true,
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: JSON.stringify(input) },
          ],
        },
        { signal },
      );
      let text = '';
      for await (const chunk of stream) {
        const token = chunk.choices[0]?.delta?.content;
        if (typeof token !== 'string' || !token) continue;
        text += token;
        onToken(token);
      }
      return text;
    } catch (error) {
      if (error instanceof ServiceUnavailableException) throw error;
      throw new ServiceUnavailableException(
        `DeepSeek is unavailable: ${error instanceof Error ? error.message : 'unknown error'}`,
      );
    }
  }
}
