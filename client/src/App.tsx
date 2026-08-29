import React, { useState, useEffect } from 'react';
import { LiveKitRoom, RoomAudioRenderer, ControlBar } from '@livekit/components-react';
import '@livekit/components-styles';
import { useGoogleLogin } from '@react-oauth/google';
import Game from './Game';

function App() {
  const [currentZone, setCurrentZone] = useState<string | null>(null);
  const [token, setToken] = useState<string>('');
  const [userId] = useState(`Player_${Math.floor(Math.random() * 10000)}`);
  
  // NEW STATE: Keep track of whether we are inside the yellow pod, and the generated Meet URL
  const [inMeetingPod, setInMeetingPod] = useState<boolean>(false);
  const [meetUrl, setMeetUrl] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);

  const [inVault, setInVault] = useState<boolean>(false);
  const [showIframe, setShowIframe] = useState<boolean>(false);

  // Audio Token Fetcher (Unchanged)
  useEffect(() => {
    if (!currentZone) return;
    const fetchToken = async () => {
      try {
        const res = await fetch(`http://localhost:2567/getToken?room=${currentZone}&username=${userId}`);
        const data = await res.json();
        setToken(data.token);
      } catch (e) {
        console.error("Failed to fetch LiveKit token:", e);
      }
    };
    fetchToken();
  }, [currentZone, userId]);

  // NEW: The Google Login & API Flow
  const createGoogleMeet = useGoogleLogin({
    // We are asking Google for permission to create a meeting space
    scope: 'https://www.googleapis.com/auth/meetings.space.created',
    onSuccess: async (tokenResponse) => {
      setIsGenerating(true);
      try {
        // Hit the Google Meet REST API directly from the browser using the access token
        const response = await fetch('https://meet.googleapis.com/v2/spaces', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${tokenResponse.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({}) // An empty body creates a default space
        });
        
        const data = await response.json();
        // The API returns the meeting URI (e.g. https://meet.google.com/xxx-xxxx-xxx)
        if (data.meetingUri) {
          setMeetUrl(data.meetingUri);
        }
      } catch (error) {
        console.error("Failed to create Meet space:", error);
      }
      setIsGenerating(false);
    },
    onError: () => {
      console.error('Google Login Failed');
      setIsGenerating(false);
    }
  });

  // NEW: Listen for the 'E' key from Phaser when standing in the pod
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === 'e' && inMeetingPod && !meetUrl && !isGenerating) {
        createGoogleMeet();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [inMeetingPod, meetUrl, isGenerating, createGoogleMeet]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // If they press E while in the vault, toggle the iframe
      if (event.key.toLowerCase() === 'e' && inVault) {
        setShowIframe(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [inVault]);

  return (
    <div style={{ position: 'relative' }}>
      {/* Audio UI (Unchanged) */}
      <div style={{ position: 'absolute', top: 10, right: 10, color: 'white', zIndex: 10, background: 'rgba(0,0,0,0.5)', padding: '10px' }}>
        <h3>Audio Zone: {currentZone || 'Connecting...'}</h3>
        {token ? <p style={{color: '#00ff00'}}>Mic Active</p> : <p style={{color: '#ff0000'}}>Mic Muted</p>}
      </div>

      {/* NEW: The Meeting Pod UI Overlay */}
      {inMeetingPod && (
        <div style={{ position: 'absolute', top: 10, left: '50%', transform: 'translateX(-50%)', color: 'white', zIndex: 10, background: 'rgba(50,50,200,0.8)', padding: '15px', borderRadius: '8px', textAlign: 'center', border: '2px solid #00a8ff' }}>
          
          {meetUrl ? (
            <div>
              <p style={{margin: '0 0 10px 0'}}>✅ Meeting Ready!</p>
              <a href={meetUrl} target="_blank" rel="noreferrer" style={{color: '#fff', background: '#00a8ff', padding: '8px 15px', textDecoration: 'none', borderRadius: '4px', fontWeight: 'bold'}}>
                Join Google Meet
              </a>
            </div>
          ) : isGenerating ? (
            <p style={{margin: 0}}>Generating Meeting Space...</p>
          ) : (
            <p style={{margin: 0}}>🎙️ Meeting Pod: Press <strong>'E'</strong> to start a Google Meet</p>
          )}

        </div>
      )}

      {inVault && !showIframe && (
        <div style={{ position: 'absolute', top: 10, left: '50%', transform: 'translateX(-50%)', color: 'white', zIndex: 10, background: 'rgba(0,136,255,0.8)', padding: '15px', borderRadius: '8px', textAlign: 'center', border: '2px solid #ffffff' }}>
          <p style={{margin: 0}}>📂 File Vault: Press <strong>'E'</strong> to open shared drive</p>
        </div>
      )}

      {/* NEW: The Google Drive Iframe */}
      {showIframe && (
        <div style={{ position: 'absolute', top: '10%', left: '10%', width: '80%', height: '80%', zIndex: 20, background: 'white', borderRadius: '8px', overflow: 'hidden', boxShadow: '0 0 20px rgba(0,0,0,0.5)' }}>
          
          <div style={{ background: '#333', padding: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ color: 'white', fontWeight: 'bold' }}>Company Drive</span>
            <button onClick={() => setShowIframe(false)} style={{ cursor: 'pointer', padding: '5px 10px' }}>Close (X)</button>
          </div>
          
          <iframe 
            src={`https://drive.google.com/embeddedfolderview?id=${import.meta.env.VITE_DRIVE_FOLDER_ID}#grid`}
            width="100%" 
            height="100%" 
            frameBorder="0">
          </iframe>
        </div>
      )}

      {/* Game Canvas (Now passing down the setInMeetingPod function) */}
      <Game 
        onZoneChange={(newZone) => setCurrentZone(newZone)} 
        onPodChange={(isInside) => setInMeetingPod(isInside)}
        onVaultChange={(isInside) => {
          setInVault(isInside);
          if (!isInside) setShowIframe(false); // Auto-close if they walk away
        }}
      />

      {/* LiveKit Engine (Unchanged) */}
      {token && (
        <LiveKitRoom
          serverUrl={import.meta.env.VITE_LIVEKIT_URL}
          token={token}
          connect={true}
          audio={true}
          video={false}
        >
          <RoomAudioRenderer />
          <ControlBar variation="minimal" />
        </LiveKitRoom>
      )}
    </div>
  );
}

export default App;