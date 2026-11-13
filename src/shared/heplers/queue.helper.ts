// QUEUE HELPER FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// BULL BOARD
import { BullMQAdapter } from "@bull-board/api/bullMQAdapter";
import { ExpressAdapter } from "@bull-board/express";
import { createBullBoard } from "@bull-board/api";

// PACKAGES
import BaseQueue from "@/services/queue/shared/base/base.queue";

/*----------------------------------
- HELPERS
----------------------------------*/

// Mounts all queues onto a Bull Board Express adapter at /admin/bull
export const getBullServerAdapter = (allQueues: BaseQueue[]) => {
  const bullServerAdapter = new ExpressAdapter();
  bullServerAdapter.setBasePath("/admin/bull");
  const bullAdapters = allQueues.map(
    (q) => new BullMQAdapter(q.getQueueInstance())
  );
  createBullBoard({
    queues: bullAdapters,
    serverAdapter: bullServerAdapter,
  });

  return bullServerAdapter;
};
