import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSleepEventDto } from './dto/create-sleep-event.dto';
import { SleepCompareDto } from './dto/sleep-compare.dto';

@Injectable()
export class SleepEventsService {
  constructor(private prisma: PrismaService) {}

  async create(userId: number, dto: CreateSleepEventDto) {
    const baby = await this.prisma.baby.findFirst({
      where: {
        id: dto.babyId,
        userId,
      },
    });

    if (!baby) {
      throw new NotFoundException('Baby not found');
    }

    return this.prisma.sleepEvent.create({
      data: {
        type: dto.type,
        timestamp: new Date(),
        babyId: dto.babyId,
      },
    });
  }

  async findAllByUser(userId: number) {
    const babies = await this.prisma.baby.findMany({
      where: { userId },
      select: { id: true },
    });

    return this.prisma.sleepEvent.findMany({
      where: {
        babyId: { in: babies.map(b => b.id) },
      },
      orderBy: { timestamp: 'desc' },
    });
  }

  async update(
    userId: number,
    eventId: number,
    dto: { timestamp?: string; note?: string }
  ) {
    const event = await this.prisma.sleepEvent.findUnique({
      where: { id: eventId },
      include: { baby: true },
    });

    if (!event || event.baby.userId !== userId) {
      throw new NotFoundException('SleepEvent not found');
    }

    if (dto.note !== undefined && event.type !== 'END_SLEEP') {
      throw new BadRequestException('Note autorisée uniquement sur END_SLEEP');
    }

    return this.prisma.sleepEvent.update({
      where: { id: eventId },
      data: {
        timestamp: dto.timestamp ? new Date(dto.timestamp) : undefined,
        note: dto.note,
      },
    });
  }

  async deleteSession(
    userId: number,
    startEventId: number,
    endEventId: number
  ) {
    const events = await this.prisma.sleepEvent.findMany({
      where: {
        id: { in: [startEventId, endEventId] },
      },
      include: { baby: true },
    });

    if (
      events.length !== 2 ||
      events.some(e => e.baby.userId !== userId)
    ) {
      throw new NotFoundException('Session not found');
    }

    await this.prisma.sleepEvent.deleteMany({
      where: { id: { in: [startEventId, endEventId] } },
    });
  }

  async getStats(userId: number, babyId: number) {
    const baby = await this.prisma.baby.findFirst({
      where: { id: babyId, userId },
    });

    if (!baby) {
      throw new NotFoundException('Baby not found');
    }

    const events = await this.prisma.sleepEvent.findMany({
      where: { babyId },
      orderBy: { timestamp: 'asc' },
    });

    const sessions = this.buildValidSessions(events);

    const now = new Date();
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const compute = (from: Date) => {
      let totalMinutes = 0;
      let sessionsCount = 0;

      sessions.forEach(s => {
        const sessionStart = s.start;
        const sessionEnd = s.end;

        const effectiveStart = sessionStart < from ? from : sessionStart;
        const effectiveEnd = sessionEnd > now ? now : sessionEnd;

        if (effectiveEnd > effectiveStart) {
          const minutes = Math.floor(
            (effectiveEnd.getTime() - effectiveStart.getTime()) / 60000
          );

          if (minutes > 0) {
            totalMinutes += minutes;
            sessionsCount += 1;
          }
        }
      });

      return {
        totalMinutes,
        sessionsCount,
        averageSessionMinutes:
          sessionsCount === 0
            ? 0
            : Math.floor(totalMinutes / sessionsCount),
      };
    };

    return {
      today: compute(startOfToday),
      last24h: compute(last24h),
    };
  }

  private buildValidSessions(
    events: any[],
    from?: Date,
    to?: Date
  ): { start: Date; end: Date }[] {
    const filteredEvents = events.filter(e => {
      if (from && e.timestamp < from) return false;
      if (to && e.timestamp > to) return false;
      return true;
    });

    const sessions: { start: Date; end: Date }[] = [];
    let currentStart: Date | null = null;

    for (const ev of filteredEvents) {
      if (ev.type === 'START_SLEEP') {
        currentStart = ev.timestamp;
      } else if (ev.type === 'END_SLEEP') {
        if (currentStart && ev.timestamp > currentStart) {
          sessions.push({
            start: currentStart,
            end: ev.timestamp,
          });
          currentStart = null;
        }
      }
    }

    return sessions;
  }

  private computePeriodStats(
    sessions: { start: Date; end: Date }[],
    from?: Date,
    to?: Date
  ): any {
    if (sessions.length === 0) {
      return {
        totalMinutes: 0,
        sessionsCount: 0,
        averageSessionMinutes: 0,
        longestSessionMinutes: 0,
        shortestSessionMinutes: 0,
        medianSessionMinutes: 0,
        sleepByDay: [],
      };
    }

    const durations = sessions.map(s =>
      Math.floor((s.end.getTime() - s.start.getTime()) / 60000)
    );

    const totalMinutes = durations.reduce((sum, d) => sum + d, 0);
    const sessionsCount = sessions.length;
    const averageSessionMinutes = Math.floor(totalMinutes / sessionsCount);
    const longestSessionMinutes = Math.max(...durations);
    const shortestSessionMinutes = Math.min(...durations);

    const sorted = [...durations].sort((a, b) => a - b);
    const medianSessionMinutes =
      sorted.length % 2 === 0
        ? Math.floor(
            (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2
          )
        : sorted[Math.floor(sorted.length / 2)];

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

    const sleepByDay = Array.from(sleepByDayMap.entries())
      .map(([date, { total, count }]) => ({
        date,
        totalMinutes: total,
        sessionsCount: count,
        averageSessionMinutes:
          count > 0 ? Math.floor(total / count) : 0,
      }))
      .sort((a, b) => a.date.localeCompare(b.date));

    return {
      totalMinutes,
      sessionsCount,
      averageSessionMinutes,
      longestSessionMinutes,
      shortestSessionMinutes,
      medianSessionMinutes,
      sleepByDay,
    };
  }

  async getCompareStats(
    userId: number,
    babyIds: number[],
    from?: Date,
    to?: Date
  ): Promise<SleepCompareDto> {
    const babies = await this.prisma.baby.findMany({
      where: {
        id: { in: babyIds },
        userId,
      },
    });

    if (babies.length !== babyIds.length) {
      throw new NotFoundException('One or more babies not found');
    }

    const events = await this.prisma.sleepEvent.findMany({
      where: {
        babyId: { in: babyIds },
      },
      orderBy: { timestamp: 'asc' },
    });

    const eventsByBaby = events.reduce((acc, event) => {
      if (!acc[event.babyId]) {
        acc[event.babyId] = [];
      }
      acc[event.babyId].push(event);
      return acc;
    }, {} as Record<number, any[]>);

    const babiesStats = babies.map(baby => {
      const babyEvents = eventsByBaby[baby.id] || [];
      const sessions = this.buildValidSessions(babyEvents, from, to);
      const periodStats = this.computePeriodStats(sessions, from, to);

      return {
        babyId: baby.id,
        name: baby.name,
        totalMinutes: periodStats.totalMinutes,
        sessionsCount: periodStats.sessionsCount,
        averageSessionMinutes: periodStats.averageSessionMinutes,
        sleepByDay: periodStats.sleepByDay,
      };
    });

    return {
      range: {
        from: from?.toISOString(),
        to: to?.toISOString(),
      },
      babies: babiesStats,
    };
  }
}
