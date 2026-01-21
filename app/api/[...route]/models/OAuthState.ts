import {
  prop,
  getModelForClass,
  modelOptions,
  index,
} from "@typegoose/typegoose";
import mongoose from "mongoose";

@index({ state: 1 }, { unique: true })
@index({ expiresAt: 1 })
@modelOptions({
  schemaOptions: {
    timestamps: true,
    collection: "oauth_states",
  },
})
export class OAuthState {
  @prop({ required: true, unique: true, type: String })
  public state!: string;

  @prop({ required: true, type: String })
  public provider!: string;

  @prop({ required: true, type: Date })
  public expiresAt!: Date;

  @prop({ type: String })
  public redirectUri?: string;

  public createdAt!: Date;
  public updatedAt!: Date;

  // Helper method to check if state is expired
  public isExpired(): boolean {
    return new Date() > this.expiresAt;
  }
}

// Prevent model recompilation in development (Next.js hot reload)
const OAuthStateModel =
  mongoose.models.OAuthState || getModelForClass(OAuthState);

export default OAuthStateModel;
