import { Module } from '@nestjs/common';
import { UnipileService } from './unipile.service';
import { UnipileController } from './unipile.controller';

@Module({
  controllers: [UnipileController],
  providers: [UnipileService],
  exports: [UnipileService],
})
export class UnipileModule {}
