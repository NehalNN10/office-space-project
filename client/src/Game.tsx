import React, { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import { Client } from 'colyseus.js';

// 1. Add the prop interface
interface GameProps {
  onZoneChange: (zone: string) => void;
}

// 2. Accept the prop
const Game: React.FC<GameProps> = ({ onZoneChange }) => {
  const gameRef = useRef<HTMLDivElement>(null);
  const phaserGame = useRef<Phaser.Game | null>(null);

  useEffect(() => {
    if (!gameRef.current || phaserGame.current) return;

    const config: Phaser.Types.Core.GameConfig = {
      type: Phaser.AUTO,
      width: 800,
      height: 600,
      parent: gameRef.current,
      backgroundColor: '#2d2d2d', // Dark gray background so we know the canvas is alive
      physics: { default: 'arcade' },
      scene: {
        create: async function () {
          // 1. Prove Phaser is rendering
          this.add.text(10, 10, 'Booting Phaser...', { color: '#00ff00' });

          this.client = new Client('ws://localhost:2567');
          this.playerSprites = {};

          // --- BUILD THE WALLS ---
          // We create a "static group". Static means physics affect them, but they cannot be pushed or moved.
          const walls = this.physics.add.staticGroup();
          
          // Draw a top wall and a bottom wall, leaving a gap in the middle for a door
          const topWall = this.add.rectangle(400, 100, 20, 200, 0x555555);
          this.physics.add.existing(topWall, true); // 'true' makes it an immovable static body
          walls.add(topWall);

          const bottomWall = this.add.rectangle(400, 500, 20, 200, 0x555555);
          this.physics.add.existing(bottomWall, true);
          walls.add(bottomWall);

          try {
            this.room = await this.client.joinOrCreate('office');
            this.add.text(10, 30, '✅ Connected to Colyseus!', { color: '#00ff00' });

            // 2. Listen for players joining
            this.room.state.players.onAdd((player: any, sessionId: string) => {
              console.log("Player state synced:", sessionId);
              
              const isMe = sessionId === this.room.sessionId;
              const color = isMe ? 0x00a8ff : 0xe84118; // Bright Blue : Bright Red
              
              // Ensure we have starting coordinates
              const startX = player.x || 400;
              const startY = player.y || 300;

              // Draw the box larger (40x40) to be easily visible
              const sprite = this.add.rectangle(startX, startY, 40, 40, color);
              this.physics.add.existing(sprite);
              this.playerSprites[sessionId] = sprite;

              if (isMe) {
                this.myPlayer = sprite;
                this.cursors = this.input.keyboard.createCursorKeys();
                this.add.text(10, 50, '🎮 You are the BLUE box.', { color: '#00a8ff' });

                // --- ENABLE COLLISION ---
                // This tells Phaser: "Do not let myPlayer pass through anything in the 'walls' group"
                this.physics.add.collider(this.myPlayer, walls);
              }

              let lastZone = "";
              
              player.onChange(() => {
                if (isMe) {
                  // If our zone changed, tell React!
                  if (player.currentZone && player.currentZone !== lastZone) {
                    lastZone = player.currentZone;
                    onZoneChange(player.currentZone);
                  }
                } else if (this.playerSprites[sessionId]) {
                  // Move other players
                  this.playerSprites[sessionId].x = player.x;
                  this.playerSprites[sessionId].y = player.y;
                }
              });
            });

            // 4. Cleanup when someone leaves
            this.room.state.players.onRemove((player: any, sessionId: string) => {
              if (this.playerSprites[sessionId]) {
                this.playerSprites[sessionId].destroy();
                delete this.playerSprites[sessionId];
              }
            });

          } catch (e) {
            console.error(e);
            this.add.text(10, 30, '❌ Connection Failed. Check console.', { color: '#ff0000' });
          }
        },
        update: function () {
          if (!this.myPlayer || !this.cursors) return;

          const speed = 250;
          const body = this.myPlayer.body as Phaser.Physics.Arcade.Body;
          let moved = false;

          body.setVelocity(0);

          if (this.cursors.left.isDown) { body.setVelocityX(-speed); moved = true; }
          if (this.cursors.right.isDown) { body.setVelocityX(speed); moved = true; }
          if (this.cursors.up.isDown) { body.setVelocityY(-speed); moved = true; }
          if (this.cursors.down.isDown) { body.setVelocityY(speed); moved = true; }

          if (moved) {
            this.room.send('move', { x: this.myPlayer.x, y: this.myPlayer.y });
          }
        }
      }
    };

    phaserGame.current = new Phaser.Game(config);
    return () => phaserGame.current?.destroy(true);
  }, []);

  return <div ref={gameRef} />
};

export default Game;