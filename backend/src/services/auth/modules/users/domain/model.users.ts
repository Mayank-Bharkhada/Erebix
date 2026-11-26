// USERS MODEL FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// BCRYPT
import bcrypt from "bcrypt";

// MONGOOSE
import { Schema, HydratedDocument } from "mongoose";

// CONNECTIONS
import { connections } from "@/shared/constants/db.constant";

// TYPES
import { IUserData } from "@/services/auth/shared/types/types.auth";

/*----------------------------------
- SCHEMA
----------------------------------*/

export const userSchema = new Schema<IUserData>(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: { type: String, required: true, select: false },
  },
  { timestamps: true }
);

userSchema.pre<HydratedDocument<IUserData>>("save", async function () {
  if (this.isModified("password")) {
    this.password = await bcrypt.hash(this.password, 12);
  }

});

userSchema.methods.comparePassword = async function (plain: string) {
  return bcrypt.compare(plain, this.password);
};

/*----------------------------------
- MODEL
----------------------------------*/

const getUserModel = () => connections["auth"].model<IUserData>("User", userSchema);
export default getUserModel;
