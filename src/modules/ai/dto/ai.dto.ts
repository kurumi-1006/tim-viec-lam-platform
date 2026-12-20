import { AiChatFeedback, AccountMode } from '@prisma/client';
import {
  IsEnum,
  IsIn,
  IsObject,
  IsString,
  Matches,
  MinLength,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';

function trimIfString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

class AssistantDto {
  @ApiProperty({ minLength: 2, maxLength: 4000 })
  @Transform(({ value }) => trimIfString(value))
  @IsString()
  @MinLength(2)
  @MaxLength(4000)
  message!: string;
  @ApiProperty({ required: false, enum: ['vi', 'en'], default: 'vi' })
  @IsOptional()
  @IsIn(['vi', 'en'])
  locale?: 'vi' | 'en';
}

class JobDraftDto {
  @ApiProperty({ minLength: 2, maxLength: 120 })
  @Transform(({ value }) => trimIfString(value))
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  role!: string;
  @ApiProperty({ minLength: 20, maxLength: 4000 })
  @Transform(({ value }) => trimIfString(value))
  @IsString()
  @MinLength(20)
  @MaxLength(4000)
  requirements!: string;
  @ApiProperty({ required: false, enum: ['vi', 'en'], default: 'vi' })
  @IsOptional()
  @IsIn(['vi', 'en'])
  locale?: 'vi' | 'en';
}

class MockInterviewDto {
  @ApiProperty({ minLength: 2, maxLength: 120 })
  @Transform(({ value }) => trimIfString(value))
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  targetRole!: string;
  @ApiProperty({ required: false, enum: ['vi', 'en'], default: 'vi' })
  @IsOptional()
  @IsIn(['vi', 'en'])
  locale?: 'vi' | 'en';
}

class InterviewAnswerDto {
  @ApiProperty({ minimum: 0 })
  @IsInt()
  @Min(0)
  questionIndex!: number;
  @ApiProperty({ minLength: 1, maxLength: 8000 })
  @Transform(({ value }) => trimIfString(value))
  @IsString()
  @MinLength(1)
  @MaxLength(8000)
  answer!: string;
}

class RoadmapDto {
  @ApiProperty({ minLength: 2, maxLength: 120 })
  @Transform(({ value }) => trimIfString(value))
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  targetRole!: string;
  @ApiProperty({ required: false, enum: ['vi', 'en'], default: 'vi' })
  @IsOptional()
  @IsIn(['vi', 'en'])
  locale?: 'vi' | 'en';
}

class AiResultDto {
  @ApiProperty({ type: 'object', additionalProperties: true })
  @IsObject()
  result!: Record<string, unknown>;
}

class AiConsentDto {
  @ApiProperty({
    required: false,
    description: 'Must be true to grant consent.',
  })
  @IsOptional()
  @IsBoolean()
  consent?: boolean;
}

class AiHistoryQueryDto {
  @ApiProperty({ required: false, minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @ApiProperty({ required: false, minimum: 1, maximum: 100, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;
}

class AiChatConversationDto {
  @ApiProperty({ enum: AccountMode })
  @IsEnum(AccountMode)
  mode!: AccountMode;

  @ApiProperty({ enum: ['vi', 'en'], default: 'vi' })
  @IsIn(['vi', 'en'])
  locale: 'vi' | 'en' = 'vi';
}

class AiChatQueryDto {
  @ApiProperty({ enum: AccountMode })
  @IsEnum(AccountMode)
  mode!: AccountMode;
}

class AiChatMessageDto {
  @ApiProperty({ minLength: 1, maxLength: 2000 })
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  @Matches(/\S/)
  body!: string;

  @ApiProperty({ enum: ['vi', 'en'], default: 'vi' })
  @IsIn(['vi', 'en'])
  locale: 'vi' | 'en' = 'vi';
}

class AiChatFeedbackDto {
  @ApiProperty({ enum: AiChatFeedback })
  @IsEnum(AiChatFeedback)
  feedback!: AiChatFeedback;
}

export {
  RoadmapDto,
  AiResultDto,
  AiConsentDto,
  AiHistoryQueryDto,
  AssistantDto,
  JobDraftDto,
  MockInterviewDto,
  InterviewAnswerDto,
  AiChatConversationDto,
  AiChatQueryDto,
  AiChatMessageDto,
  AiChatFeedbackDto,
};
