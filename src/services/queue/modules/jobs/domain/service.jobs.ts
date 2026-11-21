// JOBS SERVICE FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// CONNECTIONS
import { connections } from "@/shared/constants/db.constant";

// TYPES
import { IJobData } from "../contract/types.jobs";

/*----------------------------------
- HELPERS
----------------------------------*/

const model = () => connections["queue"].model<IJobData>("Job");

/*----------------------------------
- SERVICE
----------------------------------*/

export class JobService {
  static async create(payload: Partial<IJobData>): Promise<IJobData> {
    const job = new (model())(payload);
    await job.save();
    return job.toObject();
  }

  static async update(id: string, payload: Partial<IJobData>): Promise<IJobData | null> {
    return model().findByIdAndUpdate(id, payload, { new: true }).lean();
  }

  static async delete(id: string): Promise<boolean> {
    const result = await model().findByIdAndDelete(id).lean();
    return !!result;
  }

  static async getActive(): Promise<IJobData[]> {
    return model().find({ status: "active" }).lean();
  }

  static async getByName(name: string): Promise<IJobData | null> {
    return model().where("name").equals(name).findOne().lean();
  }
}
