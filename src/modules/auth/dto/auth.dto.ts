import {
  IsEmail,
  IsEnum,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { AccountMode } from '@prisma/client';
import { ApiProperty } from '@nestjs/swagger';

class OAuthExchangeDto {
  @ApiProperty({ example: 'linh@example.com' })
  @IsEmail()
  email!: string;
  @ApiProperty({ example: 'Linh Nguyen', maxLength: 160 })
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  displayName!: string;
}

class SendSignInOtpEmailDto {
  @ApiProperty({ example: 'linh@example.com' })
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @ApiProperty({ example: '123456', minLength: 6, maxLength: 6 })
  @IsString()
  @Matches(/^\d{6}$/)
  otp!: string;
}

class MobileGoogleVerifyDto {
  @ApiProperty({ minLength: 100, maxLength: 8192 })
  @IsString()
  @MinLength(100)
  @MaxLength(8192)
  idToken!: string;

  @ApiProperty({ minLength: 32, maxLength: 128 })
  @IsString()
  @MinLength(32)
  @MaxLength(128)
  nonce!: string;
}

class RefreshDto {
  @ApiProperty()
  @IsString()
  refreshToken!: string;
}

class ModeDto {
  @ApiProperty({ enum: AccountMode })
  @IsEnum(AccountMode)
  mode!: AccountMode;
}

export {
  OAuthExchangeDto,
  SendSignInOtpEmailDto,
  MobileGoogleVerifyDto,
  RefreshDto,
  ModeDto,
};
