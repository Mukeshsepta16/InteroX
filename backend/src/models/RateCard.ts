import mongoose, { Schema, Document } from 'mongoose';

export const RATE_CARD_UNITS = ['sqft', 'rft', 'nos', 'lumpsum'] as const;
export const RATE_CARD_CATEGORIES = [
  'painting', 'flooring', 'furniture', 'lighting', 'curtains',
  'false_ceiling', 'carpentry', 'electrical', 'plumbing', 'labour', 'miscellaneous',
] as const;

export interface IRateCard extends Document {
  category: string;
  name: string;
  unit: string;
  economy: number;
  standard: number;
  premium: number;
  brand?: string;
  notes?: string;
  isActive: boolean;
  updatedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const rateCardSchema = new Schema<IRateCard>(
  {
    category: { type: String, required: true, trim: true, index: true },
    name: { type: String, required: true, trim: true },
    unit: { type: String, enum: RATE_CARD_UNITS as unknown as string[], required: true },
    economy: { type: Number, required: true, min: 0 },
    standard: { type: Number, required: true, min: 0 },
    premium: { type: Number, required: true, min: 0 },
    brand: { type: String, trim: true },
    notes: { type: String },
    isActive: { type: Boolean, default: true, index: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

rateCardSchema.index({ category: 1, name: 1 }, { unique: true });

rateCardSchema.set('toJSON', {
  transform: (_doc, ret: any) => { delete ret.__v; return ret; },
});

export const RateCard =
  (mongoose.models.RateCard as mongoose.Model<IRateCard>) ||
  mongoose.model<IRateCard>('RateCard', rateCardSchema);
