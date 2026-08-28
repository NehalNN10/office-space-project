import React, { useState, useEffect } from 'react';
import { LiveKitRoom, RoomAudioRenderer, ControlBar } from '@livekit/components-react';
import '@livekit/components-styles';
import Game from './Game';

function App() {
  const [currentZone, setCurrentZone] = useState<string | null>(null);
  const [token, setToken] = useState<string>('');
  const [userId] = useState(`Player_${Math.floor(Math.random() * 10000)}`);

  // Whenever the zone changes, fetch a new VIP pass from our backend
  useEffect(() => {
    if (!currentZone) return;

    const fetchToken = async () => {
      try {
        const res = await fetch(`http://localhost:2567/getToken?room=${currentZone}&username=${userId}`);
        const data = await res.json();
        setToken(data.token);
      } catch (e) {
        console.error("Failed to fetch token:", e);
      }
    };

    fetchToken();
  }, [currentZone]);

  return (
    <div style={{ position: 'relative' }}>
      {/* The UI Overlay showing your current audio room */}
      <div style={{ position: 'absolute', top: 10, right: 10, color: 'white', zIndex: 10, background: 'rgba(0,0,0,0.5)', padding: '10px' }}>
        <h3>Audio Zone: {currentZone || 'Connecting...'}</h3>
        {token ? <p style={{color: '#00ff00'}}>Mic Active</p> : <p style={{color: '#ff0000'}}>Mic Muted</p>}
      </div>

      {/* The Phaser Game */}
      <Game onZoneChange={(newZone) => setCurrentZone(newZone)} />

      {/* The LiveKit Audio Engine */}
      {token && (
        <LiveKitRoom
          serverUrl={(import.meta as ImportMeta & { env: { VITE_LIVEKIT_URL: string } }).env.VITE_LIVEKIT_URL}
          token={token}
          connect={true}
          audio={true}
          video={false}
        >
          {/* This component actually plays the audio from other people */}
          <RoomAudioRenderer />

          <ControlBar variation="minimal" />
        </LiveKitRoom>
      )}
    </div>
  );
}

export default App;