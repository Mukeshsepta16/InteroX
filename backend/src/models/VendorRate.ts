import mongoose, { Schema, Document } from 'mongoose';

export interface IVendorRate extends Document {
  vendorId: mongoose.Types.ObjectId;
  rateCardId: mongoose.Types.ObjectId;
  pricePerUnit: number;
  validUntil?: Date;
  uploadedBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const vendorRateSchema = new Schema<IVendorRate>(
  {
    vendorId: { type: Schema.Types.ObjectId, ref: 'Vendor', required: true, index: true },
    rateCardId: { type: Schema.Types.ObjectId, ref: 'RateCard', required: true, index: true },
    pricePerUnit: { type: Number, required: true, min: 0 },
    validUntil: { type: Date },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

// One price per vendor+rateCard combination; upsert on upload
vendorRateSchema.index({ vendorId: 1, rateCardId: 1 }, { unique: true });

vendorRateSchema.set('toJSON', {
  transform: (_doc, ret: any) => { delete ret.__v; return ret; },
});

export const VendorRate =
  (mongoose.models.VendorRate as mongoose.Model<IVendorRate>) ||
  mongoose.model<IVendorRate>('VendorRate', vendorRateSchema);
