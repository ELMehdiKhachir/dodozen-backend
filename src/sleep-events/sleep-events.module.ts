import { Module } from '@nestjs/common';
import { SleepEventsService } from './sleep-events.service';
import { SleepEventsController } from './sleep-events.controller';

@Module({
  controllers: [SleepEventsController],
  providers: [SleepEventsService],
})
export class SleepEventsModule {}
