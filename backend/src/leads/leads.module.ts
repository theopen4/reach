import { Module } from '@nestjs/common';
import { MulterModule } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { LeadsController } from './leads.controller';
import { LeadsService } from './leads.service';
import { UnipileModule } from '../unipile/unipile.module';

@Module({
  imports: [
    UnipileModule,
    MulterModule.register({ storage: memoryStorage() }),
  ],
  controllers: [LeadsController],
  providers: [LeadsService],
})
export class LeadsModule {}
