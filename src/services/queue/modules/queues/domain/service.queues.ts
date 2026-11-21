// QUEUES SERVICE FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// CONNECTIONS
import { connections } from "@/shared/constants/db.constant";

// TYPES
import { IQueueData } from "../contract/types.queues";

/*----------------------------------
- HELPERS
----------------------------------*/

const model = () => connections["queue"].model<IQueueData>("Queue");

/*----------------------------------
- SERVICE
----------------------------------*/

export class QueueService {
  async create(payload: Partial<IQueueData>): Promise<IQueueData> {
    const queue = new (model())(payload);
    await queue.save();
    return queue.toObject();
  }

  async update(id: string, payload: Partial<IQueueData>): Promise<IQueueData | null> {
    return model().findByIdAndUpdate(id, payload, { new: true }).lean();
  }

  async delete(id: string): Promise<boolean> {
    const result = await model().findByIdAndDelete(id).lean();
    return !!result;
  }

  async getActive(): Promise<IQueueData[]> {
    return model().find({ status: "active" }).populate("jobs").lean();
  }
}
