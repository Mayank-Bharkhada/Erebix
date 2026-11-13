// USERS SERVICE FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// CONNECTIONS
import { connections } from "@/shared/constants/db.constant";

// TYPES
import { IUserData } from "@/services/auth/shared/types/types.auth";

/*----------------------------------
- HELPERS
----------------------------------*/

const model = () => connections["auth"].model<IUserData>("User");

/*----------------------------------
- SERVICE
----------------------------------*/

export default class UserService {
  async create(data: Partial<IUserData>): Promise<IUserData> {
    const user = new (model())(data);
    await user.save();
    return user.toObject();
  }

  async findById(id: string): Promise<IUserData | null> {
    return model().findById(id).populate("role").lean();
  }

  async findByEmail(email: string): Promise<IUserData | null> {
    return model().findOne({ email }).populate("role").lean();
  }

  async findByEmailForAuth(email: string): Promise<IUserData | null> {
    return model().findOne({ email }).select("+password").populate("role").lean();
  }

  async update(id: string, data: Partial<IUserData>): Promise<IUserData | null> {
    return model().findByIdAndUpdate(id, data, { new: true }).populate("role").lean();
  }

  async delete(id: string): Promise<boolean> {
    const result = await model().findByIdAndDelete(id).lean();
    return !!result;
  }

  async existsByEmail(email: string): Promise<boolean> {
    const result = await model().exists({ email });
    return !!result;
  }
}
