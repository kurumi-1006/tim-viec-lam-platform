import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  AccountStatus,
  CompanyVerificationStatus,
  JobCategory,
  JobStatus,
  LearningPathStatus,
  LearningResourceType,
  ReportStatus,
} from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class AdminListQueryDto {
  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;

  @ApiPropertyOptional({ maxLength: 180 })
  @IsOptional()
  @IsString()
  @MaxLength(180)
  q?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  type?: string;

  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsDateString()
  to?: string;
}

export class AdminReasonDto {
  @ApiProperty({ minLength: 3, maxLength: 500 })
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  reason!: string;
}

export class ModerateJobDto extends AdminReasonDto {
  @ApiProperty({ enum: [JobStatus.OPEN, JobStatus.CANCELLED] })
  @IsIn([JobStatus.OPEN, JobStatus.CANCELLED])
  status!: JobStatus;
}

export class UpdateAdminAccountStatusDto extends AdminReasonDto {
  @ApiProperty({ enum: [AccountStatus.ACTIVE, AccountStatus.SUSPENDED] })
  @IsIn([AccountStatus.ACTIVE, AccountStatus.SUSPENDED])
  accountStatus!: AccountStatus;
}

export class VerifyCompanyDto extends AdminReasonDto {
  @ApiProperty({ enum: ['CLIENT_PROFILE', 'ORGANIZATION'] })
  @IsIn(['CLIENT_PROFILE', 'ORGANIZATION'])
  entityType: 'CLIENT_PROFILE' | 'ORGANIZATION' = 'CLIENT_PROFILE';

  @ApiProperty()
  @IsBoolean()
  verified!: boolean;
}

export class UpdateAdminReportDto extends AdminReasonDto {
  @ApiProperty({ enum: [ReportStatus.REVIEWED, ReportStatus.DISMISSED] })
  @IsIn([ReportStatus.REVIEWED, ReportStatus.DISMISSED])
  status!: ReportStatus;

  @ApiProperty({ minLength: 3, maxLength: 3000 })
  @IsString()
  @MinLength(3)
  @MaxLength(3000)
  adminNote!: string;
}

export class CreateSkillDto extends AdminReasonDto {
  @ApiProperty({ minLength: 2, maxLength: 120 })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;
}

export class UpdateSkillDto extends AdminReasonDto {
  @ApiPropertyOptional({ minLength: 2, maxLength: 120 })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class CreateSkillAliasDto extends AdminReasonDto {
  @ApiProperty({ minLength: 2, maxLength: 120 })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  alias!: string;

  @ApiPropertyOptional({ maxLength: 10 })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  locale?: string;
}

export class OccupationLabelDto {
  @ApiProperty({ maxLength: 10 })
  @IsString()
  @MaxLength(10)
  locale!: string;

  @ApiProperty({ maxLength: 160 })
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  name!: string;

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;
}

export class CreateOccupationDto extends AdminReasonDto {
  @ApiProperty({ maxLength: 80 })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  code!: string;

  @ApiProperty({ maxLength: 120 })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  slug!: string;

  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  category?: string;

  @ApiProperty({ type: [OccupationLabelDto] })
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => OccupationLabelDto)
  labels!: OccupationLabelDto[];
}

export class UpdateOccupationDto extends AdminReasonDto {
  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  category?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ type: [OccupationLabelDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => OccupationLabelDto)
  labels?: OccupationLabelDto[];
}

export class OccupationSkillDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  skillId!: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 5 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  targetLevel = 3;

  @ApiPropertyOptional({ minimum: 0, maximum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  @Max(1)
  importance = 1;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isRequired = true;
}

export class UpdateOccupationSkillsDto extends AdminReasonDto {
  @ApiProperty({ type: [OccupationSkillDto] })
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => OccupationSkillDto)
  skills!: OccupationSkillDto[];
}

export class UpdateLearningPathDto extends AdminReasonDto {
  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  targetOccupationId?: string | null;

  @ApiPropertyOptional({ enum: LearningPathStatus })
  @IsOptional()
  @IsEnum(LearningPathStatus)
  status?: LearningPathStatus;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string;

  @ApiPropertyOptional({ maxLength: 5000 })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @ApiPropertyOptional({ type: () => [LearningPathStepDto], maxItems: 50 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => LearningPathStepDto)
  steps?: LearningPathStepDto[];
}

export class LearningPathStepDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  id?: string;

  @ApiProperty({ minimum: 1, maximum: 100 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  position!: number;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  skillId!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  resourceId?: string | null;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  title!: string;

  @ApiPropertyOptional({ maxLength: 3000 })
  @IsOptional()
  @IsString()
  @MaxLength(3000)
  objective?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 10000 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10000)
  estimatedMinutes?: number | null;
}

export class CreateLearningPathDto extends AdminReasonDto {
  @ApiProperty({ maxLength: 160 })
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  slug!: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  title!: string;

  @ApiPropertyOptional({ maxLength: 5000 })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  targetOccupationId?: string;

  @ApiPropertyOptional({ enum: LearningPathStatus })
  @IsOptional()
  @IsEnum(LearningPathStatus)
  status: LearningPathStatus = LearningPathStatus.DRAFT;

  @ApiPropertyOptional({ type: () => [LearningPathStepDto], maxItems: 50 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => LearningPathStepDto)
  steps?: LearningPathStepDto[];
}

export class CreateLearningResourceDto extends AdminReasonDto {
  @ApiProperty({ maxLength: 100 })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  provider!: string;

  @ApiProperty({ enum: LearningResourceType })
  @IsEnum(LearningResourceType)
  resourceType!: LearningResourceType;

  @ApiProperty({ maxLength: 240 })
  @IsString()
  @MinLength(2)
  @MaxLength(240)
  title!: string;

  @ApiProperty({ maxLength: 2048 })
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(2048)
  canonicalUrl!: string;

  @ApiPropertyOptional({ maxLength: 10 })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  languageCode?: string;

  @ApiPropertyOptional({ maxLength: 3000 })
  @IsOptional()
  @IsString()
  @MaxLength(3000)
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isFree?: boolean;
}

export class UpdateLearningResourceDto extends AdminReasonDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ enum: LearningResourceType })
  @IsOptional()
  @IsEnum(LearningResourceType)
  resourceType?: LearningResourceType;

  @ApiPropertyOptional({ maxLength: 240 })
  @IsOptional()
  @IsString()
  @MaxLength(240)
  title?: string;

  @ApiPropertyOptional({ maxLength: 2048 })
  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(2048)
  canonicalUrl?: string;

  @ApiPropertyOptional({ maxLength: 10 })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  languageCode?: string;

  @ApiPropertyOptional({ maxLength: 3000 })
  @IsOptional()
  @IsString()
  @MaxLength(3000)
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isFree?: boolean;
}

export class AdminDateRangeDto {
  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsDateString()
  to?: string;
}

export class AdminCompanyStatusDto extends AdminListQueryDto {
  @ApiPropertyOptional({ enum: CompanyVerificationStatus })
  @IsOptional()
  @IsEnum(CompanyVerificationStatus)
  verificationStatus?: CompanyVerificationStatus;
}

export class AdminJobFiltersDto extends AdminListQueryDto {
  @ApiPropertyOptional({ enum: JobStatus })
  @IsOptional()
  @IsEnum(JobStatus)
  jobStatus?: JobStatus;

  @ApiPropertyOptional({ enum: JobCategory })
  @IsOptional()
  @IsEnum(JobCategory)
  category?: JobCategory;
}
