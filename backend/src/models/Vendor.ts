import mongoose, { Schema, Document } from 'mongoose';

export interface IVendor extends Document {
  name: string;
  categories: string[];
  rating: number;
  deliveryDays: number;
  contactEmail?: string;
  contactPhone?: string;
  address?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const vendorSchema = new Schema<IVendor>(
  {
    name: { type: String, required: true, trim: true, unique: true },
    categories: [{ type: String, trim: true }],
    rating: { type: Number, default: 3, min: 1, max: 5 },
    deliveryDays: { type: Number, default: 7, min: 1 },
    contactEmail: { type: String, trim: true, lowercase: true },
    contactPhone: { type: String, trim: true },
    address: { type: String },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

vendorSchema.set('toJSON', {
  transform: (_doc, ret: any) => { delete ret.__v; return ret; },
});

export const Vendor =
  (mongoose.models.Vendor as mongoose.Model<IVendor>) ||
  mongoose.model<IVendor>('Vendor', vendorSchema);
