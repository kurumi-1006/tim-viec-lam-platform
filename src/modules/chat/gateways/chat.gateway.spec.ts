import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AuthRepository } from '../../auth/repositories/auth.repository';
import { ChatService } from '../services/chat.service';
import { AuthSocket, ChatGateway } from './chat.gateway';

describe('ChatGateway session lifetime', () => {
  const sessionId = 'session-id';
  const userId = 'user-id';
  const config = {
    get: (key: string, fallback?: string) =>
      key === 'REDIS_URL' ? '' : (fallback ?? 'http://localhost:3001'),
    getOrThrow: () => 'test-secret',
  } as unknown as ConfigService;
  const jwtMock = {
    verifyAsync: jest.fn().mockImplementation(() =>
      Promise.resolve({
        sub: userId,
        sid: sessionId,
        exp: Math.floor(Date.now() / 1000) + 120,
      }),
    ),
  };
  const jwt = jwtMock as unknown as JwtService;
  const authMock = {
    findActiveSession: jest.fn().mockResolvedValue(true),
    findActiveSessionIds: jest.fn().mockResolvedValue([sessionId]),
  };
  const auth = authMock as unknown as AuthRepository;
  const chatMock = {
    getConversation: jest.fn().mockResolvedValue({ id: 'conversation-id' }),
    send: jest.fn().mockResolvedValue({
      conversation: { id: 'conversation-id' },
      message: { id: 'message-id' },
    }),
  };
  const chat = chatMock as unknown as ChatService;

  let gateway: ChatGateway;
  let socket: AuthSocket;
  let disconnectSocket: jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    authMock.findActiveSession.mockResolvedValue(true);
    authMock.findActiveSessionIds.mockResolvedValue([sessionId]);
    disconnectSocket = jest.fn();
    const client = {
      handshake: { auth: { token: 'access-token' }, headers: {} },
      data: {},
      disconnect: disconnectSocket,
      join: jest.fn(),
      once: jest.fn(),
    };
    socket = client as unknown as AuthSocket;
    gateway = new ChatGateway(config, jwt, chat, auth);
  });

  afterEach(async () => {
    await gateway.onModuleDestroy();
    jest.useRealTimers();
  });

  it('rejects message actions as soon as the connected session is revoked', async () => {
    await gateway.handleConnection(socket);
    authMock.findActiveSession.mockResolvedValue(false);

    await gateway.send(socket, {
      conversationId: 'conversation-id',
      body: 'Still connected?',
    });

    expect(disconnectSocket).toHaveBeenCalledWith(true);
    expect(chatMock.send).not.toHaveBeenCalled();
  });

  it('passes the retry key through the authenticated realtime send path', async () => {
    await gateway.handleConnection(socket);
    gateway.server = {
      to: jest.fn().mockReturnValue({ emit: jest.fn() }),
    } as never;
    const idempotencyKey = '00000000-0000-4000-8000-000000000003';

    await gateway.send(socket, {
      conversationId: 'conversation-id',
      body: 'Retry-safe message',
      idempotencyKey,
    });

    expect(chatMock.send).toHaveBeenCalledWith(
      userId,
      'conversation-id',
      'Retry-safe message',
      idempotencyKey,
    );
  });

  it('disconnects an idle socket from its conversation room after session revocation', async () => {
    jest.useFakeTimers();
    const server = { engine: { opts: {} } };
    await gateway.afterInit(server as never);
    await gateway.handleConnection(socket);
    await gateway.join(socket, { conversationId: 'conversation-id' });
    authMock.findActiveSessionIds.mockResolvedValue([]);

    await jest.advanceTimersByTimeAsync(15_000);

    expect(disconnectSocket).toHaveBeenCalledWith(true);
  });

  it('disconnects the socket when its access token expires', async () => {
    jest.useFakeTimers();
    await gateway.afterInit({ engine: { opts: {} } } as never);
    await gateway.handleConnection(socket);

    await jest.advanceTimersByTimeAsync(135_000);

    expect(disconnectSocket).toHaveBeenCalledWith(true);
  });
});
