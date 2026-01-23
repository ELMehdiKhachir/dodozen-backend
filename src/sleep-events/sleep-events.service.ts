import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSleepEventDto } from './dto/create-sleep-event.dto';
import { UpdateSessionDto } from './dto/update-session.dto';

@Injectable()
export class SleepEventsService {
  constructor(private prisma: PrismaService) { }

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

  // =====================
  // UPDATE
  // =====================
  async update(
    userId: number,
    eventId: number,
    dto: { timestamp?: string, note?: string }
  ) {
    const event = await this.prisma.sleepEvent.findUnique({
      where: { id: eventId },
      include: { baby: true },
    });

    if (!event || event.baby.userId !== userId) {
      throw new NotFoundException('SleepEvent not found');
    }

    if (dto.note !== undefined && event.type !== 'END_SLEEP') {
      throw new BadRequestException(
        'Note autorisée uniquement sur END_SLEEP'
      );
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

  // =====================
  // UPDATE SESSION (ATOMIQUE)
  // =====================
  async updateSession(userId: number, dto: UpdateSessionDto) {
    // 1. Vérifier que les 2 events existent et appartiennent à l'user
    const events = await this.prisma.sleepEvent.findMany({
      where: {
        id: { in: [dto.startEventId, dto.endEventId] },
      },
      include: { baby: true },
    });

    if (events.length !== 2) {
      throw new NotFoundException('Session non trouvée');
    }

    const startEvent = events.find(e => e.type === 'START_SLEEP');
    const endEvent = events.find(e => e.type === 'END_SLEEP');

    if (!startEvent || !endEvent) {
      throw new BadRequestException('Session invalide: START et END requis');
    }

    if (startEvent.baby.userId !== userId || endEvent.baby.userId !== userId) {
      throw new NotFoundException('Session non trouvée');
    }

    // 2. Transaction Prisma: tout mettre à jour atomiquement
    const [updatedStart, updatedEnd] = await this.prisma.$transaction([
      this.prisma.sleepEvent.update({
        where: { id: dto.startEventId },
        data: dto.startTimestamp
          ? { timestamp: new Date(dto.startTimestamp) }
          : {},
      }),
      this.prisma.sleepEvent.update({
        where: { id: dto.endEventId },
        data: {
          ...(dto.endTimestamp ? { timestamp: new Date(dto.endTimestamp) } : {}),
          ...(dto.note !== undefined ? { note: dto.note } : {}),
        },
      }),
    ]);

    return { start: updatedStart, end: updatedEnd };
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

    const sessions = this.buildSessions(events);

    const now = new Date();
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const compute = (from: Date, capToNow: boolean) => {
      let totalMinutes = 0;
      let sessionsCount = 0;

      sessions.forEach(s => {
        const sessionStart = s.start;
        const sessionEnd = s.end;

        // Pour les stats, si la session est terminée (ce qui est le cas ici car buildSessions
        // ne retourne que des paires complètes), on prend la VRAIE fin, même si elle est > now
        // (cas d'horloge désynchronisée ou saisie manuelle future).
        // On ne cape à 'now' que si c'était une session en cours, mais ici buildSessions()
        // ne retourne PAS les sessions en cours pour le moment.

        const effectiveStart = sessionStart < from ? from : sessionStart;

        // Pour "Last 24h" (capToNow=true), on s'arrête strictement à 'now'.
        // Pour "Today" (capToNow=false), on prend tout.
        let effectiveEnd = sessionEnd;
        if (capToNow && effectiveEnd > now) {
          effectiveEnd = now;
        }

        // Si la session finit avant le début de la période
        if (effectiveEnd <= effectiveStart) return;

        // Calcule la durée dans la fenêtre
        const durationMs = effectiveEnd.getTime() - effectiveStart.getTime();
        const minutes = Math.floor(durationMs / 60000);

        if (minutes > 0) {
          totalMinutes += minutes;
          sessionsCount += 1;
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
      today: compute(startOfToday, false),
      last24h: compute(last24h, true),
    };
  }




  private buildSessions(events: any[]) {
    const sessions: { start: Date; end: Date }[] = [];
    let currentStart: Date | null = null;

    for (const ev of events) {
      if (ev.type === 'START_SLEEP') {
        currentStart = ev.timestamp;
      }

      if (ev.type === 'END_SLEEP' && currentStart) {
        sessions.push({
          start: currentStart,
          end: ev.timestamp,
        });
        currentStart = null;
      }
    }

    return sessions;
  }


}
