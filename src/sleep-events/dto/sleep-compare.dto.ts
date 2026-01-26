import { ApiProperty } from '@nestjs/swagger';

export class SleepComparePeriodDto {
  @ApiProperty()
  totalMinutes: number;

  @ApiProperty()
  sessionsCount: number;

  @ApiProperty()
  averageSessionMinutes: number;

  @ApiProperty()
  sleepByDay: {
    date: string;
    totalMinutes: number;
  }[];
}

export class SleepCompareBabyDto {
  @ApiProperty()
  babyId: number;

  @ApiProperty()
  name: string;

  @ApiProperty()
  totalMinutes: number;

  @ApiProperty()
  sessionsCount: number;

  @ApiProperty()
  averageSessionMinutes: number;

  @ApiProperty()
  sleepByDay: {
    date: string;
    totalMinutes: number;
  }[];
}

export class SleepCompareDto {
  @ApiProperty()
  range?: {
    from?: string;
    to?: string;
  };

  @ApiProperty({ type: [SleepCompareBabyDto] })
  babies: SleepCompareBabyDto[];
}