import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SleepStatsAdvancedDto } from '../sleep-events/dto/sleep-stats-advanced.dto';

@Injectable()
export class SleepStatsService {
  constructor(private prisma: PrismaService) {}

  async getAdvancedStats(userId: number, babyId: number, from?: string, to?: string): Promise<SleepStatsAdvancedDto> {
    // Vérifier que le bébé appartient à l'utilisateur
    const baby = await this.prisma.baby.findFirst({
      where: { id: babyId, userId },
    });

    if (!baby) {
      throw new NotFoundException('Baby not found');
    }

    // Récupérer tous les events pour le bébé (pas de filtre période ici, car on peut avoir des sessions chevauchant)
    const events = await this.prisma.sleepEvent.findMany({
      where: { babyId },
      orderBy: { timestamp: 'asc' },
    });

    const fromDate = from ? new Date(from) : undefined;
    const toDate = to ? new Date(to) : undefined;

    // Construire les sessions valides
    const sessions = this.buildValidSessions(events, fromDate, toDate);

    const now = new Date();
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const todaySessions = this.buildValidSessions(events, startOfToday, now);
    const last24hSessions = this.buildValidSessions(events, last24h, now);

    const todayStats = this.computePeriodStats(todaySessions, startOfToday, now);
    const last24hStats = this.computePeriodStats(last24hSessions, last24h, now);

    // Calculer la période personnalisée
    const periodStats = this.computePeriodStats(sessions, fromDate, toDate);

    return {
      range: {
        from: fromDate?.toISOString(),
        to: toDate?.toISOString(),
      },
      today: todayStats,
      last24h: last24hStats,
      period: periodStats,
    };
  }

  private buildValidSessions(events: any[], from?: Date, to?: Date): { start: Date; end: Date }[] {
    // Filtrer par période si spécifiée (mais garder les sessions chevauchant)
    const filteredEvents = events.filter(e => {
      if (from && e.timestamp < from) return false;
      if (to && e.timestamp > to) return false;
      return true;
    });

    const sessions: { start: Date; end: Date }[] = [];
    let currentStart: Date | null = null;

    for (const ev of filteredEvents) {
      if (ev.type === 'START_SLEEP') {
        // Stratégie : si plusieurs START consécutifs, garder le dernier
        currentStart = ev.timestamp;
      } else if (ev.type === 'END_SLEEP') {
        if (currentStart && ev.timestamp > currentStart) {
          sessions.push({
            start: currentStart,
            end: ev.timestamp,
          });
          currentStart = null;
        }
        // Sinon, ignorer END sans START ou END avant START
      }
    }

    // Ignorer les sessions en cours (pas d'END)

    return sessions;
  }

  private computePeriodStats(sessions: { start: Date; end: Date }[], from?: Date, to?: Date): any {
    if (sessions.length === 0) {
      return {
        totalMinutes: 0,
        sessionsCount: 0,
        averageSessionMinutes: 0,
        longestSessionMinutes: 0,
        shortestSessionMinutes: 0,
        medianSessionMinutes: 0,
        sleepByDay: [],
        score: 0,
        scoreStatus: 'à_améliorer',
        weeklyStats: {
          averageHoursPerDay: 0,
          daysAboveTarget: 0,
          totalWeekHours: 0,
        },
      };
    }

    const durations = sessions.map(s => Math.floor((s.end.getTime() - s.start.getTime()) / 60000));

    const totalMinutes = durations.reduce((sum, d) => sum + d, 0);
    const sessionsCount = sessions.length;
    const averageSessionMinutes = Math.floor(totalMinutes / sessionsCount);
    const longestSessionMinutes = Math.max(...durations);
    const shortestSessionMinutes = Math.min(...durations);

    // Médiane
    const sorted = [...durations].sort((a, b) => a - b);
    const medianSessionMinutes = sorted.length % 2 === 0
      ? Math.floor((sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2)
      : sorted[Math.floor(sorted.length / 2)];

    // Sleep by day
    const sleepByDayMap = new Map<string, { total: number; count: number }>();

    sessions.forEach(s => {
      const date = s.start.toISOString().split('T')[0];
      const dur = Math.floor((s.end.getTime() - s.start.getTime()) / 60000);
      if (!sleepByDayMap.has(date)) {
        sleepByDayMap.set(date, { total: 0, count: 0 });
      }
      const day = sleepByDayMap.get(date)!;
      day.total += dur;
      day.count += 1;
    });

    const sleepByDay = Array.from(sleepByDayMap.entries()).map(([date, { total, count }]) => ({
      date,
      totalMinutes: total,
      sessionsCount: count,
      averageSessionMinutes: count > 0 ? Math.floor(total / count) : 0,
    })).sort((a, b) => a.date.localeCompare(b.date));

    // Calculate score and status
    const totalHours = totalMinutes / 60;
    const DAILY_GOAL_HOURS = 14;
    const score = Math.min(Math.round((totalHours / DAILY_GOAL_HOURS) * 100), 100);
    const scoreStatus = score >= 85 ? 'excellent' : score >= 70 ? 'bon' : 'à_améliorer';

    // Weekly stats (for 7-day period)
    const daysAboveTarget = sleepByDay.filter(d => (d.totalMinutes / 60) >= 13).length;
    const averageHoursPerDay = sleepByDay.length > 0 ? totalHours / sleepByDay.length : 0;
    const totalWeekHours = totalHours;

    return {
      totalMinutes,
      sessionsCount,
      averageSessionMinutes,
      longestSessionMinutes,
      shortestSessionMinutes,
      medianSessionMinutes,
      sleepByDay,
      score,
      scoreStatus,
      weeklyStats: {
        averageHoursPerDay: Math.round(averageHoursPerDay * 10) / 10,
        daysAboveTarget,
        totalWeekHours: Math.round(totalWeekHours * 10) / 10,
      },
    };
  }
}