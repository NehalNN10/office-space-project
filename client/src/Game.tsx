import React, { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import { Client } from 'colyseus.js';

interface GameProps {
  onZoneChange: (zone: string) => void;
  onPodChange: (isInside: boolean) => void;
  onVaultChange: (isInside: boolean) => void; // <-- NEW
}

const Game: React.FC<GameProps> = ({ onZoneChange, onPodChange, onVaultChange }) => {
  const gameRef = useRef<HTMLDivElement>(null);
  const phaserGame = useRef<Phaser.Game | null>(null);

  useEffect(() => {
    if (!gameRef.current || phaserGame.current) return;

    const config: Phaser.Types.Core.GameConfig = {
      type: Phaser.AUTO,
      width: 800,
      height: 608, // 19 JSON rows * 32px
      parent: gameRef.current,
      physics: { default: 'arcade' },
      scene: {
        preload: function () {
          this.load.tilemapTiledJSON('office_map', '/office-map.json');
        },
        create: async function () {
          const map = this.make.tilemap({ key: 'office_map' });
          
          // --- 1. THE BULLETPROOF RENDERER ---
          // We read the JSON directly and draw physical shapes instead of textures.
          this.wallsGroup = this.physics.add.staticGroup();
          
          const layer = map.layers[0]; 
          layer.data.forEach((row: any) => {
            row.forEach((tile: any) => {
              const px = tile.pixelX + 16; // Find the exact center of the 32x32 tile
              const py = tile.pixelY + 16; 
              
              if (tile.index === 1) {
                // Draw Floor (Light Gray)
                this.add.rectangle(px, py, 32, 32, 0xcccccc);
              } else if (tile.index === 2) {
                // Draw Wall (Slate Blue)
                const wall = this.add.rectangle(px, py, 32, 32, 0x445566);
                this.physics.add.existing(wall, true);
                this.wallsGroup.add(wall); // Add it to our physical walls group
              }
            });
          });

          // --- 2. RENDER INTERACTION ZONES ---
          const interactionLayer = map.getObjectLayer('Interactions');
          this.meetPodBoxes = [];
          this.vaultBoxes = [];

          interactionLayer?.objects.forEach((obj: any) => {
            if (obj.type === 'google_meet') {
              const trigger = this.add.rectangle(
                obj.x + (obj.width / 2), 
                obj.y + (obj.height / 2), 
                obj.width, 
                obj.height, 
                0xffff00, 
                0.3
              );
              this.physics.add.existing(trigger, true);
              this.meetPodBoxes.push(trigger);
              
              this.add.text(obj.x, obj.y - 20, '📍 Meeting Pod', { color: '#000000', backgroundColor: '#00ff00', padding: { x: 4, y: 4 } });
            } else if (obj.type === 'file_vault') {
              // --- NEW: RENDER THE VAULT ZONE ---
              const trigger = this.add.rectangle(
                obj.x + (obj.width / 2), 
                obj.y + (obj.height / 2), 
                obj.width, 
                obj.height, 
                0x0088ff, // Blue box
                0.3
              );
              this.physics.add.existing(trigger, true);
              this.vaultBoxes.push(trigger);
              
              this.add.text(obj.x, obj.y - 20, '📂 File Vault', { color: '#ffffff', backgroundColor: '#0088ff', padding: { x: 4, y: 4 } });
            }
          });

          this.wasInPod = false;
          this.wasInVault = false;
          this.colyseus = new Client('ws://localhost:2567');
          this.playerSprites = {};

          try {
            this.room = await this.colyseus.joinOrCreate('office');
            
            this.room.state.players.onAdd((player: any, sessionId: string) => {
              const isMe = sessionId === this.room.sessionId;
              const color = isMe ? 0x00a8ff : 0xe84118;
              const startX = player.x || 400;
              const startY = player.y || 300;

              const sprite = this.add.rectangle(startX, startY, 24, 24, color);
              this.physics.add.existing(sprite);
              this.playerSprites[sessionId] = sprite;

              if (isMe) {
                this.myPlayer = sprite;
                this.cursors = this.input.keyboard.createCursorKeys();
                
                // Block the player from walking through the walls group we drew!
                this.physics.add.collider(this.myPlayer, this.wallsGroup); 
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
            console.error("Colyseus Connection Error:", e);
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
            this.room?.send('move', { x: this.myPlayer.x, y: this.myPlayer.y });
          }

          let isOverlappingAny = false;
          this.meetPodBoxes.forEach((podBox: Phaser.GameObjects.Rectangle) => {
            if (Phaser.Geom.Intersects.RectangleToRectangle(this.myPlayer.getBounds(), podBox.getBounds())) {
              isOverlappingAny = true;
            }
          });

          if (isOverlappingAny && !this.wasInPod) {
            this.wasInPod = true;
            onPodChange(true);
          } else if (!isOverlappingAny && this.wasInPod) {
            this.wasInPod = false;
            onPodChange(false);
          }

          // Check Vault Overlap
          let isOverlappingVault = false;
          this.vaultBoxes.forEach((vaultBox: Phaser.GameObjects.Rectangle) => {
            if (Phaser.Geom.Intersects.RectangleToRectangle(this.myPlayer.getBounds(), vaultBox.getBounds())) {
              isOverlappingVault = true;
            }
          });

          if (isOverlappingVault && !this.wasInVault) {
            this.wasInVault = true;
            onVaultChange(true);
          } else if (!isOverlappingVault && this.wasInVault) {
            this.wasInVault = false;
            onVaultChange(false);
          }
        }
      }
    };

    phaserGame.current = new Phaser.Game(config);
    
    return () => {
      const scene = phaserGame.current?.scene.scenes[0] as any;
      if (scene?.room) {
        scene.room.leave();
      }
      phaserGame.current?.destroy(true);
    };
  }, []);

  return <div ref={gameRef} />
};

export default Game;