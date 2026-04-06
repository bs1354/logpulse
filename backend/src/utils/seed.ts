import * as fs from 'fs';
import * as path from 'path';
import { logStore } from '../services/log-store.service';
import type { LogEntry } from '../models/log-entry.model';

const seedPath = path.join(process.cwd(), 'seed', 'sample-logs.json');

function main(): void {
  const raw = fs.readFileSync(seedPath, 'utf-8');
  const data = JSON.parse(raw) as LogEntry[];
  if (!Array.isArray(data)) {
    throw new Error('sample-logs.json must be an array');
  }
  logStore.insertBatch(data);
  console.log(`Seeded ${data.length} log entries.`);
}

main();
