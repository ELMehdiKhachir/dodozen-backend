import { IsDateString, IsOptional } from 'class-validator';

export class UpdateSleepEventDto {
  @IsOptional()
  @IsDateString()
  timestamp?: string;
}
