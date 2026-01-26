import {
  Controller,
  Post,
  Body,
  Get,
  UseGuards,
  Request,
  Patch,
  Param,
  Delete,
  Query,
} from '@nestjs/common';
import { SleepEventsService } from './sleep-events.service';
import { CreateSleepEventDto } from './dto/create-sleep-event.dto';
import { UpdateSleepEventDto } from './dto/update-sleep-event.dto';
import { UpdateSessionDto } from './dto/update-session.dto';
import { SleepCompareDto } from './dto/sleep-compare.dto';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';


@Controller('sleep-events')
@UseGuards(JwtAuthGuard)
export class SleepEventsController {
  constructor(private service: SleepEventsService) { }

  @Post()
  create(@Request() req, @Body() dto: CreateSleepEventDto) {
    return this.service.create(req.user.userId, dto);
  }

  @Get()
  findAll(@Request() req) {
    return this.service.findAllByUser(req.user.userId);
  }

  @Get('stats')
  getStats(
    @Request() req,
    @Query('babyId') babyId: string,
  ) {
    return this.service.getStats(
      req.user.userId,
      Number(babyId),
    );
  }

  // @Patch('session')
  // updateSession(
  //   @Request() req,
  //   @Body() dto: UpdateSessionDto
  // ) {
  //   return this.service.updateSessionX(req.user.userId, dto);
  // }

  @Delete('session')
  deleteSession(
    @Request() req,
    @Body()
    body: { startEventId: number; endEventId: number }
  ) {
    return this.service.deleteSession(
      req.user.userId,
      body.startEventId,
      body.endEventId
    );
  }

  @Patch(':id')
  update(
    @Request() req,
    @Param('id') id: string,
    @Body() dto: UpdateSleepEventDto
  ) {
    return this.service.update(req.user.userId, Number(id), dto);
  }

  @Get('stats/compare')
  getCompareStats(
    @Request() req,
    @Query('babyIds') babyIds: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ): Promise<SleepCompareDto> {
    const babyIdsArray = babyIds.split(',').map(id => Number(id.trim()));
    return this.service.getCompareStats(
      req.user.userId,
      babyIdsArray,
      from ? new Date(from) : undefined,
      to ? new Date(to) : undefined,
    );
  }

}

