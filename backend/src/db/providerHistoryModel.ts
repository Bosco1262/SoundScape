import { Schema, model } from 'mongoose';

export const ProviderHistoryModel = model('ProviderHistory', new Schema({
  _id: String,
  providerId: { type: String, required: true, index: true },
  actorId: String,
  snapshot: { type: Schema.Types.Mixed, required: true },
  reason: String
}, { timestamps: true, versionKey: false }));
