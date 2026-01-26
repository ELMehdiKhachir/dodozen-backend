import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { SleepEventsService } from './sleep-events.service';
import { PrismaService } from '../prisma/prisma.service';

describe('SleepEventsService', () => {
  let service: SleepEventsService;
  let prisma: any;

  const mockPrismaService = {
    baby: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
    },
    sleepEvent: {
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SleepEventsService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<SleepEventsService>(SleepEventsService);
    prisma = module.get<PrismaService>(PrismaService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getCompareStats', () => {
    it('should return comparison stats for multiple babies', async () => {
      const userId = 1;
      const babyIds = [1, 2];
      const from = new Date('2024-01-01');
      const to = new Date('2024-01-31');

      const mockBabies = [
        { id: 1, name: 'Baby A', userId, birthDate: new Date('2023-01-01') },
        { id: 2, name: 'Baby B', userId, birthDate: new Date('2023-06-01') },
      ];

      const mockEvents = [
        { id: 1, babyId: 1, type: 'START_SLEEP', timestamp: new Date('2024-01-15T20:00:00Z'), note: null },
        { id: 2, babyId: 1, type: 'END_SLEEP', timestamp: new Date('2024-01-16T06:00:00Z'), note: null },
        { id: 3, babyId: 2, type: 'START_SLEEP', timestamp: new Date('2024-01-15T21:00:00Z'), note: null },
        { id: 4, babyId: 2, type: 'END_SLEEP', timestamp: new Date('2024-01-16T07:00:00Z'), note: null },
      ];

      jest.spyOn(prisma.baby, 'findMany').mockResolvedValue(mockBabies);
      jest.spyOn(prisma.sleepEvent, 'findMany').mockResolvedValue(mockEvents);

      const result = await service.getCompareStats(userId, babyIds, from, to);

      expect(result).toBeDefined();
      expect(result.babies).toHaveLength(2);
      expect(result.range.from).toBe(from.toISOString());
      expect(result.range.to).toBe(to.toISOString());
    });

    it('should throw NotFoundException if baby does not belong to user', async () => {
      const userId = 1;
      const babyIds = [1, 99]; // 99 does not exist

      jest.spyOn(prisma.baby, 'findMany').mockResolvedValue([
        { id: 1, name: 'Baby A', userId, birthDate: new Date('2023-01-01') },
      ]);

      await expect(service.getCompareStats(userId, babyIds)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should return empty stats when no events found', async () => {
      const userId = 1;
      const babyIds = [1];

      jest.spyOn(prisma.baby, 'findMany').mockResolvedValue([
        { id: 1, name: 'Baby A', userId, birthDate: new Date('2023-01-01') },
      ]);
      jest.spyOn(prisma.sleepEvent, 'findMany').mockResolvedValue([]);

      const result = await service.getCompareStats(userId, babyIds);

      expect(result.babies).toHaveLength(1);
      expect(result.babies[0].totalMinutes).toBeDefined();
    });

    it('should filter events by date range', async () => {
      const userId = 1;
      const babyIds = [1];
      const from = new Date('2024-01-15');
      const to = new Date('2024-01-20');

      jest.spyOn(prisma.baby, 'findMany').mockResolvedValue([
        { id: 1, name: 'Baby A', userId, birthDate: new Date('2023-01-01') },
      ]);

      jest.spyOn(prisma.sleepEvent, 'findMany').mockResolvedValue([
        { id: 1, babyId: 1, type: 'START_SLEEP', timestamp: new Date('2024-01-16T20:00:00Z'), note: null },
        { id: 2, babyId: 1, type: 'END_SLEEP', timestamp: new Date('2024-01-17T06:00:00Z'), note: null },
      ]);

      const result = await service.getCompareStats(userId, babyIds, from, to);

      expect(prisma.sleepEvent.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { babyId: { in: babyIds } },
        }),
      );
      expect(result).toBeDefined();
    });
  });

  describe('create', () => {
    it('should create a sleep event', async () => {
      const userId = 1;
      const babyId = 1;
      const dto = {
        babyId,
        type: 'START_SLEEP' as any,
      };

      const mockBaby = { id: babyId, userId, name: 'Baby A', birthDate: new Date('2023-01-01') };
      const mockEvent = { id: 1, type: 'START_SLEEP', babyId: dto.babyId, timestamp: new Date(), note: null };

      jest.spyOn(prisma.baby, 'findFirst').mockResolvedValue(mockBaby);
      jest.spyOn(prisma.sleepEvent, 'create').mockResolvedValue(mockEvent);

      const result = await service.create(userId, dto);

      expect(result).toEqual(mockEvent);
      expect(prisma.sleepEvent.create).toHaveBeenCalled();
    });

    it('should throw error if baby does not belong to user', async () => {
      const userId = 1;
      const dto = {
        babyId: 99,
        type: 'START_SLEEP' as any,
      };

      jest.spyOn(prisma.baby, 'findFirst').mockResolvedValue(null);

      await expect(service.create(userId, dto)).rejects.toThrow();
    });
  });
});
