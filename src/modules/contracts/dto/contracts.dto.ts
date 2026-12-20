import {
  IsDateString,
  IsBoolean,
  IsNumber,
  IsInt,
  IsOptional,
  MaxLength,
  IsString,
  Max,
  Min,
  MinLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';

function trimIfString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

class CreateMilestoneDto {
  @ApiProperty({ minLength: 2 })
  @Transform(({ value }) => trimIfString(value))
  @IsString()
  @MinLength(2)
  title!: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;
  @ApiProperty({ minimum: 0.01 })
  @IsNumber()
  @Min(0.01)
  amount!: number;
  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsDateString()
  dueAt?: string;
}

class TimeEntryDto {
  @ApiProperty({ minLength: 5 })
  @Transform(({ value }) => trimIfString(value))
  @IsString()
  @MinLength(5)
  description!: string;
  @ApiProperty({ minimum: 1, maximum: 1440 })
  @IsNumber()
  @IsInt()
  @Min(1)
  @Max(1440)
  minutes!: number;
  @ApiProperty({ format: 'date-time' })
  @IsDateString()
  startedAt!: string;
}

export { CreateMilestoneDto, TimeEntryDto };

export class CancellationDto {
  @ApiProperty({ minLength: 10, maxLength: 1000 })
  @Transform(({ value }) => trimIfString(value))
  @IsString()
  @MinLength(10)
  @MaxLength(1000)
  reason!: string;
}

export class CancellationResponseDto {
  @ApiProperty({ type: Boolean })
  @IsBoolean()
  accept!: boolean;
}
