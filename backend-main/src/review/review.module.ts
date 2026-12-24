import { Module } from '@nestjs/common';
import { ReviewService } from './review.service';
import { AdminReviewController, ReviewController } from './review.controller';

@Module({
  controllers: [ReviewController, AdminReviewController],
  providers: [ReviewService],
})
export class ReviewModule {}
