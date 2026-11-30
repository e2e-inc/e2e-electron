// Agent steps call the model in e2e.config.ts. Without a key, the agent tests are skipped.
export const skip = process.env.AI_GATEWAY_API_KEY ? false : 'set AI_GATEWAY_API_KEY to run agent tests';
