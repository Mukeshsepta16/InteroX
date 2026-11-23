
import mongoose, { Schema, Document } from 'mongoose';

export const BOOKING_STATUSES = [
  'pending',
  'confirmed',
  'in_progress',
  'completed',
  'cancelled',
  'rescheduled',
] as const;

export const REQUEST_TYPES = [
  'service',
  'repair',
  'consultation',
  'site_inspection',
] as const;

export const REPAIR_URGENCY = [
  'normal',
  'high',
  'emergency',
] as const;

export const REPAIR_ISSUE_TYPES = [
  'Plumbing',
  'Electrical',
  'Carpentry',
  'Painting',
  'Furniture Repair',
  'Lighting',
  'Wall & Ceiling',
  'Flooring',
  'Other',
] as const;

export interface IBooking extends Document {
  bookingNumber: string;
  customerId: mongoose.Types.ObjectId;
  projectId?: mongoose.Types.ObjectId;
  serviceId?: string;
  serviceCategory: string;
  description?: string;
  address?: string;
  timeSlot?: string;
  scheduledDate: Date;
  status: string;
  notes?: string;
  photos: string[];
  assignedTo?: mongoose.Types.ObjectId;

  requestType: string;
  issueType?: string;
  urgency: string;
  completionPhotos: string[];
  customerRating?: number;
  customerFeedback?: string;
  completedAt?: Date;

  createdAt: Date;
  updatedAt: Date;
}

const bookingSchema = new Schema<IBooking>(
  {
    bookingNumber: {
      type: String,
      required: true,
      unique: true,
    },

    customerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

    projectId: {
      type: Schema.Types.ObjectId,
      ref: 'Project',
    },

    serviceId: String,

    serviceCategory: {
      type: String,
      required: true,
      trim: true,
    },

    description: String,
    address: String,
    timeSlot: String,

    scheduledDate: {
      type: Date,
      required: true,
    },

    status: {
      type: String,
      enum: BOOKING_STATUSES as unknown as string[],
      default: 'pending',
      index: true,
    },

    notes: String,
    photos: [String],

    assignedTo: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },

    // New repair and service request fields
    requestType: {
      type: String,
      enum: REQUEST_TYPES as unknown as string[],
      default: 'service',
      index: true,
    },

    issueType: {
      type: String,
      enum: REPAIR_ISSUE_TYPES as unknown as string[],
    },

    urgency: {
      type: String,
      enum: REPAIR_URGENCY as unknown as string[],
      default: 'normal',
      index: true,
    },

    completionPhotos: {
      type: [String],
      default: [],
    },

    customerRating: {
      type: Number,
      min: 1,
      max: 5,
    },

    customerFeedback: {
      type: String,
      maxlength: 2000,
    },

    completedAt: Date,
  },
  { timestamps: true }
);

bookingSchema.set('toJSON', {
  transform: (_doc, ret: any) => {
    ret.assignedTechnicianId = ret.assignedTo;
    delete ret.__v;
    return ret;
  },
});

export const Booking =
  (mongoose.models.Booking as mongoose.Model<IBooking>) ||
  mongoose.model<IBooking>('Booking', bookingSchema);
