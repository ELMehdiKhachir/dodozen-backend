import { IsNumber, IsOptional, IsString, IsDateString } from 'class-validator';

export class UpdateSessionDto {
  @IsNumber()
  startEventId: number;

  @IsNumber()
  endEventId: number;

  @IsOptional()
  @IsDateString()
  startTimestamp?: string;

  @IsOptional()
  @IsDateString()
  endTimestamp?: string;

  @IsOptional()
  @IsString()
  note?: string;
}
