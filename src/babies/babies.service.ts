import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBabyDto } from './dto/create-baby.dto';

@Injectable()
export class BabiesService {
  constructor(private prisma: PrismaService) {}

  async create(userId: number, createBabyDto: CreateBabyDto) {
    return this.prisma.baby.create({
      data: {
        ...createBabyDto,
        userId,
      },
    });
  }

  async findAllByUser(userId: number) {
    return this.prisma.baby.findMany({ where: { userId } });
  }

  async findOne(userId: number, babyId: number) {
    const baby = await this.prisma.baby.findFirst({ where: { id: babyId, userId } });
    if (!baby) {
      throw new NotFoundException('Baby not found');
    }
    return baby;
  }

  // Additional methods could be added (update, delete)
}
