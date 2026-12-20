import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

type TranscriptionResponse = { text?: unknown };

@Injectable()
export class SpeechTranscriptionService {
  constructor(private readonly config: ConfigService) {}

  async transcribe(
    file: Express.Multer.File,
    language: 'vi' | 'en',
  ): Promise<{ text: string }> {
    if (!file?.buffer?.byteLength) {
      throw new BadRequestException('Audio is empty.');
    }

    const endpoint = this.config.get<string>(
      'SPEECH_TRANSCRIPTION_URL',
      'http://localhost:8010/transcribe',
    );
    const form = new FormData();
    const audio = new Blob([new Uint8Array(file.buffer)], {
      type: file.mimetype || 'audio/webm',
    });
    form.append('file', audio, file.originalname || 'speech.webm');
    form.append('language', language);

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        body: form,
        signal: AbortSignal.timeout(120_000),
      });
      const payload = (await response
        .json()
        .catch(() => null)) as TranscriptionResponse | null;

      if (!response.ok) {
        if (response.status === 413 || response.status === 415) {
          throw new BadRequestException('The audio format or size is not supported.');
        }
        throw new ServiceUnavailableException(
          'Speech transcription could not process the audio.',
        );
      }
      if (typeof payload?.text !== 'string') {
        throw new ServiceUnavailableException(
          'Speech transcription returned an invalid response.',
        );
      }
      return { text: payload.text.trim() };
    } catch (error) {
      if (
        error instanceof BadRequestException ||
        error instanceof ServiceUnavailableException
      ) {
        throw error;
      }
      throw new ServiceUnavailableException(
        'Speech transcription is not available. Please try again.',
      );
    }
  }
}
