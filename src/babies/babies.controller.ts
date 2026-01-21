import { Controller, Post, Body, Get, Param, UseGuards, Request } from '@nestjs/common';
import { BabiesService } from './babies.service';
import { CreateBabyDto } from './dto/create-baby.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('babies')
@UseGuards(JwtAuthGuard)
export class BabiesController {
  constructor(private babiesService: BabiesService) {}

  @Post()
  async create(@Request() req, @Body() createBabyDto: CreateBabyDto) {
    return this.babiesService.create(req.user.userId, createBabyDto);
  }

  @Get()
  async findAll(@Request() req) {
    return this.babiesService.findAllByUser(req.user.userId);
  }

  @Get(':id')
  async findOne(@Request() req, @Param('id') id: string) {
    return this.babiesService.findOne(req.user.userId, +id);
  }
}
