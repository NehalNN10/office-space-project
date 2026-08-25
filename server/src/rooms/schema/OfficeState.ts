import { Schema, type, MapSchema } from "@colyseus/schema";

// 1. Define what a single player looks like
export class Player extends Schema {
  @type("number") x: number = 400;
  @type("number") y: number = 300;
  @type("string") currentZone: string = "Lobby"; // <-- Add this line
}

// 2. Define the overall room state (a map of all connected players)
export class OfficeState extends Schema {
  @type({ map: Player }) players = new MapSchema<Player>();
}