import {
  IsArray,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  IsBoolean,
  IsIn,
  ArrayMaxSize,
  IsDateString,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsUrl, MaxLength, MinLength } from 'class-validator';

class ProfileDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  headline?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  bio?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  location?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  companyName?: string;
  @ApiPropertyOptional({ format: 'uri', example: 'https://example.com' })
  @IsOptional()
  @IsUrl({
    protocols: ['http', 'https'],
    require_protocol: true,
    require_tld: false,
    disallow_auth: true,
  })
  website?: string;
  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  skills?: string[];
  @ApiPropertyOptional({ type: [String], maxItems: 20 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(80, { each: true })
  languages?: string[];
  @ApiPropertyOptional({ minimum: 0, maximum: 10000 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(10000)
  hourlyRate?: number;
}

export class WorkExperienceDto {
  @ApiProperty({ minLength: 2, maxLength: 160 })
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  title!: string;

  @ApiProperty({ minLength: 2, maxLength: 180 })
  @IsString()
  @MinLength(2)
  @MaxLength(180)
  companyName!: string;

  @ApiProperty({ format: 'date' })
  @IsDateString()
  startedOn!: string;

  @ApiPropertyOptional({ format: 'date' })
  @IsOptional()
  @IsDateString()
  endedOn?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isCurrent?: boolean;

  @ApiPropertyOptional({ maxLength: 3000 })
  @IsOptional()
  @IsString()
  @MaxLength(3000)
  description?: string;

  @ApiPropertyOptional({
    enum: [
      'FULL_TIME',
      'PART_TIME',
      'CONTRACT',
      'FREELANCE',
      'INTERNSHIP',
      'OTHER',
    ],
  })
  @IsOptional()
  @IsIn([
    'FULL_TIME',
    'PART_TIME',
    'CONTRACT',
    'FREELANCE',
    'INTERNSHIP',
    'OTHER',
  ])
  experienceType?: string;
}

export class EducationDto {
  @ApiProperty({ minLength: 2, maxLength: 180 })
  @IsString()
  @MinLength(2)
  @MaxLength(180)
  institution!: string;

  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  degree?: string;

  @ApiPropertyOptional({ maxLength: 160 })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  fieldOfStudy?: string;

  @ApiPropertyOptional({ format: 'date' })
  @IsOptional()
  @IsDateString()
  startedOn?: string;

  @ApiPropertyOptional({ format: 'date' })
  @IsOptional()
  @IsDateString()
  endedOn?: string;

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;
}

export class CredentialDto {
  @ApiProperty({ minLength: 2, maxLength: 180 })
  @IsString()
  @MinLength(2)
  @MaxLength(180)
  name!: string;

  @ApiProperty({ minLength: 2, maxLength: 180 })
  @IsString()
  @MinLength(2)
  @MaxLength(180)
  issuer!: string;

  @ApiPropertyOptional({ maxLength: 160 })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  credentialCode?: string;

  @ApiPropertyOptional({ format: 'uri' })
  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  credentialUrl?: string;

  @ApiPropertyOptional({ format: 'date' })
  @IsOptional()
  @IsDateString()
  issuedOn?: string;
}

export class PortfolioItemDto {
  @ApiProperty({ minLength: 2, maxLength: 160 })
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  title!: string;

  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @MaxLength(2000)
  description!: string;

  @ApiProperty({ format: 'uri' })
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  url!: string;

  @ApiProperty({ type: [String] })
  @IsArray()
  @IsString({ each: true })
  skills!: string[];
}

export class UpdatePortfolioItemDto extends PartialType(PortfolioItemDto) {}

export class JobPreferencesDto {
  @ApiProperty({ minLength: 2, maxLength: 160 })
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  desiredPosition!: string;

  @ApiPropertyOptional({ enum: ['MALE', 'FEMALE', 'UNSPECIFIED'] })
  @IsOptional()
  @IsIn(['MALE', 'FEMALE', 'UNSPECIFIED'])
  gender?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @MaxLength(80, { each: true })
  skills?: string[];

  @ApiPropertyOptional({
    enum: [
      'ANY',
      'NO_EXPERIENCE',
      'UNDER_1_YEAR',
      '1_YEAR',
      '2_YEARS',
      '3_YEARS',
      '4_YEARS',
      '5_YEARS',
      'OVER_5_YEARS',
    ],
  })
  @IsOptional()
  @IsIn([
    'ANY',
    'NO_EXPERIENCE',
    'UNDER_1_YEAR',
    '1_YEAR',
    '2_YEARS',
    '3_YEARS',
    '4_YEARS',
    '5_YEARS',
    'OVER_5_YEARS',
  ])
  experience?: string;

  @ApiPropertyOptional({
    enum: [
      'ANY',
      'UNDER_10M',
      '10_15M',
      '15_20M',
      '20_25M',
      '25_30M',
      '30_50M',
      'OVER_50M',
      'NEGOTIABLE',
    ],
  })
  @IsOptional()
  @IsIn([
    'ANY',
    'UNDER_10M',
    '10_15M',
    '15_20M',
    '20_25M',
    '25_30M',
    '30_50M',
    'OVER_50M',
    'NEGOTIABLE',
  ])
  salaryBand?: string;

  @ApiProperty({ minLength: 2, maxLength: 160 })
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  workLocation!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  flexibleLocations?: boolean;

  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  industry?: string;

  @ApiPropertyOptional({ maxLength: 80 })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  companyCountry?: string;

  @ApiPropertyOptional({
    enum: [
      'ANY',
      'FULL_TIME',
      'PART_TIME',
      'INTERNSHIP',
      'REMOTE',
      'TEMPORARY',
      'OTHER',
    ],
  })
  @IsOptional()
  @IsIn([
    'ANY',
    'FULL_TIME',
    'PART_TIME',
    'INTERNSHIP',
    'REMOTE',
    'TEMPORARY',
    'OTHER',
  ])
  employmentType?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  personalizedRecommendationsConsent?: boolean;
}

export { ProfileDto };
