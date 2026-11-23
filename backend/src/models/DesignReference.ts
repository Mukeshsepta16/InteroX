import mongoose, { Schema, Document } from 'mongoose';

export interface IDesignReference extends Document {
  title: string;
  category:
    | 'Room designs'
    | 'Colour combinations'
    | 'Furniture designs'
    | 'Wallpapers'
    | 'Lighting references'
    | 'Material references'
    | 'Interior styles'
    | 'Small-space ideas';
  description?: string;
  roomType: string;
  designStyle: string;
  imageUrl: string;
  colorPalette: string[];
  tags: string[];
  savedByUsers: mongoose.Types.ObjectId[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const designReferenceSchema = new Schema<IDesignReference>(
  {
    title: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: [
        'Room designs',
        'Colour combinations',
        'Furniture designs',
        'Wallpapers',
        'Lighting references',
        'Material references',
        'Interior styles',
        'Small-space ideas',
      ],
      required: true,
    },
    description: { type: String, default: '' },
    roomType: { type: String, default: 'Living room' },
    designStyle: { type: String, default: 'Modern' },
    imageUrl: { type: String, required: true },
    colorPalette: [{ type: String }],
    tags: [{ type: String }],
    savedByUsers: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

designReferenceSchema.set('toJSON', {
  transform: (_doc, ret: any) => {
    ret.style = ret.designStyle;
    delete ret.savedByUsers; // never leak other users' ids; routes add `isSaved` per caller
    delete ret.__v;
    return ret;
  },
});

export const DesignReference =
  (mongoose.models.DesignReference as mongoose.Model<IDesignReference>) ||
  mongoose.model<IDesignReference>('DesignReference', designReferenceSchema);
