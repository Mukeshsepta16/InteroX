import mongoose, { Schema, Document } from 'mongoose';

export const QUOTATION_STATUSES = ['draft', 'sent', 'approved', 'rejected', 'revised', 'expired'] as const;

export interface IBoqLineItem {
  category: string;
  name: string;
  qty: number;
  unit: string;
  rate: number;
  tier: 'economy' | 'standard' | 'premium';
  amount: number;
  source: 'ai' | 'manual';
  rateCardId?: mongoose.Types.ObjectId;
  vendorId?: mongoose.Types.ObjectId;
  assumption?: string;
  greenScore?: number;
}

export interface IQuotation extends Document {
  quotationNumber: string;
  title: string;
  customerId: mongoose.Types.ObjectId;
  projectId?: mongoose.Types.ObjectId;
  designId?: mongoose.Types.ObjectId;
  createdBy?: mongoose.Types.ObjectId;
  items: Array<{ description: string; quantity: number; unitPrice: number; amount: number }>;
  subtotal: number;
  taxPercent: number;
  taxAmount: number;
  discount: number;
  totalAmount: number;
  status: string;
  validUntil?: Date;
  notes?: string;
  customerNote?: string;
  respondedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  // BuildSense BOQ fields
  lineItems?: IBoqLineItem[];
  boqGeneratedAt?: Date;
  boqWarnings?: string[];
  missingScope?: string[];
  boqSubtotal?: number;
}

const quotationSchema = new Schema<IQuotation>(
  {
    quotationNumber: { type: String, required: true, unique: true },
    title: { type: String, required: true, trim: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project' },
    designId: { type: Schema.Types.ObjectId, ref: 'Design' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    items: [
      {
        description: { type: String, required: true },
        quantity: { type: Number, required: true, min: 0.01 },
        unitPrice: { type: Number, required: true, min: 0 },
        amount: { type: Number, required: true, min: 0 },
      },
    ],
    subtotal: { type: Number, required: true },
    taxPercent: { type: Number, default: 18 },
    taxAmount: { type: Number, required: true },
    discount: { type: Number, default: 0 },
    totalAmount: { type: Number, required: true },
    status: { type: String, enum: QUOTATION_STATUSES as unknown as string[], default: 'draft', index: true },
    validUntil: Date,
    notes: String,
    customerNote: String,
    respondedAt: Date,
    // ── BuildSense BOQ ────────────────────────────────────────────────────────
    lineItems: [
      {
        category:   { type: String, required: true },
        name:       { type: String, required: true },
        qty:        { type: Number, required: true, min: 0 },
        unit:       { type: String, required: true },
        rate:       { type: Number, required: true, min: 0 },
        tier:       { type: String, enum: ['economy', 'standard', 'premium'], default: 'standard' },
        amount:     { type: Number, required: true, min: 0 },
        source:     { type: String, enum: ['ai', 'manual'], default: 'ai' },
        rateCardId: { type: Schema.Types.ObjectId, ref: 'RateCard' },
        vendorId:   { type: Schema.Types.ObjectId, ref: 'Vendor' },
        assumption: { type: String, default: '' },
        greenScore: { type: Number, min: 0, max: 10 },
      },
    ],
    boqGeneratedAt: Date,
    boqWarnings:    [String],
    missingScope:   [String],
    boqSubtotal:    { type: Number, default: 0 },
  },
  { timestamps: true }
);

quotationSchema.set('toJSON', {
  transform: (_doc, ret: any) => {
    ret.taxRate = ret.taxPercent;
    // NOTE: `lineItems` is now the BOQ subdocument array — do NOT overwrite it here.
    // Legacy `items` are kept as-is for backward-compat; `lineItems` is the BOQ field.
    delete ret.__v;
    return ret;
  },
});

export const Quotation = (mongoose.models.Quotation as mongoose.Model<IQuotation>) || mongoose.model<IQuotation>('Quotation', quotationSchema);
