import {
  prop,
  getModelForClass,
  modelOptions,
  index,
  Ref,
} from "@typegoose/typegoose";
import mongoose from "mongoose";
import { User } from "./User";

@index({ userId: 1 })
@index({ expiresAt: 1 })
@index({ isActive: 1 })
@modelOptions({
  schemaOptions: {
    timestamps: true,
    collection: "sessions",
  },
})
export class Session {
  @prop({ required: true, ref: () => User })
  public userId!: Ref<User>;

  @prop({ required: true })
  public accessToken!: string;

  @prop({ required: true })
  public ipAddress?: string;

  @prop({ required: true })
  public userAgent?: string;

  @prop()
  public deviceInfo?: string;

  @prop({ required: true })
  public expiresAt!: Date;

  @prop({ type: Boolean, default: true })
  public isActive!: boolean;

  @prop()
  public lastActivityAt?: Date;

  public createdAt!: Date;
  public updatedAt!: Date;
}

// Prevent model recompilation in development (Next.js hot reload)
const SessionModel = mongoose.models.Session || getModelForClass(Session);

export default SessionModel;
