import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { SleepEvolutionService, EvolutionMetricsDto } from './sleep-evolution.service';

@Controller('sleep-events/stats')
@UseGuards(JwtAuthGuard)
export class SleepStatsController {
  constructor(private sleepEvolutionService: SleepEvolutionService) {}

  /**
   * GET /sleep-events/stats/evolution/:babyId?period=30
   * Returns evolution metrics for a baby over a given period
   * @param babyId The baby ID
   * @param period Period in days: 7, 14, or 30 (default: 30)
   * @returns EvolutionMetricsDto with all metrics
   */
  @Get('evolution/:babyId')
  async getEvolutionMetrics(
    @CurrentUser() user,
    @Param('babyId') babyId: string,
    @Query('period') period?: string,
  ): Promise<EvolutionMetricsDto> {
    const babyIdNum = parseInt(babyId, 10);
    if (isNaN(babyIdNum)) {
      throw new BadRequestException('Invalid babyId');
    }

    let periodNum: 7 | 14 | 30 = 30;
    if (period) {
      const p = parseInt(period, 10);
      if (p === 7 || p === 14 || p === 30) {
        periodNum = p;
      }
    }

    return this.sleepEvolutionService.getEvolutionMetrics(
      user.id,
      babyIdNum,
      periodNum,
    );
  }
}
