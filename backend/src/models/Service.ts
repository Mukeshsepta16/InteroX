import mongoose, { Schema } from 'mongoose';

const serviceSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, unique: true },
    category: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    startingPriceInr: { type: Number, default: 0, min: 0 },
    imageUrl: String,
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

serviceSchema.set('toJSON', {
  transform: (_doc, ret: any) => {
    ret.startingPrice = ret.startingPriceInr;
    delete ret.__v;
    return ret;
  },
});

export const Service: mongoose.Model<any> = (mongoose.models.Service as mongoose.Model<any>) || mongoose.model('Service', serviceSchema);
