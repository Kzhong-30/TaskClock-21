export default () => ({
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '3000', 10),
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
  },
  database: {
    type: process.env.DB_TYPE || 'sqljs',
    database: process.env.DB_DATABASE || './data/database.sqlite',
  },
  job: {
    timeout: parseInt(process.env.JOB_TIMEOUT || '300000', 10),
    maxRetries: parseInt(process.env.JOB_MAX_RETRIES || '3', 10),
    retryDelay: parseInt(process.env.JOB_RETRY_DELAY || '5000', 10),
  },
});
