import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ContractStatus } from '@prisma/client';
import { ReviewsRepository } from '../repositories/reviews.repository';
import type { ReviewDto } from '../dto/reviews.dto';
import { NotificationService } from '../../notifications/services/notifications.service';

@Injectable()
export class ReviewsService {
  constructor(
    private readonly reviews: ReviewsRepository,
    private readonly notifications: NotificationService,
  ) {}

  async list(contractId: string, userId: string) {
    const contract = await this.reviews.findContractParticipants(contractId);
    if (!contract) throw new NotFoundException();
    if (![contract.client.userId, contract.freelancer.userId].includes(userId))
      throw new ForbiddenException(
        'Only contract participants can view reviews.',
      );
    const result = await this.reviews.listVisible(contractId, userId);
    return {
      ...result,
      canReview:
        contract.status === ContractStatus.COMPLETED && result.canReview,
    };
  }

  async create(userId: string, contractId: string, dto: ReviewDto) {
    const contract = await this.reviews.findContractParticipants(contractId);
    if (!contract) throw new NotFoundException();
    const subjectUserId =
      contract.client.userId === userId
        ? contract.freelancer.userId
        : contract.freelancer.userId === userId
          ? contract.client.userId
          : undefined;
    if (!subjectUserId)
      throw new ForbiddenException(
        'Only contract participants can review each other.',
      );
    if (contract.status !== ContractStatus.COMPLETED)
      throw new BadRequestException(
        'Only completed contracts can be reviewed.',
      );
    let review: Awaited<ReturnType<ReviewsRepository['create']>>;
    try {
      review = await this.reviews.create({
        contractId,
        reviewerUserId: userId,
        subjectUserId,
        rating: dto.rating,
        comment: dto.comment ?? '',
      });
    } catch (error) {
      const databaseError = error as { code?: unknown };
      if (
        error &&
        typeof error === 'object' &&
        databaseError.code === 'P2002'
      ) {
        throw new ConflictException('You have already reviewed this contract.');
      }
      throw error;
    }
    await this.notifications.notify(
      subjectUserId,
      'NEW_REVIEW',
      'New review received',
      'Your contract partner left a review after the contract was completed.',
      { contractId, reviewId: review.id },
    );
    return review;
  }
}
