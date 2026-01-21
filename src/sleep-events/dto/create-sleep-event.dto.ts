import { IsEnum, IsNumber } from 'class-validator';

export enum SleepEventType {
  SLEEP_START = 'SLEEP_START',
  SLEEP_END = 'SLEEP_END',
}

export class CreateSleepEventDto {
  @IsEnum(SleepEventType)
  type: SleepEventType;

  @IsNumber()
  babyId: number;
}
