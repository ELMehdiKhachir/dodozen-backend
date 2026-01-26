import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { BabiesService } from './babies.service';
import { PrismaService } from '../prisma/prisma.service';

describe('BabiesService', () => {
  let service: BabiesService;
  let prisma: any;

  const mockPrismaService = {
    baby: {
      create: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BabiesService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<BabiesService>(BabiesService);
    prisma = module.get<PrismaService>(PrismaService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('should create a new baby', async () => {
      const userId = 1;
      const createBabyDto = {
        name: 'Baby Test',
        birthDate: '2024-01-15T00:00:00Z',
      };

      const expectedBaby = {
        id: 1,
        name: 'Baby Test',
        birthDate: new Date('2024-01-15T00:00:00Z'),
        userId,
      };

      jest.spyOn(prisma.baby, 'create').mockResolvedValue(expectedBaby);

      const result = await service.create(userId, createBabyDto);

      expect(result).toEqual(expectedBaby);
      expect(prisma.baby.create).toHaveBeenCalledWith({
        data: {
          ...createBabyDto,
          userId,
        },
      });
    });

    it('should include userId in created baby', async () => {
      const userId = 5;
      const createBabyDto = {
        name: 'Another Baby',
        birthDate: '2023-06-20T00:00:00Z',
      };

      const createdBaby = {
        id: 2,
        name: 'Another Baby',
        birthDate: new Date('2023-06-20T00:00:00Z'),
        userId,
      };

      jest.spyOn(prisma.baby, 'create').mockResolvedValue(createdBaby);

      await service.create(userId, createBabyDto);

      expect(prisma.baby.create).toHaveBeenCalledWith({
        data: {
          name: 'Another Baby',
          birthDate: '2023-06-20T00:00:00Z',
          userId: 5,
        },
      });
    });
  });

  describe('findAllByUser', () => {
    it('should return all babies for a user', async () => {
      const userId = 1;
      const mockBabies = [
        { id: 1, name: 'Baby A', birthDate: new Date('2023-01-01'), userId },
        { id: 2, name: 'Baby B', birthDate: new Date('2023-06-01'), userId },
      ];

      jest.spyOn(prisma.baby, 'findMany').mockResolvedValue(mockBabies);

      const result = await service.findAllByUser(userId);

      expect(result).toEqual(mockBabies);
      expect(prisma.baby.findMany).toHaveBeenCalledWith({
        where: { userId },
      });
    });

    it('should return empty array if user has no babies', async () => {
      const userId = 99;

      jest.spyOn(prisma.baby, 'findMany').mockResolvedValue([]);

      const result = await service.findAllByUser(userId);

      expect(result).toEqual([]);
    });
  });

  describe('findOne', () => {
    it('should return a baby by id and userId', async () => {
      const userId = 1;
      const babyId = 1;
      const mockBaby = {
        id: babyId,
        name: 'Baby A',
        birthDate: new Date('2023-01-01'),
        userId,
      };

      jest.spyOn(prisma.baby, 'findFirst').mockResolvedValue(mockBaby);

      const result = await service.findOne(userId, babyId);

      expect(result).toEqual(mockBaby);
      expect(prisma.baby.findFirst).toHaveBeenCalledWith({
        where: { id: babyId, userId },
      });
    });

    it('should throw NotFoundException if baby not found', async () => {
      const userId = 1;
      const babyId = 99;

      jest.spyOn(prisma.baby, 'findFirst').mockResolvedValue(null);

      await expect(service.findOne(userId, babyId)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw NotFoundException if baby belongs to different user', async () => {
      const userId = 1;
      const babyId = 1;
      const otherUserId = 2;

      jest.spyOn(prisma.baby, 'findFirst').mockResolvedValue(null);

      await expect(service.findOne(userId, babyId)).rejects.toThrow(
        NotFoundException,
      );

      expect(prisma.baby.findFirst).toHaveBeenCalledWith({
        where: { id: babyId, userId },
      });
    });
  });
});
