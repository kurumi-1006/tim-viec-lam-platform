import { isMobileApiSurface } from '../../../common/api-surface-context';
import {
  Body,
  BadRequestException,
  ConflictException,
  Controller,
  Delete,
  Get,
  HttpException,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthGuard } from '@nestjs/passport';
import { CurrentUser } from '../../../common/common';
import type { AuthUser } from '../../../common/common';
import type { Express } from 'express';
import type { Response as ExpressResponse } from 'express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { AiService } from '../services/ai.service';
import { SpeechTranscriptionService } from '../services/speech-transcription.service';
import { AccountMode } from '@prisma/client';
import { WebApiOnlyGuard } from '../../../common/guards/web-api-only.guard';
import {
  AiConsentDto,
  AiHistoryQueryDto,
  AiResultDto,
  RoadmapDto,
  AssistantDto,
  AiChatConversationDto,
  AiChatQueryDto,
  AiChatMessageDto,
  AiChatFeedbackDto,
  JobDraftDto,
  MockInterviewDto,
  InterviewAnswerDto,
} from '../dto/ai.dto';

@Controller('ai')
@UseGuards(AuthGuard('jwt'))
@ApiBearerAuth()
@ApiTags('ai')
class AiController {
  constructor(
    private service: AiService,
    private speechTranscription: SpeechTranscriptionService,
  ) {}
  @Get('consent') consent(@CurrentUser() user: AuthUser) {
    return this.service.getConsent(user.sub);
  }
  @Post('consent') setConsent(
    @CurrentUser() user: AuthUser,
    @Body() dto: AiConsentDto,
  ) {
    return this.service.setConsent(user.sub, dto.consent === true);
  }
  @Delete('data') deleteAiData(@CurrentUser() user: AuthUser) {
    return this.service.deletePersonalData(user.sub);
  }
  @Post('resumes')
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 8 * 1024 * 1024 } }),
  )
  upload(
    @CurrentUser() user: AuthUser,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.service.uploadResume(user.sub, file);
  }
  @Delete('resumes/:id')
  deleteResume(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.deleteResume(user.sub, id);
  }
  @Post('resumes/:id/analyze')
  @UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
  analyze(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query('locale') locale?: string,
  ) {
    return this.service.analyzeCv(user.sub, id, locale === 'en' ? 'en' : 'vi');
  }
  @Post('skills/assess')
  @UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
  assess(@CurrentUser() user: AuthUser, @Query('locale') locale?: string) {
    return this.service.assessSkills(user.sub, locale === 'en' ? 'en' : 'vi');
  }
  @Get('jobs/recommendations')
  @UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
  recommendations(
    @CurrentUser() user: AuthUser,
    @Query('locale') locale?: string,
    @Query('category') category?: string,
  ) {
    // Mobile recommendations are candidate employment recommendations, regardless of client input.
    if (category && category !== 'FREELANCE' && category !== 'EMPLOYMENT') {
      throw new BadRequestException('Unsupported job recommendation category.');
    }
    if (isMobileApiSurface() && category === 'FREELANCE') {
      throw new BadRequestException(
        'Mobile recommendations support employment jobs only.',
      );
    }
    return this.service.recommendJobs(
      user.sub,
      locale === 'en' ? 'en' : 'vi',
      isMobileApiSurface()
        ? 'EMPLOYMENT'
        : category === 'FREELANCE' || category === 'EMPLOYMENT'
          ? category
          : 'ALL',
    );
  }
  @Post('learning-roadmaps')
  @UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
  roadmap(@CurrentUser() user: AuthUser, @Body() dto: RoadmapDto) {
    return this.service.roadmap(
      user.sub,
      dto.targetRole.trim(),
      dto.locale ?? 'vi',
    );
  }
  @Get('learning-roadmaps')
  @UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
  roadmaps(@CurrentUser() user: AuthUser) {
    return this.service.listRoadmaps(user.sub);
  }
  @Post('assistant')
  @UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
  assistant(@CurrentUser() user: AuthUser, @Body() dto: AssistantDto) {
    return this.service.assistant(
      user.sub,
      dto.message.trim(),
      dto.locale ?? 'vi',
    );
  }
  @Get('chat/conversations') chatConversations(
    @CurrentUser() user: AuthUser,
    @Query() query: AiChatQueryDto,
  ) {
    return this.service.listChatConversations(
      user.sub,
      isMobileApiSurface() ? AccountMode.FREELANCER : query.mode,
    );
  }
  @Post('chat/conversations') createChatConversation(
    @CurrentUser() user: AuthUser,
    @Body() dto: AiChatConversationDto,
  ) {
    return this.service.createChatConversation(
      user.sub,
      isMobileApiSurface() ? AccountMode.FREELANCER : dto.mode,
      dto.locale,
    );
  }
  @Get('chat/conversations/:id/messages') chatMessages(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.chatMessages(user.sub, id);
  }
  @Post('chat/conversations/:id/messages') sendChatMessage(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AiChatMessageDto,
  ) {
    return this.service.sendChatMessage(user.sub, id, dto.body, dto.locale);
  }
  @Post('chat/conversations/:id/stream')
  @UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
  async streamChatMessage(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AiChatMessageDto,
    @Res() response: ExpressResponse,
  ) {
    const abort = new AbortController();
    response.on('close', () => {
      if (!response.writableEnded) abort.abort();
    });
    response.status(HttpStatus.OK);
    response.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    response.setHeader('Cache-Control', 'no-cache, no-transform');
    response.setHeader('Connection', 'keep-alive');
    response.setHeader('X-Accel-Buffering', 'no');
    response.flushHeaders();

    const write = (event: Record<string, unknown>) => {
      if (!response.destroyed)
        response.write(`data: ${JSON.stringify(event)}\n\n`);
    };

    try {
      const turn = await this.service.sendChatMessage(
        user.sub,
        id,
        dto.body,
        dto.locale,
        (text) => write({ type: 'delta', text }),
        abort.signal,
      );
      write({ type: 'done', ...turn });
    } catch (error) {
      const status =
        error instanceof HttpException
          ? error.getStatus()
          : HttpStatus.INTERNAL_SERVER_ERROR;
      write({
        type: 'error',
        status,
        message:
          error instanceof Error
            ? error.message
            : 'The assistant could not respond.',
      });
    } finally {
      if (!response.writableEnded) response.end();
    }
  }
  @Patch('chat/conversations/:id/messages/:messageId')
  @UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
  editChatMessage(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('messageId', ParseUUIDPipe) messageId: string,
    @Body() dto: AiChatMessageDto,
  ) {
    return this.service.editChatMessage(
      user.sub,
      id,
      messageId,
      dto.body,
      dto.locale,
    );
  }
  @Post('chat/conversations/:id/retry')
  @UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
  retryChatMessage(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AiChatConversationDto,
  ) {
    return this.service.retryChatMessage(user.sub, id, dto.locale);
  }
  @Post('chat/messages/:messageId/feedback')
  @UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
  chatFeedback(
    @CurrentUser() user: AuthUser,
    @Param('messageId', ParseUUIDPipe) messageId: string,
    @Body() dto: AiChatFeedbackDto,
  ) {
    return this.service.setChatFeedback(user.sub, messageId, dto.feedback);
  }
  @Delete('chat/conversations/:id') deleteChatConversation(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.deleteChatConversation(user.sub, id);
  }
  @Post('job-drafts')
  @UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
  jobDraft(
    @CurrentUser() user: AuthUser,
    @Body() dto: JobDraftDto,
  ) {
    return this.service.draftJob(
      user.sub,
      dto.role.trim(),
      dto.requirements.trim(),
      dto.locale ?? 'vi',
    );
  }
  @Post('mock-interviews')
  @UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
  startInterview(@CurrentUser() user: AuthUser, @Body() dto: MockInterviewDto) {
    return this.service.startMockInterview(
      user.sub,
      dto.targetRole.trim(),
      dto.locale ?? 'vi',
    );
  }
  @Post('mock-interviews/:id/answers')
  @UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
  answerInterview(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: InterviewAnswerDto,
  ) {
    return this.service.answerMockInterview(
      user.sub,
      id,
      dto.questionIndex,
      dto.answer,
    );
  }
  @Post('mock-interviews/:id/complete')
  @UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
  completeInterview(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query('locale') locale?: string,
  ) {
    return this.service.completeMockInterview(
      user.sub,
      id,
      locale === 'en' ? 'en' : 'vi',
    );
  }
  @Post('speech/transcribe')
  @UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: { type: 'string', format: 'binary' },
        language: { type: 'string', enum: ['vi', 'en'] },
      },
    },
  })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 20 * 1024 * 1024 },
      fileFilter: (_request, file, callback) => {
        const contentType = (file.mimetype || '').split(';', 1)[0].toLowerCase();
        const supported = new Set([
          'audio/webm',
          'audio/ogg',
          'audio/mp4',
          'audio/x-m4a',
          'audio/mpeg',
          'audio/wav',
          'audio/x-wav',
          'audio/aac',
        ]);
        callback(
          supported.has(contentType)
            ? null
            : new BadRequestException('Choose a supported audio recording.'),
          supported.has(contentType),
        );
      },
    }),
  )
  async transcribeSpeech(
    @CurrentUser() user: AuthUser,
    @UploadedFile() file: Express.Multer.File,
    @Body('language') language?: string,
  ) {
    if (!file) throw new BadRequestException('Record audio before transcribing.');
    const consent = await this.service.getConsent(user.sub);
    if (!consent.consented) {
      throw new ConflictException(
        'Review and accept the current AI data consent before using AI features.',
      );
    }
    return this.speechTranscription.transcribe(
      file,
      language === 'en' ? 'en' : 'vi',
    );
  }
  @Get('history')
  @UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
  history(@CurrentUser() user: AuthUser, @Query() query: AiHistoryQueryDto) {
    return this.service.history(user.sub, query.page, query.limit);
  }
  @Patch('history/:id/result')
  @UseGuards(AuthGuard('jwt'), WebApiOnlyGuard)
  updateResult(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AiResultDto,
  ) {
    return this.service.updateResult(user.sub, id, dto.result);
  }
}

export { AiController };
