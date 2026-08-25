import { Room, Client } from "colyseus";
import { OfficeState, Player } from "./schema/OfficeState";

export class OfficeRoom extends Room<OfficeState> {
  // Runs once when the very first person connects
  onCreate(options: any) {
    this.setState(new OfficeState());

    // Listen for "move" messages from clients
    this.onMessage("move", (client, data) => {
      const player = this.state.players.get(client.sessionId);
      if (player) {
        player.x = data.x;
        player.y = data.y;

        // Automatically assign the zone based on coordinates
        if (player.x < 400) {
          player.currentZone = "Meeting Room";
        } else {
          player.currentZone = "Lobby";
        }
      }
    });
  }

  // Runs every time a new browser tab connects
  onJoin(client: Client) {
    console.log(`[JOINED] ${client.sessionId}`);
    this.state.players.set(client.sessionId, new Player());
  }

  // Runs when someone closes the tab
  onLeave(client: Client) {
    console.log(`[LEFT] ${client.sessionId}`);
    this.state.players.delete(client.sessionId);
  }
}