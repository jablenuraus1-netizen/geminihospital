import dotenv from 'dotenv';
dotenv.config();
import http from 'http';
import { app } from './app';
import { initSocket } from './services/socket.service';
import { startCronJobs } from './services/cron.service';

const port = Number(process.env.PORT ?? 3001);
const server = http.createServer(app);
initSocket(server);
startCronJobs();

server.listen(port, () => {
  console.log(`Hospital HMS API listening on http://localhost:${port}`);
});
