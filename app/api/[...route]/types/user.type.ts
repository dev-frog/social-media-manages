export interface RegisterUserParams {
  email: string;
  password: string;
  fullName: string;
  emailVerificationToken: string;
  emailVerificationTokenExpiry: Date;
}
