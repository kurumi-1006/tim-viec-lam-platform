import {
  ContractType,
  EmploymentType,
  JobCategory,
  SavedSearchFrequency,
  WorkArrangement,
} from '@prisma/client';
import {
  IsArray,
  ArrayMaxSize,
  IsBoolean,
  IsEnum,
  IsIn,
  IsNumber,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  Max,
  MinLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';

function trimIfString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

class CreateJobDto {
  @ApiProperty({ minLength: 5, maxLength: 160 })
  @Transform(({ value }) => trimIfString(value))
  @IsString()
  @MinLength(5)
  @MaxLength(160)
  title!: string;
  @ApiProperty({ minLength: 30 })
  @Transform(({ value }) => trimIfString(value))
  @IsString()
  @MinLength(30)
  @MaxLength(8000)
  description!: string;
  @ApiProperty({ enum: ContractType })
  @IsEnum(ContractType)
  type!: ContractType;
  @ApiPropertyOptional({ enum: JobCategory, default: JobCategory.FREELANCE })
  @IsOptional()
  @IsEnum(JobCategory)
  category?: JobCategory;
  @ApiPropertyOptional({ enum: EmploymentType })
  @IsOptional()
  @IsEnum(EmploymentType)
  employmentType?: EmploymentType;

  @ApiPropertyOptional({
    minimum: 0,
    maximum: 720,
    description:
      'Minimum required experience in months; only for employment listings.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(720)
  minExperienceMonths?: number;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1000000)
  budgetMin?: number;
  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1000000)
  budgetMax?: number;
  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100000000000)
  salaryMin?: number;
  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100000000000)
  salaryMax?: number;
  @ApiPropertyOptional({ example: 'VND', enum: ['VND', 'USD'] })
  @IsOptional()
  @IsString()
  @MaxLength(3)
  currency?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(160)
  location?: string;
  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isRemote?: boolean;
  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @MaxLength(80, { each: true })
  skills?: string[];
}

class UpdateJobDto extends PartialType(CreateJobDto) {}

class JobSearchDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(160)
  q?: string;

  @ApiPropertyOptional({ enum: ContractType })
  @IsOptional()
  @IsEnum(ContractType)
  type?: ContractType;

  @ApiPropertyOptional({ enum: JobCategory })
  @IsOptional()
  @IsEnum(JobCategory)
  category?: JobCategory;

  @ApiPropertyOptional({ enum: EmploymentType })
  @IsOptional()
  @IsEnum(EmploymentType)
  employmentType?: EmploymentType;

  @ApiPropertyOptional({
    enum: ['VERIFIED'],
    description: 'Filter to verified companies.',
  })
  @IsOptional()
  @IsIn(['VERIFIED'])
  companyType?: 'VERIFIED';

  @ApiPropertyOptional({
    enum: ['NONE', 'UNDER_1', '1', '2', '3', '4', '5', 'OVER_5'],
  })
  @IsOptional()
  @IsIn(['NONE', 'UNDER_1', '1', '2', '3', '4', '5', 'OVER_5'])
  experience?: 'NONE' | 'UNDER_1' | '1' | '2' | '3' | '4' | '5' | 'OVER_5';

  @ApiPropertyOptional({
    enum: ['ANY', 'FREQUENT', 'OUTSTANDING'],
    description:
      'Response-rate badge threshold: frequent >=80%, outstanding >=90%.',
  })
  @IsOptional()
  @IsIn(['ANY', 'FREQUENT', 'OUTSTANDING'])
  responseBadge?: 'ANY' | 'FREQUENT' | 'OUTSTANDING';

  @ApiPropertyOptional({ enum: WorkArrangement })
  @IsOptional()
  @IsEnum(WorkArrangement)
  workArrangement?: WorkArrangement;

  @ApiPropertyOptional({ enum: ['VND', 'USD'] })
  @IsOptional()
  @IsIn(['VND', 'USD'])
  currency?: 'VND' | 'USD';

  @ApiPropertyOptional({ minimum: 0, maximum: 100000000000 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100000000000)
  amountMin?: number;

  @ApiPropertyOptional({ minimum: 0, maximum: 100000000000 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100000000000)
  amountMax?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(80)
  skill?: string;

  @ApiPropertyOptional({ description: 'Match organization industry name.' })
  @Transform(({ value }) => trimIfString(value))
  @IsOptional()
  @IsString()
  @MaxLength(120)
  industry?: string;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(1000000)
  budgetMin?: number;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(1000000)
  budgetMax?: number;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100000000000)
  salaryMin?: number;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100000000000)
  salaryMax?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  @Transform(({ value }) => value === true || value === 'true')
  isRemote?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  location?: string;

  @ApiPropertyOptional({ enum: ['newest', 'oldest'], default: 'newest' })
  @IsOptional()
  @IsIn(['newest', 'oldest'])
  sortOrder?: 'newest' | 'oldest';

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
  @Max(100)
  limit = 20;
}

class SaveSearchDto {
  @ApiProperty({ minLength: 2, maxLength: 120 })
  @Transform(({ value }) => trimIfString(value))
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @ApiPropertyOptional({ maxLength: 240 })
  @Transform(({ value }) => trimIfString(value))
  @IsOptional()
  @IsString()
  @MaxLength(240)
  query?: string;

  @ApiPropertyOptional({ enum: JobCategory })
  @IsOptional()
  @IsEnum(JobCategory)
  category?: JobCategory;

  @ApiPropertyOptional({ enum: ContractType })
  @IsOptional()
  @IsEnum(ContractType)
  contractType?: ContractType;

  @ApiPropertyOptional({ enum: EmploymentType })
  @IsOptional()
  @IsEnum(EmploymentType)
  employmentType?: EmploymentType;

  @ApiPropertyOptional({ enum: WorkArrangement })
  @IsOptional()
  @IsEnum(WorkArrangement)
  workArrangement?: WorkArrangement;

  @ApiPropertyOptional({ maxLength: 180 })
  @Transform(({ value }) => trimIfString(value))
  @IsOptional()
  @IsString()
  @MaxLength(180)
  location?: string;

  @ApiPropertyOptional({ maxLength: 120 })
  @Transform(({ value }) => trimIfString(value))
  @IsOptional()
  @IsString()
  @MaxLength(120)
  industry?: string;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100000000000)
  salaryMin?: number;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100000000000)
  salaryMax?: number;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(1000000)
  budgetMin?: number;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(1000000)
  budgetMax?: number;

  @ApiPropertyOptional({ enum: ['VND', 'USD'] })
  @IsOptional()
  @IsIn(['VND', 'USD'])
  currency?: string;

  @ApiPropertyOptional({ enum: SavedSearchFrequency })
  @IsOptional()
  @IsEnum(SavedSearchFrequency)
  alertFrequency?: SavedSearchFrequency;
}

class JobSummaryQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 12, default: 4 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(12)
  featuredLimit = 4;
}

export {
  CreateJobDto,
  UpdateJobDto,
  JobSearchDto,
  JobSummaryQueryDto,
  SaveSearchDto,
};
