import mongoose, { Schema, Document } from 'mongoose';

/** Lifecycle from the product spec: New Enquiry → Under Review → Inspection → Quotation → Approval → Scheduled → In Progress → Quality Check → Completed */
export const PROJECT_STATUSES = [
  'New Enquiry',
  'Under Review',
  'Inspection',
  'Quotation',
  'Approval',
  'Scheduled',
  'In Progress',
  'Quality Check',
  'Completed',
  'On Hold',
  'Cancelled',
] as const;
export const ACTIVE_PROJECT_STATUSES = ['Under Review', 'Inspection', 'Quotation', 'Approval', 'Scheduled', 'In Progress', 'Quality Check'];

export interface IProject extends Document {
  projectCode: string;
  title: string;
  status: string;
  progressPercentage: number;
  customerId: mongoose.Types.ObjectId;
  assignedDesignerId?: mongoose.Types.ObjectId;
  assignedTechnicianId?: mongoose.Types.ObjectId;
  description?: string;
  address?: string;
  notes?: string;
  roomType?: string;
  designStyle?: string;
  startDate?: Date;
  endDate?: Date;
  budgetInr?: number;
  designId?: mongoose.Types.ObjectId;
  conceptId?: string;
  progressUpdates: Array<any>;
  isPortfolioPublished: boolean;
  location?: string;
  beforeImageUrls: string[];
  afterImageUrls: string[];
  materialsUsed: string[];
  durationLabel?: string;
  customerFeedback?: string;
  createdAt: Date;
  updatedAt: Date;
}

const projectSchema = new Schema<IProject>(
  {
    projectCode: { type: String, required: true, unique: true },
    title: { type: String, required: true, trim: true },
    status: { type: String, enum: PROJECT_STATUSES as unknown as string[], default: 'New Enquiry', index: true },
    progressPercentage: { type: Number, default: 0, min: 0, max: 100 },
    customerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    assignedDesignerId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    assignedTechnicianId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    description: String,
    address: String,
    notes: String,
    roomType: String,
    designStyle: String,
    startDate: Date,
    endDate: Date,
    budgetInr: { type: Number, min: 0 },
    designId: { type: Schema.Types.ObjectId, ref: 'Design' },
    conceptId: String,
    progressUpdates: [
      {
        note: String,
        status: String,
        photos: [String],
        byId: { type: Schema.Types.ObjectId, ref: 'User' },
        byName: String,
        byRole: String,
        at: { type: Date, default: Date.now },
      },
    ],
    // Portfolio (only genuine, completed, explicitly published projects are ever shown publicly)
    isPortfolioPublished: { type: Boolean, default: false, index: true },
    location: String,
    beforeImageUrls: [String],
    afterImageUrls: [String],
    materialsUsed: [String],
    durationLabel: String,
    customerFeedback: String,
  },
  { timestamps: true }
);

projectSchema.set('toJSON', {
  transform: (_doc, ret: any) => {
    // Aliases used by the existing web/mobile clients
    ret.budget = ret.budgetInr;
    ret.progressPercent = ret.progressPercentage;
    ret.duration = ret.durationLabel;
    delete ret.__v;
    return ret;
  },
});

export const Project = (mongoose.models.Project as mongoose.Model<IProject>) || mongoose.model<IProject>('Project', projectSchema);
