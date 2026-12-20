import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service';

@Injectable()
export class ReviewsRepository {
  constructor(private readonly db: PrismaService) {}

  findContractParticipants(contractId: string) {
    return this.db.contract.findUnique({
      where: { id: contractId },
      include: { client: true, freelancer: true },
    });
  }

  create(data: {
    contractId: string;
    reviewerUserId: string;
    subjectUserId: string;
    rating: number;
    comment: string;
  }) {
    return this.db.review.create({ data });
  }

  async listVisible(contractId: string, viewerUserId: string) {
    const items = await this.db.review.findMany({
      where: { contractId },
      orderBy: { createdAt: 'asc' },
    });
    const ownReview = items.find(
      (item) => item.reviewerUserId === viewerUserId,
    );
    const firstReviewAt = items[0]?.createdAt.getTime();
    const publicReviews =
      items.length >= 2 ||
      (firstReviewAt !== undefined &&
        Date.now() - firstReviewAt >= 14 * 24 * 60 * 60 * 1000);
    return {
      items: publicReviews
        ? items
        : items.filter((item) => item.reviewerUserId === viewerUserId),
      canReview: !ownReview,
    };
  }
}
