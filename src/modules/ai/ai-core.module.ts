import { Module } from '@nestjs/common';
import { AiService } from './services/ai.service';
import { DeepSeekService } from './services/deepseek.service';
import { ObjectStorageService } from './services/object-storage.service';
import { AiRepository } from './repositories/ai.repository';
import { SpeechTranscriptionService } from './services/speech-transcription.service';

/** Chỉ cung cấp nghiệp vụ AI để các module như đóng tài khoản có thể xóa dữ liệu liên quan. */
@Module({
  providers: [
    AiService,
    AiRepository,
    DeepSeekService,
    ObjectStorageService,
    SpeechTranscriptionService,
  ],
  exports: [AiService, SpeechTranscriptionService],
})
export class AiCoreModule {}
