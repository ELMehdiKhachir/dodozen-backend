import { Controller, Get, UseGuards, Request, Query } from '@nestjs/common';
import { SleepStatsService } from './sleep-stats.service';
import { SleepStatsAdvancedDto } from '../sleep-events/dto/sleep-stats-advanced.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('sleep-stats')
@UseGuards(JwtAuthGuard)
export class SleepStatsController {
  constructor(private readonly sleepStatsService: SleepStatsService) {}

  @Get('advanced')
  getAdvancedStats(
    @Request() req,
    @Query('babyId') babyId: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ): Promise<SleepStatsAdvancedDto> {
    return this.sleepStatsService.getAdvancedStats(
      req.user.userId,
      Number(babyId),
      from,
      to,
    );
  }
}