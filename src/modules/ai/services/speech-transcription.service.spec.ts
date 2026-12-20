import { ConfigService } from '@nestjs/config';
import { ServiceUnavailableException } from '@nestjs/common';
import { SpeechTranscriptionService } from './speech-transcription.service';

describe('SpeechTranscriptionService', () => {
  const file = {
    buffer: Buffer.from('recorded audio'),
    mimetype: 'audio/webm;codecs=opus',
    originalname: 'interview-answer.webm',
  } as Express.Multer.File;

  afterEach(() => jest.restoreAllMocks());

  it('forwards a recorded clip to the local service using the selected language', async () => {
    const config = {
      get: jest.fn((_key: string, fallback?: string) => fallback),
    } as unknown as ConfigService;
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ text: 'Xin chào' }),
    } as Response);
    const service = new SpeechTranscriptionService(config);

    await expect(service.transcribe(file, 'vi')).resolves.toEqual({
      text: 'Xin chào',
    });
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:8010/transcribe',
      expect.objectContaining({ method: 'POST' }),
    );
    const body = fetchMock.mock.calls[0]?.[1]?.body as FormData;
    expect(body.get('language')).toBe('vi');
    expect(body.get('file')).toBeInstanceOf(Blob);
  });

  it('returns a service error when the local model is unavailable', async () => {
    const config = {
      get: jest.fn((_key: string, fallback?: string) => fallback),
    } as unknown as ConfigService;
    jest.spyOn(global, 'fetch').mockRejectedValue(new Error('connection refused'));
    const service = new SpeechTranscriptionService(config);

    await expect(service.transcribe(file, 'vi')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
