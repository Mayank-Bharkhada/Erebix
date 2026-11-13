// ROLES SERVICE FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// MONGOOSE
import { Types } from "mongoose";

// CONNECTIONS
import { connections } from "@/shared/constants/db.constant";

// TYPES
import { IRoleData } from "@/services/auth/shared/types/types.auth";

/*----------------------------------
- HELPERS
----------------------------------*/

const model = () => connections["auth"].model<IRoleData>("Role");

/*----------------------------------
- SERVICE
----------------------------------*/

export default class RoleService {
  async create(data: Partial<IRoleData>): Promise<IRoleData> {
    const role = new (model())(data);
    await role.save();
    return role.toObject();
  }

  async findById(id: Types.ObjectId): Promise<IRoleData | null> {
    return model().findById(id).lean();
  }

  async findByType(type: string): Promise<IRoleData | null> {
    return model().where("type").equals(type).findOne().lean();
  }

  async findAll(): Promise<IRoleData[]> {
    return model().find().lean();
  }

  async update(id: Types.ObjectId, data: Partial<IRoleData>): Promise<IRoleData | null> {
    return model().findByIdAndUpdate(id, data, { new: true }).lean();
  }

  async delete(id: Types.ObjectId): Promise<boolean> {
    const result = await model().findByIdAndDelete(id).lean();
    return !!result;
  }
}
