import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { PrismaModule } from './prisma/prisma.module';
import { BabiesModule } from './babies/babies.module';
import { SleepEventsModule } from './sleep-events/sleep-events.module';
import { SleepStatsModule } from './sleep-stats/sleep-stats.module';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    BabiesModule,
    SleepEventsModule,
    SleepStatsModule,
  ],
})
export class AppModule {}
