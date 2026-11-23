import mongoose, { Schema } from 'mongoose';

const productSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    sku: { type: String, required: true, unique: true },
    category: { type: String, required: true },
    description: { type: String, default: '' },
    priceInr: { type: Number, required: true, min: 0 },
    dimensions: { type: String },
    imageUrl: { type: String },
    inStock: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const materialSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    category: { type: String, required: true },
    unit: { type: String, default: 'sq.ft' },
    unitRateInr: { type: Number, required: true, min: 0 },
    brand: { type: String },
    finish: { type: String },
    swatchHex: { type: String, default: '#B89B72' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const couponSchema = new Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    description: { type: String, required: true },
    discountType: { type: String, enum: ['percentage', 'fixed'], default: 'percentage' },
    discountValue: { type: Number, required: true, min: 1 },
    minOrderInr: { type: Number, default: 0 },
    maxDiscountInr: { type: Number },
    validUntil: { type: Date, required: true },
    usageLimit: { type: Number, default: 100 },
    usedCount: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const expenseSchema = new Schema(
  {
    title: { type: String, required: true },
    category: { type: String, required: true, trim: true },
    amountInr: { type: Number, required: true, min: 0 },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project' },
    vendor: { type: String },
    expenseDate: { type: Date, default: Date.now },
    notes: { type: String },
    recordedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

const warrantySchema = new Schema(
  {
    warrantyNumber: { type: String, required: true, unique: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', required: true },
    coverageScope: { type: String, required: true },
    validFrom: { type: Date, required: true },
    validUntil: { type: Date, required: true },
    status: { type: String, enum: ['active', 'claim_open', 'expired'], default: 'active' },
    claimNotes: { type: String },
  },
  { timestamps: true }
);

expenseSchema.set('toJSON', {
  transform: (_doc, ret: any) => {
    ret.amount = ret.amountInr;
    ret.date = ret.expenseDate;
    delete ret.__v;
    return ret;
  },
});

export const Product: mongoose.Model<any> = (mongoose.models.Product as mongoose.Model<any>) || mongoose.model('Product', productSchema);
export const Material: mongoose.Model<any> = (mongoose.models.Material as mongoose.Model<any>) || mongoose.model('Material', materialSchema);
export const Coupon: mongoose.Model<any> = (mongoose.models.Coupon as mongoose.Model<any>) || mongoose.model('Coupon', couponSchema);
export const Expense: mongoose.Model<any> = (mongoose.models.Expense as mongoose.Model<any>) || mongoose.model('Expense', expenseSchema);
export const Warranty: mongoose.Model<any> = (mongoose.models.Warranty as mongoose.Model<any>) || mongoose.model('Warranty', warrantySchema);
