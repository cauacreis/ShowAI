import React from 'react';
import { Composition } from 'remotion';
import '@fontsource/space-grotesk/400.css';
import '@fontsource/space-grotesk/500.css';
import '@fontsource/space-grotesk/600.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/600.css';
import './styles.css';

import wordData from './data/word_timestamps.json';
import { PrisViralLandscape, PrisViralVertical } from './compositions/PrisViralVertical.jsx';

const FPS = 60;
const TOTAL_FRAMES = Math.ceil(wordData.totalFilmSec * FPS);

export function RemotionRoot() {
  return (
    <>
      <Composition
        id="PrisViralVertical"
        component={PrisViralVertical}
        durationInFrames={TOTAL_FRAMES}
        fps={FPS}
        width={1080}
        height={1920}
        defaultProps={{ showSafeZones: false }}
      />
      <Composition
        id="PrisViralVerticalQA"
        component={PrisViralVertical}
        durationInFrames={TOTAL_FRAMES}
        fps={FPS}
        width={1080}
        height={1920}
        defaultProps={{ showSafeZones: true }}
      />
      <Composition
        id="PrisViralLandscape"
        component={PrisViralLandscape}
        durationInFrames={TOTAL_FRAMES}
        fps={FPS}
        width={1920}
        height={1080}
      />
    </>
  );
}
