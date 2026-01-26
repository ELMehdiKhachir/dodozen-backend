import { Module } from '@nestjs/common';
import { SleepStatsService } from './sleep-stats.service';
import { SleepStatsController } from './sleep-stats.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [SleepStatsController],
  providers: [SleepStatsService],
  exports: [SleepStatsService],
})
export class SleepStatsModule {}