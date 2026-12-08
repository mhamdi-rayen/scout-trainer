import { useRef } from "react";

export const useVideo = () => {
  const videoRef = useRef<HTMLVideoElement>(null);

  const play = () => videoRef.current?.play();
  const pause = () => videoRef.current?.pause();
  
  const seek = (time: number) => {
    if (videoRef.current) {
      videoRef.current.currentTime = time;
    }
  };

  const setPlaybackRate = (rate: number) => {
    if (videoRef.current) {
      videoRef.current.playbackRate = rate;
    }
  };

  const getCurrentTime = (): number => videoRef.current?.currentTime || 0;
  const getDuration = (): number => videoRef.current?.duration || 0;
  const isPlaying = (): boolean => !(videoRef.current?.paused);

  return {
    videoRef,
    play,
    pause,
    seek,
    setPlaybackRate,
    getCurrentTime,
    getDuration,
    isPlaying,
  };
};
