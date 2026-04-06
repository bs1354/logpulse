import 'dotenv/config';
import winston from 'winston';
import app from './app';

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.printf(
      ({ level, message, timestamp }) =>
        `${String(timestamp)} [${level}] ${message}`
    )
  ),
  transports: [new winston.transports.Console()],
});

const PORT = Number(process.env.PORT) || 3001;

app.listen(PORT, () => {
  logger.info(`LogPulse API listening on port ${PORT}`);
});
