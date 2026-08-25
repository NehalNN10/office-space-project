import { Server } from "colyseus";
import { createServer } from "http";
import express from "express";
import cors from "cors";
import { OfficeRoom } from "./rooms/OfficeRoom"; // <-- Import the room

const app = express();
app.use(cors());
app.use(express.json());

const gameServer = new Server({
  server: createServer(app),
});

// --> Register the room under the name "office"
gameServer.define("office", OfficeRoom);

const PORT = Number(process.env.PORT || 2567);
gameServer.listen(PORT).then(() => {
  console.log(`🎮 Colyseus Game Server running on ws://localhost:${PORT}`);
});