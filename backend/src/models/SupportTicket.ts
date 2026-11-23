import mongoose, { Schema, Document } from 'mongoose';

export const TICKET_STATUSES = ['open', 'in_progress', 'escalated', 'resolved', 'closed'] as const;
export const TICKET_PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const;
export const TICKET_CATEGORIES = ['General Enquiry', 'Warranty Claim', 'Service Feedback', 'Complaint', 'Technical Issue'] as const;

export interface ISupportTicket extends Document {
  ticketNumber: string;
  customerId: mongoose.Types.ObjectId;
  projectId?: mongoose.Types.ObjectId;
  subject: string;
  description: string;
  priority: string;
  status: string;
  category: string;
  assignedTo?: mongoose.Types.ObjectId;
  resolution?: string;
  replies: Array<{ authorId: mongoose.Types.ObjectId; authorName: string; authorRole: string; message: string; at: Date }>;
  createdAt: Date;
  updatedAt: Date;
}

const supportTicketSchema = new Schema<ISupportTicket>(
  {
    ticketNumber: { type: String, required: true, unique: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project' },
    subject: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    priority: { type: String, enum: TICKET_PRIORITIES as unknown as string[], default: 'medium' },
    status: { type: String, enum: TICKET_STATUSES as unknown as string[], default: 'open', index: true },
    category: { type: String, enum: TICKET_CATEGORIES as unknown as string[], default: 'General Enquiry' },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'User' },
    resolution: String,
    replies: [
      {
        authorId: { type: Schema.Types.ObjectId, ref: 'User' },
        authorName: String,
        authorRole: String,
        message: { type: String, required: true },
        at: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

supportTicketSchema.set('toJSON', {
  transform: (_doc, ret: any) => {
    delete ret.__v;
    return ret;
  },
});

export const SupportTicket =
  (mongoose.models.SupportTicket as mongoose.Model<ISupportTicket>) || mongoose.model<ISupportTicket>('SupportTicket', supportTicketSchema);
