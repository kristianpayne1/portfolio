"use client";

import { useEffect, useRef } from "react";

// A muted, looping video that plays while at least half of it is on screen
// and pauses when it scrolls away. If the person pauses it themselves, it
// stays paused until they press play again. Nothing plays on its own for
// people who ask for reduced motion.

export default function AutoplayVideo({ src }: { src: string }) {
    const ref = useRef<HTMLVideoElement>(null);

    useEffect(() => {
        const video = ref.current;
        if (!video) return;
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            return;
        }

        let pausedByUs = false;
        let pausedByUser = false;

        const onPause = () => {
            if (pausedByUs) pausedByUs = false;
            else pausedByUser = true;
        };
        const onPlay = () => {
            pausedByUser = false;
        };
        video.addEventListener("pause", onPause);
        video.addEventListener("play", onPlay);

        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    if (pausedByUser || !video.paused) return;
                    // Browsers can refuse to play (low power mode, data
                    // saver); the controls are still there.
                    video.play().catch(() => {});
                } else if (!video.paused) {
                    pausedByUs = true;
                    video.pause();
                }
            },
            { threshold: 0.5 }
        );
        observer.observe(video);

        return () => {
            observer.disconnect();
            video.removeEventListener("pause", onPause);
            video.removeEventListener("play", onPlay);
        };
    }, []);

    // "#t=0.001" makes iOS Safari show the first frame before playing.
    // Without it the video is blank until tapped.
    return (
        <video
            ref={ref}
            src={`${src}#t=0.001`}
            muted
            loop
            playsInline
            controls
            preload="metadata"
        />
    );
}
