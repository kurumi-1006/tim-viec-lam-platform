import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ApplicationStatus, ReportTargetType } from '@prisma/client';
import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

function trimIfString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : '';
}

export class ApplyForJobDto {
  @ApiProperty({ minLength: 10, maxLength: 5000 })
  @Transform(({ value }) => trimIfString(value))
  @IsString()
  @MinLength(10)
  @MaxLength(5000)
  coverLetter!: string;

  @ApiProperty({ minLength: 2, maxLength: 160 })
  @Transform(({ value }) => trimIfString(value))
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  desiredLocation!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  resumeId?: string;
}

export class UpdateApplicationDto {
  @ApiProperty({ enum: ApplicationStatus })
  @IsEnum(ApplicationStatus)
  status!: ApplicationStatus;
}

export class ScheduleInterviewDto {
  @ApiProperty({ format: 'date-time' }) @IsDateString() startsAt!: string;
  @ApiPropertyOptional({ minimum: 15, maximum: 180, default: 30 })
  @IsOptional()
  @IsInt()
  @Min(15)
  @Max(180)
  durationMinutes = 30;
  @ApiPropertyOptional({ format: 'uri' })
  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  meetingUrl?: string;
  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

export class CreateReportDto {
  @ApiProperty({ enum: ReportTargetType })
  @IsEnum(ReportTargetType)
  targetType!: ReportTargetType;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  targetId!: string;

  @ApiProperty({ maxLength: 160 })
  @Transform(({ value }) => trimIfString(value))
  @IsString()
  @MinLength(3)
  @MaxLength(160)
  reason!: string;

  @ApiPropertyOptional({ maxLength: 3000 })
  @IsOptional()
  @IsString()
  @MaxLength(3000)
  details?: string;
}
