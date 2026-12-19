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

import { PrismaMaster } from './PrismaMaster.jsx';
import { PrismaVertical } from './PrismaVertical.jsx';
import {
  FPS,
  MASTER_HEIGHT,
  MASTER_TOTAL_FRAMES,
  MASTER_WIDTH,
  VERTICAL_HEIGHT,
  VERTICAL_TOTAL_FRAMES,
  VERTICAL_WIDTH,
} from './timeline.js';

export function RemotionRoot() {
  return (
    <>
      <Composition
        id="PrismaMaster"
        component={PrismaMaster}
        durationInFrames={MASTER_TOTAL_FRAMES}
        fps={FPS}
        width={MASTER_WIDTH}
        height={MASTER_HEIGHT}
      />
      <Composition
        id="PrismaVertical"
        component={PrismaVertical}
        durationInFrames={VERTICAL_TOTAL_FRAMES}
        fps={FPS}
        width={VERTICAL_WIDTH}
        height={VERTICAL_HEIGHT}
      />
    </>
  );
}
