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
    collection: "refresh_tokens",
    indexes: [
      { key: { userId: 1 } },
      { key: { token: 1 }, unique: true },
      { key: { expiresAt: 1 } },
      { key: { isRevoked: 1 } },
    ],
  },
})
export class RefreshToken {
  @prop({ required: true, ref: () => User })
  public userId!: Ref<User>;

  @prop({ required: true, type: String })
  public token!: string;

  @prop({ required: true, type: Date })
  public expiresAt!: Date;

  @prop({ type: Boolean, default: false })
  public isRevoked!: boolean;

  @prop({ type: Date })
  public revokedAt?: Date;

  @prop({ type: String })
  public revokedReason?: string;

  @prop({ type: String })
  public replacedByToken?: string;

  @prop({ type: String })
  public ipAddress?: string;

  @prop({ type: String })
  public userAgent?: string;

  @prop({ type: String })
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
