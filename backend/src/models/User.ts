import mongoose, { Schema, Document } from 'mongoose';
import { ROLES } from '../utils/roles';

export interface IUser extends Document {
  name: string;
  email: string;
  passwordHash: string;
  role: string;
  isActive: boolean;
  authProvider: 'local' | 'google';
  googleId?: string;
  phone?: string;
  addresses: Array<{ label?: string; line1: string; city?: string; state?: string; pincode?: string }>;
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES as unknown as string[], default: 'customer', index: true },
    phone: { type: String, trim: true },
    addresses: [
      {
        label: { type: String, default: 'Home' },
        line1: { type: String, required: true },
        city: String,
        state: String,
        pincode: String,
      },
    ],
    isActive: { type: Boolean, default: true },
    authProvider: { type: String, enum: ['local', 'google'], default: 'local' },
    googleId: { type: String, index: { unique: true, sparse: true } },
    lastLoginAt: Date,
  },
  { timestamps: true }
);

userSchema.set('toJSON', {
  transform: (_doc, ret: any) => {
    delete ret.passwordHash;
    delete ret.__v;
    return ret;
  },
});

export const User = (mongoose.models.User as mongoose.Model<IUser>) || mongoose.model<IUser>('User', userSchema);
