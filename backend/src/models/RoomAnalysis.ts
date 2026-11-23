import mongoose, { Schema, Document } from 'mongoose';

export interface IRoomAnalysis extends Document {
  userId: mongoose.Types.ObjectId;
  roomType: string;
  originalImageUrl: string;
  annotatedImageUrl: string;
  segmentationMaskUrl: string;
  outline2dUrl: string;
  dimensions?: { length_ft?: number; width_ft?: number; height_ft?: number };
  detectedObjects: any[];
  structure: any;
  layoutSummary: string;
  dominantColors: string[];
  imageQualityScore?: number;
  imageQualityLabel?: string;
  engine?: string;
  warnings: string[];
  disclaimer?: string;
  createdAt: Date;
  updatedAt: Date;
}

const roomAnalysisSchema = new Schema<IRoomAnalysis>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    roomType: { type: String, required: true },
    originalImageUrl: { type: String, required: true },
    annotatedImageUrl: { type: String, required: true },
    segmentationMaskUrl: { type: String, required: true },
    outline2dUrl: { type: String, required: true },
    dimensions: { length_ft: Number, width_ft: Number, height_ft: Number },
    detectedObjects: [Schema.Types.Mixed],
    structure: Schema.Types.Mixed,
    layoutSummary: { type: String, default: '' },
    dominantColors: [String],
    imageQualityScore: Number,
    imageQualityLabel: String,
    engine: String,
    warnings: [String],
    disclaimer: String,
  },
  { timestamps: true }
);

roomAnalysisSchema.set('toJSON', {
  transform: (_doc, ret: any) => {
    delete ret.__v;
    return ret;
  },
});

export const RoomAnalysis =
  (mongoose.models.RoomAnalysis as mongoose.Model<IRoomAnalysis>) || mongoose.model<IRoomAnalysis>('RoomAnalysis', roomAnalysisSchema);
