import { Schema, model } from 'mongoose';

export const RegionVersionModel = model('RegionVersion', new Schema({
  _id: String,
  regionId: { type: String, required: true, index: true },
  payload: { type: Schema.Types.Mixed, required: true },
  proposedBy: { type: String, required: true },
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
  reviewReason: String,
  reviewedBy: String
}, { timestamps: true, versionKey: false }));
