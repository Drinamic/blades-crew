import { useEffect, useRef, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthContext } from '../context/AuthContext';
import './Intro.css';

const VIDEO_SRC = '/intro.mp4';
const FALLBACK_MS = 10000;
const SEEN_KEY = 'intro_shown';

export function IntroPage() {
  const navigate = useNavigate();
  const { user, isLoading } = useAuthContext();
  const [fading, setFading] = useState(false);
  const [ready, setReady] = useState(false);

  const userRef = useRef(user);
  useEffect(() => { userRef.current = user; }, [user]);

  const goNext = useCallback(() => {
    sessionStorage.setItem(SEEN_KEY, '1');
    setFading(true);
    setTimeout(() => {
      navigate(userRef.current ? '/home' : '/login', { replace: true });
    }, 400);
  }, [navigate]);

  // Wait for auth check to complete, then decide whether to show video.
  // Rule: logged-in users NEVER see the video — redirect immediately.
  useEffect(() => {
    if (isLoading) return;

    if (user) {
      // User is authenticated: skip video entirely
      navigate('/home', { replace: true });
      return;
    }

    // Not logged in: skip if already seen this session
    if (sessionStorage.getItem(SEEN_KEY)) {
      navigate('/login', { replace: true });
      return;
    }

    // Show the video
    setReady(true);
  }, [isLoading, user, navigate]);

  // Fallback timeout in case the video never fires onEnded
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(goNext, FALLBACK_MS);
    return () => clearTimeout(t);
  }, [ready, goNext]);

  // Don't render anything until auth is resolved
  if (!ready) return null;

  return (
    <div className={`intro${fading ? ' intro--fading' : ''}`} aria-hidden="true">
      <video
        className="intro__video"
        src={VIDEO_SRC}
        autoPlay
        muted
        playsInline
        disablePictureInPicture
        onEnded={goNext}
      />
      <button className="intro__skip" onClick={goNext} aria-label="Salta intro">
        Salta ›
      </button>
    </div>
  );
}
