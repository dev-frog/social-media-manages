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
@index({ token: 1 }, { unique: true })
@index({ expiresAt: 1 })
@index({ isRevoked: 1 })
@modelOptions({
  schemaOptions: {
    timestamps: true,
    collection: "refresh_tokens",
  },
})
export class RefreshToken {
  @prop({ required: true, ref: () => User })
  public userId!: Ref<User>;

  @prop({ required: true, unique: true })
  public token!: string;

  @prop({ required: true })
  public expiresAt!: Date;

  @prop({ type: Boolean, default: false })
  public isRevoked!: boolean;

  @prop()
  public revokedAt?: Date;

  @prop()
  public revokedReason?: string;

  @prop()
  public replacedByToken?: string;

  @prop()
  public ipAddress?: string;

  @prop()
  public userAgent?: string;

  @prop()
  public deviceInfo?: string;

  public createdAt!: Date;
  public updatedAt!: Date;

  // Helper method to check if token is expired
  public isExpired(): boolean {
    return new Date() > this.expiresAt;
  }

  // Helper method to check if token is active
  public isActive(): boolean {
    return !this.isRevoked && !this.isExpired();
  }
}

// Prevent model recompilation in development (Next.js hot reload)
const RefreshTokenModel =
  mongoose.models.RefreshToken || getModelForClass(RefreshToken);

export default RefreshTokenModel;
