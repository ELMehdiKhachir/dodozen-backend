import { IsEnum, IsNumber } from 'class-validator';

export enum SleepEventType {
  START_SLEEP = 'START_SLEEP',
  END_SLEEP = 'END_SLEEP',
}

export class CreateSleepEventDto {
  type: SleepEventType;
  babyId: number;
}
