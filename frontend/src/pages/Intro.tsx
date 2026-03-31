import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './Intro.css';

// Video must be placed at: public/intro.mp4
const VIDEO_SRC = '/intro.mp4';
// Fallback timeout in ms — fires if the video fails to load or triggers onEnded late
const FALLBACK_MS = 3500;

export function IntroPage() {
  const navigate    = useNavigate();
  const videoRef    = useRef<HTMLVideoElement>(null);
  const [fading, setFading] = useState(false);

  const goToLogin = () => {
    setFading(true);
    // Let the fade-out animation finish before navigating
    setTimeout(() => navigate('/login', { replace: true }), 400);
  };

  useEffect(() => {
    // Fallback: navigate after FALLBACK_MS even if onEnded never fires
    const fallback = setTimeout(goToLogin, FALLBACK_MS);
    return () => clearTimeout(fallback);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className={`intro${fading ? ' intro--fading' : ''}`} aria-hidden="true">
      <video
        ref={videoRef}
        className="intro__video"
        src={VIDEO_SRC}
        autoPlay
        muted
        playsInline
        disablePictureInPicture
        onEnded={goToLogin}
      />

      {/* Skip button */}
      <button
        className="intro__skip"
        onClick={goToLogin}
        aria-label="Salta intro"
      >
        Salta ›
      </button>
    </div>
  );
}
