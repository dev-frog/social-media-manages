import {
  prop,
  getModelForClass,
  modelOptions,
  Ref,
} from "@typegoose/typegoose";
import mongoose from "mongoose";
import { User } from "./User";

@modelOptions({
  schemaOptions: {
    timestamps: true,
    collection: "sessions",
    indexes: [
      { key: { userId: 1 } },
      { key: { expiresAt: 1 } },
      { key: { isActive: 1 } },
    ],
  },
})
export class Session {
  @prop({ required: true, ref: () => User })
  public userId!: Ref<User>;

  @prop({ required: true, type: String })
  public accessToken!: string;

  @prop({ required: true, type: String })
  public ipAddress?: string;

  @prop({ required: true, type: String })
  public userAgent?: string;

  @prop({ type: String })
  public deviceInfo?: string;

  @prop({ required: true, type: Date })
  public expiresAt!: Date;

  @prop({ type: Boolean, default: true })
  public isActive!: boolean;

  @prop({ type: Date })
  public lastActivityAt?: Date;

  public createdAt!: Date;
  public updatedAt!: Date;
}

// Prevent model recompilation in development (Next.js hot reload)
const SessionModel = mongoose.models.Session || getModelForClass(Session);

export default SessionModel;
