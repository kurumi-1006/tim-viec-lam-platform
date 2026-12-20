import { ProposalStatus } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Max,
  Min,
  MinLength,
} from 'class-validator';

export class CreateProposalDto {
  @ApiProperty({ minLength: 30 })
  @Transform(({ value }) => trimIfString(value))
  @IsString()
  @MinLength(30)
  @MaxLength(5000)
  coverLetter!: string;

  @ApiProperty({ minimum: 1, maximum: 1000000 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(1)
  @Max(1000000)
  bidAmount!: number;
}

export class CounterOfferDto {
  @ApiProperty({ minimum: 1, maximum: 1000000 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(1)
  @Max(1000000)
  amount!: number;

  @ApiProperty({ minLength: 10, maxLength: 1000 })
  @Transform(({ value }) => trimIfString(value))
  @IsString()
  @MinLength(10)
  @MaxLength(1000)
  message!: string;
}

function trimIfString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class ProposalStatusDto {
  @ApiProperty({
    enum: [
      ProposalStatus.SHORTLISTED,
      ProposalStatus.DECLINED,
      ProposalStatus.WITHDRAWN,
    ],
  })
  @IsEnum(ProposalStatus)
  status!: ProposalStatus;
}

export class ProposalQueryDto {
  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  page = 1;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  limit = 20;
}
