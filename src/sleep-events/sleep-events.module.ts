import { Module } from '@nestjs/common';
import { SleepEventsService } from './sleep-events.service';
import { SleepEventsController } from './sleep-events.controller';
import { SleepEvolutionService } from './sleep-evolution.service';
import { SleepStatsController } from './sleep-stats.controller';

@Module({
  controllers: [SleepEventsController, SleepStatsController],
  providers: [SleepEventsService, SleepEvolutionService],
})
export class SleepEventsModule {}
