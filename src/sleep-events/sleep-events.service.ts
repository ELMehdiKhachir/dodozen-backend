import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSleepEventDto } from './dto/create-sleep-event.dto';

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

}
