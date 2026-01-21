import { Module } from '@nestjs/common';
import { SleepEventsController } from './sleep-events.controller';
import { SleepEventsService } from './sleep-events.service';

@Module({
  controllers: [SleepEventsController],
  providers: [SleepEventsService],
})
export class SleepEventsModule {}
