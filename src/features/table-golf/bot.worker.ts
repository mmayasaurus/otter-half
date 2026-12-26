// The Tide thinks in here, off the main thread.
import { serveBot } from '@/kits/table-bot-kit';
import { botSpec } from './bot';

serveBot(botSpec);
