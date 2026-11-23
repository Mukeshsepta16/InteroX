import { config } from './config'; // must stay first: loads .env
import mongoose from 'mongoose';
import { createApp } from './app';

async function main() {
  const app = createApp();
  try {
    await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 8000 });
    console.log(`✅ MongoDB connected: ${config.mongoUri.replace(/\/\/[^@]*@/, '//***@')}`);
  } catch (err: any) {
    console.error(`❌ Cannot connect to MongoDB at ${config.mongoUri}\n   ${err.message}`);
    console.error('   Start MongoDB (e.g. `docker compose up -d mongodb`) or fix MONGODB_URI in .env, then restart.');
    process.exit(1);
  }
  app.listen(config.port, () => {
    console.log(`🚀 InterioX API on http://localhost:${config.port}  (AI engine: ${config.aiUrl})`);
  });
}

main();
