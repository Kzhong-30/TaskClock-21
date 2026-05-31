export interface Config {
  nodeEnv: string;
  port: number;
  redis: {
    host: string;
    port: number;
  };
  database: {
    type: string;
    database: string;
  };
  job: {
    timeout: number;
    maxRetries: number;
    retryDelay: number;
  };
}
