import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { Logger, OnModuleDestroy } from '@nestjs/common';
import IORedis from 'ioredis';
import { createRequire } from 'node:module';
import { isUUID } from 'class-validator';
import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  ConnectedSocket,
  MessageBody,
  OnGatewayInit,
} from '@nestjs/websockets';
import { DefaultEventsMap, Server, Socket } from 'socket.io';
import type { AuthUser } from '../../../common/common';
import { ChatService } from '../services/chat.service';
import { AuthRepository } from '../../auth/repositories/auth.repository';

type AuthSocket = Socket<
  DefaultEventsMap,
  DefaultEventsMap,
  DefaultEventsMap,
  { user?: AuthUser & { exp?: number } }
>;

const loadPackage = createRequire(__filename);
const SESSION_RECHECK_INTERVAL_MS = 15_000;

@WebSocketGateway({
  namespace: '/chat',
  cors: {
    origin: process.env.CORS_ORIGIN?.split(',') ?? ['http://localhost:3001'],
  },
  transports: ['websocket'],
})
export class ChatGateway implements OnGatewayInit, OnModuleDestroy {
  @WebSocketServer() server!: Server;
  private readonly logger = new Logger(ChatGateway.name);
  private publisher?: IORedis;
  private subscriber?: IORedis;
  private sessionMonitor?: ReturnType<typeof setInterval>;
  private readonly authenticatedSockets = new Set<AuthSocket>();
  constructor(
    private config: ConfigService,
    private jwt: JwtService,
    private readonly chat: ChatService,
    private readonly auth: AuthRepository,
  ) {}
  async afterInit(server: Server) {
    const host = server as unknown as {
      engine?: { opts?: { cors?: unknown } };
      adapter?: Server['adapter'];
      server?: {
        engine?: { opts?: { cors?: unknown } };
        adapter?: Server['adapter'];
      };
    };
    const ioServer = (host.engine ? server : host.server) as Server | undefined;
    if (!ioServer?.engine?.opts) return;
    ioServer.engine.opts.cors = {
      origin: this.config
        .get<string>('CORS_ORIGIN', 'http://localhost:3001')
        .split(',')
        .map((origin) => origin.trim()),
      credentials: true,
    };
    const redisUrl = this.config.get<string>('REDIS_URL');
    if (!redisUrl) {
      this.startSessionMonitor();
      return;
    }
    const redisOptions = {
      lazyConnect: true,
      connectTimeout: 3_000,
      maxRetriesPerRequest: null,
      enableOfflineQueue: false,
      retryStrategy: () => null,
    };
    this.publisher = new IORedis(redisUrl, redisOptions);
    this.subscriber = new IORedis(redisUrl, redisOptions);
    this.publisher.on('error', (error) =>
      this.logger.error(`Chat Redis publisher error: ${error.message}`),
    );
    this.subscriber.on('error', (error) =>
      this.logger.error(`Chat Redis subscriber error: ${error.message}`),
    );
    try {
      await Promise.all([this.publisher.connect(), this.subscriber.connect()]);
      const redisAdapter = loadPackage('@socket.io/redis-adapter') as {
        createAdapter: (publisher: unknown, subscriber: unknown) => unknown;
      };
      ioServer.adapter(
        redisAdapter.createAdapter(
          this.publisher,
          this.subscriber,
        ) as Parameters<Server['adapter']>[0],
      );
    } catch (error) {
      await Promise.all([
        this.publisher.quit().catch(() => undefined),
        this.subscriber.quit().catch(() => undefined),
      ]);
      this.publisher = undefined;
      this.subscriber = undefined;
      throw new Error(
        'The Redis adapter is required to start the chat gateway.',
        { cause: error },
      );
    }
    this.startSessionMonitor();
  }

  async onModuleDestroy() {
    if (this.sessionMonitor) clearInterval(this.sessionMonitor);
    this.authenticatedSockets.clear();
    await Promise.all([
      this.publisher?.quit().catch(() => undefined),
      this.subscriber?.quit().catch(() => undefined),
    ]);
  }
  async handleConnection(client: AuthSocket) {
    try {
      const auth = client.handshake.auth as { token?: unknown } | undefined;
      const authorization: unknown = client.handshake.headers.authorization;
      const candidate =
        auth?.token ??
        authorization ??
        cookieValue(client.handshake.headers.cookie, 'timvieclam_access');
      const token =
        typeof candidate === 'string'
          ? candidate.replace(/^Bearer\s+/i, '')
          : undefined;
      if (!token) throw new Error('missing token');
      const origin = client.handshake.headers.origin;
      const allowedOrigins = this.config
        .get<string>('CORS_ORIGIN', 'http://localhost:3001')
        .split(',')
        .map((value) => value.trim());
      if (origin && !allowedOrigins.includes(origin))
        throw new Error('origin not allowed');
      const user = await this.jwt.verifyAsync<AuthUser & { exp?: number }>(
        token,
        {
          secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
        },
      );
      if (
        !user.sid ||
        typeof user.exp !== 'number' ||
        user.exp * 1000 <= Date.now() ||
        !(await this.auth.findActiveSession(user.sid, user.sub))
      ) {
        throw new Error('session is not active');
      }
      client.data.user = user;
      this.authenticatedSockets.add(client);
      client.once('disconnect', () => this.removeSocket(client));
    } catch {
      client.disconnect(true);
    }
  }
  @SubscribeMessage('conversation:join') async join(
    @ConnectedSocket() client: AuthSocket,
    @MessageBody() payload: { conversationId?: string },
  ) {
    const id = payload?.conversationId;
    if (!id || !client.data.user?.sub)
      return { event: 'error', data: 'Invalid conversation' };
    if (!(await this.isActiveSocket(client)))
      return { event: 'error', data: 'Authentication required' };
    try {
      const conversation = await this.chat.getConversation(
        client.data.user.sub,
        id,
      );
      await client.join(conversation.id);
      return { event: 'conversation:joined', data: { conversationId: id } };
    } catch {
      return { event: 'error', data: 'Forbidden' };
    }
  }
  @SubscribeMessage('message:send') async send(
    @ConnectedSocket() client: AuthSocket,
    @MessageBody()
    payload: {
      conversationId?: string;
      body?: string;
      idempotencyKey?: string;
    },
  ) {
    const userId = client.data.user?.sub;
    if (
      !userId ||
      !payload?.conversationId ||
      typeof payload.body !== 'string' ||
      !payload.body.trim() ||
      payload.body.length > 4000 ||
      (payload.idempotencyKey !== undefined && !isUUID(payload.idempotencyKey))
    )
      return { event: 'error', data: 'Invalid message' };
    if (!(await this.isActiveSocket(client)))
      return { event: 'error', data: 'Authentication required' };
    try {
      const { conversation, message } = await this.chat.send(
        userId,
        payload.conversationId,
        payload.body,
        payload.idempotencyKey,
      );
      this.server.to(conversation.id).emit('message:new', message);
      return { event: 'message:sent', data: { id: message.id } };
    } catch {
      return { event: 'error', data: 'Forbidden' };
    }
  }

  private startSessionMonitor() {
    if (this.sessionMonitor) return;
    this.sessionMonitor = setInterval(
      () => void this.revalidateConnectedSessions(),
      SESSION_RECHECK_INTERVAL_MS,
    );
    this.sessionMonitor.unref?.();
  }

  private async revalidateConnectedSessions() {
    const sockets = [...this.authenticatedSockets];
    if (!sockets.length) return;
    const now = Date.now();
    const sessionIds = sockets
      .map((socket) => socket.data.user?.sid)
      .filter((sessionId): sessionId is string => Boolean(sessionId));

    try {
      const activeSessionIds = new Set(
        await this.auth.findActiveSessionIds(sessionIds),
      );
      for (const socket of sockets) {
        const user = socket.data.user;
        if (
          !user?.sid ||
          typeof user.exp !== 'number' ||
          user.exp * 1000 <= now ||
          !activeSessionIds.has(user.sid)
        ) {
          socket.disconnect(true);
        }
      }
    } catch {
      this.logger.error(
        'Chat session validation failed; disconnecting authenticated sockets.',
      );
      for (const socket of sockets) socket.disconnect(true);
    }
  }

  private async isActiveSocket(client: AuthSocket) {
    const user = client.data.user;
    if (
      !user?.sid ||
      typeof user.exp !== 'number' ||
      user.exp * 1000 <= Date.now()
    ) {
      client.disconnect(true);
      return false;
    }
    try {
      const active = await this.auth.findActiveSession(user.sid, user.sub);
      if (!active) client.disconnect(true);
      return Boolean(active);
    } catch {
      client.disconnect(true);
      return false;
    }
  }

  private removeSocket(client: AuthSocket) {
    this.authenticatedSockets.delete(client);
  }
}

export type { AuthSocket };

function cookieValue(header: string | undefined, name: string) {
  if (!header) return null;
  for (const part of header.split(';')) {
    const [key, ...value] = part.trim().split('=');
    if (key === name) return decodeURIComponent(value.join('='));
  }
  return null;
}
