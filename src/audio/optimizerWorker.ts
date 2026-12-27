import {
  runLowFreqOptimization,
  type CustomOptimizationResult,
  type OptimizerControls,
} from './lowFreqOptimizer';

export interface OptimizerWorkerRequest {
  jobId: number;
  sampleRate: number;
  channels: Float32Array[];
  controls: OptimizerControls;
}

export type OptimizerWorkerMessage =
  | { type: 'progress'; jobId: number; pct: number; stage: string }
  | { type: 'done'; jobId: number; result: CustomOptimizationResult }
  | { type: 'error'; jobId: number; message: string };

const ctx = self as unknown as {
  onmessage: ((ev: MessageEvent<OptimizerWorkerRequest>) => void) | null;
  postMessage: (msg: OptimizerWorkerMessage, transfer?: Transferable[]) => void;
};

ctx.onmessage = (ev: MessageEvent<OptimizerWorkerRequest>) => {
  const { jobId, sampleRate, channels, controls } = ev.data;
  try {
    const result = runLowFreqOptimization(channels, sampleRate, controls, (pct, stage) => {
      ctx.postMessage({ type: 'progress', jobId, pct, stage });
    });
    const transfer = result.channels.map((ch) => ch.buffer);
    ctx.postMessage({ type: 'done', jobId, result }, transfer);
  } catch (err) {
    ctx.postMessage({
      type: 'error',
      jobId,
      message: err instanceof Error ? err.message : '音频优化计算失败',
    });
  }
};
