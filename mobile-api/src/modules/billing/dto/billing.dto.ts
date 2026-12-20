import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, Max, Min } from 'class-validator';

export class TopupDto {
  @ApiProperty({ minimum: 1, maximum: 10000 })
  @IsNumber()
  @Min(1)
  @Max(10000)
  amount!: number;
}
