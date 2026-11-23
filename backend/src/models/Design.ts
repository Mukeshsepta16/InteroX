import mongoose, { Schema, Document } from 'mongoose';

export interface IDesign extends Document {
  userId: mongoose.Types.ObjectId;
  aiJobId: string;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  progress: number;
  roomType: string;
  designStyle: string;
  originalImageUrl?: string;
  referenceImageUrl?: string;
  customPrompt?: string;
  preferredColors: string[];
  requiredFurniture: string[];
  budgetInr?: number;
  dimensions?: { length_ft?: number; width_ft?: number; height_ft?: number };
  concepts: any[];
  error?: string;
  provider?: string;
  isFavourite: boolean;
  selectedConceptId?: string;
  implementationProjectId?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const designSchema = new Schema<IDesign>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    aiJobId: { type: String, required: true, unique: true, index: true },
    status: { type: String, enum: ['queued', 'processing', 'completed', 'failed'], default: 'queued' },
    progress: { type: Number, default: 5 },
    roomType: { type: String, required: true },
    designStyle: { type: String, required: true },
    originalImageUrl: String,
    referenceImageUrl: String,
    customPrompt: { type: String, default: '' },
    preferredColors: [String],
    requiredFurniture: [String],
    budgetInr: Number,
    dimensions: { length_ft: Number, width_ft: Number, height_ft: Number },
    concepts: [Schema.Types.Mixed],
    error: String,
    provider: String,
    isFavourite: { type: Boolean, default: false },
    selectedConceptId: String,
    implementationProjectId: { type: Schema.Types.ObjectId, ref: 'Project' },
  },
  { timestamps: true }
);

designSchema.set('toJSON', {
  transform: (_doc, ret: any) => {
    delete ret.__v;
    return ret;
  },
});

export const Design = (mongoose.models.Design as mongoose.Model<IDesign>) || mongoose.model<IDesign>('Design', designSchema);
