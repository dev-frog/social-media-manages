import {
  prop,
  getModelForClass,
  modelOptions,
  pre as preSave,
  Severity,
} from "@typegoose/typegoose";
import argon2 from "argon2";

@preSave<User>("save", async function () {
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
    required: true,
  })
  public password!: string;

  @prop({
    required: true,
    trim: true,
  })
  public fullName!: string;

  @prop({
    required: true,
  })
  public hasAgreedToTerms!: boolean;

  @prop({ default: false })
  public isEmailVerified!: boolean;

  @prop()
  public emailVerificationToken?: string;

  @prop()
  public emailVerificationTokenExpiry?: Date;

  @prop()
  public passwordResetToken?: string;

  @prop()
  public passwordResetTokenExpiry?: Date;

  @prop({ type: () => [String], default: [] })
  public refreshTokens!: string[];

  public createdAt!: Date;
  public updatedAt!: Date;
}

const UserModel = getModelForClass(User);

export default UserModel;
