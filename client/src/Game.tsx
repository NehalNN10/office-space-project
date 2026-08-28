import React, { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import { Client } from 'colyseus.js';

// 1. Update the prop interface to include onPodChange
interface GameProps {
  onZoneChange: (zone: string) => void;
  onPodChange: (isInside: boolean) => void;
}

const Game: React.FC<GameProps> = ({ onZoneChange, onPodChange }) => {
  const gameRef = useRef<HTMLDivElement>(null);
  const phaserGame = useRef<Phaser.Game | null>(null);

  useEffect(() => {
    if (!gameRef.current || phaserGame.current) return;

    const config: Phaser.Types.Core.GameConfig = {
      type: Phaser.AUTO,
      width: 800,
      height: 600,
      parent: gameRef.current,
      backgroundColor: '#2d2d2d',
      physics: { default: 'arcade' },
      scene: {
        create: async function () {
          this.add.text(10, 10, 'Booting Phaser...', { color: '#00ff00' });

          // Hardcoded string to guarantee the WebSocket doesn't receive an [object Object]
          this.client = new Client('ws://localhost:2567');
          this.playerSprites = {};

          const walls = this.physics.add.staticGroup();
          const topWall = this.add.rectangle(400, 100, 20, 200, 0x555555);
          this.physics.add.existing(topWall, true);
          walls.add(topWall);
          const bottomWall = this.add.rectangle(400, 500, 20, 200, 0x555555);
          this.physics.add.existing(bottomWall, true);
          walls.add(bottomWall);

          // --- NEW: THE MEETING POD VISUALS ---
          // Draw a yellow square on the floor in the left room (Meeting Room zone)
          this.meetingPod = this.add.rectangle(200, 300, 150, 150, 0xffff00, 0.3); // Yellow, 30% opacity
          this.physics.add.existing(this.meetingPod, true); // Make it a static body so we can detect it
          
          // Add a floating text label
          this.add.text(125, 200, '📍 Meeting Pod\nWalk here & press E', { color: '#00ff00', align: 'center' });

          // Track if we are currently inside the pod to prevent spamming React with updates
          this.wasInPod = false;

          try {
            this.room = await this.client.joinOrCreate('office');
            this.add.text(10, 30, '✅ Connected to Colyseus!', { color: '#00ff00' });

            this.room.state.players.onAdd((player: any, sessionId: string) => {
              const isMe = sessionId === this.room.sessionId;
              const color = isMe ? 0x00a8ff : 0xe84118;
              const startX = player.x || 400;
              const startY = player.y || 300;

              const sprite = this.add.rectangle(startX, startY, 40, 40, color);
              this.physics.add.existing(sprite);
              this.playerSprites[sessionId] = sprite;

              if (isMe) {
                this.myPlayer = sprite;
                this.cursors = this.input.keyboard.createCursorKeys();
                this.add.text(10, 50, '🎮 You are the BLUE box.', { color: '#00a8ff' });
                this.physics.add.collider(this.myPlayer, walls);
              }

              let lastZone = "";
              player.onChange(() => {
                if (isMe) {
                  if (player.currentZone && player.currentZone !== lastZone) {
                    lastZone = player.currentZone;
                    onZoneChange(player.currentZone);
                  }
                } else if (this.playerSprites[sessionId]) {
                  this.playerSprites[sessionId].x = player.x;
                  this.playerSprites[sessionId].y = player.y;
                }
              });
            });

            this.room.state.players.onRemove((player: any, sessionId: string) => {
              if (this.playerSprites[sessionId]) {
                this.playerSprites[sessionId].destroy();
                delete this.playerSprites[sessionId];
              }
            });

          } catch (e) {
            console.error(e);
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

          // --- NEW: POD OVERLAP DETECTION ---
          // Check if the player's box overlaps with the yellow meeting pod box
          const isOverlapping = Phaser.Geom.Intersects.RectangleToRectangle(
            this.myPlayer.getBounds(),
            this.meetingPod.getBounds()
          );

          // Only tell React if the state actually changed (entered or exited the square)
          if (isOverlapping && !this.wasInPod) {
            this.wasInPod = true;
            onPodChange(true); // Tell React we stepped ON the pod
          } else if (!isOverlapping && this.wasInPod) {
            this.wasInPod = false;
            onPodChange(false); // Tell React we stepped OFF the pod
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