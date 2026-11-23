import mongoose, { Schema, Document } from 'mongoose';

export interface IReview extends Document {
  customerId: mongoose.Types.ObjectId;
  projectId?: mongoose.Types.ObjectId;
  targetUserId?: mongoose.Types.ObjectId;
  rating: number;
  title?: string;
  comment?: string;
  photos: string[];
  isPublished: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const reviewSchema = new Schema<IReview>(
  {
    customerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project' },
    targetUserId: { type: Schema.Types.ObjectId, ref: 'User' },
    rating: { type: Number, required: true, min: 1, max: 5 },
    title: String,
    comment: String,
    photos: [String],
    isPublished: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const Review = (mongoose.models.Review as mongoose.Model<IReview>) || mongoose.model<IReview>('Review', reviewSchema);
