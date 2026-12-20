import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AccountMode, AiChatFeedback } from '@prisma/client';
import { AiRepository } from '../repositories/ai.repository';
import { DeepSeekService } from './deepseek.service';
import {
  candidateRelatedJobs,
  chatSystemPrompt,
  chatStreamSystemPrompt,
  fallbackCareerAnswer,
  isJobSearchQuestion,
  removeProductBrand,
  roleSuggestions,
  streamFallbackAnswer,
} from './ai-chat-helpers';
import { clean, validateAssistant } from './ai-helpers';

export class AiChatService {
  constructor(
    private readonly repository: AiRepository,
    private readonly deepSeek: DeepSeekService,
    private readonly config: ConfigService,
  ) {}
  async createChatConversation(
    userId: string,
    mode: AccountMode,
    locale: 'vi' | 'en',
  ) {
    await this.assertConsent(userId);
    await this.assertChatMode(userId, mode);
    return this.repository.createChatConversation(userId, mode, locale);
  }

  async listChatConversations(userId: string, mode: AccountMode) {
    await this.assertConsent(userId);
    await this.assertChatMode(userId, mode);
    return this.repository.listChatConversations(userId, mode);
  }

  async chatMessages(userId: string, conversationId: string) {
    await this.assertConsent(userId);
    const messages = await this.repository.listChatMessages(
      userId,
      conversationId,
    );
    if (!messages) throw new NotFoundException('Conversation not found.');
    return messages;
  }

  async deleteChatConversation(userId: string, conversationId: string) {
    const deleted = await this.repository.deleteChatConversation(
      userId,
      conversationId,
    );
    if (!deleted.count) throw new NotFoundException('Conversation not found.');
    return { deleted: true };
  }

  async setChatFeedback(
    userId: string,
    messageId: string,
    feedback: AiChatFeedback,
  ) {
    await this.assertConsent(userId);
    const result = await this.repository.setChatFeedback(
      userId,
      messageId,
      feedback,
    );
    if (!result.count)
      throw new NotFoundException('Assistant message not found.');
    return { saved: true };
  }

  async sendChatMessage(
    userId: string,
    conversationId: string,
    rawBody: string,
    locale: 'vi' | 'en',
    onToken?: (token: string) => void,
    signal?: AbortSignal,
  ) {
    await this.assertConsent(userId);
    const conversation = await this.repository.findChatConversation(
      userId,
      conversationId,
    );
    if (!conversation) throw new NotFoundException('Conversation not found.');
    await this.assertChatMode(userId, conversation.mode);
    const body = clean(rawBody, 2000);
    if (!body) throw new BadRequestException('Message cannot be empty.');
    const started = await this.repository.beginChatTurn(
      userId,
      conversationId,
      conversation.mode,
      body,
    );
    if (started.status === 'busy')
      throw new ConflictException('A reply is already being prepared.');
    if (started.status === 'not_found')
      throw new NotFoundException('Conversation not found.');
    if (started.status === 'rate_limited')
      throw new HttpException(
        'Chat limit reached. Please try again in a few minutes.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    if (
      started.status !== 'ok' ||
      !started.conversation ||
      !started.userMessage ||
      !started.generationLock
    )
      throw new ConflictException('Could not start the chat reply.');
    return this.finishChatTurn(
      userId,
      conversationId,
      started.conversation.mode,
      started.userMessage.body,
      started.generationLock,
      locale,
      onToken,
      signal,
    );
  }

  async editChatMessage(
    userId: string,
    conversationId: string,
    messageId: string,
    rawBody: string,
    locale: 'vi' | 'en',
  ) {
    await this.assertConsent(userId);
    const conversation = await this.repository.findChatConversation(
      userId,
      conversationId,
    );
    if (!conversation) throw new NotFoundException('Conversation not found.');
    await this.assertChatMode(userId, conversation.mode);
    const body = clean(rawBody, 2000);
    if (!body) throw new BadRequestException('Message cannot be empty.');
    const started = await this.repository.beginEditedChatTurn(
      userId,
      conversationId,
      messageId,
      body,
    );
    if (started.status === 'busy')
      throw new ConflictException('A reply is already being prepared.');
    if (started.status === 'not_found')
      throw new NotFoundException('Message not found.');
    if (started.status === 'rate_limited')
      throw new HttpException(
        'Chat limit reached. Please try again in a few minutes.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    if (
      started.status !== 'ok' ||
      !started.conversation ||
      !started.userMessage ||
      !started.generationLock
    )
      throw new ConflictException('Could not start the chat reply.');
    return this.finishChatTurn(
      userId,
      conversationId,
      started.conversation.mode,
      started.userMessage.body,
      started.generationLock,
      locale,
    );
  }

  async retryChatMessage(
    userId: string,
    conversationId: string,
    locale: 'vi' | 'en',
  ) {
    await this.assertConsent(userId);
    const conversation = await this.repository.findChatConversation(
      userId,
      conversationId,
    );
    if (!conversation) throw new NotFoundException('Conversation not found.');
    await this.assertChatMode(userId, conversation.mode);
    const started = await this.repository.beginRetryChatTurn(
      userId,
      conversationId,
    );
    if (started.status === 'busy')
      throw new ConflictException('A reply is already being prepared.');
    if (started.status === 'not_found')
      throw new NotFoundException('No question to retry.');
    if (started.status === 'rate_limited')
      throw new HttpException(
        'Chat limit reached. Please try again in a few minutes.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    if (
      started.status !== 'ok' ||
      !started.conversation ||
      !started.userMessage ||
      !started.generationLock
    )
      throw new ConflictException('Could not start the chat reply.');
    return this.finishChatTurn(
      userId,
      conversationId,
      started.conversation.mode,
      started.userMessage.body,
      started.generationLock,
      locale,
    );
  }

  private async assertChatMode(userId: string, mode: AccountMode) {
    if (mode === AccountMode.CLIENT) {
      if (!(await this.repository.findClientProfile(userId)))
        throw new ForbiddenException(
          'A recruiter profile is required to use this assistant.',
        );
    }
  }

  private async assertConsent(userId: string) {
    const consent = await this.repository.findConsent(userId);
    const expectedVersion = this.config.get<string>(
      'AI_CONSENT_VERSION',
      '2026-10-v1',
    );
    if (!consent || consent.revokedAt || consent.version !== expectedVersion) {
      throw new ConflictException(
        'Review and accept the current AI data consent before using AI features.',
      );
    }
  }

  private async finishChatTurn(
    userId: string,
    conversationId: string,
    mode: AccountMode,
    question: string,
    generationLock: Date,
    locale: 'vi' | 'en',
    onToken?: (token: string) => void,
    signal?: AbortSignal,
  ) {
    try {
      const messages = await this.repository.listChatMessages(
        userId,
        conversationId,
      );
      if (!messages) throw new NotFoundException('Conversation not found.');
      const context =
        mode === AccountMode.CLIENT
          ? await this.repository.clientChatContext(userId, question)
          : await this.repository.candidateChatContext(userId, question);
      let answer = fallbackCareerAnswer(mode, question, context, locale);
      let suggestions = roleSuggestions(mode, locale);
      let source: 'model' | 'system' = 'system';
      let streamedText = '';
      const modelInput = {
        locale,
        question,
        recentMessages: messages.slice(-16).map((item) => ({
          role: item.role === 'USER' ? 'user' : 'assistant',
          content: item.body.slice(0, 2000),
        })),
        verifiedContext: context,
      };

      if (this.deepSeek.isConfigured()) {
        try {
          if (onToken) {
            const streamed = await this.deepSeek.streamText(
              chatStreamSystemPrompt(mode, locale),
              modelInput,
              (token) => {
                streamedText += token;
                onToken(token);
              },
              signal,
            );
            if (streamed.trim()) {
              answer = clean(streamed, 5000);
              source = 'model';
            }
          } else {
            const raw = await this.deepSeek.json<unknown>(
              chatSystemPrompt(mode, locale),
              modelInput,
            );
            const validated = validateAssistant(raw);
            if (validated.answer) {
              answer = validated.answer;
              suggestions = validated.suggestions.slice(0, 4);
              source = 'model';
            }
          }
        } catch {
          if (streamedText.trim()) {
            answer = clean(streamedText, 5000);
            source = 'model';
          } else if (onToken) {
            streamedText = await streamFallbackAnswer(answer, onToken, signal);
            if (streamedText) answer = clean(streamedText, 5000);
          }
        }
      } else if (onToken) {
        streamedText = await streamFallbackAnswer(answer, onToken, signal);
        if (streamedText) answer = clean(streamedText, 5000);
      }

      const relatedJobs =
        mode === AccountMode.FREELANCER && isJobSearchQuestion(question)
          ? candidateRelatedJobs(context)
          : [];
      // Lọc tên sản phẩm khỏi nội dung AI trước khi lưu và trả về ứng dụng.
      answer = removeProductBrand(answer, locale);
      suggestions = suggestions.map((suggestion) =>
        removeProductBrand(suggestion, locale),
      );
      const assistantMessage = await this.repository.completeChatTurn(
        conversationId,
        generationLock,
        answer,
        {
          source: source === 'model' ? 'MODEL' : 'SYSTEM',
          suggestions,
          relatedJobs,
        },
      );
      return {
        userMessage: [...messages]
          .reverse()
          .find((item) => item.role === 'USER' && item.body === question),
        assistantMessage,
        suggestions,
        relatedJobs,
        source,
      };
    } catch (error) {
      await this.repository
        .releaseChatTurn(conversationId, generationLock)
        .catch(() => undefined);
      throw error;
    }
  }

}
