export class SleepStatsPeriodDto {
  totalMinutes: number;
  sessionsCount: number;
  averageSessionMinutes: number;
}

export class SleepStatsDto {
  today: SleepStatsPeriodDto;
  last24h: SleepStatsPeriodDto;
}
