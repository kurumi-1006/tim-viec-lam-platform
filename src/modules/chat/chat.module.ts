import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { ChatController } from './controllers/chat.controller';
import { ChatGateway } from './gateways/chat.gateway';
import { ChatService } from './services/chat.service';
import { ChatRepository } from './repositories/chat.repository';
import { AuthRepository } from '../auth/repositories/auth.repository';

@Module({
  imports: [ConfigModule, JwtModule.register({})],
  controllers: [ChatController],
  providers: [ChatGateway, ChatService, ChatRepository, AuthRepository],
})
export class ChatModule {}
