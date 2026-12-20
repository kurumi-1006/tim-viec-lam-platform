import { AccountClosureStatus } from '@prisma/client';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { AiService } from '../../ai/services/ai.service';
import { AuthRepository } from '../repositories/auth.repository';
import { AccountClosureProcessor } from './account-closure.processor';

describe('AccountClosureProcessor', () => {
  const request = {
    id: 'closure-request-1',
    userId: 'user-1',
    status: AccountClosureStatus.PENDING,
  };

  function createProcessor(options?: {
    deletePersonalData?: jest.Mock;
    finalizeAccountClosure?: jest.Mock;
    updateMany?: jest.Mock;
    workersEnabled?: boolean;
  }) {
    const updateMany =
      options?.updateMany ?? jest.fn().mockResolvedValue({ count: 1 });
    const findMany = jest.fn().mockResolvedValue([request]);
    const findUnique = jest.fn().mockResolvedValue({ attempts: 1 });
    const deletePersonalData =
      options?.deletePersonalData ?? jest.fn().mockResolvedValue(undefined);
    const finalizeAccountClosure =
      options?.finalizeAccountClosure ?? jest.fn().mockResolvedValue(true);
    const db = {
      accountClosureRequest: {
        findMany,
        findUnique,
        updateMany,
      },
    } as unknown as PrismaService;
    const ai = { deletePersonalData } as unknown as AiService;
    const auth = { finalizeAccountClosure } as unknown as AuthRepository;
    const config = {
      get: jest
        .fn()
        .mockReturnValue(options?.workersEnabled === false ? 'false' : 'true'),
    } as never;
    return {
      processor: new AccountClosureProcessor(config, db, ai, auth),
      findMany,
      findUnique,
      updateMany,
      deletePersonalData,
      finalizeAccountClosure,
    };
  }

  it('does not start its polling worker when disabled for the mobile API', () => {
    const { processor, findMany } = createProcessor({ workersEnabled: false });

    processor.onModuleInit();

    expect(findMany).not.toHaveBeenCalled();
  });

  it('deletes private objects and completes the durable closure task', async () => {
    const {
      processor,
      updateMany,
      deletePersonalData,
      finalizeAccountClosure,
    } = createProcessor();

    await processor.processDueRequests();

    expect(deletePersonalData).toHaveBeenCalledWith(request.userId);
    expect(finalizeAccountClosure).toHaveBeenCalledWith(request.userId);
    expect(updateMany).toHaveBeenCalledTimes(2);
  });

  it('leaves personal data and schedules a retry when object deletion fails', async () => {
    const updateManyMock = jest.fn().mockResolvedValue({ count: 1 });
    const {
      processor,
      findUnique,
      updateMany,
      deletePersonalData,
      finalizeAccountClosure,
    } = createProcessor({
      deletePersonalData: jest.fn(() =>
        Promise.reject(new Error('storage down')),
      ),
      updateMany: updateManyMock,
    });

    await processor.processDueRequests();

    expect(finalizeAccountClosure).not.toHaveBeenCalled();
    expect(findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: request.id } }),
    );
    expect(updateMany).toHaveBeenCalledTimes(2);
    expect(deletePersonalData).toHaveBeenCalledTimes(1);
  });

  it('retries finalization after a database error without losing the request', async () => {
    const updateManyMock = jest
      .fn()
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 1 });
    const finalize = jest
      .fn()
      .mockImplementationOnce(() =>
        Promise.reject(new Error('database unavailable')),
      )
      .mockResolvedValueOnce(true);
    const {
      processor,
      findMany,
      updateMany: updateManyCalls,
      deletePersonalData,
    } = createProcessor({
      updateMany: updateManyMock,
      finalizeAccountClosure: finalize,
    });

    await processor.processDueRequests();
    await processor.processDueRequests();

    expect(findMany).toHaveBeenCalledTimes(2);
    expect(deletePersonalData).toHaveBeenCalledTimes(2);
    expect(finalize).toHaveBeenCalledTimes(2);
    expect(updateManyCalls).toHaveBeenCalledTimes(4);
  });
});
