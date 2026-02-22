import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface EvolutionDayData {
  date: string;
  totalMinutes: number;
  sleepTime?: string; // "20:30"
  wakeTime?: string;  // "07:15"
}

export interface EvolutionMetricsDto {
  totalSleepCurrent: number;
  totalSleepPrevious: number;
  averageCurrent: number;
  averagePrevious: number;
  delta: number;
  weeklyData: WeekData[];
  regularityVariance: number;
  averageFirstWakeTime: string | null;
  averageLastWakeTime: string | null;
  keyMoments: KeyMoment[];
  dailyData: EvolutionDayData[];
}

export interface WeekData {
  weekStart: string;
  weekEnd: string;
  averageMinutes: number;
  totalMinutes: number;
  daysCount: number;
}

export interface KeyMoment {
  date: string;
  title: string;
  description: string;
}

@Injectable()
export class SleepEvolutionService {
  constructor(private prisma: PrismaService) {}

  async getEvolutionMetrics(
    userId: number,
    babyId: number,
    days: 7 | 14 | 30 = 30,
  ): Promise<EvolutionMetricsDto> {
    // Verify baby belongs to user
    const baby = await this.prisma.baby.findFirst({
      where: { id: babyId, userId },
    });

    if (!baby) {
      throw new BadRequestException('Baby not found or not owned by user');
    }

    const now = new Date();
    now.setHours(0, 0, 0, 0);

    // Current period: last N days
    const currentStart = new Date(now);
    currentStart.setDate(now.getDate() - days);

    // Previous period: N days before current
    const previousStart = new Date(currentStart);
    previousStart.setDate(currentStart.getDate() - days);
    const previousEnd = new Date(currentStart);
    previousEnd.setTime(previousEnd.getTime() - 1);

    // Fetch events for both periods
    const currentEvents = await this.prisma.sleepEvent.findMany({
      where: {
        babyId,
        timestamp: { gte: currentStart },
      },
      orderBy: { timestamp: 'asc' },
    });

    const previousEvents = await this.prisma.sleepEvent.findMany({
      where: {
        babyId,
        timestamp: { gte: previousStart, lt: currentStart },
      },
      orderBy: { timestamp: 'asc' },
    });

    // Build sessions from events
    const currentSessions = this.buildSessionsFromEvents(currentEvents);
    const previousSessions = this.buildSessionsFromEvents(previousEvents);

    // Calculate totals
    const totalSleepCurrent = this.calculateTotalMinutes(currentSessions);
    const totalSleepPrevious = this.calculateTotalMinutes(previousSessions);
    const averageCurrent = Math.round(totalSleepCurrent / days);
    const averagePrevious = Math.round(totalSleepPrevious / days);
    const delta = averageCurrent - averagePrevious;

    // Group by day for daily data
    const dailyData = this.groupSessionsByDay(currentSessions, days, now);

    // Weekly aggregation (max 4 weeks for chart)
    const weeklyData = this.aggregateByWeek(dailyData, days);

    // Calculate regularity (variance of sleep times)
    const regularityVariance = this.calculateRegularityVariance(dailyData);

    // Get average sleep/wake times
    const { averageFirstWakeTime, averageLastWakeTime } =
      this.calculateAverageWakeTimes(currentSessions);

    // Detect key moments
    const keyMoments = this.detectKeyMoments(currentSessions, dailyData);

    return {
      totalSleepCurrent,
      totalSleepPrevious,
      averageCurrent,
      averagePrevious,
      delta,
      weeklyData,
      regularityVariance,
      averageFirstWakeTime,
      averageLastWakeTime,
      keyMoments,
      dailyData,
    };
  }

  private calculateTotalMinutes(sessions: any[]): number {
    return sessions.reduce((sum, session) => {
      if (session.start && session.end) {
        const duration =
          (new Date(session.end).getTime() -
            new Date(session.start).getTime()) /
          60000;
        return sum + duration;
      }
      return sum;
    }, 0);
  }

  /**
   * Build sessions from START_SLEEP/END_SLEEP events
   */
  private buildSessionsFromEvents(
    events: any[]
  ): Array<{ start: Date; end?: Date }> {
    const sessions: Array<{ start: Date; end?: Date }> = [];
    let currentStart: Date | null = null;

    for (const event of events) {
      const timestamp = new Date(event.timestamp);

      if (event.type === 'START_SLEEP') {
        currentStart = timestamp;
      } else if (event.type === 'END_SLEEP' && currentStart) {
        sessions.push({
          start: currentStart,
          end: timestamp,
        });
        currentStart = null;
      }
    }

    return sessions;
  }

  private groupSessionsByDay(
    sessions: any[],
    days: number,
    baseDate: Date,
  ): EvolutionDayData[] {
    const dayMap: Record<string, EvolutionDayData> = {};

    // Initialize all days
    for (let i = 0; i < days; i++) {
      const date = new Date(baseDate);
      date.setDate(baseDate.getDate() - (days - 1 - i));
      const dateStr = date.toISOString().split('T')[0];
      dayMap[dateStr] = {
        date: dateStr,
        totalMinutes: 0,
      };
    }

    // Add sessions to days
    sessions.forEach(session => {
      if (!session.start) return;

      const startDate = session.start;
      const dateStr = startDate.toISOString().split('T')[0];

      if (session.end) {
        const duration =
          (session.end.getTime() - startDate.getTime()) / 60000;

        // Handle sessions crossing midnight
        const endDate = session.end;
        const endDateStr = endDate.toISOString().split('T')[0];

        if (dateStr === endDateStr) {
          // Same day session
          if (dayMap[dateStr]) {
            dayMap[dateStr].totalMinutes += duration;
            dayMap[dateStr].sleepTime = this.formatTime(startDate);
            dayMap[dateStr].wakeTime = this.formatTime(endDate);
          }
        } else {
          // Cross-midnight: split
          const midnightEnd = new Date(startDate);
          midnightEnd.setHours(23, 59, 59, 999);
          const beforeMidnight =
            (midnightEnd.getTime() - startDate.getTime()) / 60000;

          if (dayMap[dateStr]) {
            dayMap[dateStr].totalMinutes += beforeMidnight;
            dayMap[dateStr].sleepTime = this.formatTime(startDate);
          }

          const afterMidnight = duration - beforeMidnight;
          if (dayMap[endDateStr]) {
            dayMap[endDateStr].totalMinutes += afterMidnight;
            dayMap[endDateStr].wakeTime = this.formatTime(endDate);
          }
        }
      }
    });

    return Object.values(dayMap).sort((a, b) =>
      a.date.localeCompare(b.date),
    );
  }

  private aggregateByWeek(dailyData: EvolutionDayData[], period: number): WeekData[] {
    if (dailyData.length === 0) return [];

    const weeks: WeekData[] = [];

    // For 7 days: show the entire period as 1 bar
    if (period === 7) {
      const totalMinutes = dailyData.reduce((sum, d) => sum + d.totalMinutes, 0);
      const weekStart = new Date(dailyData[0].date);
      const weekEnd = new Date(dailyData[dailyData.length - 1].date);

      return [
        {
          weekStart: weekStart.toISOString().split('T')[0],
          weekEnd: weekEnd.toISOString().split('T')[0],
          averageMinutes: Math.round(totalMinutes / dailyData.length),
          totalMinutes,
          daysCount: dailyData.length,
        },
      ];
    }

    // For 14 and 30 days: group by calendar weeks
    let currentWeekStart: Date | null = null;
    let weekData: EvolutionDayData[] = [];

    dailyData.forEach(day => {
      const dayDate = new Date(day.date);

      if (
        !currentWeekStart ||
        dayDate.getDay() === 0 || // Sunday = new week
        (dayDate.getTime() - currentWeekStart.getTime()) / (1000 * 60 * 60 * 24) >=
          7
      ) {
        // Start new week
        if (weekData.length > 0) {
          weeks.push(this.createWeekData(currentWeekStart!, weekData));
        }

        currentWeekStart = new Date(dayDate);
        currentWeekStart.setDate(
          dayDate.getDate() - (dayDate.getDay() === 0 ? 6 : dayDate.getDay() - 1),
        );
        weekData = [day];
      } else {
        weekData.push(day);
      }
    });

    // Add last week
    if (weekData.length > 0 && currentWeekStart) {
      weeks.push(this.createWeekData(currentWeekStart, weekData));
    }

    // Return max 2 weeks for 14 days, max 4 for 30 days
    const maxWeeks = period === 14 ? 2 : 4;
    return weeks.slice(-maxWeeks);
  }

  private createWeekData(weekStart: Date, days: EvolutionDayData[]): WeekData {
    const totalMinutes = days.reduce((sum, d) => sum + d.totalMinutes, 0);
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);

    return {
      weekStart: weekStart.toISOString().split('T')[0],
      weekEnd: weekEnd.toISOString().split('T')[0],
      averageMinutes: Math.round(totalMinutes / days.length),
      totalMinutes,
      daysCount: days.length,
    };
  }

  private calculateRegularityVariance(
    dailyData: EvolutionDayData[],
  ): number {
    if (dailyData.length < 2) return 0;

    const values = dailyData.map(d => d.totalMinutes).filter(v => v > 0);
    if (values.length < 2) return 0;

    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const squaredDiffs = values.map(v => Math.pow(v - mean, 2));
    const variance =
      squaredDiffs.reduce((a, b) => a + b, 0) / values.length;

    return Math.round(Math.sqrt(variance)); // Standard deviation in minutes
  }

  private calculateAverageWakeTimes(
    sessions: Array<{ start: Date; end?: Date }>
  ): {
    averageFirstWakeTime: string | null;
    averageLastWakeTime: string | null;
  } {
    if (sessions.length === 0)
      return { averageFirstWakeTime: null, averageLastWakeTime: null };

    let totalWakeMin = 0;
    let totalSleepMin = 0;
    let count = 0;

    sessions.forEach(session => {
      if (session.start && session.end) {
        const startDate = session.start;
        const endDate = session.end;

        // Convert to minutes since midnight for averaging
        const sleepTimeMin = startDate.getHours() * 60 + startDate.getMinutes();
        const wakeTimeMin = endDate.getHours() * 60 + endDate.getMinutes();

        totalSleepMin += sleepTimeMin;
        totalWakeMin += wakeTimeMin;
        count++;
      }
    });

    if (count === 0)
      return { averageFirstWakeTime: null, averageLastWakeTime: null };

    const avgSleepTotalMin = Math.round(totalSleepMin / count);
    const avgWakeTotalMin = Math.round(totalWakeMin / count);

    const avgSleepHour = Math.floor(avgSleepTotalMin / 60) % 24;
    const avgSleepMin = avgSleepTotalMin % 60;

    const avgWakeHour = Math.floor(avgWakeTotalMin / 60) % 24;
    const avgWakeMin = avgWakeTotalMin % 60;

    return {
      averageFirstWakeTime: `${String(avgWakeHour).padStart(2, '0')}:${String(avgWakeMin).padStart(2, '0')}`,
      averageLastWakeTime: `${String(avgSleepHour).padStart(2, '0')}:${String(avgSleepMin).padStart(2, '0')}`,
    };
  }

  private detectKeyMoments(
    sessions: Array<{ start: Date; end?: Date }>,
    dailyData: EvolutionDayData[],
  ): KeyMoment[] {
    const moments: KeyMoment[] = [];

    // Detect first long sleep (> 8 hours)
    const longSleepSession = sessions.find(s => {
      if (!s.start || !s.end) return false;
      const duration = (s.end.getTime() - s.start.getTime()) / 60000;
      return duration > 480; // 8 hours
    });

    if (longSleepSession && longSleepSession.start) {
      moments.push({
        date: longSleepSession.start.toISOString().split('T')[0],
        title: 'Première longue nuit',
        description: 'Plus de 8 heures d\'affilée',
      });
    }

    // Detect stable sleep time (consistent sleep hours over 3+ days)
    const sleepTimes = dailyData
      .filter(d => d.sleepTime)
      .map(d => {
        const [h, m] = d.sleepTime!.split(':').map(Number);
        return h * 60 + m;
      });

    if (sleepTimes.length >= 3) {
      const variance = this.calculateRegularityVariance(
        sleepTimes.map((t, i) => ({
          date: '',
          totalMinutes: t,
        })),
      );

      if (variance < 30) {
        // Less than 30 min variation
        moments.push({
          date: dailyData[dailyData.length - 1].date,
          title: 'Rythme plus stable',
          description:
            'Coucher régulier à ' +
            dailyData[dailyData.length - 1].sleepTime,
        });
      }
    }

    // Detect reduced wake times (fewer than 2 per night on average)
    const avgWakesPerNight = sessions.length / dailyData.length;
    if (avgWakesPerNight < 2 && sessions.length > 0) {
      moments.push({
        date: dailyData[dailyData.length - 1].date,
        title: 'Réveils nocturnes réduits',
        description: `En moyenne ${Math.round(avgWakesPerNight)} réveil(s) par nuit`,
      });
    }

    return moments.slice(0, 3); // Max 3 key moments
  }

  private formatTime(date: Date): string {
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  }
}
