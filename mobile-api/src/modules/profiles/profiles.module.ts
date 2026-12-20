import { Module } from '@nestjs/common';
import { ProfilesController } from './controllers/profiles.controller';
import { ProfilesService } from './services/profiles.service';
import { ProfilesRepository } from './repositories/profiles.repository';
import { PublicProfilesController } from './controllers/public-profiles.controller';
import { ObjectStorageService } from '../ai/services/object-storage.service';

@Module({
  controllers: [ProfilesController, PublicProfilesController],
  providers: [ProfilesService, ProfilesRepository, ObjectStorageService],
})
export class ProfilesModule {}
