import { IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateSleepEventDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  note?: string;

  @IsOptional()
  timestamp?: string;
}
