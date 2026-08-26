import { Server } from "colyseus";
import { createServer } from "http";
import express from "express";
import cors from "cors";
import { AccessToken } from "livekit-server-sdk";
import "dotenv/config"; // Loads your .env file
import { OfficeRoom } from "./rooms/OfficeRoom";

const app = express();
app.use(cors());
app.use(express.json());

// --- LIVEKIT TOKEN ROUTE ---
app.get("/getToken", async (req, res) => {
  // Grab the requested room and username from the URL parameters
  const roomName = (req.query.room as string) || "Lobby";
  const participantName = (req.query.username as string) || `User_${Math.floor(Math.random() * 1000)}`;

  // Ensure keys exist so the server doesn't crash silently
  if (!process.env.LIVEKIT_API_KEY || !process.env.LIVEKIT_API_SECRET) {
    res.status(500).json({ error: "LiveKit credentials missing from .env" });
    return;
  }

  // Create the VIP pass
  const at = new AccessToken(
    process.env.LIVEKIT_API_KEY,
    process.env.LIVEKIT_API_SECRET,
    { identity: participantName }
  );

  // Grant permissions to talk and listen in this specific room
  at.addGrant({ 
    roomJoin: true, 
    room: roomName,
    canPublish: true, 
    canSubscribe: true 
  });

  // Await the token creation before sending it!
  const tokenString = await at.toJwt();
  res.json({ token: tokenString });
});

const gameServer = new Server({
  server: createServer(app),
});

gameServer.define("office", OfficeRoom);

const PORT = Number(process.env.PORT || 2567);
gameServer.listen(PORT).then(() => {
  console.log(`🎮 Colyseus Game Server running on ws://localhost:${PORT}`);
});