import { ApiProperty } from '@nestjs/swagger';

export class SleepStatsPeriodDto {
  @ApiProperty()
  totalMinutes: number;

  @ApiProperty()
  sessionsCount: number;

  @ApiProperty()
  averageSessionMinutes: number;

  @ApiProperty()
  longestSessionMinutes: number;

  @ApiProperty()
  shortestSessionMinutes: number;

  @ApiProperty()
  medianSessionMinutes: number;

  @ApiProperty()
  sleepByDay: {
    date: string;
    totalMinutes: number;
    sessionsCount: number;
    averageSessionMinutes: number;
  }[];

  @ApiProperty()
  score: number; // 0-100 based on 14h daily goal

  @ApiProperty()
  scoreStatus: 'excellent' | 'bon' | 'à_améliorer';

  @ApiProperty()
  weeklyStats?: {
    averageHoursPerDay: number;
    daysAboveTarget: number; // >= 13h
    totalWeekHours: number;
  };
}

export class SleepStatsAdvancedDto {
  @ApiProperty()
  range?: {
    from?: string;
    to?: string;
  };

  @ApiProperty()
  today: SleepStatsPeriodDto;

  @ApiProperty()
  last24h: SleepStatsPeriodDto;

  @ApiProperty()
  period: SleepStatsPeriodDto;
}