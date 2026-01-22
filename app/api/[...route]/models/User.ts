import {
  prop,
  getModelForClass,
  modelOptions,
  pre,
  Severity,
} from "@typegoose/typegoose";
import argon2 from "argon2";
import mongoose from "mongoose";

import type { DocumentType } from "@typegoose/typegoose";

@pre<User>("save", async function () {
  if (!this.isModified("password")) {
    return;
  }
  if (this.password) {
    const hash = await argon2.hash(this.password);
    this.password = hash;
  }
})
@modelOptions({
  schemaOptions: {
    timestamps: true,
    collection: "users",
  },
  options: {
    allowMixed: Severity.ALLOW,
  },
})
export class User {
  @prop({
    required: true,
    type: String,
    unique: true,
    lowercase: true,
    trim: true,
    index: true,
  })
  public email!: string;

  @prop({
    required: false,
    type: String,
    minlength: 8,
    select: false,
  })
  private password!: string;

  @prop({
    required: true,
    trim: true,
    type: String,
  })
  public fullName!: string;

  @prop({
    required: true,
    type: Boolean,
  })
  public hasAgreedToTerms!: boolean;

  @prop({ type: Boolean, default: false })
  public isEmailVerified!: boolean;

  @prop({ type: String, required: false })
  public emailVerificationToken?: string;

  @prop({ type: Date, required: false })
  public emailVerificationTokenExpiry?: Date;

  @prop({ type: String, required: false })
  public passwordResetToken?: string;

  @prop({ type: Date, required: false })
  public passwordResetTokenExpiry?: Date;

  @prop({ type: Date, required: false })
  lastLogin?: Date;

  @prop({ type: Date, required: false })
  joinDate?: Date;

  @prop({ type: Boolean, default: false, index: true })
  isOnline?: boolean;

  @prop({ type: Boolean, default: false })
  isDeleted?: boolean;

  @prop({ type: Date })
  lastSeenAt?: Date;

  @prop({ type: String, required: false })
  googleId?: string;

  @prop({ type: String, required: false })
  facebookId?: string;

  @prop({ type: String, required: false })
  avatar?: string;

  async validatePassword(this: DocumentType<User>, candidatePassword: string) {
    const isMatch = this.password
      ? await argon2.verify(this.password, candidatePassword)
      : false;
    return isMatch;
  }
}

// Prevent model recompilation in development (Next.js hot reload)
const UserModel = mongoose.models.User || getModelForClass(User);

export default UserModel;
