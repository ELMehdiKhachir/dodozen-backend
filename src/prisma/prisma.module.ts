import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

@Global() // 👈 rend PrismaService dispo partout (option PRO)
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
